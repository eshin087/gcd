## ADR-saint-forms-v2 — The False Saint at 1.5x the hero; his guns rebuilt chunky; a gun forms as a code swarm, then its plates lock (2026-11-30)

- **Context:** the owner, after ADR-320 / ADR-321 merged: "the boss seems much smaller than the main character. make him
  a bit bigger since he is a robot", with armour references (a twin-barrel forearm cannon, a drum-fed bolter with a
  hose, a long scoped and silenced rifle, a haloed knight's greatsword and tower shield) and a new sheet of him (a slim
  chrome body with code letters in its dark gaps; the heavy gun "stowed / forming / deployed"). "Clear that these are
  transformation happening and a gun appears." Their picks (asked first, one plain sentence an option): a FIXED 1.5x
  (not growing with the reveal); a slim body with only the guns chunky; every gun reshaped PLUS a long rifle and a
  drum-fed bolter (the blade and shield turned down); "code swarm, then plates lock".
- **Decision:**
  - Size: `TUNING.scale` = PLAYER_SCALE x 1.5 (was 1.1), `fsShell.height` 2.8 (was 2.05). Visual only: the hit radius
    stays 0.45 (0.6 slowed phase 4 under the pace floors: P4 56.6 against P3 59.4 cues a minute, a 7.08 s gap; with
    0.45 the seeds' means 51.7 / 56.4 / 56.7 / 58.4). Three things a bigger body broke, fixed: Rosary's high piston
    and Penance's hand-heel went over the hero's head (the reach bar: 0.54 / 0.81 m short): the piston heights
    lowered by 0.16 / 0.12 / 0.08, Penance sunk into it (bY -0.3) under the chin; the grabbed hero is held at
    `layHands.armR` 1.3 m (0.95 left him inside the bigger body and the throw missed its piece).
  - The guns (forms.js): one data-driven assembly for every gun, parts on his joints, each with a `from` (offset,
    turn, scale) and a slice of a stage. The shotgun hand (twin bores, a ribbed top, a magazine); the bolter in the
    `mg` slot (Triptych, Crucible's gun: receiver, side panels, sight rail, shroud, a drum rolled in from his side,
    a hose into his forearm, a foregrip, a squared brake), held two-handed low across his body (`arGunBolter`); the
    missile box on a strut over the left shoulder (three plates peel off the shoulder, a lid swings up off six
    tubes); the heavy arm as an assault cannon (housing, splayed side plates, ammo box, twin barrels with cooling
    rings, a clamp) and a bigger shoulder cannon; the NEW long rifle (`rifle`, Verdict in phase 4: receiver, a scope
    that flips up, a barrel in three telescoping sections, a silencer screwed on; the sight laser and the slug leave
    its muzzle through `formPoint('palmR')`; the hand grips it). Each gun's top is the forearm pivot's -X with the
    hand on a gun, +Y with it open (measured on the rig).
  - The transformation (formsFx.js, FORMS_FX): gather = tiny code letters (`01{}<>/=+:;[]|`, glyph particles on his
    private look stream) fly off his body straight into the resting places of the gun's parts; shape = the plates fly
    in one after another, a few sparks where they land; lock = sparks at every seam, a short white light, the new
    `fsClamp` sound (`fsForm`, a servo-and-data whirr, as it starts). The first time each gun forms in a fight it
    takes the whole windup (`FORM_TIME.firstShare / first` 1.4 s), then the quick time; it always locks
    `lead` s + two frames before the release.
- **Consequences:** no timing, tell, damage, reach zone or cue changed (saint `chromeForms`: the same beats with
  `?fsForms=0`); the saint suites hold the 1.5x (`FS_SIZE` scales the points-on-his-body bound). At the game camera
  (36 m back) he is still small: the swarm and the lock's sparks are what reads there, the shapes read close. Open:
  the owner's verdict on the films; the bolter's left hand is posed near the foregrip, not locked to it (`D.formGrip`
  is there for that); the shotgun is mostly behind his arm from the side.
- **Addendum (2026-12-01): the machined guns, `?fsForms=b`.** The owner liked the transformer prototype's animation
  and gun style and asked for some of it on the Saint. Ported its METHOD, not its parts or its print: chamfered,
  cut-corner plates (rims that catch the light), dark metal lit where it catches, keyed overshoot-and-settle travel,
  a spring rock at the lock, a slam-then-ease recoil and side vents on a shot, lamps lit on a beat (his green, not
  the Hauler's amber). Kept in his own hero print (no wyrm-art materials on a human boss's rig: an extra draw path
  and a second look on one body); the gunmetal is his weapons' metal (part 8) dimmed, not a new material. LOOK ONLY:
  the muzzle markers never move, so no shot, timing or hitbox changes (`chromeForms` holds it). `a` keeps the guns
  before for the owner's comparison; `b` the default on this branch until they pick.
- **Addendum (2026-12-01): the helmet, `?fsHead=b`.** The frame's head is one faceted helmet after the sheet instead
  of a faceplate on a cranium. It is bigger than the human head it hides, so it lives on its own node scaled from
  inside the skin (`HELM.s0`) to full size as the LAST of the face goes (`helmGrow`): never visible through the
  disguise, the sheet's silhouette once he is bare. `a` keeps the head before.
- **Addendum (2026-12-01): phase 1's weapons and the three-minute ceiling.** The disguise's weapons are forms on the
  existing handlers (the palm beam, the great shell, the grab's hold), not new systems; their tear is look only (the
  hits' reveal is untouched, the skin comes back). "Played well" is measured, not guessed: bench.mjs's `good` human
  (70 % ordinary parries, 20 % perfect, 10 % missed; rolls mostly on time), a ceiling of 180 s, never a floor: the
  bosses already under it were left as they are.
