# Web editor

[Try it with example data](https://riqqqque.github.io/LuxPerms/editor/#demo)

1. Run `/lp editor` and click the link.
2. Change what you like. **Undo** works for all of it.
3. Press **Save changes**, then **Copy**.
4. Back in game, run the command it gave you, or click **Paste Changes**, paste the code and press **Apply**.

A larger setup doesn't fit in a link. `/lp editor` then gives you **Copy Session**, and you paste it on the page yourself. One larger still doesn't fit in chat at all: run `/lp export everything.txt`, open that file in the editor with **Import file**, and bring the result back with `/lp import`.

The editor shows up to 100 users. The rest aren't touched when you apply changes.

## Browse permissions

Choose a group or player and select **Browse permissions**. Search by name or filter by the plugin that registered a permission. Select one or more entries and choose **Allow selected** or **Deny selected**. This replaces permanent global values for these names. You can still set a world, game mode or expiry on each row. **Undo** reverses the batch.

On Calcite API 1.81 or later, a fresh session lists registered permissions even before anyone uses them. The plugin ID comes from the registry and can differ from the permission's first word. **Default** is the plugin's declared fallback. A player's actual access can differ. **Namespaces** describe defaults for descendants and are shown separately for reference. Open a new session after reloading plugins. A warning appears if only part of the registry fits.

**Seen on server** lists names other plugins have checked since startup, including denied requests. These names can include dynamic values like kit or warp names. Plugins can check names they haven't registered. Try the relevant command and open a fresh session, or use **Paste a plugin’s permission list** to add suggestions for this session. Paste plain names without wildcards or values. You can always type a permission directly.

**In use** comes from existing rules. **Reference** entries are examples and do not indicate which plugins are installed. Selecting a suggestion changes nothing on the server until an administrator applies the edits.

## What if someone changes something meanwhile?

The code holds only what you changed, so it doesn't undo other people's work. If you both changed the same setting, yours wins, because it came last.

## Where your data goes

Nowhere. The page is a static file that runs in your browser and makes no requests. Your permissions are in the part of the link after the `#`, which browsers don't send to the website.

The link does hold your groups, and the names and UUIDs of players with settings. Anyone you give it to can read them. They can't change your server with it, since applying changes takes `luxperms.applyedits`. Your browser's history may keep the link, though the page takes the data out of its address once it's loaded.

## Hosting your own

Put the `site` folder on any web server that uses HTTPS, and set `editor_url` in the config to its `editor/` page. There's nothing to build or run.
