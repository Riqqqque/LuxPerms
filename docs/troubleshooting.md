# Troubleshooting

**`/lp info` says `Deciding Permissions: OFF`.** Check the [provider grant](install.md#native-or-sandboxed), remove competing providers and restart. Check the startup log for capability errors.

**A player can't do something they should.** Run `/lp user <name> permission check <node>`. If it says `not set`, nothing gives them that name. Check its spelling, and which name the plugin or command really uses.

**A command doesn't show up when a player types `/`.** The same: they need `minecraft.command.<name>`, or the permission of the plugin that has it.

**A command you can use says "Unknown command" once.** Now and then, mostly just after a permission change, Calcite is too busy to ask LuxPerms whether you may use it. Run it again.

**The editor says the code is incomplete.** Part of it was cut off. Use **Copy**, not a selection by hand. Chat only holds 256 characters, so longer codes go in the **Paste Changes** box.

**It says the groups would hold too many settings.** Use wildcards, or raise the limit as [Large servers](install.md#large-servers) explains.

**The server disabled the plugin after 5 faults.** Check the log for the first error, correct it and restart. A disabled provider normally leaves plugin permissions to level 4 operators. Check `plugin-permission-fallback` before relying on this. A fresh WebAssembly instance can recover from an individual fault. For repeated faults, `fault-limit = 0` under `[plugins.luxperms]` in `plugins/capabilities.toml` prevents automatic shutdown but leaves the cause in place. Compare CPU and wall time in the log and investigate slow handlers or CPU contention.

**LuxPerms never loaded.** Check for a load refusal at startup. A plugin that never claimed permissions cannot enforce denials. Other plugins may allow commands by default. Resolve the refusal and check `/lp info` before admitting players.

**I locked myself out.** The console can run every `/lp` command. `lp user <name> clear` removes everything set for you.
