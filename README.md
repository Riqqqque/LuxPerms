<p align="center">
  <img src="site/banner.png" alt="LuxPerms. A golden key floats above a torchlit castle gate.">
</p>

# LuxPerms

Permissions for [Calcite](https://github.com/ellipog/calcite) servers. Put players in groups, decide what each group may do, and change it in game or in your browser. If you've used LuckPerms, the commands will feel familiar.

**Minecraft Java 26.4.1** · **Calcite API 1.81 (7a60eef115)** · **LuxPerms 0.2.1** · **Players need nothing installed**

[Try the editor](https://riqqqque.github.io/LuxPerms/editor/#demo) · [Install](#install) · [Commands](docs/commands.md) · [Moving from LuckPerms](docs/luckperms.md) · [Contribute](CONTRIBUTING.md)

## What it does

- **Groups** let players share permissions. Choose which groups inherit from others and use weights to resolve conflicts.
- **Tracks** promote and demote players with one command.
- **Prefixes and suffixes** show in chat, in the tab list and above players.
- **Contexts and expiry** let you limit permissions by world, game mode or time.
- **Wildcards** such as `minecraft.command.*`, and shorthand such as `homes.{set,delete}`.
- **A web editor** that needs no account, no open port and no server of ours. Browse permissions registered or checked by other plugins, then allow or deny several at once. Your settings travel inside the private link.
- **Import** from LuckPerms, with a list of anything that didn't fit.
- **Works with [Calcentials](docs/calcentials.md)**, down to renaming your old EssentialsX permissions.

## Install

1. Back up your world and plugin data. Use a Calcite build with plugin API 1.81 or later and only one permission provider.
2. As a level 4 operator, run `/plugin install luxperms` from the [Calcite Store](https://calcitemc.com/plugins/luxperms). Restart the server.
3. Run `/lp info` and confirm `Deciding Permissions: ON`. If it says OFF, check [installation and provider grants](docs/install.md#native-or-sandboxed) before assigning ranks.

## Your first groups

Replace Alex with a player who has joined. This example lets moderators kick players. See [Ranks and groups](docs/ranks.md) to add more members, set exceptions and promote players.

```
/lp creategroup mod
/lp group mod permission set minecraft.command.kick
/lp group mod meta setprefix "&a[Mod] "
/lp user Alex parent add mod
```

Or run `/lp editor`, click the link, make your changes, press **Save changes** and paste the code back in game. Everything applies at once, without a restart.

If a player can or can't do something and you don't know why, ask:

```
/lp user Alex permission check minecraft.command.kick
```

## Guides

| | |
| --- | --- |
| [Installing](docs/install.md) | Trusting it, settings, backups and large servers |
| [Ranks and groups](docs/ranks.md) | A worked example with two players, temporary access and promotions |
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
