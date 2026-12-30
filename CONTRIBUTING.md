# Contributing

Bug reports, ideas, fixes and documentation are all welcome. For anything large, [open an issue](https://github.com/Riqqqque/LuxPerms/issues/new/choose) first, so nobody does work twice.

## Where things are

| | |
| --- | --- |
| `src/model.calx` | The rules: inheritance, wildcards, tracks. No server needed. |
| `src/editor.calx` | The editor's format, and applying changes |
| `src/store.calx` | Saved data, config, and working out what a player has |
| `src/commands.calx` | `/lp` |
| `src/chat.calx` | Messages and prefixes |
| `src/service.calx` | What other plugins can ask |
| `src/luxperms.calx` | Events and startup |
| `site/` | The website and web editor: plain HTML, CSS and JavaScript, with nothing to build |
| `tests/` | See below |

## The website

```
python -m http.server --directory site
node tests/site_test.mjs
```

Then open <http://localhost:8000/editor/#demo>. Pushing to `main` publishes it.

## The plugin

You need:

- Python 3.11 or later, and Node 20 or later
- [Calx](https://github.com/ellipog/calx/releases/tag/v0.1.0-nightly.202612252353) 0.1.0-nightly.202612252353, with Clang and `wasm-ld` (LLVM) on your path
- A checkout of [Calcite](https://github.com/ellipog/calcite), for its plugin SDK
- The [Calcite API 1.81 build](https://github.com/ellipog/calcite/tree/7a60eef115d2131e6db4aaecd99d0d08d30171bd), to pack the plugin and test it

```
python tools/build.py --calcite ../calcite --server path/to/calcite
```

It checks formatting, runs the unit tests and writes `dist/luxperms.calcite`, with a native build for your system and a WebAssembly one. `--calcite` is only needed the first time. `python tools/build.py --format` formats the code.

## Live tests

```
python tests/live.py --server path/to/calcite --accept-eula
```

Each suite starts a throwaway server under `build/`, on your computer only, and joins it with small test clients. `--accept-eula` means you agree to the [Minecraft EULA](https://aka.ms/MinecraftEULA) for those servers. Name suites to run only some: `permissions`, `management`, `staff`, `suffix`, `saved`, `editor`, `ungranted`, `load`, `luckperms` and `calcentials`. The last one needs `--calcentials` and a [Calcentials release](https://github.com/TrygveDev/calcentials/releases). Set `LUX_WASM=1` to test the WebAssembly build.

After building, run `python tests/recovery.py --server path/to/calcite --calcentials path/to/calcentials.calcite --accept-eula` to check WebAssembly recovery. It builds a separate temporary plugin that fails on a test command. The distributed plugin never includes that command.

## Things to know

- All of the plugin's work in one tick shares 10 ms, and the server's own permission checks use up to half of that. Going over is a fault, and five in a minute disable the plugin. Avoid reading every user, or saving groups more than once, in one call. The `load` and `editor` suites catch most of this. Set `LUX_BUDGET_MS=5` to see how a slower processor would do.
- The server doesn't let the plugin that answers permission checks ask one, so `/lp` looks up its own rules.
- `site/editor/format.js` and `src/editor.calx` must agree. If you change the format, change both, and [docs/format.md](docs/format.md).
- In messages, labels are aqua, values and commands green, and errors red. Commands in chat fill in the player's chat box and never run by themselves.

## Artwork

Set `CALCITE_SITE` to Calcite's `site` directory with its Bun dependencies installed. Run `bun --no-install art/draw.ts` from this repository to rebuild the Store icon, cover, preview and matching website graphics. Check the icon at navigation and favicon sizes in `art/store-preview.png`.

## Pull requests

Keep each to one change, with a test if it changes behavior. Say what you ran. Don't include worlds, logs, player names or UUIDs.
