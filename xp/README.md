# xp: XP and levels

A package for Discord.naja 0.1 or newer (Najova Workbench Build). Members get XP for chatting, a message when they reach a new level, roles at the levels you pick, and `/rank`.

```
njim i pack discord/xp
```

That switches it on in config.NAIL. Its settings go there too (each one can be left out):

```
discord:
  xp:
    min: 15
    max: 25
    wait: 60
    announce: "<@{user}> reached level {level}!"
    channel: ""
    rewards:
      5: "123456789012345678"
```

- `min` and `max`: the XP a message gives (a random amount between them)
- `wait`: seconds before the same member's messages count again
- `announce`: the level-up message (`""` for none); `{user}` is their ID, `{level}` the new level
- `channel`: a channel ID for level-up messages (empty: the channel they wrote in)
- `rewards`: a role ID for each level that gives one

Bots, direct messages and prefix commands give no XP. Each member's XP is kept per server.

## Functions it adds

| Function | Gives |
|---|---|
| `$xp` or `$xp[userID]` | a member's XP in this server |
| `$level` or `$level[userID]` | their level |
| `$xpToNext` or `$xpToNext[userID]` | how much more XP the next level needs |
| `$giveXp[amount]` or `$giveXp[amount;userID]` | gives XP (below 0 takes it away), with the level-up message and roles; the new level |

```
$prefix[boost]
$onlyAdmin[Only admins can give XP.]
$giveXp[500;$mention[1]]
$say[Done.]
```

A level takes 5 × level² + 50 × level + 100 XP to finish.
