## 2026-12-24 — Every boss on a body that stands, bends and carries (claude/boss-anatomy, ADR-boss-anatomy)

**The goal.** The owner asked for all eleven bosses to be gone through as an animator would: models, rigs, stances, walks, every blow and
every transition, the faults mended at their source and shown beside the game as it is. "The legs and feet are one of my biggest concerns."

**How it was looked at.** 449 moves (875 with their phases), every stance, reaction and way of walking, filmed from five sides and from the
game's camera on the latest main (`42ebf021`), read frame by frame and measured headless. What was wrong was mostly the same thing in nine
bosses, so most of it is mended once, in the engine they share; the rest is each boss's own.

**What was wrong** (the frames are in the review's texts, one a take): a knee turned away from its own foot 20 % of the time that foot stood,
a sole in the floor 25 % of the time; three blows in ten landing with the leg he stands on in the air; the arm that waits run through
his chest; a blow drawn twice (it met the hero before the fight told it, was taken back, and struck again); wind-ups raised on the side the
cut does not come from; hips, chest and head turning as one block; leaps without a crouch and landings without a give; knock-backs that
slid a still picture over the floor; coats and capes as boards through legs and floor. Vaelgrim trod the air with his forelegs, with one bone
for a neck; the Hauler changed between two bodies of different height in one frame.

**What changed.**

- **Two bodies on one skeleton** (`duelist/drawnBody.js`). The fight reads the pose (hurt spheres, shots, parries, a few dice), so a
  better pose was another fight. The old animator still poses him every step and the fight reads nothing else; a second one
  poses the same rig for the eye. `?anatomy=0` makes no second body and is the game before, to the last bit.
- **Walking** (`walk.js`, `clipGait.js`, `soles.js`, `strides.js`): hips up, a longer and slower stride, the shoulders against the hips, the head
  still, a heel that lands and a toe that leaves, a turn that is stepped; the models' own walks and runs stay and stand on the floor.
- **Feet in a move** (`footwork.js`): he steps under himself before he kicks, a long lunge is a leap, a foot told to land with a blow lands
  with it, a dash is pushed off, a turn right round goes over one foot; where the whirl carries him on, the free foot is down ahead of him once
  most of the turn is done and the other steps through.
- **After a hero who turns about** (`walk.js`, `clipGait.js`). While you circle him, run past and back or along a wall, five rules of the walk took turns
  frame by frame, and a knee came out backward over a foot that stood. Forward or back is decided in one place now and stands for a moment; the models' own
  walk asks that place; a foot stands where it came down. A step longer than his leg is carried by his hips going down and by the foot: heel first
  ahead of him, on its ball behind. Over the nine on foot: a standing knee off its foot 661 → 115 frames, one-frame jumps 94 → 19.
- **Joints** (`joints.js`, the last word over every pose): a kneecap on his front and over its foot, ankles that keep their range, the foot he leans on
  not lifted, a shoulder that goes with its hand and an upper arm no further back than a shoulder lets it, arms out of his own chest, face, hat
  and thighs, his weight over his feet in what he holds, a leg that has struck folded back and not dropped.
- **A blow is drawn once** (`drawnClock.js`): his strike is on the hero in the frame the fight tells it, is held there, and goes on; he keeps
  off a hero he would stand in, so the arm or leg is out at the contact, about as far as before (the elbow of the arm that strikes, middle of all blows:
  Shen Hui 160 → 155 degrees, Varr Nihil 152 → 136, Tian Lei 156 → 150, Bai Wuji 124 → 140, Anselm 122 → 142), and the hips and the chest are behind it.
- **The way a body moves** (`trunk.js`): hips, ribs, arms one after the other, held poses that breathe, turns that are stepped, leaps with a
  crouch, a push and a give. In the air nothing pushes him from one frame to the next: what a contact needs of his body comes over the
  frames that are left to it.
- **A blow goes through him** (`drawnReact.js`, `reactPoses.js`): from where it lands, a step where he has to take one; falls and knees on
  the floor.
- **Cloth that hangs** (`drawnCloth.js`, `clothBody.js`): capes, coats, sashes and hair ends are nets that keep off his legs and off the floor.
- **Each boss's own keys, hands and model** (`<boss>/drawn*.js`):
  - *Shen Hui*: every cut raised on the side it comes from, spinning cuts that go on round after the hit (on the old body he turned back, so
    he whirls to the other side now; Varr Nihil too), leaps with a crouch and a tuck, a thrust with a
    wind-up of its own, the blade out of the stones, his free arm clear of the hat.
  - *Varr Nihil*: hips over his feet in the first form's cuts, the staff out of his belly with a hand on each side, both hands on the last
    blade, a casting hand that is a hand, the low sweep over one leg.
  - *Tian Lei*: axe and round kicks out of a drawn-up knee, open palms on a wrist, straight punches from the hip, cloth weights of his own
    (no spike from hip to fist).
  - *Wen Yao*: hands with fingers, punches from a long stance, a true axe kick, a leap for every flight, a body of its own for each paper self.
  - *Lu Wusheng*: three swords made one (hand, hilt, scabbard's mouth), the blade slid home and not swapped, settles that take their time,
    the drawing hand of One Breath behind hips and shoulder.
  - *Xin Yi*: a leg in the air drawn by hip and knee, so no foot crosses or snaps; whole turns where he turned back (the kick over backward,
    the back flip of his second hand); guns in the hand and not on the fist; a boot with a sole.
  - *Halcyon*: legs that hang from the hips in flight, passes in one line from fist to toes, folded arms that fold, open hands where he claps,
    catches and pushes; the hips go over to the foot he kicks from; the planted landing and the backhand as picked.
  - *Bai Wuji*: he stands over one leg, kicks from a leg he can stand on, palms that are open hands, an Axe Heel whose raised leg lives.
  - *Anselm*: a walk with weight, one hand home as the other goes out in Litany, three palms with three wind-ups in Benediction, barrels on
    the line of their shots, phase changes he takes part in.
- **Vaelgrim** (`dragon/drawn/`): seven joints for a neck, a back that bends into a turn, paws that are set down and stand, a gallop, a hind paw
  under his middle to turn on, wings that beat harder down than up, a tail that lies on the floor, a fall and a death with weight.
- **The Hauler** (`hauler/drawn*.js`): the robot folds himself down onto his wheels and up again part by part, lands with a crouch, strikes
  with a step and the chest behind it, walks and turns on his feet.

- **Looked at whole, again.** Every take of the finished recordings was gone through once more, a picture in every four from the side, and close where
  something looked odd. That found what the numbers had let through: a thigh turned out of the hip with the kneecap behind, a front foot picked up from
  under him, an arm thrown straight back in a kick, a palm through his own thigh, Varr Nihil's second sabre through the floor in his whirls, one sole
  for Tian Lei's two boots (they were built differently), Wen Yao's hands like boards as he lies dead. Each became a rule of the joint pass or a law the tables are scanned for.
- **Nobody sits on air.** Jointed dolls drawn from the measured tables showed what every counter had passed: before a blow his feet closed up or one went out
  ahead while his root still waited, and all of him hung behind both of them for up to half a second. The measure that sees it is his whole weight against
  his feet, not his hips. So of two feet that change places the front one goes first, a step aimed at a blow leaves a dash that has not begun out of
  its reckoning, the front foot goes out to the side a great cut takes his hips to, and his weight goes along with a foot that comes down ahead of him.

- **A foot that stands is not dragged along.** The counters called a foot planted that still crept with him. Measured on the lowest point of the boot in the
  recordings, a boot on the floor slid 897 m before and still 207 in the first complete recording; now 177 (3.4 cm for each second it stands, it was 17.5).
  Most of the rest is the rear toe that trails in a long lunge. In 237 hit reactions the feet slid 77.5 m, and slide 7.5 now. The rules are in ADR-boss-anatomy.
- **Which way an elbow folds, and which boot a knee stands over.** Readers who knew nothing of the moves were given plain sheets of the finished recordings,
  and saw what no counter had asked about. A forearm lay folded the way no shoulder can turn it: 6,763 of 226,808 arm pictures before, 68 now. The hand's place was solved and the side the elbow lies on was not; now it goes round the
  line from shoulder to hand to where a shoulder can hold it, without a jump, and where no place was good the key was moved. And a knee stood over the rig's foot, not over the boot that is seen:
  the four models' boots are turned out up to 29° from their joint (`soles.js` `splay`), so Tian Lei's bent standing knee was more than 40° off the boot you see in 28 % of the pictures (Lu Wusheng 17 %), and is in 1.7 % now (both).
- **Anselm gets up to meet the hero** (`falseSaint/drawnEntrance.js`): he slid along the floor on both feet as he rose from his knee. He gets up over
  the front foot, steps up beside it, stands, and steps back into his guard.

**Decisions.** The owner went through the review, all eleven bosses beside the game before, and picked the new ones for all of them on 2026-12-25 ("i accept
all the changes"): `a` is the default (`lookSwitch.js` PICKED), `?anatomy=0` brings the bosses before back. The owner's picks are kept (HANDOVER.md), the
models' own clips among them. Nothing of the fight changed; where a natural movement would need a number of it, it is a proposal (docs/roadmap).

**Verification.** Nine duelists over 760 takes, before → with it: a sole in the floor 25.2 → 0.03 % of the time, a standing knee more than 35° off
its foot 20.1 → 0.8 % of the time a foot stood, a standing ankle past its range 6.8 → 0.2 %, an arm inside his own body 9.1 → 2.5 % (most of what is left is Bai Wuji's
pockets), blows with the standing foot in the air 388 → 51 of 1333, one-frame jumps 1241 → 478, soles over the floor 482 → 249 m, all of his weight behind both his feet 1015 → 306 frames. A real fight is frame
for frame the same with the switch on and off, headless. In the real page 35 sets of moves and 11 free fights were the same on the build before the last two
corrections (elbows, seen boots); on the last build 19 of the 35 were run again and were the same, and a seeded fight on all eleven levels ended with the boss and the hero on the same spot.
**Cost**, timed on a desktop on 2026-12-25, main (`75abecaa`) beside the final code: the same seeded fight in each boss's last phase, in the real page at
1920 x 1080, 1200 frames each. Script 8.7 → 9.9 ms a frame on average (the most Wen Yao, 9.0 → 11.2; the least the Hauler, 8.6 → 8.8), the slowest frame in a
hundred 13.0 → 15.3 ms, frames over 16.7 ms 56 → 94 of 13 200. An hour earlier the same desktop ran both 1.7 times as fast (5.05 → 5.99 ms, 7 → 14 frames):
15 to 19 % more either way, so compare two builds side by side, never with a number written down before. With the processor slowed to a quarter neither
build holds 60 frames a second, and this one is further off: Xin Yi 26 → 33 ms, Shen Hui 29 → 32. The graphics card: .7 - 1 → .7 - 1.2 ms a frame (`npm run
perf`: Ashfall, the hall, Cinderwood), inside that tool's scatter. Garbage 852 → 894 KB a frame. Counted on the build the owner reviewed: draw calls 68.5 → 71.2,
triangles 414k → 423k, memory held 60 → 72 MB; the built page 6.33 → 6.82 MB zipped.
`npm test` with the new bodies on by default: no limit or baseline was moved, none of `main`'s tests is gone (`world`, `veil`, `integ timing`
and `bossbody` run in one part more each), 33 are new. Two suites stopped at first (`asc`, `duel`),
both on slips of the drawn clip: a beat with no pose of its own (a test's made-up move), and, with an older look switched back on (`?ashForm=0`), a field the older
keys never had. A sweep of all 265 options of the look switches found one more of that kind (`?halMotion=0`: a foot written with two numbers). Nobody meets
them in the game as it ships; they are mended, and `anatomy.mjs options` lays every move out under every option from now on. The 3 540 clips the nine
duelists' fights are played on are `main`'s to the last digit. The built page was played on all eleven levels with only `?level=` in the address (every phase, a
death, the retry, a victory, the next fight) without an error, and again with older looks and with `?anatomy=0`.
The garbage budget (#373, merged the same hour) found one more thing, in the hero: 166 KB a frame more in his sleeves and collar, which this work never touched.
Shen Hui's drawn keys called `Vector3.toArray` without a list thousands of times while the level loaded, and the shared function made an object of every number
from then on. The drawn code writes its lists out by hand now (`listOf`, `layInto`; ARCHITECTURE "Conventions"), the same numbers. The budget steps the drawn body
now, as the page does: 841 KB of the 1001 it allows, the baseline not moved.
**What the pull request found.** An automatic reviewer saw that Shen Hui's mended clothes (hat, robe, sleeves, knees, shoes, the sword fingers and the fist of his
free hand) never reached the screen: he is printed from one batch that copied his pieces when he was built (`render/rigidBatch.js`), and they were changed after
that. Every check and the review's plain views read the pieces, so they showed the new ones; the game's own picture showed the old. The same held for Anselm's
knees, soles and sleeve seams, up to a centimetre. The batch is built again with the switch now, the hand's three shapes are three pieces in it (the draw calls stay at 14),
Anselm's points are copied over (`recopyPoints`), and `anatomy.mjs skin` compares what each boss wears with what he is printed from. Both were looked at again close by, in the
game's picture: the box under Anselm's boots stood out at its corners beside the round toe and heel, and they are brought in under it. On GitHub's machines `world` was
killed at its hang limit: it takes 362 - 387 s of the 402 it is given on `main` already, and the drawn bodies took it over. It runs in two parts now, as does `veil`
(608 - 612 of 660), and `integ timing` and `bossbody` in four (284 of 310, 364 of 400): the same scenarios, each part under a limit of its own by the rule as it was. `wyrmDrawn.mjs` lost the end of its helper's output there: Linux hands
a pipe on 64 KB at a time, and what still waits is lost when a process exits; it leaves when all of it is out.

**Tools that stay.** `scripts/bosses/` (README there): films of any move of any boss from any side on two builds, meters for stances,
contacts, reactions, cloth, trunk, wyrm and Hauler, the same fight in the real page on two builds, the recorder of a whole review for the
Motion Lab; `/?bossPractice=1`: any boss, any move, again and again, before and after.

**Files:** `src/entities/enemies/duelist/{drawnBody,drawnAnim,anatomy,walk,clipGait,soles,strides,footwork,joints,drawnClock,trunk,drawnReact,reactPoses,drawnCloth,clothBody,realise,twin,drawnParts}.js`,
`src/entities/enemies/<boss>/drawn*.js`, `src/entities/dragon/drawn/`, `src/entities/enemies/hauler/drawn*.js`, `src/dev/bossPractice*`, `scripts/bosses/`, `main.js`.
**Tested by:** `node tests/integration/anatomy.mjs . fight` (a real fight, frame for frame the same with the switch on and off), `. twin`, `. joints`, `. legs`, `. walks`, `. options`, `. skin`, `. snaps`;
`tests/integration/{wyrmDrawn,haulerMotion,bossPractice,cloth}.mjs`, `tests/{bosslabcheck,namecheck}.mjs`; how it looks: film only.

**Open.** The proposals for the fight and the small faults left are in `docs/roadmap/2026-12-24-boss-anatomy.md`.
