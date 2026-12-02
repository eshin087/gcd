## ADR-black-blow-d — The black blow's cut: the dark drops in at once, fades back over 0.3 s (2026-12-02)

- **Context:** on 2026-12-02 the owner studied a reference game and approved bringing its mechanics into gcd in
  our own look. On its big moment the reference multiplies the world's light down to near black AT ONCE (no
  ramp), holds it, and fades back over about the last third of a second; a moment that comes while it is dark
  keeps it dark instead of flashing again; the fighters stay readable; a shared budget limits full-frame changes
  to a few a second (photosensitivity). Ours (ADR-271, `?black=b`, the owner's pick of 2026-11-27) builds the dark
  through the whole ~1.5 s charge and snaps colour back in 0.08 s on the strike. The owner found the reference's
  lighting too bright: the depth stays ours.
- **Decision:** two new options of `?black=` (`combat/blackout.js`, numbers in `TELL_STYLE.black.out`), shown on film
  beside b (synced, real speed and 0.4x, game camera and close); **the owner picked d (2026-12-02): `BLACK_DEFAULT`
  is `d`**, b and e stay behind the switch:
  - **d** the cut on the cue: nothing through the charge; on the black `combat:flash` the dark is all there on that
    frame, holds `hold` (0.3 s) through the strike, then colour fades back over `fade` (0.3 s, eased, real time).
  - **e** the cut on the charge: the dark all there from the charge's first frame, held through the charge and the
    strike, the same fade.
  Both: the same depth and grey as b (0.78, 0.92: the same final-pass grade, no new light, no flash; the boss and
  `hero` of the hero kept lit, bright letters keep their light, red / blue tells untouched). A blow that begins
  while the dark fades keeps the dark it has (d: the fade runs on through the charge, never re-lit to cut again;
  e: it goes back to full from where it is). The flash budget (`out.budget`): at most 3 drops from light
  (k under 0.3) a second; a fourth eases in over 0.2 s instead of cutting.
- **Consequences:** two more Lab `black` states; duel `blackout` checks d (no dark before the cue, all of it on the
  cue's frame, held, half way back half way through a real-time fade), e (all of it from the charge's first frame)
  and the budget. No uniform, pass or event added: the cost is today's blackout (`npm run perf -- --black`).
  A cancelled charge still lets go over `drop` (0.25 s), as in a - c.
