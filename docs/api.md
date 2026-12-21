# For plugin developers

## Checking permissions

You don't need anything from LuxPerms. Declare your node with its default and ask the server as you would without it. Calcite passes the question to LuxPerms, and uses your default where the owner has set nothing.

Players can be given your node with `/lp group default permission set myplugin.use`.

## Groups, prefixes and meta

LuxPerms offers the service `luxperms`, version 1.0.0. Copy these declarations into your plugin:

```
@nbt
pub struct PlayerRank {
    pub ready: bool = false
    pub group: String = ""
    pub groups: List<String> = List<String>()
    pub prefix: String = ""
    pub suffix: String = ""
}

@service_fn(service: "luxperms", version: "1.0.0", index: 0, answer: "PlayerRank")
pub struct GetRank {
    pub player: u64
}

@service_fn(service: "luxperms", version: "1.0.0", index: 1, answer: "String")
pub struct GetMeta {
    pub player: u64
    pub key: String
}
```

| | |
| --- | --- |
| `ready` | `false` until the player has fully joined |
| `group` | Their main group: the heaviest they're in |
| `groups` | Every group they have, inherited ones included |
| `prefix`, `suffix` | The ones with the highest priority, with `&` color codes |

`GetMeta` gives an empty string where the key isn't set. Both answer for online players only, from the player's own region. Calcite's plugin guide explains how to call a service.

[src/service.calx](../src/service.calx) is the source for these. Index and field order won't change within version 1.
