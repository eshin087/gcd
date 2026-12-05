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

**Decision.** Four switches, all off by default until the owner picks from films:
- `?killfx=a|b` (`combat/killFrame.js` `KillFrame`, on `dragon:death`): a thin steel cut, short spurts of
  his blood thrown along the blow (void-kind heat with the void slot lent the deep crimson `glareDeep`
  palette and given back) and dark red drops that fall, a hit-stop, then the impact frames in the final
  pass (`uKill`: paper with ink fighters, black, red on black), then a slow beat and a second gush. `a`
  is `WWWBRWWK` (two dark flashes), `b` `WWWWWRRR` (one). Frames run on the real clock (1/30 s each).
- `?killMove=a` (`Player._tryKillDash`): the press that would kill a duelist in his last phase becomes
  the charged thrust that runs through him and ends past him.
- `?bigHit=a` / `?crescent=a` (`combat/refHits.js` `RefHits`, on `player:hitDragon`): a small steel
  starburst and two spinning rings on a heavy / flurry / 5th combo hit; a fire crescent through him on a
  heavy and steel crescents with a short cyan tint on a light cut.
Everything is heat in the fire field or one-cell glyph particles (the house style); the numbers are in
`KILL_LOOK`, `KILL_MOVE` and `REF_HIT_LOOK`.

**Consequences.** The impact frames are a full-screen colour change, which STYLE.md's "keep it calm"
rule forbids outside the black blow's blackout: they bend it behind the switch, and become an exception
only if the owner picks one. The kill move gates on the duelist's last phase, so it never skips a phase.
To try it in game: `?show=deathblow` (the Lab's Training DEATHBLOW: the boss in his last phase with one cut
left, up again 4 s after he falls). `FireField.paletteOf` is new (a lender reads what a slot prints to give it back). Tested by the duel
suite's `killframe` scenario.
