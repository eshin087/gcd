## ADR-robe-cloak — Costume 11: the robe in black at navy's depth, the cloak billowing as cloth, a worn hem of sharp tips, a calm cloak through combos (2026-11-30)

**Context.** The owner asked for a darker robe that keeps its detail, no white lines on the trousers, a cloak whose top
and middle move instead of staying flat, an uneven worn hem, and a cloak that does not swing left and right through a
quick light combo; they picked each change from sheets and films against two to five options.

**Decisions** (switches in gear/ref11.js unless named; the URL's value is the game's default, the headless suites build
today's look, so no seeded fight or budget moves):
- `?robe=ink`: REF11_ROBE_PAL's own fills (navy's brightness, the blue taken out) and the fold shade's lit ridge 1.0.
- `?pantLines=0`: the trousers' white inlays, the panels' dashes and silver edge gone.
- `?capeBend=a`: hangSheet `mid` splits each half of a sheet onto a joint of its own; anim.js `_capeBend` bends there
  on its own spring (zeta < 1) toward a share of the lower half's swing plus a slow gust out from his back (never in
  past 0.02 rad), the lower bend later; the lower half gives back the spread part only, so a billow lifts the cloth
  below it (a lift, not a hump). The field is `capeBend` (sheets' `bend` was taken).
- `?capeAir=a`: the cloth billows in the hero material's vertex shader (render/materials.js `clothD`): `aCloth` (m
  down the cloth, m across the whole cloak, on, the piece's turn from the cloak's middle) on the cloak's pieces and its
  torn tips, `uHeroCloth` (time, billow, folds) set once a frame by anim.js; every piece moves along the cloak's one
  direction so the overlaps hold; the normal is tipped by the billow's slope. Other hero meshes carry aCloth 0: untouched.
- `?hemCut=e`: the dusk step from halfway down the lower half, the grey from 86 % (sheet.js `rag` with `fold`: the line
  follows the sheet's own fold wave), patches of grey up the raised folds (`wear`: a 3 mm copy of the cloth kept where
  the fold stands above a bar that rises with height), side edges bitten row by row (heroGeo skirtSheet `opt.fray`), the
  hem's tips made per sheet (`hemTips`: notches, middling and long tips, straight sides, varied leans) at 1.35 x their
  share of the width, every other one 4 mm out.
- `?comboCloak=a` (lightStep.js): in a light chain and 0.5 s after, the cloak's sheets take the calm cloth's bound
  (clothCalm.js CLOTH.rel: the chest's twist no more than that); `_kickCloak` drops a side kick that would undo the
  last (within 0.7 s) and weakens repeated outward kicks; the light cut's kickCoat leaves the cloak's streamers (its
  draws still made, the noise's sequence unchanged).
- Not picked, kept: `?belt=a|b`, `?swordHand=a|b` (with `gemK` dimming the resting gem glow for b), the other robes and
  hem cuts. Scratched: a rebuilt hood.

**Consequences.** The default cloak draws more triangles (the split pieces, 28 columns on the lower half, the tips,
the wear copy) and its vertices do a few more shader sums; see the PR's perf numbers. The sword hand at the game camera
is not solved: the blade continues the forearm's line (30 - 45 degrees off it in the stand and the run), a change to
the idle and run keys, and the gem's own glowing material covers the fist.
