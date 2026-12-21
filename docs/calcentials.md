# Using it with Calcentials

[Calcentials](https://github.com/TrygveDev/calcentials) adds homes, warps, kits, money and more. Install both, in any order. There's nothing to connect: Calcentials asks the server about its permissions, and the server asks LuxPerms. Tested with Calcentials 0.3.1.

What you haven't set keeps Calcentials' own default, so players have `/home` and only operators have `/heal`. Its [permission list](https://github.com/TrygveDev/calcentials/blob/main/docs/permissions.md) has every name, and both `/lp` and the editor complete them.

```
/lp group vip permission set calcentials.heal
/lp group vip permission set calcentials.sethome.unlimited
/lp group default permission set calcentials.near false
```

`calcentials.*` covers everything, the operator commands and exemptions included.

## Kits and warps for some groups

Turn on `kit_permissions` or `warp_permissions` in `plugins/calcentials/config.toml` and restart. Each kit and warp then needs a permission of its own:

```
/lp group vip permission set calcentials.kits.vip
/lp group default permission set calcentials.warps.*
```

## Prefixes and chat

LuxPerms' prefixes show in chat, the tab list and above players, and Calcentials' `afk_prefix` goes in front of them.

Leave Calcentials' `chat_format` empty to keep prefixes in chat. With a format set, Calcentials writes each line itself, and it has no way to include a prefix yet. It also writes the line itself, without a prefix, while someone online has the speaker on `/ignore`.

## Coming from EssentialsX

The editor changes `essentials.` permissions to Calcentials' names as it [imports from LuckPerms](luckperms.md). It follows [Calcentials' own table](https://github.com/TrygveDev/calcentials/blob/main/docs/migrating-from-essentialsx.md#permission-nodes) and tells you how many had no match. Those keep their old names, which do nothing. Limits such as `essentials.sethome.multiple.vip` are among them, since Calcentials has one limit for everyone and `calcentials.sethome.unlimited`.
