# NOTE — one file still to add before submission

`vendor/makefun-game.ts` (copied unchanged from the official make.fun kit) is
**not yet in this folder**. The kit download was held back during the build
because the build environment flagged the kit archive for an execution-risk
review — fetching and unpacking it needs the user's go-ahead in the main chat.

Before submitting, do this (takes ~2 minutes):

```sh
curl -sSL "https://make.fun/c/best-space-exploration-game-20261204-1200/kit" | tar xz
cp best-space-exploration-game-20261204-1200-kit/vendor/makefun-game.ts vendor/makefun-game.ts
# verify it is byte-identical to the kit's kit.json entry, then delete the kit dir
```

Everything else in this directory is complete and tested: the game, `main.ts`,
screenshots, LICENSE (MIT), README, and DOSSIER.
