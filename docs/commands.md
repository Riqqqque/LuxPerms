# Commands

`/lp` and `/luxperms` are the same. `<this>` is needed and `[this]` isn't. Put text with spaces in quotes. Commands in chat can be clicked to fill them in, and never run by themselves.

Each command has its own permission. `luxperms.*` gives them all, `luxperms.user.*` everything about users, and so on. Give these out carefully: someone who can change permissions can give themselves more.

## General

| Command | Permission | |
| --- | --- | --- |
| `/lp help` | | The commands you'll use most |
| `/lp info` | `luxperms.info` | Version, counts, and whether LuxPerms is deciding permissions |
| `/lp editor` | `luxperms.editor` | Open everything in your browser |
| `/lp applyedits [code]` | `luxperms.applyedits` | Apply what the editor gave you. Without a code, it offers a box to paste one in. |
| `/lp search <node>` | `luxperms.search` | Who has a permission set |
| `/lp verbose <player> on\|off` | `luxperms.verbose` | Log the online player's permission checks and allow, deny or default decisions for up to 60 seconds. Disconnecting stops the trace. |
| `/lp bulkupdate <users\|groups> <node> <true\|false\|unset> [confirm]` | `luxperms.bulkupdate` | Preview the number of matching holders. Append `confirm` to apply to the current matches. |
| `/lp log [page]` | `luxperms.log` | The last 200 changes |
| `/lp export <file>` | `luxperms.export` | Write everything to `plugins/luxperms/files/` |
| `/lp import <file>` | `luxperms.import` | Read a file from there, or an [export from LuckPerms](luckperms.md) |

Bulk updates change only existing, permanent assignments of that exact key without a world or game mode. Back up first. For example, `/lp bulkupdate groups homes.use false` counts the groups that would change. Click the suggested command to edit it, then send it to apply. If more than 100 users are indexed, use export and import for user changes. Anyone with bulk update access can change staff permissions.

## Users

A user is a name that has joined before, or a UUID. With a UUID you can set someone up before they first join.

| Command | Permission | |
| --- | --- | --- |
| `/lp user <name> info` | `luxperms.user.info` | Groups, prefix and UUID |
| `/lp user <name> promote <track>` | `luxperms.user.promote` | One step up a track |
| `/lp user <name> demote <track>` | `luxperms.user.demote` | One step down |
| `/lp user <name> clone <other>` | `luxperms.user.clone` | Copy everything to another user |
| `/lp user <name> clear` | `luxperms.user.clear` | Remove everything set for them |

## Groups

| Command | Permission |
| --- | --- |
| `/lp creategroup <name> [weight]` | `luxperms.creategroup` |
| `/lp deletegroup <name>` | `luxperms.deletegroup` |
| `/lp listgroups` | `luxperms.listgroups` |
| `/lp group <name> info` | `luxperms.group.info` |
| `/lp group <name> listmembers [page]` | `luxperms.group.listmembers` |
| `/lp group <name> setweight <number>` | `luxperms.group.setweight` |
| `/lp group <name> setdisplayname <name>` | `luxperms.group.setdisplayname` |
| `/lp group <name> rename <new name>` | `luxperms.group.rename` |
| `/lp group <name> clone <new name>` | `luxperms.group.clone` |

## Permissions, parents and meta

These work for both `/lp user <name>` and `/lp group <name>`. The permission is `luxperms.user.` or `luxperms.group.` followed by the words, such as `luxperms.group.permission.set`.

A time is a number and a unit: `s`, `m`, `h`, `d`, `w`, `mo` or `y`, as in `1d12h`. Any of them can end in `world=<name>`, such as `world=the_nether`.

| Command | |
| --- | --- |
| `permission info [page]` | What's set |
| `permission set <node> [true\|false]` | Give it, or deny it with `false` |
| `permission unset <node>` | Remove it |
| `permission settemp <node> <true\|false> <time>` | For a while |
| `permission unsettemp <node>` | Remove a temporary one |
| `permission check <node>` | The answer, and where it comes from |
| `permission clear` | Remove all of them |
| `parent info [page]` | Groups it inherits from |
| `parent add <group>` | Add one |
| `parent set <group>` | Replace them with one |
| `parent remove <group>` | Remove one |
| `parent addtemp <group> <time>` | For a while |
| `parent removetemp <group>` | Remove a temporary one |
| `parent clear` | Remove all of them |
| `meta info [page]` | Prefixes, suffixes and meta |
| `meta setprefix [priority] "<text>"` | Replace the prefix. Without a priority, a group's weight is used, or 100 for a user. |
| `meta addprefix <priority> "<text>"` | Add one. The highest priority shows. |
| `meta addtempprefix <priority> "<text>" <time>` | For a while |
| `meta removeprefix <priority> ["<text>"]` | Remove one |
| `meta set <key> <value>` | A value other plugins can read |
| `meta unset <key>` | Remove it |
| `meta clear` | Remove all of them |

Each `prefix` command has a `suffix` one.

## Tracks

| Command | Permission |
| --- | --- |
| `/lp createtrack <name>` | `luxperms.createtrack` |
| `/lp deletetrack <name>` | `luxperms.deletetrack` |
| `/lp listtracks` | `luxperms.listtracks` |
| `/lp track <name> info` | `luxperms.track.info` |
| `/lp track <name> append <group>` | `luxperms.track.append` |
| `/lp track <name> insert <group> <position>` | `luxperms.track.insert` |
| `/lp track <name> remove <group>` | `luxperms.track.remove` |
| `/lp track <name> clear` | `luxperms.track.clear` |

## Operators

Operators can use every command because of `luxperms.operator`, which the server gives to level 4 by default. A rule of your own still wins, so denying `luxperms.deletegroup` to a group holds for operators in it too.
