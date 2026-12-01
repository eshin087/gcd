## 2026-11-30 — Costume picks: cloak wave, fringe, bare hands (`player/cloak-taper-stance`, ADR-costume-bare-hands)

The owner picked belt b, stance e and cloak b from sheets, then asked for the cloak to lift and ripple, the fringe
under the hood fixed, and gloves. **Built** `?capeWave=a|b` (a spring-driven lift chain down each cloak sheet plus
staggered tip pendulums; anim.js `_waveDrive`, `_capeBend`, `_tips`) and `?fringe=a` (fitted hood rings narrowed, new
fringe strands, the gold cap dropped); the owner approved wave a and fringe a. **Hands:** five rounds of silver gloves
(a charcoal glove, three silver gloves, a bigger fist with a dark wrist, plated power-armour fists, a pearl outline,
a filled print, a fist remade as a block and thumb) all read as a stump or a box at the game camera, where one hero
letter is 11.5 cm and a silver hand sits at the end of a silver arm. The owner then sent a costume sheet ("gathered
cuffs & bare hands") and approved `?bareHands=a`: charcoal sleeves to the wrist over bunched folds and a narrow
scuffed cuff, bare hands in a muted skin (`bareSkin`, made only then), the free fist (fist2) turned and held 5 cm off
the hip, the sword hand gripHand's. The glove experiments were removed before the PR; `?gloves=` stays (`?bareHands=0`).

**Open:** the sleeve folds read only up close. The low-guard combat idle (`?hold=i|j`) is in its own session/branch.
