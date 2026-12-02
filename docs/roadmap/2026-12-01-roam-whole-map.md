## No invisible walls; the whole map is the combat zone (2026-12-01, level/roam-whole-map, ADR-roam-whole-map)

- [x] Every level ends at something drawn (world/border.js: crags, concrete heaps, the grove's canes; the cathedral's houses)
- [x] The walk edge reads its end exactly (no stop short of a slanted wall)
- [x] Every duelist boss follows the hero anywhere on the ground (world.resolve 'boss', duelist `bound` = the ground's reach)
- [x] The cathedral's way in (forecourt + footpath of pale flags) and a varied, living outside (props, churchyard, pigeons, rabbits)
- [x] World test `roam` (every level: stopped only against a collider; the boss held on the same ground)
- [ ] The owner plays it: the rings' look per level (stone colour, one row or two), the cathedral's approach and quarter
- [ ] Terrain moves far from the middle: give the Ash Disciple / the False Saint something to use out in the map (today: not chosen there)
- [ ] The cathedral town's houses stay static (no blow breaks a house): decide whether they should chip now that the fight can reach them
- [ ] The wyrm still stops 7 m short of the ridge (ADR-197's `bossIn`): check it reads as following him to the end
