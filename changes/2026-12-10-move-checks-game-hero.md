- **The move checks measure the hero the player sees** (2026-12-10, ADR-move-checks-game-hero). *Changed:*
  `tests/integration/moveChecks.mjs` builds the game's hero (every browser default on) instead of the test suites'
  build; `--query`, `--base-query` and `--headless` added. No change to the game.

## What's new
- Behind the scenes: the tools that measure gcd's moves now check the gcd you play, so motion fixes can be judged on him.
