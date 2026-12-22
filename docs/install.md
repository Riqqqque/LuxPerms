# Installing

You need the Calcite nightly of 2026-12-21 or later, on Minecraft Java 26.4.1. Players join with an ordinary client.

1. Stop the server and back up its folder.
2. Download `luxperms.calcite` from the [latest release](https://github.com/Riqqqque/LuxPerms/releases/latest) and put it in `plugins/`.
3. Add this to `calcite.properties`. If the setting is already there, add `,luxperms` to it.

   ```properties
   trusted-plugins=luxperms
   ```

4. Start the server and run `/lp info`.

Calcite asks one plugin about permissions, and this is the server owner's word that LuxPerms may be it. Without it the plugin loads, `/lp info` says `Deciding Permissions: OFF`, and the game's own rules apply. Only one permission plugin can do this at a time.

## Native or sandboxed

The file holds native builds for Windows and Linux on x64, and a WebAssembly build that Calcite runs in a sandbox. `trusted-plugins` picks the native one where it can, and native code runs without a sandbox, so only use a file from this project or one you built.

To keep the sandbox, leave `trusted-plugins` alone and put this in `plugins/capabilities.toml` instead:

```toml
[plugins.luxperms]
grant = ["providers"]
```

There's a catch. If the whole server freezes for 50 ms during a permission check, Calcite shuts a sandboxed plugin down until you restart it, and the game's own rules apply until then. A native one carries on. Busy or shared machines freeze like that now and then.

## Who can use it

Operators can run every `/lp` command. Give others only the commands they need, such as `luxperms.user.promote`. [Commands](commands.md) lists them all. The console can do everything.

Anything LuxPerms has no rule for keeps the server's own default, so vanilla commands still need operator level until you give them to a group.

## Settings

The server writes `plugins/luxperms/config.toml` when it first starts. Run `/calcite plugin reload luxperms` after changing it, or `/plugin reload luxperms` on newer Calcite builds.

| Setting | Default | |
| --- | --- | --- |
| `editor_url` | The editor on GitHub Pages | Where `/lp editor` points |
| `show_prefixes` | `true` | Show prefixes in chat, the tab list and above players. Turn it off if another plugin does this. |
| `max_settings` | `1500` | The most settings all groups together may hold after an edit or import |

## Large servers

Calcite gives each plugin 10 ms of every tick, and keeps asking the permission plugin about each online player's commands so that their list stays right. It uses up to half of the plugin's time for that. LuxPerms does large edits and imports in small steps that fit in the rest.

Leave `tick-budget-ms` for LuxPerms at its default. A higher one lets Calcite spend more of each tick on those questions, which makes the server slower.

`max_settings` keeps groups to a size that fits. Wildcards usually help more than long lists do.

## Backups

Groups, tracks and users are saved with the world, along with the server's other plugin data. For a copy you can read, run `/lp export backup.txt`. It writes `plugins/luxperms/files/backup.txt`, and `/lp import backup.txt` puts it back.

That import replaces the settings of every group and user in the file. Groups and users that aren't in it stay as they are.

## Updating and removing

Replace `luxperms.calcite` and restart. To remove the plugin, delete the file and take `luxperms` out of `trusted-plugins`. The game's own rules apply again.
