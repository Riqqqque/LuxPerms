# Moving from LuckPerms

1. On the old server, run `/lp export luckperms`. LuckPerms writes `luckperms.json.gz` to its own folder.
2. Copy that file to `plugins/luxperms/files/` on the Calcite server.
3. Run `/lp import luckperms.json.gz`.

It tells you what came over, what it renamed and what it left out. The file is checked first, so a damaged one changes nothing. A server with 10,000 players took about a minute, and people can keep playing. Calcite sleeps while nobody is online, so stay connected until it's done.

LuxPerms can keep about 13,000 players who have settings of their own. An export with more is refused before anything changes. Players who are only in the default group don't count.

Groups and players already in LuxPerms keep what they have, and the import adds to it. Where both set the same permission, the file wins. Run `/lp export backup.txt` first if you might want to go back.

This needs a version newer than 0.1.0. On 0.1.0, use the editor.

## Looking it over first

1. Open the [editor](https://riqqqque.github.io/LuxPerms/editor/), press **Open File** and pick `luckperms.json.gz`. Your browser reads it, and it isn't sent anywhere.
2. Look over what it brought in. It lists anything it left out.
3. Press **Save**. For a large setup, download the file, put it in `plugins/luxperms/files/` and run `/lp import changes.txt`.

## What comes over

Groups, weights, display names, inheritance, tracks, prefixes, suffixes, meta, worlds and expiry times all come over. The worlds `world`, `world_nether` and `world_the_end` become `overworld`, `the_nether` and `the_end`.

Permission names belong to the plugins that check them. Bukkit names such as `bukkit.command.kick` do nothing on Calcite unless a plugin there uses the same ones. The import changes `essentials.` permissions to the names [Calcentials](calcentials.md) uses. Vanilla commands are `minecraft.command.<name>` on both.

## What's different

| LuckPerms | LuxPerms |
| --- | --- |
| Contexts such as `server` and `gamemode` | Only `world` |
| Regex permissions (`R=...`) | Not supported. Use wildcards and `{a,b}`. |
| `/lp verbose` | Not yet. `/lp user <name> permission check` explains one permission. |
| `/lp bulkupdate` | Not yet. Export, edit the file and import it. |
| Chat plugins show suffixes | The same. Calcite has no place for a suffix, so LuxPerms stores it for them to read. |
| Databases and syncing between servers | One server, saved with its world |
| The editor uploads to bytebin | Nothing is uploaded |

Miss something? [Say so](https://github.com/Riqqqque/LuxPerms/issues/new/choose).
