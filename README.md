<p align="center">
  <img src="site/banner.png" alt="LuxPerms, beside a golden key and a stone gate with light in its keyhole">
</p>

# LuxPerms

Permissions for [Calcite](https://github.com/ellipog/calcite) servers. Put players in groups, decide what each group may do, and change it in game or in your browser. If you've used LuckPerms, the commands will feel familiar.

**Minecraft Java 26.4.1** · **Calcite nightly 2026-12-21** · **Version 0.1.0** · **Players need nothing installed**

[Try the editor](https://riqqqque.github.io/LuxPerms/editor/#demo) · [Install](#install) · [Commands](docs/commands.md) · [Moving from LuckPerms](docs/luckperms.md) · [Contribute](CONTRIBUTING.md)

## What it does

- **Groups** inherit from each other by weight, and everyone is in `default`.
- **Tracks** promote and demote players with one command.
- **Prefixes** show in chat, the tab list and above players. Suffixes and other values are there for chat plugins to read.
- **Worlds and time**: limit any permission, group or prefix to one world, or let it run out.
- **Wildcards** such as `minecraft.command.*`, and shorthand such as `homes.{set,delete}`.
- **A web editor** that needs no account, no open port and no server of ours. Your permissions travel inside the link itself.
- **Import** from LuckPerms, with a list of anything that didn't fit.
- **Works with [Calcentials](docs/calcentials.md)**, down to renaming your old EssentialsX permissions.

## Install

1. Get `luxperms.calcite`. There's no release yet, so open the newest [Checks run](https://github.com/Riqqqque/LuxPerms/actions/workflows/checks.yml?query=branch%3Amain+is%3Asuccess), download **luxperms** at the bottom (GitHub asks you to sign in) and unzip it. You can also [build it](CONTRIBUTING.md#the-plugin). Put it in your server's `plugins/` folder.
2. Add this to `calcite.properties`. If the setting is already there, add `,luxperms` to it. It lets LuxPerms answer permission checks and run at full speed.

   ```properties
   trusted-plugins=luxperms
   ```

3. Restart the server and run `/lp info`. It should say `Deciding Permissions: ON`.

Operators can use every `/lp` command straight away. [More on installing](docs/install.md)

## Your first groups

```
/lp creategroup mod
/lp group mod permission set minecraft.command.kick
/lp group mod meta setprefix "&a[Mod] "
/lp user Alex parent add mod
```

Or run `/lp editor`, click the link, make your changes, press **Save** and paste the code back in game. Everything applies at once, without a restart.

If a player can or can't do something and you don't know why, ask:

```
/lp user Alex permission check minecraft.command.kick
```

## Guides

| | |
| --- | --- |
| [Installing](docs/install.md) | Trusting it, settings, backups and large servers |
| [Commands](docs/commands.md) | Every command, and the permission for each |
| [How permissions are decided](docs/permissions.md) | Inheritance, weights, wildcards, worlds and expiry |
| [Web editor](docs/editor.md) | Using it, what it sends, and hosting your own |
| [Moving from LuckPerms](docs/luckperms.md) | Importing, and what's different |
| [Using it with Calcentials](docs/calcentials.md) | Homes, kits, warps and chat |
| [Troubleshooting](docs/troubleshooting.md) | When something doesn't work |
| [For plugin developers](docs/api.md) | Checking permissions, and reading groups and prefixes |
| [Editor format](docs/format.md) | What the plugin and the editor exchange |

## Help and contributing

This is an early version, so back up your world before you try it. [Report a bug or suggest something](https://github.com/Riqqqque/LuxPerms/issues/new/choose), or read [CONTRIBUTING.md](CONTRIBUTING.md) to build and test it yourself. Small fixes and documentation are welcome too.

LuxPerms is written from scratch in [Calx](https://github.com/ellipog/calx) and has no code from LuckPerms. It isn't affiliated with LuckPerms or Calcite. [MIT license](LICENSE).
