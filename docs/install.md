# Installing

You need Calcite with plugin API 1.81 or later (tested on `7a60eef115`), on Minecraft Java 26.4.1. Players join with an ordinary client.

Back up the server folder first, including the world and `plugins-data/`. Run only one permission provider. If you are upgrading an existing server, keep your old archive until you have checked the new setup.

1. As a level 4 operator, run `/plugin info luxperms` and check the available version. Use `/plugin install luxperms` to install it. In the console omit the slash.
2. Review the server's instructions about permissions. Restart the server.
3. Run `/lp info`. Check for `Deciding Permissions: ON`. If it says OFF, check the provider grant below and remove conflicts with other permission providers.

For a manual install, stop the server, download `luxperms.calcite` from the [Calcite Store](https://calcitemc.com/plugins/luxperms) or [build it](../CONTRIBUTING.md), and place the archive in `plugins/`. Start the server and perform the same check.

## Native or sandboxed

Use the sandboxed WebAssembly build unless you want native execution. A matching native library can run without a sandbox when you add `luxperms` to the comma-separated `trusted-plugins` list in `calcite.properties`. Only grant that trust to code you have reviewed.

If you use WebAssembly and `require-trusted-plugins=true`, add `luxperms` to `wasm-plugins` in `calcite.properties`. For sandboxed provider access, merge this grant into `plugins/capabilities.toml`. Preserve your other grants and restart after editing.

```toml
[plugins.luxperms]
grant = ["providers"]
```

In strict mode Calcite also requires `session_op` for a provider to grant vanilla commands. A denial still applies. Check your server policy before granting elevated capabilities.

After a stopped WebAssembly call Calcite can start a fresh instance with the saved records. Repeated faults can disable the plugin. To keep it running through repeated faults, set `fault-limit = 0` under the existing `[plugins.luxperms]` table in `plugins/capabilities.toml` and restart. This removes automatic shutdown for LuxPerms, so monitor the log and fix recurring faults.

## Who can use it

Level 4 operators can run every `/lp` command by default. Give others only the commands they need, such as `luxperms.user.promote`. [Commands](commands.md) lists them all. The console can do everything.

Anything LuxPerms has no rule for keeps the server's own default, so vanilla commands still need operator level until you give them to a group.

## Settings

The server writes `plugins/luxperms/config.toml` when it first starts. Run `/plugin reload luxperms` after changing it.

| Setting | Default | |
| --- | --- | --- |
| `editor_url` | The editor on GitHub Pages | Where `/lp editor` points |
| `show_suffixes` | `true` | Show suffixes in chat, in the tab list and above players |
| `regex_permissions` | `false` | Enable the [pattern syntax](permissions.md#patterns). Review existing `r=` keys first. |
| `show_prefixes` | `true` | Show prefixes in chat, the tab list and above players. Turn it off if another plugin does this. |
| `max_settings` | `1500` | The most settings all groups together may hold after an edit or import |

## Large servers

Calcite gives each plugin 10 ms of every tick, and keeps asking the permission plugin about each online player's commands so that their list stays right. It uses up to half of the plugin's time for that. LuxPerms does large edits and imports in small steps that fit in the rest.

Start with the default `tick-budget-ms` of 10. A higher budget lets the plugin spend more time in each tick. Check the log and measure your workload before increasing it.

`max_settings` keeps groups to a size that fits. Wildcards usually help more than long lists do.

## Backups

Groups, tracks and users are saved with the world, along with the server's other plugin data. For a copy you can read, run `/lp export backup.txt`. It writes `plugins/luxperms/files/backup.txt`, and `/lp import backup.txt` puts it back.

That import replaces the settings of every group and user in the file. Groups and users that aren't in it stay as they are.

## Updating and removing

Run `/plugin update luxperms` and follow Calcite's restart prompt. To uninstall while keeping your data, run `/plugin remove luxperms`, restart, and remove any LuxPerms entries from your trust and capability settings. Check access again because the game and other plugins will use their own defaults.
