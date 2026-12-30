"""Live checks on a disposable server: python tests/live.py --server calcite.exe --accept-eula [suite ...]

Every suite starts its own offline server on a free loopback port, under build/. They run one after
another.
"""
import argparse
import base64
import gzip
import json
from pathlib import Path
import random
import subprocess
import time
import uuid
import zlib

from client import Client, offline_uuid
from server import ROOT, Server
from suffix import suffix

ADMIN, PLAYER, OTHER = "LuxAdmin", "LuxPlayer", "LuxOther"


def check(ok, what, detail=""):
    if not ok:
        raise AssertionError(f"{what}: {detail}")
    print("  ok", what, flush=True)


def code(*lines):
    text = "\n".join(("luxperms-changes\t1",) + lines)
    return base64.urlsafe_b64encode(zlib.compress(text.encode(), 9)).decode().rstrip("=")


def healthy(server):
    text = server.text()
    for sign in ("(fault ", "Faulted", "crash-report", "failed in"):
        assert sign not in text, "\n".join(line for line in text.splitlines() if sign in line)


def can_use(player):
    """Whether /gamemode runs. Changing to the mode they're in says nothing, so it changes twice, and
    twice over, since a server that's short of time can refuse one command (docs/troubleshooting.md)."""
    for _ in range(2):
        player.settle(.4)
        said = player.run("gamemode adventure") + player.run("gamemode survival")
        if any("commands.gamemode" in line for line in said):
            return True
    return False


def permissions(args):
    with Server(args.server, args.plugin, ops=[ADMIN]) as s:
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        node = "minecraft.command.gamemode"
        check(a.can("gamemode") and a.can("lp"), "an operator keeps vanilla commands and /lp")
        check(not p.can("gamemode") and not p.can("lp"), "a player starts with neither")
        check(not can_use(p) and "command.unknown.command" in " ".join(p.run("lp info")), "and can't run them")
        a.run("lp creategroup mod 10", "Created group mod")
        a.run(f"lp group mod permission set {node}", "Set")
        a.run(f"lp user {PLAYER} parent add mod", "Added")
        check(can_use(p) and p.can("gamemode"), "a group's permission reaches its member")
        a.run(f"lp user {PLAYER} permission set {node} false", "false")
        check(not can_use(p) and not p.can("gamemode"), "a player's own denial wins")
        why = " ".join(a.run(f"lp user {PLAYER} permission check {node}", "Set On"))
        check("false" in why and f"Set On: {PLAYER}" in why, "check says why", why)
        a.run(f"lp user {PLAYER} permission unset {node}", "Removed")
        check(can_use(p), "unset gives the group's answer back")
        why = " ".join(a.run(f"lp user {PLAYER} permission check {node}", "Set On"))
        check("Set On: mod" in why, "check names the group", why)
        a.run(f"lp user {PLAYER} permission set {node} false world=overworld", "in overworld")
        check(not can_use(p), "a world setting applies there")
        a.run(f"lp user {PLAYER} permission unset {node} world=overworld", "Removed")
        a.run(f"lp user {PLAYER} permission set {node} false world=the_nether", "the_nether")
        check(can_use(p), "and nowhere else")
        a.run(f"execute in minecraft:the_nether run tp {PLAYER} 0 100 0", "commands.teleport.success")
        check(not can_use(p), "until the player goes there")
        a.run(f"execute in minecraft:overworld run tp {PLAYER} 0 -60 0")
        a.run(f"lp user {PLAYER} clear", "Cleared")
        check(not can_use(p), "clear takes everything away")
        a.run(f"lp user {PLAYER} permission settemp {node} true 4s", "for 4s")
        check(can_use(p), "a temporary permission works")
        p.settle(5)
        check(not can_use(p) and not p.can("gamemode"), "and runs out")
        a.run(f"lp user {PLAYER} parent addtemp mod 4s", "for 4s")
        check(can_use(p), "a temporary group works")
        p.settle(5)
        check(not can_use(p), "and runs out")
        a.run("lp group default permission set minecraft.command.*", "Set")
        check(can_use(p), "a wildcard on the default group reaches everyone")
        a.run(f"lp group default permission set {node} false", "Set")
        check(not can_use(p), "an exact denial beats the wildcard")
        a.run("lp group default permission set minecraft.command.defaultgamemode false", "Set")
        a.settle(1)
        check(not can_use(a) and not a.can("defaultgamemode"), "and binds operators too")
        a.run(f"lp user {ADMIN} permission set {node}", "Set")
        check(can_use(a), "until they're given it themselves")
        healthy(s)


def management(args):
    """Exercise the permission provider through real commands, including a config reload."""
    server = Server(args.server, args.plugin, ops=[ADMIN])
    config = server.work / "plugins/luxperms/config.toml"
    config.parent.mkdir(exist_ok=True)
    caps = server.work / "plugins/capabilities.toml"
    with caps.open("a", encoding="utf8") as stream:
        stream.write("fault-limit = 0\n")
    with server as s:
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        node = "minecraft.command.gamemode"
        a.run(f"lp verbose {PLAYER} on", "ON")
        a.run(f"lp user {PLAYER} permission set {node} true gamemode=survival", "Set")
        p.settle(1)
        p.run("gamemode adventure", "commands.gamemode")
        p.settle(1)
        check("command.unknown.command" in " ".join(p.run("gamemode survival")), "mode grant ends in adventure")
        s.expect(f"Verbose {PLAYER} {node}")
        a.run(f"lp verbose {PLAYER} off", "OFF")
        a.run(f"lp user {PLAYER} permission unset {node} gamemode=survival", "Removed")
        a.run(f"gamemode survival {PLAYER}", "commands.gamemode")
        a.run(f"lp group default permission set {node}", "Set")
        a.run(f"lp bulkupdate groups {node} false", "1 groups")
        check(can_use(p), "bulk preview leaves permissions alone")
        a.run(f"lp bulkupdate groups {node} false confirm", "Updated 1 groups")
        check(not can_use(p), "bulk confirmation updates online members")
        a.run(f"lp bulkupdate groups {node} unset confirm", "Updated 1 groups")
        a.run(f"lp user {PLAYER} permission set {node}", "Set")
        a.run(f"lp bulkupdate users {node} unset confirm", "Updated 1 users")
        check(not can_use(p), "bulk removal restores defaults")
        pattern = r"r=^minecraft\.command\.gamemode.*$"
        command = f"lp group default permission set {pattern}"
        a.run(command, "Enable regex_permissions")
        config.write_text("regex_permissions = true\n", "utf8")
        s.console("plugin reload luxperms")
        a.settle(1)
        a.run(command, "Set")
        check(can_use(p), "opt-in pattern applies to vanilla checks")
        a.run(f"lp user {PLAYER} permission set {node} false", "Set")
        check(not can_use(p), "exact denial overrides pattern")
        a.run("lp group default permission set r=(bad)", "unsupported")
        healthy(s)
        p.close()
        a.close()


def staff(args):
    """Who may use /lp, tracks, prefixes and tab completion."""
    with Server(args.server, args.plugin, ops=[ADMIN]) as s:
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        a.run("lp group default permission set luxperms.use", "Set")
        p.settle()
        check("need luxperms.info" in " ".join(p.run("lp info", "need")), "luxperms.use alone opens nothing")
        blocked = ["lp editor", "lp applyedits x", "lp creategroup x", "lp deletegroup default", f"lp user {PLAYER} info",
                   f"lp user {PLAYER} permission set * true", f"lp user {PLAYER} parent add default", f"lp user {PLAYER} clear",
                   f"lp user {PLAYER} clone {ADMIN}", "lp group default permission info", "lp group default setweight 5", "lp log",
                   "lp verbose LuxAdmin on", "lp bulkupdate groups x true confirm", "lp search x", "lp import x", "lp export x", "lp listgroups", "lp listtracks", "lp createtrack t"]
        for command in blocked:
            check("need luxperms." in " ".join(p.run(command, "need luxperms.")), "refused: /" + command)
        check(p.complete("lp ") == ["group", "help", "track", "user"], "tab hides what they can't use", p.suggestions)
        a.run(f"lp user {PLAYER} permission set luxperms.user.info", "Set")
        p.settle()
        check(any("Player: " + PLAYER in line for line in p.run(f"lp user {PLAYER} info", "Inherits")), "one permission opens one command")
        for name, weight in (("mod", 10), ("admin", 100)):
            a.run(f"lp creategroup {name} {weight}", "Created")
        a.run("lp createtrack staff", "Created")
        for name in ("default", "mod", "admin"):
            a.run(f"lp track staff append {name}", name)
        a.run(f"lp user {PLAYER} promote staff", "from default to mod")
        a.run(f"lp user {PLAYER} promote", "from mod to admin")
        a.run(f"lp user {PLAYER} promote staff", "already at the top")
        a.run(f"lp user {PLAYER} demote staff", "from admin to mod")
        check(True, "promote and demote follow the track")
        a.run('lp group mod meta setprefix "&b[Old] "', 'Set prefix')
        a.run('lp group mod meta setprefix "&c[Old] " world=the_end', "in the_end")
        a.run('lp group mod meta clear', "Cleared 2")
        a.run('lp group mod meta setprefix 10 "&c[Mod] "', "Set prefix")
        p.settle(1)
        check("[Mod] " in " ".join(a.run(f"lp user {PLAYER} info", "Prefix")), "info shows the prefix")
        o = Client(s.port, OTHER).join()
        o.settle(1)
        check(b"[Mod] " in o.info, "the tab list shows the prefix")
        a.run("lp group mod meta removeprefix 10", "Removed prefix")
        check(a.complete("lp user LuxP") == [PLAYER], "names complete", a.suggestions)
        check(f"{PLAYER} parent add mod" in a.complete(f"lp user {PLAYER} parent add m"), "groups complete", a.suggestions)
        check(f"{PLAYER} permission set minecraft.command.gamemode" in a.complete(f"lp user {PLAYER} permission set minecraft.command.game"),
              "permissions complete", a.suggestions)
        for command, reply in (("lp nope", "Unknown command"), ("lp group nope info", "No group called"), ("lp user Nobody info", "has joined"),
                               ("lp creategroup Bad!Name", "Group names use"), ("lp deletegroup default", "can't be deleted"),
                               ("lp group mod parent add mod", "already inherits"), (f"lp user {PLAYER} parent add", "Usage:"),
                               (f"lp user {PLAYER} permission settemp a true soon", "Invalid duration"),
                               (f"lp user {PLAYER} permission set a true nether", "world="), ("lp track staff append mod", "already on")):
            a.run(command, reply)
        check(True, "mistakes are explained")
        a.run("lp info", "Deciding")
        runs = next(r for r in a.messages if r[0][0] == "LuxPerms: ")
        check(runs[0][1] == "aqua" and runs[1][1] == "green" and runs[2][:2] == (" | ", "gray"), "colors", runs)
        a.run("lp help", "editor")
        clicks = [event for runs in a.messages for _, _, event in runs if event]
        check(clicks and all(e["action"] == "suggest_command" for e in clicks), "help fills the chat box and never runs anything")
        healthy(s)


def saved(args):
    """Console use, restarts, renames, deletes, export and import."""
    with Server(args.server, args.plugin) as s:
        s.console("lp creategroup vip 5", "Created group vip")
        s.console("lp group vip permission set minecraft.command.gamemode", "Set")
        s.console("lp createtrack t", "Created")
        s.console("lp track t append vip", "Set track")
        early = offline_uuid(PLAYER)
        s.console(f"lp user {early} parent add vip", "Added")
        p = Client(s.port, PLAYER).join()
        check(can_use(p) and p.can("gamemode"), "a player set up before their first join has it as they join")
        s.console(f"lp user {PLAYER} permission set some.node", "Set")
        s.console("lp group vip rename gold", "Renamed")
        check(can_use(p), "a renamed group keeps its members")
        s.console("lp group gold listmembers", PLAYER)
        s.console("lp export backup.txt", "Exported to")
        text = (s.work / "plugins/luxperms/files/backup.txt").read_text("utf8")
        check("create\tgold" in text and str(early) in text and "add\tparent\tgold" in text and "track\tt\tgold" in text,
              "export has groups, tracks and users")
        s.console("lp deletegroup gold", "Deleted")
        check(not can_use(p), "a deleted group gives nothing")
        s.console("lp listtracks", "t: empty")
        s.console(f"lp user {PLAYER} clear", "Cleared")
        s.console("lp import backup.txt", "the changes from backup.txt")
        check(can_use(p), "import brings it back")
        for name in ("../x", "/etc/x", "a/b", ".hidden", "missing.txt"):
            s.console("lp import " + name, "Can't read" if name == "missing.txt" else "plain file name")
        check(True, "import refuses paths")
        s.console("lp log", "Recent Changes")
        healthy(s)
        p.close()
        folder = s.work
    with Server(args.server, args.plugin, folder=folder) as s:
        p = Client(s.port, PLAYER).join()
        check(can_use(p) and p.can("gamemode"), "a restart keeps everything")
        s.console("plugin reload luxperms")
        p.settle(3)
        check(can_use(p), "a reload keeps everything", s.text()[-1500:])
        healthy(s)


def editor(args):
    with Server(args.server, args.plugin, ops=[ADMIN]) as s:
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        a.run("lp editor", "Web Editor")
        url = next(e["url"] for r in a.messages for _, _, e in r if e and e["action"] == "open_url")
        packed = url.split("#")[1]
        session = zlib.decompress(base64.urlsafe_b64decode(packed + "=" * (-len(packed) % 4))).decode().split("\n")
        check(session[0] == "luxperms-session\t1" and f"user\t{offline_uuid(PLAYER)}\t{PLAYER}" in session, "the link holds the session")
        small = code("create\tbuilder", "group\tbuilder", "add\tpermission\tminecraft.command.gamemode\ttrue\t0\t\t0",
                     f"user\t{offline_uuid(PLAYER)}\t{PLAYER}", "add\tparent\tbuilder\ttrue\t0\t\t0")
        check(len("/lp applyedits " + small) <= 256, "a small edit fits in chat", len(small))
        a.run("lp applyedits " + small, "Applied the editor's changes: 2 to groups and 1 to users")
        check(can_use(p), "applied edits work at once")
        a.run("lp applyedits", "Paste Changes")
        dialog = next(e["dialog"] for r in a.messages for _, _, e in r if e and e["action"] == "show_dialog")
        check(dialog["inputs"][0]["max_length"] == 32000 and dialog["yes"]["action"]["template"] == "luxperms:lp applyedits $(code)",
              "the paste box runs applyedits")
        a.run("lp editor", "Web Editor")
        url = [e["url"] for r in a.messages for _, _, e in r if e and e["action"] == "open_url"][-1]
        web = subprocess.run(["node", str(Path(__file__).parent / "edit.mjs")], input=url, capture_output=True, text=True, check=True).stdout
        a.run("lp applyedits " + web, "Applied")
        shown = " ".join(a.run("lp group fromweb info", "[Web é]") + a.run("lp group fromweb meta info", "homes"))
        check("From Web" in shown and "homes" in shown, "the website reads the link and the plugin takes its changes", shown)
        rng = random.Random(4)
        big = code("group\tbuilder", *(f"+plugin{rng.randrange(10**9)}.{rng.randrange(10**9)}" for _ in range(1400)))
        check(15000 < len(big) <= 32000, "a big edit fits the paste box", len(big))
        a.run("luxperms:lp applyedits " + big, "Applying the changes")
        a.wait(lambda: any("1400 to groups" in line for line in a.chat), 10, "the big edit")
        check(can_use(p), "and works")
        a.run("lp applyedits " + code("group\tbuilder", *(f"+extra.{i}" for i in range(120))), "the limit is 1500")
        a.run("lp editor", "Copy Session")
        copied = next(e["value"] for r in a.messages for _, _, e in r if e and e["action"] == "copy_to_clipboard")
        check(len(copied) > 1900, "a big session is copied instead of linked", len(copied))
        everything = zlib.decompress(base64.urlsafe_b64decode(copied + "=" * (-len(copied) % 4))).decode()
        subprocess.run(["node", str(Path(__file__).parent / "edit.mjs")], input=copied, capture_output=True, text=True, check=True)
        check(everything.count("\n+plugin") == 1400, "and it holds everything")
        a.run("lp group builder permission set one.more", "Set one.more")
        for typed in ("lp ", "lp g", "lp gr", "lp group ", "lp group b", "lp group builder ", "lp group builder p", "lp group builder permission ",
                      "lp group builder permission set m", "lp group builder permission set mi", "lp user ", "lp user L") * 2:
            a.complete(typed)
        a.run("lp group builder permission unset one.more", "Removed one.more")
        check(can_use(p), "commands and suggestions keep up")
        a.settle()
        before = a.run("lp info", "Groups:")
        loop = code("group\tdefault", "add\tparent\tbuilder\ttrue\t0\t\t0", "group\tbuilder", "add\tparent\tdefault\ttrue\t0\t\t0")
        for bad, reply in (("hello", "code"), (small[:40], "incomplete"), (code("rm\tx"), "Unknown change"),
                           (code("create\tx", "group\tnope"), "No group called"), (loop, "already inherits"),
                           (code("delete\tdefault"), "can't be deleted"),
                           (code("create\tx", "group\tx", "add\tpermission\ta\tmaybe\t0\t\t0"), "true or false"),
                           (code("a" * 2_000_000), "too big")):
            a.run("lp applyedits " + bad, reply)
        after = a.run("lp info", "Groups:")
        check(after == before, "bad codes change nothing", (before, after))
        healthy(s)


def ungranted(args):
    """Without settings it runs in the sandbox. A server that asks for grants loads it, and it says what to add."""
    with Server(args.server, args.plugin, ops=[ADMIN], granted=None) as s:
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        check("ON" in " ".join(a.run("lp info", "Deciding Permissions")), "it decides permissions without any settings")
        a.run("lp group default permission set minecraft.command.gamemode", "Set")
        check(can_use(p), "and its answers count")
        healthy(s)
    with Server(args.server, args.plugin, ops=[ADMIN], granted=False) as s:
        s.expect("trusted-plugins=luxperms")
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        check("OFF" in " ".join(a.run("lp info", "trusted-plugins")), "info says it isn't deciding permissions")
        check(a.can("gamemode") and not p.can("gamemode"), "vanilla rules still apply")
        a.run("lp creategroup mod", "Created")
        check("command.unknown.command" in " ".join(p.run("lp info")), "players can't use /lp")
        healthy(s)


def load(args):
    """Many users and a big group."""
    with Server(args.server, args.plugin, ops=[ADMIN]) as s:
        lines = ["luxperms-changes\t1", "create\tbig", "group\tbig"]
        lines += [f"add\tpermission\tplugin{i % 40}.feature{i}.use\ttrue\t0\t\t0" for i in range(args.nodes)]
        for i in range(args.users):
            lines += [f"user\t{offline_uuid(f'User{i}')}\tUser{i}", "add\tparent\tbig\ttrue\t0\t\t0", f"add\tpermission\town.node{i}\ttrue\t0\t\t0"]
        folder = s.work / "plugins/luxperms/files"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "many.txt").write_text("\n".join(lines), "utf8")
        start = time.monotonic()
        s.console("lp import many.txt")
        s.expect(f"and {args.users} to users", 60)
        print(f"  {args.users} users and {args.nodes} group permissions imported in {time.monotonic() - start:.1f} s")
        a, p = Client(s.port, ADMIN).join(), Client(s.port, "User1").join()
        a.run("lp group big permission set minecraft.command.gamemode", "Set")
        check(can_use(p), "a member of the big group has its permissions")
        for command, reply in (("lp info", "Users:"), ("lp editor", "Web Editor"), ("lp group big listmembers", f"Members Of big: {args.users}"),
                               ("lp search own.node5", "Set For"), ("lp user User7 permission set x.y", "Set"),
                               ("lp group big permission info 3", "Page: 3"), ("lp creategroup late", "Created")):
            a.run(command, reply)
        check(True, "every command still answers")
        healthy(s)


def luckperms(args):
    """Exports from LuckPerms: a small one, a damaged one and one from a big server."""
    export = (Path(__file__).parent / "luckperms.json").read_bytes()
    ids = {name: str(offline_uuid(name)) for name in (PLAYER, "User1")}
    export = export.replace(b"33333333-2222-3333-4444-555555555555", ids[PLAYER].encode()).replace(b"world_the_end", b"world")
    # Few names and values repeat on a real server, so these don't either.
    rng = random.Random(7)
    node = lambda key, **more: {"type": "permission", "key": key, "value": True, **more}
    groups = {f"rank{g}": {"nodes": [node(f"plugin{rng.randrange(400)}.feature{rng.randrange(10**6)}.{g}.{i}") for i in range(100)]} for g in range(12)}
    groups["rank0"]["nodes"].append(node("minecraft.command.gamemode"))
    users = {str(uuid.UUID(int=rng.getrandbits(128))): {"username": f"Old{i}", "nodes": [node(f"group.rank{i % 12}"), node(f"own.thing{rng.randrange(10**6)}")]} for i in range(args.users * 2)}
    users[ids["User1"]] = {"username": "User1", "nodes": [node("group.rank0")]}
    big = json.dumps({"groups": groups, "tracks": {"ladder": {"groups": sorted(groups)}}, "users": users}, separators=(",", ":")).encode()
    # Few users, but in so many groups that the list of them wouldn't fit in one record.
    many = [node(f"group.a-group-with-quite-a-long-name-{n:03}") for n in range(50)]
    crowd = json.dumps({"users": {str(uuid.UUID(int=n + 1)): {"username": f"Crowd{n}", "nodes": many} for n in range(620)}}, separators=(",", ":")).encode()
    with Server(args.server, args.plugin, ops=[ADMIN]) as s:
        folder = s.work / "plugins/luxperms/files"
        folder.mkdir(parents=True, exist_ok=True)
        packed = gzip.compress(export)
        for name, data in (("small.json.gz", packed), ("plain.json", export), ("cut.json.gz", packed[:-40]), ("other.json", b'{"a":1}'), ("crowd.json.gz", gzip.compress(crowd)), ("big.json.gz", gzip.compress(big))):
            (folder / name).write_bytes(data)
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        a.run("lp creategroup admin 7", "Created")
        a.run("lp group admin permission set kept.one", "Set")
        a.run("lp group default permission set calcentials.speed false", "Set")
        for name in ("cut.json.gz", "other.json", "crowd.json.gz"):
            a.run(f"lp import {name}", "Reading")
            a.wait(lambda: any("Import stopped" in line for line in a.chat) or "(fault " in s.text(), 60, f"{name} refused")
            healthy(s)
            check(not any("was applied" in line for line in a.chat), f"{name} changes nothing", a.chat)
            check(name != "crowd.json.gz" or any("more than LuxPerms can keep" in line for line in a.chat), "it says why", a.chat)
        a.run("lp listgroups", "admin")
        check(not any("empty" in line for line in a.run("lp listgroups", "admin")), "no group came from a refused file")
        for name in ("small.json.gz", "plain.json"):
            a.run(f"lp import {name}", "Reading")
            a.wait(lambda: any("Left out settings" in line for line in a.chat), 10, f"{name} imported")
            said = " ".join(a.chat)
            check(f"Imported {name} from LuckPerms: 3 groups, 1 tracks and 2 users" in said, "it says what came in", said)
            check("Renamed 7 EssentialsX" in said and "Kept 2 EssentialsX" in said, "and what was renamed", said)
            check("1 expired, 2 limited to" in said and "1 regex, 1 naming a group" in said, "and what was left out", said)
        check(can_use(p), "an imported permission works, in the world it's for")
        a.run("lp export after.txt", "Exported")
        after = (folder / "after.txt").read_text("utf8")
        wanted = {line for line in (Path(__file__).parent / "luckperms.txt").read_text("utf8").splitlines() if line[0] in "+-" or line.startswith(("add", "update", "track"))}
        missing = {line for line in wanted if line.replace("the_end", "overworld") not in after}
        check(not missing, "everything the sample should become is there", missing)
        check("+kept.one" in after and "-calcentials.speed\n" in after and "+calcentials.speed" not in after, "what was set before is kept")
        start = time.monotonic()
        mark = len(s.text())
        s.console("lp import big.json.gz")
        # The player stays connected, since a server without players goes to sleep after a minute.
        p.wait(lambda: "users" in s.text()[mark:] or "Import stopped" in s.text()[mark:] or "fault" in s.text()[mark:], 180, "the big import")
        check(f"12 groups, 1 tracks and {len(users)} users" in s.text(), "the big export came in", s.text()[mark:][-600:])
        print(f"  {len(users)} users from {len(big) // 1000} KB of LuckPerms data imported in {time.monotonic() - start:.1f} s")
        late = Client(s.port, "User1").join()
        check(can_use(late), "a player from the big export has their group's permissions")
        # The first one timed out while nothing answered the server for it.
        a = Client(s.port, ADMIN).join()
        for command, reply in (("lp group rank0 permission set late.one", "Set"), ("lp user Old5 info", "Old5"), ("lp editor", "too much for a link"), ("lp group rank1 listmembers", "Members Of rank1")):
            a.run(command, reply)
        check(True, "every command still answers")
        healthy(s)


def calcentials(args):
    """Calcentials' commands, kits, warps and AFK prefix. Needs --calcentials."""
    if not args.calcentials:
        print("  skipped, since there's no --calcentials")
        return
    grants = ["commands", "events", "persistence", "world_write", "console", "files", "messaging", "virtual", "moderation"]
    config = ('max_homes = 1\nkit_permissions = true\nwarp_permissions = true\nkit_cooldown_seconds = 0\nfirst_join_kit = ""\n'
              'afk_prefix = "<gray>[AFK] "\nkits = ["starter minecraft:bread 1"]\n')
    with Server(args.server, args.plugin, ops=[ADMIN], others=[("calcentials", args.calcentials, grants, config)]) as s:
        a, p = Client(s.port, ADMIN).join(), Client(s.port, PLAYER).join()
        p.settle(1)
        unknown = "command.unknown.command"
        p.run("sethome one", "Home one set")
        p.run("sethome two", "only have 1 home")
        check(p.can("home") and not p.can("heal"), "its defaults hold where nothing is set")
        p.run("heal", unknown)
        a.run("setwarp hub", "Warp hub set")
        p.run("warp hub", "can't use the hub warp")
        p.run("kit starter", "can't use the starter kit")
        a.run("lp editor", "Web Editor")
        events = [event for row in a.messages for _, _, event in row if event]
        packed = next((e["value"] for e in events if e["action"] == "copy_to_clipboard"), None)
        if not packed:
            packed = next(e["url"].split("#")[1] for e in events if e["action"] == "open_url")
        session = zlib.decompress(base64.urlsafe_b64decode(packed + "=" * (-len(packed) % 4))).decode()
        header = session.splitlines()[1].split("\t")
        assert header[3] == "registry" and len(header[5:]) % 4 == 0
        rows = [tuple(header[i:i + 4]) for i in range(5, len(header), 4)]
        registered = [r for r in rows if r[0] != "o"]
        check(len(registered) == int(header[4]) and len(set(registered)) == len(registered),
              "the session contains every registration exactly once")
        check(("p", "calcentials", "2", "calcentials.home.others") in registered and
              ("n", "luxperms", "4", "luxperms") in registered, "owners and declared defaults survive separately from namespaces")
        nodes = [key for kind, owner, default, key in rows if kind != "n"]
        check({"calcentials.heal", "calcentials.kits.starter", "calcentials.warps.hub"} <= set(nodes),
              "registered and dynamic permissions are available before granting them")
        check(len(nodes) == len(set(nodes)) and all(ADMIN not in n and PLAYER not in n for n in nodes),
              "the editor deduplicates plugin checks without player details")
        p.run("heal", unknown)
        web = subprocess.run(["node", str(Path(__file__).parent / "registry.mjs")], input=packed,
                             capture_output=True, text=True, check=True).stdout
        a.run("lp applyedits " + web, "Applied")
        for name in ("kits.starter", "warps.hub", "sethome.unlimited", "helpop.receive"):
            a.run(f"lp group vip permission set calcentials.{name}", "Set")
        a.run("lp group vip permission set calcentials.getpos false", "Set")
        a.run('lp group vip meta setprefix "&c[VIP] "', "Set prefix")
        a.run(f"lp user {PLAYER} parent add vip", "Added")
        p.settle(1)
        p.run("heal", "been healed")
        p.run(f"heal {ADMIN}", "only do that to yourself")
        check(p.can("heal") and not p.can("getpos"), "a group opens and closes its commands")
        p.run("getpos", unknown)
        p.run("kit starter", "your starter kit")
        p.run("warps", "hub")
        p.run("warp hub", "Warping to hub")
        check(True, "kits and warps with a permission of their own open")
        p.run("sethome two", "Home two set")
        check(True, "a permission lifts the limit on homes")
        o = Client(s.port, OTHER).join()
        o.settle(3)
        why = " ".join(a.run(f"lp user {PLAYER} permission check calcentials.helpop.receive", "Set On"))
        check("vip" in why and "true" in why.lower(), "the staff message permission comes from vip", why)
        o.run("helpop please help", "Sent to the staff")
        p.wait(lambda: any("please help" in line for line in p.chat), 5, "staff message")
        check(any("please help" in line for line in p.chat), "staff permissions work for messages")
        seen = len(o.info)
        p.run("afk", "now AFK")
        o.settle()
        shown = o.info[seen:]
        check(-1 < shown.find(b"[AFK] ") < shown.find(b"[VIP] "), "its AFK mark goes in front of the group's prefix")
        a.run("lp group vip permission set calcentials.heal.others", "Set")
        p.settle(1)
        p.run(f"heal {ADMIN}", f"Healed {ADMIN}")
        a.run("lp group vip permission set calcentials.* false", "Set")
        p.settle(1)
        p.run("home", unknown)
        p.run("heal", "been healed")
        check(True, "a wildcard closes the rest, and exact names stay open")
        check("vip permission set calcentials.kits" not in a.complete("lp group vip permission set calcentials.ho")
              and "vip permission set calcentials.home.others" in a.complete("lp group vip permission set calcentials.ho"), "its permissions complete", a.suggestions)
        healthy(s)


SUITES = {f.__name__: f for f in (permissions, management, staff, suffix, saved, editor, ungranted, load, luckperms, calcentials)}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--server", required=True, type=Path, help="Calcite server executable")
    parser.add_argument("--plugin", type=Path, default=ROOT / "dist/luxperms.calcite")
    parser.add_argument("--calcentials", type=Path, help="calcentials.calcite, for the suite of that name")
    parser.add_argument("--users", type=int, default=1000)
    parser.add_argument("--nodes", type=int, default=500)
    parser.add_argument("--accept-eula", action="store_true", required=True,
                        help="you agree to the Minecraft EULA (https://aka.ms/MinecraftEULA) for the test servers")
    parser.add_argument("suites", nargs="*", metavar="suite", help=", ".join(SUITES))
    args = parser.parse_args()
    for name in args.suites or SUITES:
        print(name, flush=True)
        SUITES[name](args)
    print("PASS")
