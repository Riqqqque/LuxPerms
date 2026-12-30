"""Compare permission polling on the same Calcite host, e.g. with LUX_WASM=1.

python tests/polling.py --server calcite.exe --accept-eula new.calcite old.calcite old.calcite new.calcite

Each package runs on its own fresh loopback world. Compare both elapsed time and
call count because Calcite polls more command paths when checks are cheaper.
"""
import argparse
from pathlib import Path

from live import ADMIN, Client, Server, healthy


def profile(server, admin):
    start = len(server.text())
    server.console("profile plugins", "by handler")
    server.console("mspt xray", "tick_10s_avg_ms")
    admin.settle(.6)
    for line in server.text()[start:].splitlines():
        if "permissions.check" in line or "luxperms " in line or "tick_10s_avg_ms" in line:
            print(line)


def measure(host, archive):
    with Server(host, archive, ops=[ADMIN]) as server:
        print(archive, server.work.name, flush=True)
        admin = Client(server.port, ADMIN).join()
        admin.settle(.6)
        profile(server, admin)
        lines = ["luxperms-changes\t1", "group\tdefault"]
        lines += [f"add\tpermission\tplugin{i % 10}.feature{i}.use\ttrue\t0\t\t0" for i in range(150)]
        folder = server.work / "plugins/luxperms/files"
        folder.mkdir(exist_ok=True, parents=True)
        (folder / "many.txt").write_text("\n".join(lines), "utf8")
        server.console("lp import many.txt", "150 to groups")
        admin.settle(2)
        players = []
        for i in range(4):
            player = Client(server.port, f"User{i}").join()
            players.append(player)
            player.settle(.4)
        for _ in range(8):
            admin.run("lp info", "Users:")
        profile(server, admin)
        for player in players + [admin]:
            player.close()
        healthy(server)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--server", type=Path, required=True)
    parser.add_argument("--accept-eula", action="store_true", required=True)
    parser.add_argument("archives", nargs="+", type=Path)
    args = parser.parse_args()
    for archive in args.archives:
        measure(args.server, archive)
