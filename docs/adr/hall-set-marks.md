## ADR-hall-set-marks — The Hall of Falling Script loses the source's set marks: no watchers, arched doors, the green kept (`?watcher=`, `?hallDoor=`, `?scriptInk=`) (2026-12-01)

- **Context:** a legal pass over the bosses drawn after outside work (minimum change per boss, the source never
  named). Xin Yi himself stays as he is (coat, glasses, guns, jade, the lean, every move); what pointed at the source
  in his hall was its set: the men in dark suits standing about the hall, the dojo and the Source, the metal lift
  doors of the north wall, and the green rain of letters. Each was built as a look switch with options and filmed
  before / after, close and from the player's view.
- **Decision (the owner's picks, 2026-12-01):**
  - `?watcher=off` (default): no watchers at all, in any scene. Kept behind the switch: `0` the men in suits, `a`
    scribes in hemp robes holding a scroll, `b` folded-paper figures (scriptWatchers.js; same places, hp and scene
    tags, at or under the suits' triangles).
  - `?hallDoor=a` (default): the north wall's two doors are a stone arch over wooden leaves (scriptHall.js
    `archDoorParts`, the same footprint, kind `liftDoor`, mat `stone`); `0` the metal leaves.
  - `?scriptInk=0` (default): the green ink kept. The ink became data (scriptInk.js `SCRIPT_INKS`: the wave shader's
    hue through the uniform `uScriptHue`, the burst, the code pillars, the scene lights, the Source's fire palette
    and Xin Yi's shots and bolts); `a` gold, `b` paper, `c` ember stay behind the switch. No ink touches a tell's
    colour.
- **Consequences:** the level is ~5% lighter with no watchers (cost budget unchanged, under it). woke `scenes`
  checks the default builds none and the scene tags with `?watcher=0`; world `sets` no longer expects a watcher in
  the hall. The names followed (the owner, 2026-12-01): "the One Who Woke" became "the Keeper of the Page" (the
  boss's HUD name, the victory line "THE KEEPER OF THE PAGE RESTS", the training lessons, the docs' section titles and
  the WHAT'S NEW notes), and the phase-3 label "Answer (the One)" became "Answer (the Keeper)". The code ids (`wokenOne`,
  `woke.mjs`) and the closed history (DEVLOG, DECISIONS, CHANGELOG) keep the old words. "The Source" is still the name
  of phase 3's scene and of the Lab's rows: unchanged.
