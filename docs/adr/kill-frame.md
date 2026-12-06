## ADR-kill-frame — The death blow's kill frame, the dash-through and the hit looks, after the owner's reference clip (2026-12-04)

**Context.** The owner sent a Unity VFX clip (an AI-made combo reel) and asked for its hit effects in gcd,
above all its black-out around the 5 s mark: on the killing thrust the picture turns to a few frames of
white paper with ink figures, black, red, black, then the game again. They chose the death blow on the
Ash Disciple as the moment. The first try (a crimson starburst, impact frames, long streaks) came back
"too messy, big, and the trailing effect is too much"; the starburst "should represent blood from the
boss in a cool way", and a variation with one dark flash was asked for ("it seems to hurt the eyes").
The impact frames' length stays at 8 (the owner's answer). They also asked to see the clip's other parts:
the dash-through thrust as the killing move, the starburst and rings on ordinary big hits, and the fire
and cyan crescents.

After round 2 the owner said what they had meant: "i didnt mean death blow as in the boss dying but when you do
a perfect parry from a blue warning attack": the game's DEATHBLOW (ADR-211, ADR-294), the combo a parried blue
blow of a duelist starts. They liked the starburst + rings on big hits and asked for a few more of them.

Round 3 (2026-12-04): the impact frames on the deathblow's LAST CUT, one flash (`b`); of five bursts they kept `a`.
On the finisher under the frames: "update the deathblow impact to look like the sword is penetrating the boss inside
the body and comes out. right now it just looks like the sword is pushing the boss." Measured: the finisher thrust
landed from 2.6 m with its point 0.13 m past his centre (never out of his back), and he slid 0.68 m off it while the
frames froze a touch and a shove.

**Decision.** Six switches; the owner's picks of round 3 are the defaults (`?killfx=b`, `?killAt=finisher`,
`?bigHit=a`, `?dbThrough=a`), the headless suites keep every one off unless a test asks:
- `?killAt=parry|finisher|death` (default `finisher`): when the impact frames play. `parry`: the perfect parry of
  a blue blow, steel sparks at the crossed blades (no blade has entered him yet), then the deathblow plays as
  it does; `finisher`: the deathblow's last blow, his blood; `death`: the killing blow (round 2's moment).
- `?killfx=a|b` (`combat/killFrame.js` `KillFrame`, on `dragon:death`): a thin steel cut, short spurts of
  his blood thrown along the blow (void-kind heat with the void slot lent the deep crimson `glareDeep`
  palette and given back) and dark red drops that fall, a hit-stop, then the impact frames in the final
  pass (`uKill`: paper with ink fighters, black, red on black), then a slow beat and a second gush. `a`
  is `WWWBRWWK` (two dark flashes), `b` `WWWWWRRR` (one). Frames run on the real clock (1/30 s each).
- `?killMove=a` (`Player._tryKillDash`): the press that would kill a duelist in his last phase becomes
  the charged thrust that runs through him and ends past him.
- `?bigHit=a|0` (`BURSTS` in `combat/refHits.js`): `a` the owner's burst. Turned down in round 3: `b` the glint
  (a needle cross, a flat ring snapping open), `c` the echo (three rings at three speeds), `d` the ember (in fire),
  `e` the ground ring (a wide ring flat on the floor); their rows were removed.
- `?dbThrough=a|0` (`DB_THROUGH` in `player/deathblow.js`): the run-through. The finisher is always the thrust, its
  run-in ends 1.6 m from his centre (set again through the wind-up, as the blow before still slides him), and the
  contact WAITS until the point is 1.25 m past his centre (`deathblowWaits`), so the hit-stop and the frames freeze
  the blade through him: measured, the contact from 1.8 m, the point 1.1 m out of his back, no slide in the hold.
  At the game camera (behind the hero) the exit hides in his silhouette; the cut line and the gush out of his back
  carry it. A drawn blood "blade" out of his back was tried and did not show under the burst and gush (dropped).
- `?killClean=a|0` (default a; `KILL_CLEAN`, `deathblowBareHit`): on the run-through's last cut nothing is drawn
  where the blade goes in (the owner, 2026-12-04: "the tip disappears like its going intto him"): no kill-frame
  flash or cut line, no starburst, no hit spark of his, no blade flare, no damage number (`player:hitDragon`
  `bare`); the wound is at his back (`exitAt` 0.5 m) and only his blood comes out there. Why: the duelist is drawn
  shifted away from the camera, so anything a little behind his centre prints on his front.
- `?dbLance=0|a|b|c|d|e` (default 0, unpicked; `combat/killLance.js`): the owner on round 5 (2026-12-05), with the
  reference clip again: "it still doesn't look clear the sword went into the boss's body ... i want it to look almost
  the same vfx from 02 - 04 sec mark". The reference, frame by frame: a red ring spirals in on the target, a long
  white-pink lance shoots through him far past his back with a cross flare, a paper frame with a black ink splat, then
  streaks burst along the line both ways. At our camera (high, behind the hero) the thrust runs up the screen, so a
  line along it at chest height (6.5 - 8.5 m) is what makes "through him" read; the soft depth test hides the part
  inside him. a = the lance, flare and a burst out of his back; b = a + the wind-up ring; c = b + the ink splat and
  the burst both ways, slower. The arcing gushes are left out under a lance (they printed as candle flames over it).
  Round 7 (2026-12-05), the owner with three stills of the clip: "i want the lance effect to show as the character is
  doing his motion (1st picture), the lance showing the impact with the streak coming out behind the boss, and the
  black and white moment to capture the impact during the hit". d = the charge on the hero's blade point through the
  last cut's run-in (white core, a streak along the point's own swing and back along his run, a crown of red spikes,
  a fan ahead), the lance out of his back with a ring round the wound, needle sparks and red smears behind him, then
  eight paper frames with a comet of ink out of his back and the streak's lines toward the hero, tilted 0.6 rad so the
  splash crosses the picture on a diagonal as on the reference's frame, its edges rust red; e = d with the paper
  frames on the contact itself (ten). Everything is sized for the game camera (~28 m off: 0.1 m is ~4 px there): the
  first charge at the clip's sizes was invisible.
  Round 8 (2026-12-05): D over E ("E is too messy in terms of the splash"), and "every deathblow hit would cause the
  vfx black and white, not at the end". f = D's last blow, and on every blow a red streak on the point through its
  swing, an aftershock at the contact and two paper frames inside the blow's own hit-pause (no time added: the
  deathblow's pause already holds the world 0.16 to 0.2 s). Its three looks are switches, each to be picked:
  `?dbAfter=crescent|lines|ring|both`, `?dbStreak=hot|deep|ramp`, `?dbInk=line|comet|cometAll`. The crescent is built
  in the picture's plane, not in the world: the swing's own arc ran along the blow on an overhead cut and printed as a
  bar up the screen.
  Round 9 (2026-12-05): f's flashes were "really distracting and hurtful to the eye"; the flash "needs to happen as
  soon as the hit lands to make it look like a delayed super impact quickly ... capture the VFX as closely as the
  video". Read again frame by frame, the clip's black and white is ONE run on the finishing blow and its ink is the
  impact's own shape (a splat, lines, fragments, a comet), not the fighters; the paper greys toward its edges. g = that
  run from the contact, frame by frame; h = paper only (round 2: dark frames hurt); i = h with one soft frame on every
  earlier blow. The cross flare and the ring round the wound are left out of g, h, i: in colour they read as a gun
  sight.
  Round 10 (2026-12-05): none of g, h, i; the black and white on the last blow only, easier on the eyes, a red wave on
  every earlier swing, each hit heavy, and the black and white "a split second after the hit". j: the clip's earlier
  hits (the swing's arc as a red crescent flaring into a star where it lands, shards, a glow that stays), a heavier
  blow (hit-pause x1.35, shake x1.7, shove x1.5), the last blow 0.25 s in colour before g's frames, then a blast along
  the swing. The four ways to soften the black and white (`?dbEasy=grey|fade|nodark|fewer`) are shown side by side
  for the owner to pick. The streak on the blade's point alone hardly showed: the swings are a few frames long, so
  the arc is stamped at the contact from the blade's path.
  Round 11 (2026-12-05): j "doesn't feel the same as the clip"; the owner's six stills in order: the colour hit; the
  characters and the effects as black ink on white; black with them white and red; white again; then the colour back
  with the red wave running from behind the player to the boss and through him. So the ink is the hit's own effects,
  not shapes of their own (round 9's reading was wrong there): k draws the hit's effects alive through the frames, a
  mixed dark frame (`uKill` 5), and a beam after.
  Round 12 (2026-12-06): on k, "don't make the bottom cross section form", the beam should travel "from a backwards to
  forward motion", "a spiky burst form at the point of impact for the beam to naturally shoot out, like a kamehama",
  and the beam through him "looks like it's clipping" (the fire field's soft depth test hid it inside his body). l:
  no streak behind the hero, no downward ray; after the frames a spiky ball grows on the wound (0.2 s), the beam fires
  out of it along the blow (0.16 s), holds (0.34 s) and fades (0.22 s); the ball and the beam are drawn over the scene.
  Round 13 (2026-12-06): on l, none; "try again and do your best to get the same vfx impact/burst and the beam to
  hit and pass through the boss", and the boss pushed back a little. m follows the clip's frames 98-140: at the
  contact a lance thrown out of his back, a ring round the line, rays; after the frames a comet from behind the hero
  to the wound, a spiky burst and a ring there, the boss driven back 1 m, a bolt out of his back with a halo, the
  whole line bursting into jagged shards, red ribbons drifting off. The rush is a comet, never a column behind the
  hero (K's still column was the "bottom section").
  Round 14 (2026-12-06): the owner picked m, "not a full beam" and "fizzle out like the vid clip": the bolt is broken
  dashes that go out one by one, cooling to red, into embers.
  Round 15: the order was wrong (it broke up before it shot out) and it ran too far: the bolt now shoots out whole,
  only 4.5 m past his back, stops, and only then fizzles.
  Round 16: the beam covered him; it now goes THROUGH him: depth-tested (his body hides the part inside him), a
  flash and a thin ring where it enters his front (drawn over him), a spray where it leaves his back, and anchored
  to him as he is driven back; the hit's spikes leave his middle clear.
  Round 17: it read as a projectile from off camera and still lay over him. No rush; the beam starts at the hit, in
  his DRAWN centre (a duelist is drawn sheared away from the camera, `installLean`: from his root the centre sat
  ~0.6 m in front of his drawn chest, the real reason the beam lay over him); nothing of the finale is drawn over the
  scene; the hit's ring and spikes lie in his own leaned body plane (the camera's plane threw the lower spikes toward
  the camera); the lent palette's tongues are off (`clipM.pal`), so heat below him cannot climb over him.
- `?bigHit=` / `?crescent=a` (`combat/refHits.js` `RefHits`, on `player:hitDragon`): a small steel
  starburst and two spinning rings on a heavy / flurry / 5th combo hit; a fire crescent through him on a
  heavy and steel crescents with a short cyan tint on a light cut.
Everything is heat in the fire field or one-cell glyph particles (the house style); the numbers are in
`KILL_LOOK`, `KILL_MOVE` and `REF_HIT_LOOK`.

**Consequences.** The impact frames are a full-screen colour change, which STYLE.md's "keep it calm"
rule forbids outside the black blow's blackout: the owner picked `b` on the deathblow's last cut, so STYLE.md
carries it as their second exception, for that moment only. The kill move gates on the duelist's last phase, so it never skips a phase.
To try it in game: `?show=lastcut` (the Lab's Training LAST CUT: the boss in his last phase with one cut
left, up again 4 s after he falls). `FireField.paletteOf` is new (a lender reads what a slot prints to give it back). Tested by the duel
suite's `killframe` scenario.
