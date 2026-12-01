## ADR-phoenix — Fire phoenixes replace the drakelings; they strike once, like missiles (`?phoenix=`) (2026-11-30)

- **Context:** the owner: "make the fire phoenix that gets summon not be outlines and be somewhat filled in and looks
  like a phoenix and have them attack pretty quickly like a missile and make it look scary and awesome." The Cinder
  Wyrm's drakelings move (ADR-197) called up small dragons drawn as lines (a spine, spars, a trailing edge: outlines)
  that circled the hero for 8.5 s, bit him one at a time and dove when their time ran out. The owner chose phoenixes
  in their place, on the same move.
- **Decision:** `?phoenix=a|b|c|off` (`dragon/phoenix.js`, read once; numbers `BROOD.phoenix` in `tuningBrood.js`;
  default `a` until the owner picks; `off` = the drakelings exactly as before; Lab: the `phoenix` row, live, for the
  next summon). The move, its circle, its count ([3, 4, 5]), hp and the blade seam are unchanged; a phoenix lives in
  the brood's drakeling pool (`spawn('drakeling', { phoenix })`, `c.phx`) and differs in how it fights and is drawn:
  - **It strikes once, like a missile.** It bursts out of the circle and climbs (0.7 s), wheels round the hero 5 -
    6.6 m out, 2.7 m up, and from 0.45 s after the move ends, one at a time, it **rears** (the tell, `combat:tell`
    with `phoenix: true`: a raptor's shriek; wings flared high and trembling, drawing back and up, heating) for
    0.62 s red / 0.72 s blue (blue from phase 2: [0, 0.3, 0.35]), then **flashes** and dives straight at where he
    stood at the flash, arriving exactly `flashLead` later (committed: it never turns after the cue; the dive's
    speed is the distance over flashLead, ~20 m/s). Red bursts there (r 2.1, 14, burn 1.2, kb 5.5; roll out); blue
    strikes him (13, kb 4.5; a parry throws it back dead, a block or a hit and it bursts on him). Every landing calls
    `world.impact` / `ignite` / `groundBlow` (kind `blast`). The next one may rear 0.12 s after the one before
    flashed, so impacts are a windup apart (0.62 s+, over COMBAT.md's 0.45 s). The brood's fairness rules hold as
    they were: no strike starts while the wyrm's move has a blow to come (busyWait), the flash waits on a cue of the
    other answer (`_hold`), a red flash bars bullets of the other answer.
  - **It is drawn filled** (house style: a body of fire inside an outline of strokes): many small blobs a second in
    the fire field, each living ~0.1 s (filled edge to edge, it boils like fire), for the body, the raised head, the
    wings (three triangles from shoulder to wrist to tip to the trailing edge) and the tail; strokes written on the
    letter grid in the script ink for the wings' leading edges, the jagged line of the feathers, the hooked beak, a
    scowl and the tail's streamers; white-hot eyes and heart (one or two cells). A crest of flame streams off the
    head, a burning trail is left behind it in a dive. Looks: **a** the firebird (orange-gold, broad wings, three
    streamers), **b** the crimson (low red fire over a body of smoke, white-hot heart and eyes, torn ragged wings),
    **c** the comet (swept blade wings with bright leading edges, a long twin tail). Look jitter from the brood's own
    stream, never Math.random.
  - The cry: `screech` in `sfx.js` (synth), played on a phoenix's tell and, shorter and higher, on its flash.
- **Consequences:** integ `phoenix` holds it (each strikes once, told red / blue and flashed a windup later, lands
  flashLead after its flash where he stood at it, impacts 0.77 s apart in phase 2, one rearing at a time, floor marks,
  a parried blue dies, a cut kills, no NaN, every look draws); integ `brood` / `broodbusy` keep testing the drakelings
  under `?phoenix=off`, and the Lab's ability check accepts the phoenixes' red / blue in place of the move's headline
  normal (the attack table is unchanged: its hash holds). Cost (RTX 4090, five phoenixes in phase 3): the brood's
  update +0.08 ms of script a frame (0.13 vs 0.05 ms), the frame's render within noise (+/- 0.15 ms), ~2,500 live
  blobs in the fire field against ~950 for five drakelings (its pool holds 6,000). The brood now ends in ~4 s of
  strikes instead of 8.5 s of circling. Open: the owner's pick of a / b / c; b is dim at the game camera.
