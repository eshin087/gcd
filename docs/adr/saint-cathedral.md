## ADR-saint-cathedral — The False Saint's cathedral by day: stained glass whose light lies on the floor, soot marks, falling dust (2026-12-01)

- **Context.** The owner wanted the False Saint's stage (the Nave of Glass, ADR-321) grounded: "a big church cathedral
  that the boss works at", in "some middle of residential/city area", terrain that helps and hurts, no performance
  cost. Three rounds of prototypes, each filmed at the player's camera under his real moves:
  1. **A city square** before the cathedral (three layouts: a closed square, market day, arcades; house fronts that
     fall into the square, gas mains that burn, oil carts, scaffolds, a bell tower, fleeing townsfolk). Turned down:
     "i want it to be within inside a big cathedral church with huge beautiful stained glasses ... don't have people
     showing". Also: "don't make the bosses missile attacks leave permanent dotted line effects".
  2. **A grand interior at dusk** (huge windows of saints and angels whose light lies on the floor, taller piers, a
     cutaway over the fight). Turned down: "i dont like the black effect of the walls and ceiling. this is pretty
     much like the old level. i want it to feel like its daytime and in the middle of some residential area".
  3. **The same cathedral by day, open to its town** (the owner chose the fight inside, open to the town; and asked
     to see a bright and a warm daylight). Picked: warm. Then, before the build-out, the red dotted strip under a
     falling piece: "think of different natural subtle logical way" (four filmed: the red strip, its shadow, falling
     dust, both). Picked: dust, on every level.
- **Found.** The game camera looks down at 58° with a 32° lens from ~30 m: it sees the floor, barely the walls (a
  window on a side wall is an edge-on sliver). So stained glass can only be "huge and beautiful" in the fight where
  the camera looks: on the floor. And in this look "day" cannot come from more light (ten times the ambient still
  printed dark letters on black): it comes from pale stone, colour and haze.
- **Decision.** `?fsStage=cathedral` (world/cathedralSet.js), **the default** (the owner played it and said make it
  the default, 2026-12-01; `?fsStage=nave` gives the Nave of Glass back, `foundry` the mill):
  - **The glass** (world/glassArt.js): one procedural figure per window, original, in the Gothic manner: a saint or
    (one in three) an angel with wings, a halo, a robe and mantle, an attribute (a book, a key, a lily, a lamp, a
    sword, a palm, a scroll), on a pedestal under a gilt canopy, a medallion above, blue diamond quarries, a border of
    red and blue squares; regions carry ids so the leads fall on their edges. The panes on the wall
    (cathedralProps.js `buildGlassWindow`, one quad a pane) and the light on the floor are drawn from the same function.
  - **The windows' light** (world/glassLight.js; shaderLib.js `glassAt` in `lightAt`, the dragon floor's and props'
    print): the west wall's six windows rastered into a texture in the wall's plane; every surface takes the colour
    where the ray from it toward the sun (the level's `uMoonDir`) crosses the wall. The saints lie across the floor,
    the pews and the fighters walking through them; the pools slide east as the sun sinks by phase; a broken window
    goes dark there (`kill`, one upload). Not under the sun's shadow (the wall and vault holding the glass cast it).
  - **By day** (`?fsDay=warm|bright`, warm the owner's pick): pale cream and honey marble, the stone printed brighter
    (`propGain`, the floor's ink), a sky's fill in the ambient (later phases too), a pale haze for fog, a sky dome; P3 a
    red sky, P4 the town burning. The vault casts no shadow (`noShadow`): the sun through the open arcade reaches the
    floor, the west wall's shade is where the glass's colour shows.
  - **Open to the town:** giant clustered piers (1.75x the nave's section, 16 m), a ribbed vault (blue and gold
    stars over the nave), the west wall's great windows (their glass breaks open onto the street), the east side an
    open arcade of great arches onto a park (lawns, trees, a fountain), the doors open on a square with a market; a
    street of tall houses west, more houses past the park and behind the apse, a bell tower (world/townProps.js,
    static scenery: no blow reaches it; colliders where the hero can walk).
  - **No cutaway: a ceiling out of the camera's reach.** A first build dithered the prop art away above 6.5 m in the
    fight (`uCut`). The owner, after playing it: the pier tops flickered and the change from roof to inside was
    "jarring too long"; "make the pillars go all the way up to the ceiling so even if the player zooms out, the
    pillars full height isnt shown". The vault is at 62 m (the camera's highest is ~56 m: `maxDistance` 54 + the
    fit's 12 m at 58°), the piers' shafts (`pierTop`, chip-only, taken out of the world with `present` when their pier
    falls), the walls' upper storeys and the arcade rise to it; `uCut` is gone.
  - **Outside, grass:** the square's paving read as glaring sand; the ground round the cathedral is lawn (the set's
    `grass.density`: the ground prints its meadow) with a dark stone path from the bonfire to the doors and a dark
    cobbled street.
  - **The roles** are the nave's under the foundry's kinds (his five terrain moves find their pieces; ADR-321): the
    organ moved into the apse's east corner (the east side is open).
  - **Floor marks** (`markStyle` in a set's output; scars.js; `?fsMarks=glow|char|fade|0`, glow the owner's pick for
    this stage): no letters. A beam, a blast, a crack, a crater rim or a heap of grit is soot burnt into the stone in
    its shape and the stone glows where it was struck, cooling in seconds (the scorch map's R and G).
  - **A falling piece** (destructibles.js `_fallCue`, `?fallCue=dust|shadow|both|red`, dust the owner's pick for EVERY
    level): a puff of stone dust at its foot as it gives, then dust and grit sifting down from it onto where it will
    land. The red strip under it is gone by default (`red` brings it back). Its combat:tell and flash are unchanged.
- **Measured.** `saint.mjs cathedral` (every role, the five moves' pieces, six windows of 11,990 texels each, a broken
  window dark and the others lit, lit again on the reset, no letters from a beam, a blast or a heap); Crucible, Relic,
  Offertory, Prostration, Dies Irae and the changes pass on it (`saint cathedral` task). Prostration: the pier fell
  1.6 s and its arches 1.3 s, so a roll at the arches' flash left the pier landing after the roll's i-frames: now
  1.45 / 1.35 (1.45 s of warning). **Cost** (cost.mjs counted with the stage pinned; the nave's budget row: 174,016
  triangles, 56.4 MB): the cathedral 169,012 triangles (−3 %), 161,956 shadow triangles, 50.8 MB (−10 %), 6 meshes (the
  nave 5: the vault casts no shadow, its own mesh). Lightened on the way: the 19 m wall bays chip only (hp Infinity:
  cut to 0.8 m bricks they were 87k triangles; their glass breaks), the giant piers' bricks 1.5 m (`brick` in a def,
  destructibles.js: at 0.8 m the eight were 90k), the town past 30 m static and plain where the camera never looks.
  **`npm run perf`** (RTX 4090, vs the nave the same day): GPU 1.01 ms at 1920 x 1080 (1.11), 1.15 ms at 2556 x 1179
  (1.20); script 4.29 ms (4.37); 80 draw calls (79); triangles drawn 361k (312k: the town and vault meshes draw whole).
  With the ceiling at 62 m (the shafts, the upper walls, chains to 20 m): 176,764 triangles (+1.6 % over the nave's
  row, inside its 3 %), 52.3 MB (-7 %). The foundry's budget row is now the cathedral's (cost-baseline.json).
- **Consequences.** STYLE.md's red danger strip no longer marks a falling piece (owner, 2026-12-01). The shared
  lighting gained `uGlass*` (off by default: every other level's frame is unchanged; six uniform lists extended); the
  dragon print gained `uDpFall` (a falling piece's shadow, used by `?fallCue=shadow|both`). The dust
  draws from a stream of its own and the old strip's draws from the module's stream are kept, so no other cosmetic
  choice moves (world.mjs `slice`'s stump depends on it).
- **Not done.** The `life` layers' blocks for the cathedral (it reads the foundry's: no birds in the park yet); its
  sounds and score; a phone measurement (the owner tests on an iPhone Pro); the walls do not break (they chip: their
  glass does). The city-square prototype's code was removed (in the branch's history only).
