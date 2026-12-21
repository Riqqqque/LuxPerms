# Installing

You need the Calcite nightly of 2026-12-21 or later, on Minecraft Java 26.4.1. Players join with an ordinary client.

1. Stop the server and back up its folder.
2. Put `luxperms.calcite` in `plugins/`.
3. Add this to `plugins/capabilities.toml`, keeping what other plugins have there:

   ```toml
   [plugins.luxperms]
   grant = ["providers"]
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

Calcite gives each plugin 10 ms of every tick. That's enough for groups with 1,500 settings in total. The tests import 1,000 users and a group with 500 permissions. If your groups need more than `max_settings`, raise the plugin's share along with it:

```toml
[plugins.luxperms]
grant = ["providers"]
tick-budget-ms = 20
```

Wildcards usually help more than long lists do.

## Backups

Groups, tracks and users are saved with the world, along with the server's other plugin data. For a copy you can read, run `/lp export backup.txt`. It writes `plugins/luxperms/files/backup.txt`, and `/lp import backup.txt` puts it back.

An import replaces the settings of every group and user in the file. Groups and users that aren't in it stay as they are.

## Updating and removing

Replace `luxperms.calcite` and restart. To remove the plugin, delete the file and its entry in `capabilities.toml`. The game's own rules apply again.
