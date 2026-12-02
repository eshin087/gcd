## 2026-12-01 — No invisible walls; the whole map is the fight; the cathedral's way in and town (level/roam-whole-map, ADR-roam-whole-map)

**Asked (via the saint session, from the owner after playing the cathedral):** no invisible walls anywhere, the hero
roams the whole map and stops only against something drawn, no holes in the border; every boss follows the hero
anywhere on every level; the cathedral's long strip to the doors looks out of place and its outside repeats the same
props: make it natural, varied and alive; hold 60 fps.

**Found:** every level but Cinderwood held the hero in a bare circle (28 - 40 m) in open scenery, each duelist in a
12 - 14 m one; the cathedral's park and street ran past its 40 m circle, its house rows had gaps at the corners;
`cost.mjs` and most suites build a level's set straight from `buildSet` (not the World), so the border had to live in
the set build; a duelist steering straight at the hero sticks on the first obstacle (a colossus wedged against a
pillar, the cathedral's west wall); the Starless Lord's `zN` closed the whole north of his map; the walk edge's lanes
(3 degrees) stopped him up to ~2 m short of a straight wall at a slant.

**Built:** `world/border.js` (a ring of crags in each level's stone, concrete heaps in the cities, the grove's canes;
`levels/index.js` wraps every `buildSet`); the cathedral's quarter closed by rows of houses (`TOWN`, `townGround`), a
forecourt and a gravel footpath with pale flags to the bonfire (`cathedralPath`, `buildTrack`), benches, carts, a well,
planters, hedges, crates, a churchyard, more trees (townProps.js), pigeons and rabbits and stone / grass steps (life
tuning by stage); the walk edge exact (`_walkAt`); `world.resolve(..., 'boss')` on a walk edge and duelist `bound` =
`edge.reach`; `world/nav.js` (a BFS field over a 1 m grid) and a detour fallback in the brain; the Lord's dais block.

**Verified:** world `roam` (all ten levels: walk edge; 72 ways out, every stop against a collider; a boss held on the
ground); chases in the real game (headless Edge): the False Saint, Ash Disciple, Halcyon, Tian Lei, Wen Yao, the Lord
(round the throne), Xin Yi, Bai Wuji, Lu Wusheng all reach a hero standing at the map's far corners (before: each
stopped at 12 - 14 m); films before / after per level at the game camera and close; `npm run perf` before / after on
ash, city, foundry, code: same draw calls, +5 - 6k triangles drawn on the ringed levels, GPU / script ms within noise;
cost budget raised on purpose (+3 - 9 % triangles on the eight ringed levels, +11 % on the cathedral); full `npm test`.

**Open:** the owner plays it (the rings' stone per level, one row vs two, the heaps' brightness; the cathedral's
footpath and quarter); terrain moves far from the middle are simply not chosen there; the cathedral's houses stay
static; the wyrm still stops 7 m short of the ridge (ADR-197).

**Follow-up 2026-12-02 (level/ring-crown-edge):** Codex's review of #279 (P2): `?ring=c` skipped the border but the crown set
had no edge, so its boss kept the old circle. `skybreakRing.js` now returns a walk edge for the crown (`crownEnd`: the last
crossing of the rim along each ray, so the neck's notch cannot drag a hero out of it); world `roam` checks it.
