## Every boss on a body that stands, bends and carries: what is open (2026-12-24, claude/boss-anatomy, ADR-boss-anatomy)

### The owner's
- [x] Look at it boss by boss (the Motion Lab collection and `/?bossPractice=1`), and pick: `?anatomy=a` for all (2026-12-25, "i accept all the changes")
- [ ] Combat proposals that came up (nothing of them is in the code; each is a number of the fight):
  - [ ] Xin Yi's Iron Rain strafe puts him on its 7 to 10 m ring in ONE frame when the hero is nearer (up to 3 m, 54 m/s): let him run there
  - [ ] A beam passes a hero who stands still (Halcyon's The Stare and White Glare, Anselm's Absolution, a little Tian Lei): aim the line at him
        (worked out on the local branch `claude/boss-clarity-full`, `duelist/beamLine.js`)
  - [ ] Vaelgrim's swat hits before his paw is there; after the dive he could skid; the forelegs folded in Meteor Rain
  - [ ] Lu Wusheng's sword counts as put away the moment his draw is parried or he is broken; the drawn body shows him doing it
  - [ ] Halcyon's Clip Cross lands half a metre to a metre short of the hero and hits: a step in, or less reach
  - [ ] The Hauler's drift has the fight's heading out of the circle (`hauler/boss.js`: `want + m.dir * def.slip`, a sign); only the drawn car is turned in
- [x] The full turns of Shen Hui (8 moves) and Varr Nihil (18) go on the way the blade came, so they whirl to the other side than on the old body:
      kept (2026-12-25, with the rest)
- [ ] Choreography, not faults: Shen Hui's long strings nearly all land in the same right-foot lunge; Varr Nihil's six strings open with the
      same wind-up, and more than half his red moments are the same lunge

### When it is picked
- [x] The default to `a` (`lookSwitch.js` PICKED), the look out of PENDING; `tests/cost-baseline.json` counts the levels' sets and no boss: as it was
- [x] The headless suites draw older figures for four bosses: which body a test sees is said in ARCHITECTURE ("The bosses' anatomy")

### Left over
- [ ] On a slow processor the new bodies cost a tenth to a quarter more script a frame (Xin Yi 26 → 33 ms with a desktop's processor at a quarter, Shen Hui
      29 → 32): let AUTO quality leave out the dearest part there (the cloth's nets, the hands), never a foot or a knee
- [ ] An elbow or a knee that stays bent at a flying contact: Halcyon's Fly-By (second and third form), Wen Yao's storm of blows in form 3,
      Tian Lei's Sky Hammer, Anselm's Laying On of Hands, two of Bai Wuji's teleport kicks
- [ ] A landing step whose leg does not reach comes down on its ball (Xin Yi); his coat's hem in Storm Step
- [ ] In a quick change of direction one shin brushes through the other for one to four pictures (120 pictures over the nine, 772 before): the way
      of the foot that comes over has to go round the leg that stands (`footwork.js`)
- [ ] A standing foot still slides 3 to 6 cm in some steps back and aside, in two of Tian Lei's hits and in breaks (`drawnReact.js`); Varr Nihil's heavy
      hits slide a metre and more on both feet as before (his stagger is the owner's pick)
- [ ] A string that is parried all the way (Varr Nihil, Tian Lei): the last frames into the next blow are still a whip for a knee now and then
- [ ] Bai Wuji's hands go through the edge of his pockets as he takes them out
- [ ] Vaelgrim lies dead with a little of both wing tips' sails under the floor
- [ ] At the Hauler's second phase the feed says the Cinder Wyrm's line (`src/ui/feed.js`; older than this work)
