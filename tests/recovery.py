"""Run separately with --server and --accept-eula. Only the temporary Wasm fixture faults."""
import argparse
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile
import time
import zipfile

from client import Client
from server import ROOT, Server


def build_fixture(work, server):
    settings = runpy.run_path(str(ROOT / "tools/build.py"))
    shutil.copytree(settings["SDK"], work / "sdk")
    src = work / "src"
    shutil.copytree(ROOT / "src", src)
    commands = src / "commands.calx"
    text = commands.read_text("utf8")
    marker = "fn info(c: mut Call) ! Stop {"
    assert text.count(marker) == 1
    commands.write_text(text.replace(marker, marker + '\n    if c.word(1) == "fixture-fault" { panic("fixture fault") }'), "utf8")
    bundle = work / "luxperms"
    bundle.mkdir()
    shutil.copyfile(ROOT / "plugin.toml", bundle / "plugin.toml")
    shutil.copytree(ROOT / "assets", bundle / "assets")
    subprocess.run([os.environ.get("CALX", "calx"), "build", "--release", "--target", "wasm32",
                    "--safe-only", "luxperms.calx", "-o", bundle / "plugin.wasm"], cwd=src, check=True)
    subprocess.run([server, "--pack-plugin", "luxperms"], cwd=work, check=True)
    return work / "luxperms.calcite"


def fixture_server(host, plugin, calcentials, ready="LuxPerms "):
    grants = ["commands", "events", "persistence", "world_write", "console", "files", "messaging", "virtual", "moderation"]
    return Server(host, plugin, ready=ready, ops=["LuxAdmin"], others=[("calcentials", calcentials, grants, 'max_homes = 1\nfirst_join_kit = ""\n')])


def check_refused(host, plugin, calcentials):
    # A plugin requiring a future API never acquires the provider claim.
    future = plugin.with_name("future.calcite")
    with zipfile.ZipFile(plugin) as source, zipfile.ZipFile(future, "w") as out:
        for key in source.namelist():
            data = source.read(key)
            if key == "plugin.toml":
                data = data.replace(b'api_version = "1.81"', b'api_version = "99.0"')
            out.writestr(key, data)
    with fixture_server(host, future, calcentials, "Done (") as s:
        assert "Loaded plugin luxperms" not in s.text() and "luxperms" in s.text().lower(), s.text()[-1500:]
        p = Client(s.port, "LuxPlayer").join()
        p.settle(1)
        assert not p.can("lp")
        p.run("sethome one", "Home one set")
        p.close()
        print("  ok provider never loaded, ordinary defaults remain", flush=True)


def check_faults(host, plugin, limit, calcentials):
    server = fixture_server(host, plugin, calcentials)
    caps = server.work / "plugins/capabilities.toml"
    caps.write_text(caps.read_text("utf8").replace("[plugins.luxperms]", f"[plugins.luxperms]\nfault-limit = {limit}"), "utf8")
    with server as s:
        p = Client(s.port, "LuxPlayer").join()
        s.console("lp group default permission set luxperms.use", "Set")
        s.console("lp group default permission set luxperms.info", "Set")
        p.settle(1)
        p.run("lp info", "Deciding Permissions")
        p.run("sethome one", "Home one set")
        for attempt in range(5 if limit == 0 else 1):
            start = len(s.text())
            s.console("lp info fixture-fault")
            time.sleep(.6)
            log = s.text()[start:]
            assert "fixture fault" in log.lower() and "luxperms" in log.lower(), log[-1200:]
            if not limit:
                p.run("lp info", "Deciding Permissions")
                p.run("sethome two", "only have 1 home")
                p.wait(lambda: p.can("home"), seconds=5, what="home in the refreshed command tree")
        if limit:
            assert "disabled" in s.text()[start:].lower(), s.text()[-1400:]
            p.settle(.5)
            p.run("sethome two", "command.unknown.command")
            assert not any("Deciding Permissions" in line for line in p.run("lp info"))
        p.close()
        print("  ok fault limit", limit, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--calcentials", type=Path, required=True)
    parser.add_argument("--server", type=Path, required=True)
    parser.add_argument("--accept-eula", action="store_true", required=True)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=ROOT / "build") as folder:
        host = args.server.resolve()
        fixture = build_fixture(Path(folder), host)
        check_faults(host, fixture, 0, args.calcentials)
        check_faults(host, fixture, 1, args.calcentials)
        check_refused(host, fixture, args.calcentials)
    print("PASS")
