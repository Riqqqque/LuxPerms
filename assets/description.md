Give a rank to several players, change its permissions once, and everyone in that group gets the update. LuxPerms also supports inheritance, promotion tracks, temporary ranks, prefixes, suffixes and rules limited to a world or game mode.

**Requires Calcite plugin API 1.81 or later for Minecraft Java 26.4.1.** Players need no mods. Back up the world and plugin data first. Run only one permission provider.

## Install

Run `/plugin install luxperms` as a level 4 operator. Restart Calcite, then run `/lp info`. Check for `Deciding Permissions: ON` before assigning ranks. See the [installation guide](https://github.com/Riqqqque/LuxPerms/blob/main/docs/install.md) for manual setup, sandbox permissions and backups.

## Give two players a rank

Replace Alex and Sam with players who have joined your server. These commands let both use the time command, including changing the time.

```
/lp creategroup builder 10
/lp group builder meta setprefix "&a[Builder] "
/lp group builder permission set minecraft.command.time true
/lp user Alex parent add builder
/lp user Sam parent add builder
/lp user Alex permission check minecraft.command.time
```

Remove one member with `/lp user Sam parent remove builder`. Remove the group's permission with `/lp group builder permission unset minecraft.command.time`.

## Browse plugin permissions

Run `/lp editor` and open the private link. Choose a group or player, click **Browse permissions**, filter by plugin and select **Allow selected** or **Deny selected**. Choose **Save changes** and follow the instructions in game. Keep the link private because it contains your groups and player data.

[Try the demo](https://riqqqque.github.io/LuxPerms/editor/#demo) or open the [editor guide](https://github.com/Riqqqque/LuxPerms/blob/main/docs/editor.md).

## Guides

- [Ranks, inheritance and temporary access](https://github.com/Riqqqque/LuxPerms/blob/main/docs/ranks.md)
- [Commands and required permissions](https://github.com/Riqqqque/LuxPerms/blob/main/docs/commands.md)
- [How allow and deny rules interact](https://github.com/Riqqqque/LuxPerms/blob/main/docs/permissions.md)
- [Importing from LuckPerms](https://github.com/Riqqqque/LuxPerms/blob/main/docs/luckperms.md)
- [Calcentials homes, kits and warps](https://github.com/Riqqqque/LuxPerms/blob/main/docs/calcentials.md)
- [Troubleshooting](https://github.com/Riqqqque/LuxPerms/blob/main/docs/troubleshooting.md) and [issue reports](https://github.com/Riqqqque/LuxPerms/issues)

LuxPerms is independent of Calcite and LuckPerms.
