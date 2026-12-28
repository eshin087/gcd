## ADR-motion-lab-reviews — Every review reaches the owner in the Motion Lab (2026-12-27)

**Context.** Two templates carried reviews to the owner. The decision page (ADR-review-pages, and a later tool of the same name
outside the repo) had one card per decision with clips and buttons. The Motion Lab (`scripts/motion/`, PR 363) plays a
recorded take frame by frame, from several cameras, with the two versions on one clock, and takes picks and notes. Agents
kept the lab for motion and spell effects and sent everything else, the redesigned arenas last, as a decision page. The owner,
2026-12-27, with their notes on the arenas: "next time use motion lab template. deprecate the old decision template".

**Decision.** Whatever the owner must look at and judge is a Motion Lab review: motion, character art, effects, looks,
arenas, and audits that changed nothing yet. `scripts/moves/decide.mjs` is retired: it stays so that an old spec can be opened,
and no new page is made with it. What its rounds taught is kept in CLAUDE.md's rule (one thing to judge per take, plain
words, the player's view first, no needless variants, answers taken where the clip is, playable links in the message).

**Consequences.** One place to learn, one set of keys, notes and picks that carry over from round to round. A pair of
versions must play the same fight (`pair.js` `checkPair`); an arena with another floor, or a changed rule, does not, so each
version is recorded as a take of its own with the same presses.
