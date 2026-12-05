// The clash gust's numbers (world/life/clashGust.js, `?gust=`; ADR-clash-gust). Metres, seconds, m/s.
//
//   kinds     one row per moment that pushes a gust. s: the ring's strength (1 = an ordinary gust front's; it
//             bends the trees, the bamboo and what hangs, and is the air's push on the litter and smoke);
//             reach: the radius it dies at (m); speed: how fast its edge leaves the contact (m/s, slowing).
//             parry a plain parry · blue a parried blue blow · perfect a perfect parry · clash the trade clash
//             (heavy: a heavy cut or a crush) · lock / lockEnd the blade lock's crossing / its end (won or lost)
//             · cleave the hero's charged cut landing · blast a big blast on the ground (the black blow's
//             impact, ADR-271; `min`: the POWER it needs)
//   run       the clash dance's run (ADR-247, player:parry `clash`): each parry of the run after the first adds
//             `step` of the strength, `max` at most
//   ring      every ring: r0 (m, its radius at birth: it starts ON the contact), vmin (m/s it slows to), slow
//             (s), tail / lead (m behind / ahead of its edge), air (m/s of wind a strength-1 ring adds),
//             grass (the meadow's own gain on it: the grass flattens in the ring this much more than a front
//             of the same strength stirs it)
//   merge     a ring born within `t` s and `r` m of another (a parry that crosses into a blade lock the same
//             frame) makes that one stronger instead of a second
//   dust      (`?gust=b` only) clumps of tiny faint letters thrown out on the ring's edge: `clumps` [min, max]
//             round the ring at strength 1 (x strength, `cap` at most), `per` letters a clump, `arc` m a clump
//             spans along the ring, `lag` [m, m] behind the edge, `y` [m, m] over the ground, `rise` m they
//             lift as they go, `size` (the house letter), `alpha` a letter's most, `color` (linear, dim; the
//             level's wisps' colour when it has one), `heroClear` [m, m] letters fade out this near the hero,
//             `max` letters at once

export const CLASH_GUST = Object.freeze({
  kinds: Object.freeze({
    parry: Object.freeze({ s: 1.0, reach: 6, speed: 13 }),
    blue: Object.freeze({ s: 1.5, reach: 8, speed: 15 }),
    perfect: Object.freeze({ s: 2.2, reach: 10.5, speed: 17 }),
    clash: Object.freeze({ s: 1.8, reach: 9, speed: 16 }),
    clashHeavy: Object.freeze({ s: 2.4, reach: 11, speed: 17 }),
    lock: Object.freeze({ s: 1.6, reach: 8, speed: 14 }),
    lockEnd: Object.freeze({ s: 2.3, reach: 11, speed: 17 }),
    cleave: Object.freeze({ s: 1.8, reach: 9, speed: 15 }),
    blast: Object.freeze({ s: 2.8, reach: 15, speed: 19, min: 1.5 }),
  }),
  run: Object.freeze({ step: 0.12, max: 0.36 }),
  ring: Object.freeze({ r0: 0.6, vmin: 2.5, slow: 0.5, tail: 2.2, lead: 0.7, air: 3.4, grass: 2.6 }),
  merge: Object.freeze({ t: 0.12, r: 2 }),
  dust: Object.freeze({
    clumps: [7, 9], cap: 18, per: 30, arc: 1.8, lag: [0.1, 1.1], y: [0.04, 0.45], rise: 0.35, size: 0.3,
    alpha: 0.44, color: [0.6, 0.62, 0.6], heroClear: [0.5, 1.3], max: 1400,
  }),
});
