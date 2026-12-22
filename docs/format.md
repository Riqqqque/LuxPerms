# Editor format

The plugin and the web editor exchange plain text. You only need this to write a tool of your own.

A **code** is the text compressed with zlib (RFC 1950), then base64url without padding. Links are the editor's address, `#`, and a code. Files hold the text itself, or a code.

Lines end in a line feed, and fields are separated by tabs. Names, keys and values can't contain either.

## Settings

A setting has six fields:

| Field | |
| --- | --- |
| kind | `permission`, `parent`, `prefix`, `suffix` or `meta` |
| key | The permission, group or meta key. Empty for a prefix or suffix. |
| value | `true` or `false` for a permission, `true` for a parent, otherwise the text |
| weight | The priority of a prefix or suffix, otherwise `0` |
| world | Such as `the_nether`, or empty for all |
| expiry | Seconds since 1970, or `0` for never |

A permission for every world that doesn't expire has a short form: `+key` for `true` and `-key` for `false`.

Two settings are the same one, so the later replaces the earlier, if their kind, key and world match and both or neither expire. Prefixes and suffixes must also match in weight and text.

## Session

What `/lp editor` gives you.

```
luxperms-session	1
server	<revision>	<plugin version>
group	<name>	<weight>	<display name>
+minecraft.command.kick
node	parent	default	true	0		0
track	<name>	<group>,<group>
user	<uuid>	<name>
node	parent	mod	true	0		0
```

Settings belong to the group or user above them.

## Changes

What the editor gives back, and what `/lp export` writes. Lines apply in order. In a code of up to 40 lines, one bad line stops all of it.

```
luxperms-changes	1
```

| Line | |
| --- | --- |
| `create <group>` | Make a group |
| `update <group> <weight> <display name>` | Set both |
| `delete <group>` | Delete it, and every parent and track entry that names it |
| `group <name>` or `user <uuid> <name>` | The lines below are for this one |
| `clear` | Remove all of its settings |
| `add <six fields>`, `+key`, `-key` | Set |
| `offer <six fields>` | Set, unless the group or user already has a value for it |
| `remove <six fields>` | Remove |
| `track <name> <group>,<group>` | Make or replace a track |
| `untrack <name>` | Delete a track |

## Limits

| | |
| --- | --- |
| A command in chat | 256 characters |
| The Paste Changes box | 32,000 characters |
| A code, once unpacked | 100,000 bytes |
| A plain text file | 900,000 bytes |
