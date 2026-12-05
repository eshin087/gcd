## 2026-12-02 — The black blow's cut: ?black=d|e (claude/combat-black-d-7dda17, ADR-black-blow-d)

Step 3 of the plan from the owner's 2026-12-02 reference study: the reference darkens its big moment at once, holds,
and fades back over about a third of a second. Two new options of the blackout beside today's: **d** cuts to dark on
the black cue's frame, holds 0.3 s through the strike, and fades back over 0.3 s (eased, real time, so a hit-stop does
not hold it dark); **e** cuts to dark on the charge's first frame and holds through the charge. Same depth and grey as
b (the owner found the reference too bright), no new light or uniform. A blow that begins while the dark fades keeps
it (d's fade runs on through the next charge, never re-lit to cut again). A flash budget: at most three cuts from
light a second, a fourth eases in over 0.2 s. Shown on film beside b; **the owner picked d, now the default**
(`BLACK_DEFAULT`, duel `blackout`'s first assert, CLAUDE.md, COMBAT / STYLE, HANDOVER).

**Files:** `src/combat/blackout.js` (the cut: `_drop`, `_in`, the budget ring, `stats`), `src/combat/rules.js`
(`TELL_STYLE.black.out.d / e / budget`), `src/dev/lab.js` (the `black` button's title), `docs/STYLE.md`,
`docs/COMBAT.md`, `docs/adr/black-blow-d.md`.
**Tested by:** `node tests/integration/duel.mjs . blackout` (d: no dark before the cue, all of it on its frame, held
0.3 s, half way back half way through the real-time fade; e: all of it from the charge's first frame to the strike;
a charge during the fade is not re-lit; four cuts in 0.4 s: three cut, one eased).
**Films:** Black Tide (Ashfall) under b / d / e, `scripts/moves/sheet.mjs --query black=...`.
**Next:** nothing open; `b` and `e` stay behind the switch.
