## ADR-review-links — Review links: a target dummy and a verdict the agent can wait on (2026-12-01)

- **Context:** the owner reviews every animation and look change on a local build, and each round cost a page load,
  the title screen, the level pick and a walk to the boss; a hero attack needed the boss engaged, and the verdict went
  back by hand in chat. `?show=` (ADR-lab-find) already skipped to a looped boss move or Training situation.
- **Decision:**
  - `?show=dummy` / Training's DUMMY (`training.js` `DUMMY`): free play on the boss loaded. AI off, his guard held down
    (`Training._guardDown`: an instance `brain.guardUp` answering false, his own given back on stop), health refilled
    below 30 %, a killing blow all the same sets it up again; the hero in god mode 1.9 m in front (3.2 × the wyrm's
    scale for the wyrm), aim left to the player's mouse. Not in `SITUATIONS`: it never ends, and the suites play every
    situation to its end; `find('dummy')` returns it.
  - The review bar (`dev/reviewBar.js`): on a LOCAL page with `?show=` or `&review=<label>`, APPROVE / CHANGES + a
    note, posted to `POST /__review` on the dev server (same origin and JSON only, ≤ 8 KB), which writes
    `.review/verdict.json` (+ `log.jsonl`; git-ignored). `scripts/review-wait.mjs` waits for a verdict newer than its
    start and exits 0 / 1 / 2 (timeout). `review` joins the share links' local-only params.
  - No "ship" button: APPROVE tells the agent, which still goes through the PR and CI (main stays protected).
- **Consequences:** an agent sends one link per change (CLAUDE.md "Review links") and waits in the background. The
  verdict lands in the checkout whose server served the page (each worktree its own). A dummy that guards, and a lab
  dummy that is not the level's boss, are left for later. Tests: duel `training` (the dummy), `servecheck` (the endpoint).

**Default stage (owner, 2026-12-01):** review links carry `&stage=lab` (the training room, quicker to load) unless the change depends on the arena (a look against its level's light and ground, a floor mark, the set itself).
