## 2026-12-01 — The False Saint's cathedral by day; soot marks; falling dust (`claude/saint-city-stage`, ADR-saint-cathedral)

**Owner:** ground the False Saint's stage: "a big church cathedral that the boss works at", in a residential/city
area, terrain that helps and hurts, no performance cost; ask questions. **Asked first:** the square before the
cathedral, an old town, night with townsfolk fleeing, all four city dangers (all my recommendations). **Round 1, a city
square** (three filmed layouts: houses whose fronts fall into the square, gas mains that burn along their line, oil
carts, scaffolds, a bell tower, a crowd in tiny letters): turned down: "inside a big cathedral ... huge beautiful
stained glasses ... no people", and his missiles' "permanent dotted line effects ... really ugly". **Found:** the
dotted lines are ADR-177's floor marks (a beam's trench edges every 0.32 m, a blast's ring of dots) and `scars.rubble`
heaps of grit. **Round 2, a grand interior at dusk** (the windows' saints lying on the floor in light, a cutaway):
"the black effect of the walls and ceiling ... like the old level ... daytime ... residential area". **Asked:** inside,
open to the town; both a bright and a warm day. **Round 3, by day:** picked warm. Then the red dotted strip under a
falling piece: four cues filmed (red, its shadow, dust, both): picked dust, every level.
**Built:** `?fsStage=cathedral` (cathedralSet.js, cathedralProps.js, townProps.js, glassArt.js, glassLight.js): the
glass's light through `glassAt` in the shared lighting (a texture in the west wall's plane, sampled along the sun),
a broken window dark on the floor; warm day (`?fsDay=`), giant piers, a starred vault (no shadow), an open arcade on a
park, a street and lawns past 30 m (static); `markStyle` in scars.js
(`?fsMarks=glow` here: soot and a cooling glow, no letters); `?fallCue=dust` in destructibles.js for every level
(`uDpFall` for the shadow option). Tests: `saint.mjs cathedral`, the `saint cathedral` task (his five terrain moves on
it). **Lessons:** the camera sees the floor, not walls, so glass must show as light on the floor; in this look day is
pale stone, colour and haze, not light (ten times the ambient still printed dark); a shadow cue needs light to darken
(phase 3's low sun put the whole interior in the west wall's shade until the sky's fill went up); a pier and its arches
must fall on one clock (a roll at the first flash must clear both); `COMMON_GLSL` is in vertex shaders too (no
gl_FragCoord in it); the heredoc trap again (edit scripts as files).
**After playing it** (the owner): the square's paving read as glaring sand, the cutaway's fade from roof to inside
jarred and its dithered pier tops flickered. Now the ground outside is lawn with a dark path, there is no cutaway, and
the ceiling sits at 62 m, above the camera's highest point, with the piers and walls rising to it.
**Made the default** (the owner played it: "make default"): `stageProtoOf()` gives the cathedral with no parameter,
`?fsStage=nave` the nave; the foundry's cost row is the cathedral's.
**Open:** the life layers' blocks (birds, sounds), score, a phone
measurement, walls that break open.
