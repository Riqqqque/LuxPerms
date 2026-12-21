# Installing

You need the Calcite nightly of 2026-12-21 or later, on Minecraft Java 26.4.1. Players join with an ordinary client.

1. Stop the server and back up its folder.
2. Put `luxperms.calcite` in `plugins/`.
3. Add this to `plugins/capabilities.toml`, keeping what other plugins have there:

   ```toml
   [plugins.luxperms]
   grant = ["providers"]
   tick-budget-ms = 50
   ```

4. Start the server and run `/lp info`.

Calcite asks one plugin about permissions, and `providers` is the server owner's word that LuxPerms may be it. Without it the plugin loads, `/lp info` says `Deciding Permissions: OFF`, and the game's own rules apply. Only one permission plugin can do this at a time.

## Who can use it

Operators can run every `/lp` command. Give others only the commands they need, such as `luxperms.user.promote`. [Commands](commands.md) lists them all. The console can do everything.

Anything LuxPerms has no rule for keeps the server's own default, so vanilla commands still need operator level until you give them to a group.

## Settings

The server writes `plugins/luxperms/config.toml` when it first starts. Run `/calcite plugin reload luxperms` after changing it.

| Setting | Default | |
| --- | --- | --- |
| `editor_url` | The editor on GitHub Pages | Where `/lp editor` points |
| `show_prefixes` | `true` | Show prefixes in chat, the tab list and above players. Turn it off if another plugin does this. |
| `max_settings` | `1500` | The most settings all groups together may hold after an edit or import |

## Large servers

`tick-budget-ms` is the most time LuxPerms may take in one tick. Everyday work needs a fraction of a millisecond. Only large edits and imports take longer, and those are spread over many ticks.

Calcite's own default is 10. That's enough for a small setup, but on a slower processor a large edit can run past it. Calcite then stops the plugin, and the game's own rules apply until you restart. So keep the 50 unless you have a reason not to.

`max_settings` keeps groups to a size that fits. The tests cover 1,400 settings in one group, and 1,000 users. If you raise it, raise `tick-budget-ms` along with it. Wildcards usually help more than long lists do.

## Backups

Groups, tracks and users are saved with the world, along with the server's other plugin data. For a copy you can read, run `/lp export backup.txt`. It writes `plugins/luxperms/files/backup.txt`, and `/lp import backup.txt` puts it back.

An import replaces the settings of every group and user in the file. Groups and users that aren't in it stay as they are.

## Updating and removing

Replace `luxperms.calcite` and restart. To remove the plugin, delete the file and its entry in `capabilities.toml`. The game's own rules apply again.
