## 2026-11-30 — Costume 11's robe, the cloak's air and its worn hem; a calmer cloak through quick combos (`player/robe-cloak-life`, ADR-robe-cloak)

**Owner (in rounds, each from sheets and films of today against options):** "lets try a darker tone while keeping the
detail and dark blue as a test of the robe color. get rid of the white line looking things in the pants"; "the top and
middle part of the cape is always flat and doesn't move like the bottom"; "the bottom of the cloak gray shading not
all be ligned up perfectly ... a cool tattered experienced looking cloak"; then, of the options, "i liked the navy robe
darkness and detail ... make it color black", "i like motion a + air a", the hem "Move the gray worn coloring farther
down ... irregular torn silhouette ... Remove the evenly spaced, rounded petal shapes" and "yes i like E"; "the cape
motion during the quick light attack combos is unnatural where it sways from left and right".
**Shipped as the game's defaults (switches in gear/ref11.js unless named; the headless suites build today's look):**
`?robe=ink` (navy's fills at the same brightness with the blue taken out, ridges as bright); `?pantLines=0` (no white
inlays, dashes or edge on the trousers and front panels); `?capeBend=a` (each half of the cloak split at its middle
on a spring of its own, slow gusts that reach the hem later, anim.js `_capeBend`); `?capeAir=a` (the cloak's vertices
billow out from his back in the vertex shader, render/materials.js `clothD`, `aCloth` / `uHeroCloth`, one direction
for the whole cloak so the sheets' overlaps hold); `?hemCut=e` (the grey only near the bottom, worn up the raised folds
in patches: sheet.js `rag` fold + `wear`; side edges frayed: heroGeo `fray`; the hem cut into many narrow straight tips
of unequal length that overlap: `hemTips`); `?comboCloak=a` (lightStep.js: through a light chain the cloak is held to
the calm cloth's bound, its cut kicks never swing it back the other way, the light cut's random flick leaves it).
**Kept as switches, not picked:** `?belt=a|b` (the belt 6 / 9 cm lower), `?swordHand=a|b` (a fist round the grip with
a dark wrist; at the game camera the sword's violet gem glow still covers it), robe `mid|soft|dark|blue|navy`,
`?hemCut=a-d`, `?hemRag`, `?capeBend=b`, `?capeAir=b`. **Scratched by the owner:** a hood rebuilt from their "ruffled
hood" sheet (built and filmed, not kept).
**Measured:** the cloak's upper half out from his back at a run 0.5 cm today, 3 - 4 cm with the bend; the combo's
sideways cloak travel over five cuts 3.3 rad -> 1.7 rad (range 0.68 -> 0.53 rad: the rest is the cloak lagging his
turns). **Perf** (`npm run perf --levels ash`, an RTX 4090, the old look by `--query` against the defaults): 232k -> 242k triangles (+4 %, the cloak's split pieces, tips, frays and wear copy, after trimming them from +22k), 82 -> 79 draws, GPU 1.39 -> 1.51 ms at 1080p and 1.38 -> 1.39 ms at the phone's size, script 3.85 -> 3.39 ms (run-to-run spread). The cost suite builds the old look headless, so its budget does not see this.
**Lessons:** a new field on the cloak's streamer record collided with an existing one (`bend`, the lower segment's
limit): grep the record's readers first. Billowing each sheet along its own +Z opened the overlaps (side sheets turn
0.74 rad): displace along the cloak's one direction, the turn carried per vertex. The swing in combos came from the
chest's twist, not the cut kicks: measure before tuning the obvious suspect. Two helper agents shared the capture
server, each with its own headless Edge port.
**Open:** the sword hand at the game camera (the blade runs along the forearm's line, 30 - 45 degrees off it; the
gem's glow sits on the fist); the belt height; the hood.
