## 2026-12-01 — The Hauler's transformations become quick strikes; the driller out, three new forms in (ADR-hauler-strikes)

The owner played the Interchange: it transformed too often with too much downtime; they asked for quick epic
transformation attacks, the digging form gone and new forms in its place. Their picks: a motorcycle, a cruise
missile, a sports car; a strike every 6 - 8 s; a ~0.5 s opening as it lands back in the robot. **Done:**
- fold.js: BIKE, MISSILE, CAR and their folds both ways; the DRILL and its folds out (body.js: the bit out).
- boss.js: the strikes (`_ram`, `_driveBy`, `_bigShot`, `_rotor`, `_flyby`, `_bike`, `_cruise`, `_drift`) on
  shared helpers (`_strikeIn` / `_strikeOut` play a fold at the strike's own speed, `_ramHit`, `_shell`, `_round`);
  the pacing in `_choose` (`TUNING.strike`); the old vehicle moves and the drill's out.
- hauler.js: the wheeled and attitude forms as sets; the missile and the bike take `pitch`; no drill spin.
- The showcase (`?hauler`): the bike, the missile and the car folded in place in its loop; keys B / M / C.

**Found and fixed on the way:** the ram never landed (the boss's body circles shove the hero ahead of its front: the
contact is now the body's extent); the bike's tail whipped the wrong side; near rockets came in under the cue's lead
(a flight is never shorter than FLASH + a frame now); a shot the cover stopped early could hurt the hero before its
cue had led (now harmless); strikes ran on the phase's move clock (now real time).

**Verified:** a cue table (every strike, phases 1 and 3, the hero at 9 / 14 / 20 m); films of every strike at the
game camera (Interchange) and close (training stage), real time and half speed. Review files:
`.claude/hauler-review/strikes/`.

**Open:** the owner's verdict on the three new forms' looks and the folds' speed; their sounds.

**Fixed in review (PR 288):** the strikes' clock only ran while the Hauler was between moves. Its own moves (cannon,
missiles) chain almost back to back, so in a 90 s fight the first strike came at 34 s and only one landed. The clock now
runs in real time, from one strike's start to the next's, as `TUNING.strike` says. Measured in a 90 s natural fight (AI
on, the hero walking a loop): a strike about every 7 - 9 s in phases 1 and 3, the first near 3 s.
