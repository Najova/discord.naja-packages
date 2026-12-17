# discord.naja-packages

Packages for [discord.naja](https://github.com/Najova/discord.naja), the extension for writing Discord bots in [Najova](https://najova.com). Each folder here is one package with its own README and licence.

**Status:** `xp` and `moderation` here are for Discord.naja 0.1, which is being tested and is not in `njim` yet. `canvas` and `nhs` are still the 0.0.7 versions.

| Package | What it adds |
|---|---|
| `xp` | XP and levels from chatting, level-up messages, role rewards and a /rank command |
| `moderation` | /warn, /warnings, /timeout and /clearwarnings for moderators, with a log channel |
| `canvas` | Welcome and rank cards as pictures (run `npm install` in its folder first) |
| `nhs` | Helpers for bots on Nylon Hosting: credits, stored values and logs |

## Using a package

Copy the package's folder into a `packages` folder in your bot's project (so `packages/xp` is beside `config.NAIL`), then switch it on in `config.NAIL`:

```
extensions:
  discord:
    packages:
      xp: true
```

With it switched on, the names the package adds (`$xp`, `$giveXp` and so on) work in every file of the bot, and its own commands and events load too. There is no `$use` line to write. In Najova IDE you can do the same from Home > Packages, where each package's settings are too.

Two packages that add the same name can't both be on. The run stops and names both of them.

## Making your own

A package is a folder with an `extension.nail`, a `main.naja` and a README. `extension.nail` gives its id, its version and the function names it adds. Slash commands go in a `slash` folder and events in an `events` folder. `xp` is small enough to copy from.

## Checking

`node check/packages.mjs` runs a bot with each package on a pretend Discord server, without touching the network. It needs Najova (`NAJOVA_EXE`, or `naja` on the PATH) and a copy of discord.naja next to this folder (or its path in `DISCORD_NAJA`).

## Licence

Apache-2.0 (see `LICENSE`). The fonts in `canvas/fonts` are under the SIL Open Font License, with their licence files beside them.
