## ADR-fire-tells — Every wyrm fire comes out of its mouth, warned by smoke and sparked per wave (2026-12-06)

- **Context:** the owner, playing the GLB wyrm (ADR-wyrm-glb): "there are some fire attacks that look like it is
  randomly spawning out of nowhere. all fire attacks or spells should be clear its coming from the dragon. the
  dragon phoenix needs to show the white spark warning tell before they dive in ... some of the fire attacks the
  dragon spits out still needs adjustment as it doesn't look like its coming directly from the dragons mouth. all
  fire attacks needs to give a warning like a clear ascii smoke puffing out of the dragons nose and mouth and then a
  white spark when it comes per wave." An inventory of the fire moves found: spell circles written 7.5 - 8.5 m
  ahead of the wyrm (fireSerpent, firestorm) and phoenixes rising from sigils 10 m out with nothing linking them to
  it; the fireball volley's flank shells and every meteor reaching the hero with no spark of their own; a red
  phoenix dive's spark drawn at the hero's feet, not on the bird; only some moves inhaled first (fireSnap, the
  flight combos, flameWall and meteorRain did not); and the fire that leaves the mouth (bullets, fireballs, the
  meteor bolts, the snap's gout, the sky pillar) starting at the drake's lip line, which sits over the GLB's nose.
  The owner's answers: spells spat from the mouth; the wave's spark on the fire itself, `flashLead` (0.35 s) out;
  red stays the dodge-only colour (the phoenix's spark is red, on its body).
- **Decision:** all of it is visual: no hit, timing, cue event or reach moves.
  1. **The smoke warning** (`fireWarn.js` `FIRE_WARN`, `fx.fireSmoke`; `?fireWarn=0` none): from the start of every
     fire move (its list) to its first cue, and in a string from a fire beat's windup (`K.fire`; FIRE_SNAP now
     carries it) to its cue, grey smoke puffs out of both nostrils and the jaws, quicker, faster and thicker as the
     fire comes (3.5 -> 9 puffs a second), with a few embers from the jaws at the end. Each puff is a clump of pale grey
     letters (`~ - : . o c '`, glyph particles a letter cell each, `FIRE_WARN.letters`) that spread and fade, over a
     body of the fire field's smoke kind. The field's smoke alone was tried first: it is soot (`FIRE_SMOKE`, near
     black) and did not show at all on the dark forest in the first films. A warning shorter than 0.45 s starts
     part-way up.
  2. **Spat from the mouth** (`FIRE_SPIT`, `?fireSpit=0` in place as before): a ground spell circle (not one under
     the wyrm) waits for a fire bolt from the jaws (22 m/s, 0.2 - 0.5 s, a low arc) and starts writing itself where
     it lands, its clock held meanwhile; a phoenix flies out of the jaws to its sigil within its emerge.
  3. **A spark per wave** (`?waveSpark=0` as before): each flank shell of a fireball volley glints white
     `flashLead` before it lands (the first shell's spark is its beat's), each meteor blazes red on itself
     `flashLead` before it lands. Drawn only (`fx.tells.hazardFlash`): no `combat:flash` is emitted, so the beat's
     one cue keeps its meaning.
  4. **The phoenix's spark on its body** (`?phoenixSpark=0` the red blaze at the hero's feet as before): a red dive
     flashes on the bird as it commits; the ground it will strike warms (`heatFlare`).
  5. **From the GLB's jaws** (`?fireJaws=0` the lip line as before): every fire that leaves the mouth reads `fx.fireFrom(pt.mouth)` -> `fx._jaws` (rig.pt.mouth moved by
     `mouthShift`, between the model's jaws): bullets and their cues, fireballs, the meteor bolts, the snap's gout
     and smoke, the sky pillar and throat. The hit cones keep `rig.pt.mouth`. With `?wyrmModel=0` (and headless,
     where there is no model) nothing moves.
  6. **The fire snap's ground rolls out from the jaws** (`FIRE_GROUND`, `?fireGround=0` as before; the owner on the
     furnace maw: "the fire wall spell needs to spawn naturally from the dragons mouth. right now it randomly together
     to the left at the same time"): the burning ground starts under the jaws (`back` 1 m behind them, since the head
     lunges up to ~1.8 m past the hero) and runs out along the gout at 13 m/s
     (it was laid from under the neck at 45 m/s, the grass lit at three points at once); the grass and the scorch catch
     as the front reaches them (hazards `strip({ ignite })`). Its contact ticks keep their numbers; a point burns its
     `linger` from when the front reaches it.
- **Consequences:** the switches above give each piece back. The fight's numbers are unchanged; the integ phoenix
  check skips the bird's height while it is being spat (it starts at the reared mouth). Open: whether flame wall 1
  (it springs up ~8.7 m out from a breathed sheet) and the meteors' vortex read as the wyrm's need the owner's look.
