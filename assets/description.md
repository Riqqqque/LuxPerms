Put players in groups, decide what each group may do, and change it in game or in your browser. If you've used LuckPerms, the commands will feel familiar.

## What it does

- **Groups** inherit from each other by weight, and everyone is in `default`.
- **Tracks** promote and demote players with one command.
- **Prefixes** show in chat, the tab list and above players.
- **Worlds and time**: limit any permission, group or prefix to one world, or let it run out.
- **Wildcards** such as `minecraft.command.*`, and shorthand such as `homes.{set,delete}`.
- **A web editor** that needs no account and no open port. Your permissions travel inside the link itself, so keep that link private.
- **Import** from LuckPerms, with a list of anything that didn't fit.
- **Works with Calcentials**, down to renaming your old EssentialsX permissions.

## Set it up

1. Put `luxperms.calcite` in your server's `plugins/` folder.
2. Add `trusted-plugins=luxperms` to `calcite.properties`. If the setting is already there, add `,luxperms` to it. This runs the native build, which has no sandbox and copes better with a busy server.
3. Restart the server and run `/lp info`. It should say `Deciding Permissions: ON`.

Operators can use every `/lp` command straight away. For your first group:

```
/lp creategroup mod
/lp group mod permission set minecraft.command.kick
/lp group mod meta setprefix "&a[Mod] "
/lp user Alex parent add mod
```

## Good to know

- This is an early version, so back up your world first.
- Run only one permission plugin at a time.
- If LuxPerms fails five times within a minute, Calcite turns it off until you restart. Permissions then use their defaults, so your denials don't apply.
- LuckPerms' regex permissions and server contexts aren't supported. The importer lists what it leaves out.

The [guides on GitHub](https://github.com/Riqqqque/LuxPerms#guides) cover every command, how permissions are decided, and moving from LuckPerms.

LuxPerms isn't affiliated with LuckPerms or Calcite.
