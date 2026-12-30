# Ranks and groups

A rank is a group. Set a rule once on the group and everyone who inherits it gets the rule. Start with a level 4 operator or use the console without the leading slash. Replace Alex and Sam with people who have joined, or use their UUIDs.

## Give two builders the same tools

This example gives builders control of the server clock. Use a test server if you do not want players changing the time.

```
/lp creategroup builder 10
/lp group builder meta setprefix "&a[Builder] "
/lp group builder permission set minecraft.command.time true
/lp user Alex parent add builder
/lp user Sam parent add builder
/lp user Alex permission check minecraft.command.time
```

Check the result as an ordinary player. Run `/lp group builder permission info` to list the group's rules and `/lp user Alex parent info` to see Alex's memberships. Use `parent add` to keep existing memberships. Use `parent set` only when you intend to replace them.

## Inherit a rank

```
/lp creategroup architect 20
/lp group architect parent add builder
/lp group architect meta setprefix "&b[Architect] "
/lp group architect meta setsuffix 20 " &7[Design]"
/lp user Alex parent add architect
```

Architects now inherit builder permissions. The higher prefix priority makes Alex's Architect label appear. Weight helps resolve conflicts, but only the parent link adds inheritance.

## Make an exception or set a time limit

To deny Sam the time command without changing the group, run `/lp user Sam permission set minecraft.command.time false`. Run `/lp user Sam permission unset minecraft.command.time` to return to the group rule.

To give Sam a week as an architect, run `/lp user Sam parent addtemp architect 7d`. End it early with `/lp user Sam parent removetemp architect`. Use `/lp user Sam parent remove builder` to remove the permanent builder membership. Remember that Sam can still inherit builder through architect.

## Promote through a track

```
/lp createtrack design
/lp track design append builder
/lp track design append architect
/lp track design info
```

For someone who has only builder on this track, `/lp user Sam promote design` moves them to architect. Use `/lp user Sam demote design` to move them back. Keep only one direct rank on a track per player.

## Use the editor

Open `/lp editor`, select a group or player and choose **Browse permissions**. Filter by the plugin that registered the command, select permissions and choose **Allow selected** or **Deny selected**. Save and apply the returned command or code in game. To check the result, run `/lp user Alex permission check minecraft.command.time` with the permission you edited.

See the [editor guide](editor.md), [rule order](permissions.md), [command reference](commands.md) and [troubleshooting guide](troubleshooting.md).
