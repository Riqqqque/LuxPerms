"""Starts a disposable, offline, loopback-only Calcite server with LuxPerms installed."""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time

from client import offline_uuid

ROOT = Path(__file__).resolve().parents[1]
WASM = os.environ.get("LUX_WASM") == "1"
PROPERTIES = """server-ip=127.0.0.1
server-port={port}
online-mode=false
allow-flight=true
enforce-secure-profile=false
level-type=minecraft\\:flat
generate-structures=false
difficulty=peaceful
spawn-protection=0
max-players=20
view-distance=3
simulation-distance=3
network-compression-threshold=-1
command-spam-threshold-seconds=100000
motd=LuxPerms tests
"""


class Server:
    def __init__(self, host, plugin, ops=(), granted=True, folder=None, others=()):
        """`others` has more plugins to install, each an ID, an archive, its grants and its config.
        `granted` is None for a server whose owner set nothing, and False for one that asks for grants
        and got none."""
        budget = os.environ.get("LUX_BUDGET_MS", "10")
        self.host = Path(host).resolve()
        if folder:
            self.work = folder
        else:
            (ROOT / "build").mkdir(exist_ok=True)
            self.work = Path(tempfile.mkdtemp(prefix="live-", dir=ROOT / "build"))
            plugins = self.work / "plugins"
            plugins.mkdir()
            shutil.copyfile(plugin, plugins / "luxperms.calcite")
            if granted:
                # LUX_WASM=1 tests the sandboxed build, which needs the grant spelled out.
                grant = 'grant = ["providers"]\n' if WASM else ""
                (plugins / "capabilities.toml").write_text(f"[plugins.luxperms]\n{grant}tick-budget-ms = {budget}\n", "utf8")
            for name, archive, grants, config in others:
                shutil.copyfile(archive, plugins / f"{name}.calcite")
                with (plugins / "capabilities.toml").open("a", encoding="utf8") as f:
                    f.write(f"[plugins.{name}]\ngrant = {json.dumps(grants)}\n")
                (plugins / name).mkdir()
                (plugins / name / "config.toml").write_text(config, "utf8")
            (self.work / "eula.txt").write_text("eula=true\n", "utf8")
            (self.work / "calcite.properties").write_text("auto-update=off\nchunk-workers=1\nheartbeat=false\n"
                                                         + ("trusted-plugins=luxperms\n" if granted and not WASM else "")
                                                         + ("require-trusted-plugins=true\nwasm-plugins=luxperms\n" if granted is False else ""), "utf8")
            (self.work / "ops.json").write_text(json.dumps([
                {"uuid": str(offline_uuid(n)), "name": n, "level": 4, "bypassesPlayerLimit": False} for n in ops]), "utf8")
            with socket.socket() as s:
                s.bind(("127.0.0.1", 0))
                port = s.getsockname()[1]
            (self.work / "server.properties").write_text(PROPERTIES.format(port=port), "utf8")
        lines = (self.work / "server.properties").read_text("utf8").splitlines()
        self.port = int(next(l for l in lines if l.startswith("server-port=")).split("=")[1])

    def __enter__(self):
        self.path = self.work / "console.log"
        self.log = self.path.open("wb")
        flags = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0) | getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self.process = subprocess.Popen([str(self.host)], cwd=self.work, stdin=subprocess.PIPE, stdout=self.log,
                                        stderr=subprocess.STDOUT, creationflags=flags)
        self.expect("LuxPerms ", 60)
        # The server refuses the first plugin command it's given if nothing ran before it.
        self.console("list", "players online")
        return self

    def text(self):
        return self.path.read_text("utf8", errors="replace")

    def expect(self, what, seconds=10, after=0):
        end = time.monotonic() + seconds
        while what not in self.text()[after:]:
            if "Plugin luxperms ran out" in self.text() or "Plugin luxperms panicked" in self.text():
                raise AssertionError("the plugin faulted:\n" + "\n".join(line for line in self.text().splitlines() if "luxperms" in line)[:1500])
            if self.process.poll() is not None or time.monotonic() > end:
                raise AssertionError(f"no {what!r} in the console:\n{self.text()[-3000:]}")
            time.sleep(.05)
        return self.text()[after:]

    def console(self, command, expect=None):
        start = len(self.text())
        self.process.stdin.write((command + "\n").encode())
        self.process.stdin.flush()
        return self.expect(expect, after=start) if expect else None

    def __exit__(self, *_):
        if self.process.poll() is None:
            self.console("stop")
            try:
                self.process.wait(40)
            except subprocess.TimeoutExpired:
                self.process.kill()
        self.log.close()
