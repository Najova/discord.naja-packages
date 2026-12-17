# discord.naja-packages

Packages for [discord.naja](https://github.com/Najova/discord.naja), the extension for writing Discord bots in [Najova](https://najova.com). Each folder here is one package with its own README and licence.

**Status:** `xp` here is for Discord.naja 0.1, which is being tested and is not in `njim` yet. `canvas` is still the 0.0.7 version. Moderation (/warn, /warnings, /timeout and /clearwarnings) is now part of Discord.naja itself.

| Package | What it adds |
|---|---|
| `xp` | XP and levels from chatting, level-up messages, role rewards and a /rank command |
| `canvas` | Welcome and rank cards as pictures (for 0.0.7 only: it doesn't work with 0.1 yet) |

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

```
NAJA=<a Workbench Build's naja.exe> node check/packages.mjs
```

This checks each package's `extension.nail` against its files, then runs bots with `xp` on a pretend Discord on your own computer. The real Discord is never reached. Without `NAJA` it uses the `naja` on your PATH, which has to be a Workbench Build.

It needs a copy of [discord.naja](https://github.com/Najova/discord.naja) next to this folder (or its path in `DISCORD_NAJA`), with `npm install` run once in that copy's `check` folder. `canvas` is left out until it is written for 0.1.

## Licence

Apache-2.0 (see `LICENSE`). The fonts in `canvas/fonts` are under the SIL Open Font License, with their licence files beside them.
