# Troubleshooting

**`/lp info` says `Deciding Permissions: OFF`.** Add the line from [Installing](install.md) and restart. If it's there, another plugin is already answering permission checks.

**A player can't do something they should.** Run `/lp user <name> permission check <node>`. If it says `not set`, nothing gives them that name. Check its spelling, and which name the plugin or command really uses.

**A command doesn't show up when a player types `/`.** The same: they need `minecraft.command.<name>`, or the permission of the plugin that has it.

**A command you can use says "Unknown command" once.** Now and then, mostly just after a permission change, Calcite is too busy to ask LuxPerms whether you may use it. Run it again.

**The editor says the code is incomplete.** Part of it was cut off. Use **Copy**, not a selection by hand. Chat only holds 256 characters, so longer codes go in the **Paste Changes** box.

**It says the groups would hold too many settings.** Use wildcards, or raise the limit as [Large servers](install.md#large-servers) explains.

**The server disabled the plugin after 5 faults.** None of your groups or denials apply until you restart. The game and each plugin use their own defaults. If the log says `wasm epoch deadline reached`, the server froze for a moment, and [running it native](install.md#native-or-sandboxed) avoids that. Otherwise, please [report it](https://github.com/Riqqqque/LuxPerms/issues/new/choose) with the lines about `luxperms` from the log. If it says LuxPerms went over its time budget, compare the two times on that line. A long wall clock time with only a few ms on the CPU means the computer was too busy to run the server for a moment. One of those does no lasting harm to a native LuxPerms. If the CPU time is high too, your groups are large for the server's processor, and wildcards in place of long lists help.

**I locked myself out.** The console can run every `/lp` command. `lp user <name> clear` removes everything set for you.
