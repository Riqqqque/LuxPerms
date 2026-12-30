"""Build dist/luxperms.calcite: a native library for this system and a portable WebAssembly build.

    python tools/build.py --calcite ../calcite --server ../calcite/calcite.exe

--calcite is a Git checkout of ellipog/calcite, read for the pinned plugin SDK. It's only needed the
first time. --server is a Calcite server, which packs the archive and checks its manifest.
--native-dir adds libraries built on other systems with --native-only.
"""
import argparse
import gzip
import io
import os
import platform
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile
import zlib

ROOT = Path(__file__).resolve().parents[1]
# Calcite API 1.81. Update both together, and README.md with them.
CALCITE = "7a60eef115d2131e6db4aaecd99d0d08d30171bd"
SDK_TREE = "01a1c8995d6b8c2329ed69d28ba80908dab2993e"
SDK = ROOT / "sdk" / SDK_TREE
MODULES = ("luxperms", "model", "editor", "luckperms", "chat", "lookup", "store", "commands", "service")
TESTS = ("model_test", "editor_test", "luckperms_test")


def fetch_sdk(checkout):
    def git(*args):
        return subprocess.check_output(["git", "-C", str(checkout), *args])

    tree = git("rev-parse", CALCITE + ":plugins/sdk").decode().strip()
    if tree != SDK_TREE:
        raise SystemExit("The SDK in that checkout isn't the pinned one")
    with zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", tree))) as archive:
        archive.extractall(SDK)


def fixed_gzip(data):
    """Gzip in the one kind of block Python's gzip never picks by itself for a file this long."""
    packer = zlib.compressobj(9, zlib.DEFLATED, 31, 8, zlib.Z_FIXED)
    return packer.compress(data) + packer.flush()


def library():
    """What Calcite calls a native library for this system."""
    system, ending = {"Windows": ("windows", "dll"), "Linux": ("linux", "so"), "Darwin": ("macos", "dylib")}[platform.system()]
    return f"{system}-{'arm64' if platform.machine().lower() in ('arm64', 'aarch64') else 'x64'}.{ending}"


def neutral_paths(binary):
    """Hide the build machine's folders in compiler source locations.

    Keep every string the same length so no code or data offset moves.
    """
    def clean(match):
        path = match.group()
        tail = re.search(rb"/(?:sdk|src|std|runtime|expand/[0-9a-f]{32})/.*", path)
        tail = tail.group() if tail else path[path.rindex(b"/"):]
        tail = re.sub(rb"^/expand/[0-9a-f]{32}/", b"/generated/", tail)
        return b"build" + b"/" * (len(path) - len(tail) - 5) + tail

    data = binary.read_bytes()
    fixed = re.sub(rb"(?:[A-Za-z]:|(?<![ -~]))/[ -~]*\.calx(?::\d+)*(?=\0)", clean, data)
    if len(fixed) != len(data):
        raise RuntimeError("Source path cleanup changed the binary layout")
    for private in (Path.home(), ROOT):
        for text in {str(private), private.as_posix()}:
            if any(text.lower().encode(code) in fixed.lower() for code in ("utf8", "utf-16-le")):
                raise RuntimeError(f"{binary.name} still contains a local path")
    binary.write_bytes(fixed)


def build(calx, server, format_only, native_only, native_dir):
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
        shutil.copytree(SDK, work / "sdk")
        shutil.copytree(source, work / "src", ignore=shutil.ignore_patterns("*_test.calx"))
        src = work / "src"
        run(calx, "fmt", "--check", *(f"{m}.calx" for m in MODULES), cwd=src)
        run(calx, "check", "luxperms.calx", cwd=src)
        export = (ROOT / "tests/luckperms.json").read_bytes()
        # What it unpacks to has to need more than one block, and more than the 32 KiB it can refer back to.
        filler = "".join(f"{n * 7919 % 100003:x}" for n in range(40000))
        long = export.replace(b'{"metadata":{', b'{"metadata":{"filler":"' + filler.encode() + b'",', 1)
        for name, data in (("export.json", export), ("export.gz", gzip.compress(export, 9)), ("stored.gz", gzip.compress(export, 0)),
                           ("long.gz", gzip.compress(long, 6)), ("fixed.gz", fixed_gzip(export))):
            (src / name).write_bytes(data)
        shutil.copyfile(ROOT / "tests/luckperms.txt", src / "export.txt")
        for test in TESTS:
            shutil.copyfile(ROOT / "tests" / f"{test}.calx", src / f"{test}.calx")
            run(calx, "run", f"{test}.calx", cwd=src)
        bundle = work / "luxperms"
        (bundle / "native").mkdir(parents=True)
        out = src / library()
        cpu = ["--cpu", "x86-64-v2"] if "x64" in out.name else []
        run(calx, "build", "--release", "--plugin", "--plugin-interrupt", "--safe-only", *cpu, "luxperms.calx", "-o", out, cwd=src)
        neutral_paths(out)
        dist = ROOT / "dist"
        dist.mkdir(exist_ok=True)
        if native_only:
            shutil.copyfile(out, dist / out.name)
            print(dist / out.name)
            return
        for lib in sorted(native_dir.iterdir()) if native_dir else ():
            shutil.copyfile(lib, bundle / "native" / lib.name)
        shutil.copyfile(out, bundle / "native" / out.name)
        shutil.copyfile(ROOT / "plugin.toml", bundle / "plugin.toml")
        shutil.copytree(ROOT / "assets", bundle / "assets")
        run(calx, "build", "--release", "--target", "wasm32", "--safe-only", "luxperms.calx",
            "-o", bundle / "plugin.wasm", cwd=src)
        neutral_paths(bundle / "plugin.wasm")
        if not server:
            print("Built and tested. Pass --server to pack the archive.")
            return
        run(server, "--pack-plugin", "luxperms", cwd=work)
        archive = work / "luxperms.calcite"
        with zipfile.ZipFile(archive) as packed:
            if sorted(packed.namelist()) != sorted(["plugin.toml", "plugin.wasm", "assets/description.md", *(f"native/{f.name}" for f in (bundle / "native").iterdir())]):
                raise SystemExit("Unexpected files in the archive")
        shutil.copyfile(archive, dist / archive.name)
        print(dist / archive.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--calcite", type=Path, help="Git checkout of ellipog/calcite")
    parser.add_argument("--server", type=Path, help="Calcite server executable")
    parser.add_argument("--calx", default=os.environ.get("CALX", "calx"), help="Calx compiler")
    parser.add_argument("--native-only", action="store_true", help="Only write this system's library to dist/")
    parser.add_argument("--native-dir", type=Path, help="Folder of libraries built on other systems")
    parser.add_argument("--format", action="store_true", help="Format the sources and stop")
    args = parser.parse_args()
    if not (SDK / "calcite.calx").exists():
        if not args.calcite:
            parser.error("--calcite is needed once, to fetch the plugin SDK")
        fetch_sdk(args.calcite.resolve())
    build(args.calx, args.server and args.server.resolve(), args.format, args.native_only, args.native_dir and args.native_dir.resolve())
