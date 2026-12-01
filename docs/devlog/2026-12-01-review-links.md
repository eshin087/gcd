## 2026-12-01 — Review links: a target dummy and an approve bar (`lab/review-dummy`, ADR-review-links)

The owner asked to jump straight to what they are reviewing, a target dummy for attack tests, and an approve
button. **Built** `?show=dummy` (Training DUMMY): the boss stands with his AI off and his guard down, takes cuts with
his real reactions, never dies; the hero in god mode in sword reach, free aim. **Found:** at 2.4 m the light chain
whiffs, and the Ash Disciple's idle guard turns every cut aside with his AI off, so the dummy holds it down. **Built**
the review bar (`dev/reviewBar.js`) and `POST /__review` in `scripts/serve.mjs` → `.review/verdict.json`, and
`scripts/review-wait.mjs`. Checked in the browser on the Ash Disciple's training room: loads into the dummy with no
title, cuts land (hp 3000 → 2973, he reacts), typing a note moves nothing, CHANGES reached the waiting script.

**Next / open:** a guarding dummy option; the browser pane's clicks map off the canvas (use dispatched mouse events).
