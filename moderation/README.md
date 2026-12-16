# moderation

A package for Discord.naja 0.1 or newer (Najova Workbench Build): warnings kept per member, an automatic timeout after so many, and a log channel.

```
njim i pack discord/moderation
```

It adds four slash commands, each for people with the Timeout Members permission:

- `/warn member reason` warns someone
- `/warnings member` lists their warnings (only the moderator sees it)
- `/clearwarnings member` clears them
- `/timeout member minutes reason` stops someone talking for a while (0 minutes ends it)

Settings go in config.NAIL (each one can be left out):

```
discord:
  moderation:
    log: "123456789012345678"
    timeoutAt: 3
    timeoutMinutes: 60
```

- `log`: a channel ID where warnings and timeouts are written (empty: no log)
- `timeoutAt`: warnings before an automatic timeout (0: never)
- `timeoutMinutes`: how long that timeout lasts

## Functions it adds

| Function | Does |
|---|---|
| `$warn[userID;reason]` | warns a member; gives how many warnings they have now |
| `$warnings` or `$warnings[userID]` | how many warnings a member has in this server |
| `$clearWarnings[userID]` | clears them |
| `$modLog[words]` | writes a line in the log channel |

```
$event[message]
$onlyIf[$contains[$lower[$message];badword]]
$deleteMessage
$warn[$authorID;Used a word that is not allowed]
```
