"""Build dist/luxperms.calcite, a portable WebAssembly plugin archive.

    python tools/build.py --calcite ../calcite --server ../calcite/calcite.exe

--calcite is a Git checkout of ellipog/calcite, read for the pinned plugin SDK. It's only needed the
first time. --server is a Calcite server, which packs the archive and checks its manifest.
"""
import argparse
import io
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
# The nightly of 2026-12-21. Update both together, and README.md with them.
CALCITE = "b612bf97b9a779b5c834c2de28c75682293bf533"
SDK_TREE = "541ec282c8d89f02bf4703d867819c2c30804a97"
MODULES = ("luxperms", "model", "editor", "chat", "store", "commands", "service")
TESTS = ("model_test", "editor_test")


def fetch_sdk(checkout):
    def git(*args):
        return subprocess.check_output(["git", "-C", str(checkout), *args])

    tree = git("rev-parse", CALCITE + ":plugins/sdk").decode().strip()
    if tree != SDK_TREE:
        raise SystemExit("The SDK in that checkout isn't the pinned one")
    with zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", tree))) as archive:
        archive.extractall(ROOT / "sdk")


def build(calx, server, format_only):
    source = ROOT / "src"

    def run(*args, cwd):
        subprocess.run([str(a) for a in args], cwd=cwd, check=True)

    if format_only:
        run(calx, "fmt", *(f"{m}.calx" for m in MODULES), cwd=source)
        run(calx, "fmt", *(f"{t}.calx" for t in TESTS), cwd=ROOT / "tests")
        return
    (ROOT / "build").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT / "build") as work:
        work = Path(work)
        shutil.copytree(ROOT / "sdk", work / "sdk")
        shutil.copytree(source, work / "src", ignore=shutil.ignore_patterns("*_test.calx"))
        src = work / "src"
        run(calx, "fmt", "--check", *(f"{m}.calx" for m in MODULES), cwd=src)
        run(calx, "check", "luxperms.calx", cwd=src)
        for test in TESTS:
            shutil.copyfile(ROOT / "tests" / f"{test}.calx", src / f"{test}.calx")
            run(calx, "run", f"{test}.calx", cwd=src)
        bundle = work / "luxperms"
        bundle.mkdir()
        shutil.copyfile(ROOT / "plugin.toml", bundle / "plugin.toml")
        run(calx, "build", "--release", "--target", "wasm32", "--safe-only", "luxperms.calx",
            "-o", bundle / "plugin.wasm", cwd=src)
        if not server:
            print("Built and tested. Pass --server to pack the archive.")
            return
        run(server, "--pack-plugin", "luxperms", cwd=work)
        archive = work / "luxperms.calcite"
        with zipfile.ZipFile(archive) as packed:
            if sorted(packed.namelist()) != ["plugin.toml", "plugin.wasm"]:
                raise SystemExit("Unexpected files in the archive")
        dist = ROOT / "dist"
        dist.mkdir(exist_ok=True)
        shutil.copyfile(archive, dist / archive.name)
        print(dist / archive.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--calcite", type=Path, help="Git checkout of ellipog/calcite")
    parser.add_argument("--server", type=Path, help="Calcite server executable")
    parser.add_argument("--calx", default=os.environ.get("CALX", "calx"), help="Calx compiler")
    parser.add_argument("--format", action="store_true", help="Format the sources and stop")
    args = parser.parse_args()
    if not (ROOT / "sdk" / "calcite.calx").exists():
        if not args.calcite:
            parser.error("--calcite is needed once, to fetch the plugin SDK")
        fetch_sdk(args.calcite.resolve())
    build(args.calx, args.server and args.server.resolve(), args.format)
