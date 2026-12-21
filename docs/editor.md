# Web editor

[Try it with example data](https://riqqqque.github.io/LuxPerms/editor/#demo)

1. Run `/lp editor` and click the link.
2. Change what you like. **Undo** works for all of it.
3. Press **Save**, then **Copy**.
4. Back in game, run the command it gave you, or click **Paste Changes**, paste the code and press **Apply**.

A larger setup doesn't fit in a link. `/lp editor` then gives you **Copy Session**, and you paste it on the page yourself. One larger still doesn't fit in chat at all: run `/lp export everything.txt`, open that file in the editor with **Open File**, and bring the result back with `/lp import`.

The editor shows up to 100 users. The rest aren't touched when you apply changes.

## What if someone changes something meanwhile?

The code holds only what you changed, so it doesn't undo other people's work. If you both changed the same setting, yours wins, because it came last.

## Where your data goes

Nowhere. The page is a static file that runs in your browser and makes no requests. Your permissions are in the part of the link after the `#`, which browsers don't send to the website.

The link does hold your groups, and the names and UUIDs of players with settings. Anyone you give it to can read them. They can't change your server with it, since applying changes takes `luxperms.applyedits`. Your browser's history may keep the link, though the page takes the data out of its address once it's loaded.

## Hosting your own

Put the `site` folder on any web server that uses HTTPS, and set `editor_url` in the config to its `editor/` page. There's nothing to build or run.
