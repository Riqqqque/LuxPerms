"""Check name changes from an ordinary second player's tab list on protocol 779."""

from client import Client, offline_uuid
from server import Server


class Observer(Client):
    def __init__(self, port, name):
        super().__init__(port, name)
        self.updates = []

    def handle(self, packet, body):
        if self.state == "play" and packet == 72 and offline_uuid("LuxPlayer").bytes in body:
            self.updates.append(body)
        super().handle(packet, body)

    def expect_name(self, suffix, absent=b""):
        def matches():
            if not self.updates:
                return False
            packet = self.updates[-1]
            prefix = packet.find(b"[Rank] ")
            name = packet.find(b"LuxPlayer", prefix + 1)
            return (0 <= prefix < name and (not suffix or packet.find(suffix) > name)
                    and (not absent or absent not in packet))

        self.wait(matches, what=f"[Rank] LuxPlayer{suffix!r} without {absent!r}")
        self.updates.clear()


def suffix(args):
    """Cover inherited, overridden, removed and hidden suffixes with the prefix still visible."""
    with Server(args.server, args.plugin, ops=["LuxAdmin"]) as server:
        admin = Client(server.port, "LuxAdmin").join()
        observer = Observer(server.port, "LuxOther").join()
        admin.run("lp creategroup ranked 10", "Created")
        admin.run('lp group ranked meta setprefix 10 "&b[Rank] "', "Set prefix")
        admin.run('lp group ranked meta setsuffix 10 "&a [Group]"', "Set suffix")
        admin.run(f"lp user {offline_uuid('LuxPlayer')} parent add ranked", "Added")
        player = Client(server.port, "LuxPlayer").join()
        observer.expect_name(b" [Group]")
        print("  ok inherited suffix follows the name on join")
        admin.run('lp user LuxPlayer meta setsuffix 20 "&6 [User]"', "Set suffix")
        observer.expect_name(b" [User]", b" [Group]")
        admin.run("lp user LuxPlayer meta removesuffix 20", "Removed suffix")
        observer.expect_name(b" [Group]", b" [User]")
        print("  ok removing a user override restores the group suffix")
        config = server.work / "plugins/luxperms/config.toml"
        config.parent.mkdir(exist_ok=True)
        for enabled in ("false", "true"):
            config.write_text(f"show_suffixes = {enabled}\n", "utf8")
            server.console("plugin reload luxperms")
            if enabled == "false":
                observer.expect_name(b"", b" [Group]")
                assert "[Group]" in " ".join(admin.run("lp user LuxPlayer info", "Suffix"))
            else:
                observer.expect_name(b" [Group]")
        print("  ok reload updates display independently of saved metadata and prefix")
        admin.run("lp group ranked meta removesuffix 10", "Removed suffix")
        observer.expect_name(b"", b" [Group]")
        print("  ok removing the last suffix clears it for an existing observer")
        for client in (player, observer, admin):
            client.close()
        for sign in ("(fault ", "Faulted", "crash-report", "failed in"):
            assert sign not in server.text(), sign
