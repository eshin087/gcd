## ADR-limb-memory — A pose only tried out leaves nothing behind (2026-12-22)

**Context.** Every move of the nine duelists (174) was read frame by frame, joint by joint. 150 times an elbow, a knee, a
foot, a hand or the head crossed 22 cm (a hand or a foot 30) to 1.3 m in ONE frame with next to nothing before and after
it. The owner's word for it is a pop at a join. Traced to the first wrong frame, three causes, all in the shared engine:

1. **The pose tried out.** To find where a blow will meet the hero (CONTACT, ADR-259) the engine poses the boss at another
   moment of his clip, reads the strike, then poses the frame. The animator remembers from pose to pose which side of its
   line each elbow and knee was on, which foot stands where, which one is mid-step. The tried-out pose overwrote it, so
   0.14 s before a close blow, and again as the hold after it let go, a limb started from where it had never been drawn.
2. **Too little time to draw back.** A blow in a string whose follow-through is cut short by the next wind-up had one or two
   frames to bring a limb back from full stretch.
3. **Let go all at once.** As a rush passes 9 m/s or a leap leaves the floor, both feet became the clip's in one frame.

**Decision.** On by default: the owner's pick, 2026-12-22 ("Cleaner moves"). `?limbs=0` is the motion before (read live, from his next move; the
Lab's LOOKS row):

- `duelist/limbMemory.js`: what the animator remembers of the last DRAWN pose is saved before a pose is tried out and put
  back after it. While a blow is held at its contact, that memory and the frame's time belong to the held pose.
- `duelist/followTime.js`: a limb that would be yanked back faster than 20 m/s gets the time to come back at 13, taken from
  the hold of the next wind-up, never from its last approach to the hero. The last pose of a move leaves him 0.1 s to come home (`homeBy`): later than
  that, Bai Wuji's left hand was still on its way into its pocket as his phase 3 axe heel ended, and with the new body's joins, which carry a speed on, it
  swung 17 cm past it, behind his back.
- `anim.js` `opts.feetRelease(fi)`: a foot leaves the floor over 0.1 s, never past the contact of a blow it strikes itself. One that has further to go than a
  step (0.14 m, the whole of it from 0.5 m on) to a spot near the floor is carried there in a step's arc, up to 12 cm high.
- **His cloth is left as it was.** It reads the tried-out poses too, and that accident keeps a cape close behind him. The first
  version left them out: the Lord's cape swung wide at every blow and hid the body that strikes, on a film, with every number
  green. `HeroAnimator.update` has a fourth argument for it, `clothDt`.

**Consequences.**

- 150 -> 81 jumps in the 174 moves, the longest 133 -> 100 cm. By cause: the pose itself 90 -> 56, a knee or an elbow
  flipping over 41 -> 8, the contact's hold 19 -> 17. What is left is mostly Xin Yi's spins (30 of the 56) and the hold at a
  contact, the owner's pick, left alone.
- No blow moves: 334 contacts of all nine, the same moment, the same place under his feet, the same 324 hits on a standing hero. In
  11 of them the striking hand or foot is drawn more than 2 cm from where it was, up to 76 cm along a fast blade's swing, as the
  contact search meets the hero a hundredth of a second later on the way.
- **The feet skate less.** Over 549 moves of all nine, every phase, on the figures that ship, the feet are drawn 159 -> 90 m over the ground outside
  a dash or a leap, and the moves with more than 0.3 m of it are 150 -> 86 (Shen Hui 35 -> 9, Varr Nihil 44 -> 28, Anselm 29 -> 7; Lu Wusheng 3 -> 6, in
  his Three Steps of a Long Road). The first version had no arc, and Anselm's lunges drew the front foot 1.5 m along the floor at 1 - 3 cm: his moves past the
  bar went 21 -> 43 in `tests/integration/bossMotionAll.mjs` (its older figures), now 21 -> 9.
- By that test's other bars `a` is level or better too (Xin Yi's snaps 32 -> 13, Bai Wuji's 8 -> 2 and twisted legs 5 -> 2), but for one: Bai Wuji's Axe Heel in
  phase 3 comes out with the left knee 15 cm further in one frame (its takes past the bar 3 -> 4).
- **With the bosses' body** (ADR-boss-body, the default since the same day) there is less left to mend: its `joins` piece mends the first cause too,
  inside its own layer. Frames with a jump in the first phase's attacks: 195 with neither, 130 with the body, 103 with this, 98 with both. What this
  adds to the body is mostly Xin Yi's (his first flurry 85 -> 0 cm, The Long Lesson 133 -> 40, Storm Step 111 -> 50) and Tian Lei's Riposte (54 -> 0). With both on,
  both save and put back the same memory, one inside the other. Both stay: each switch can be turned off alone, and each has its test.
  `tests/bossmotion-baseline.json` is rewritten with both: takes with a joint that snaps 95 -> 73 (Xin Yi 28 -> 13, Bai Wuji 6 -> 1), twisted legs 26 as before
  (Bai Wuji one fewer, Wen Yao one more: a single frame of his phase 3 Burning Brush, the leg folded under him in a sweep on the floor), the rest level.
- **A knee that turned the wrong way out of the floor** (the body's own, `bossBody.js` `_kneeUp`; found as the two were joined): sunk deep over a foot on its
  way under him, Varr Nihil's right knee was swung up across under his body, the shorter way by 6 degrees, and went back 64 cm in one frame as he
  rose (Veiled Hand, the hero 5 m off). Where the two ways are within 17 degrees of each other a knee opens outward now, as a man squats.
- Three loops were used on this, as the animation rules allow, and a fourth for the arc. Blind readers of Xin Yi's Long Lesson no longer see its two worst
  jumps, and still see two smaller ones at the hits.
- `tests/integration/clarity.mjs` holds the worst moves of each boss, once with the switch by itself and once as the game ships: the same contacts and
  hits, no jump longer than before; by itself also feet that are drawn no further over the ground and the memory untouched by a pose tried out.
