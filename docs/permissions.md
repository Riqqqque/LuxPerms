# How permissions are decided

A permission is a name such as `minecraft.command.kick`, set to `true` or `false`. Players have their own, and get more from their groups.

## The order

When the server asks about a permission, LuxPerms looks for the closest match:

1. The exact name, such as `homes.set`.
2. The longest wildcard that covers it: `homes.*` before `*`.

An exact `false` therefore beats a `true` on a wildcard, wherever each is set.

If the same name is set more than once, the first of these wins:

1. The player's own setting.
2. Their groups, heaviest first, each followed by what it inherits.

Within one player or group, temporary settings come before lasting ones, and those for the player's world before those for every world.

If nothing matches, the server's own default applies. For vanilla commands that's the operator level.

`/lp user <name> permission check <node>` shows the answer, the setting behind it, and who it's set on.

## When the server is short of time

Calcite gives each plugin a share of every tick. If LuxPerms' share is nearly used up, Calcite doesn't ask it until the next tick. This is rare, and mostly happens on a busy machine. Until then:

- A command is refused with "Unknown command", even if the player may use it.
- A permission that another plugin checks by itself falls back to that plugin's default. If the default is everyone, a player you denied can get through that once.

If LuxPerms fails five times within a minute, Calcite turns it off until you restart. Every permission then uses its default, so none of your denials apply. The log says so, see [troubleshooting](troubleshooting.md).

So don't rely on a denial alone for something that must never happen. If the other plugin has a setting that turns the feature off or limits it to operators, use that, and give the permission to those who should have it.

## The default group

Everyone without a group is in `default`. `/lp user Alex parent add mod` keeps them in it, and `/lp user Alex parent set mod` takes them out. If `mod` inherits `default`, there's no difference.

## Weights

A group's weight decides whose settings win when a player is in several, and which group is shown as theirs. Higher wins.

## Vanilla commands

Each command has a permission: `minecraft.command.` and its name. Some have more precise ones, such as `minecraft.command.gamemode.creative`. A setting for the command covers its parts too, unless a part has a setting of its own.

`/lp` completes the names as you type.

## Shorthand

| Write | Means |
| --- | --- |
| `homes.{set,delete}` | `homes.set` and `homes.delete` |
| `homes.limit.{1-3}` | `homes.limit.1`, `homes.limit.2` and `homes.limit.3` |

## Worlds

Add `world=the_nether` to a command, or fill in the World column in the editor, to limit a setting to one world. The vanilla ones are `overworld`, `the_nether` and `the_end`. Settings change as the player changes worlds.

## Prefixes and suffixes

The one with the highest priority shows, whether it's the player's or a group's. LuxPerms shows prefixes itself. Suffixes are stored for chat plugins, which read them [this way](api.md). Use `&` color codes, `&l` and the like for style, and `&#ff8800` for a color of your own.
