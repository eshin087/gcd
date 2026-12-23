## ADR-straight-line — A straight blow keeps its line once it has flashed, behind a switch (2026-12-22)

**Context.** The owner asked for "good visual and combat clarity". Every first blow of the nine duelists that hurts a
hero who stands still (124 of them) was thrown at a hero who does something else, from 2.6 m, one thing at a time:

| % that hurt him, before | stand | run aside | sprint aside | turn back at the glint | run away |
|---|---|---|---|---|---|
| a straight blow (27) | 100 | 81 - 85 | 70 | 78 - 81 | 96 |
| a wide swing (85) | 100 | 82 | 74 - 76 | 81 - 84 | 92 |
| a ring or a landing (12) | 100 | 100 | 92 - 100 | 100 | 100 |

A thrust followed a hero who ran round the boss as surely as a sweep did, because `brain.js` `_lead` aims every blow at
where he will BE until its last moment. So what a wind-up looks like told a player nothing about where it is safe to
stand, and the only answers were the guard, the parry and the roll.

**Decision.** `?commit=0|a` (`duelist/commit.js`, default `0`, awaiting the owner; read live; the Lab's LOOKS row):

- **Up to the glint** he faces the hero himself, not the place the hero is running to. One who backs away or runs in is still led along that
  line, but never past the boss.
- **From the glint** (0.35 s before the blow, COMBAT.md) he goes for the spot the hero stood on as it flashed. How far along that
  line the hero is, is still followed, so a step-in, a lunge or a dash goes as deep as before.
- The spot, not his heading. The first version held the heading; Xin Yi's Turning Wheel, fired at the end of a cartwheel to the
  side, then went past a hero who had not moved. Aimed at the spot, a hero who stands still is hit exactly as before by construction.
- **One rule for every straight blow:** every blow whose zone is a LINE (a thrust, a straight kick, a charge, a bolt or a shot along
  the floor), a move's first or the last of a string. The first version left out those whose glint comes within 0.3 s of the blow
  before ("no time to read them"). Most thrusts of Shen Hui, Xin Yi and Lu Wusheng end a string, so the same thrust turned after the
  hero one time and not the next, and in a fight with Shen Hui the rule reached 6 % of the blows. Every glint gives the same 0.35 s.
- Arcs, rings, leaps, thrown and called things are aimed as before: a wide swing still catches a hero who circles, so a thrust and
  a sweep finally want different answers.
- **A guard or a parry is met as before** (`meets`), and so is a hero the blow before is still throwing about (a stagger, a
  knockdown): being thrown aside is no step aside. A hero with his guard up, or with a parry press still live, means to meet the
  blow: from then on the spot is where he is, and the boss turns onto him over the time that is left (at most `trackTurn`), a dash
  bending with him. Held on its line whatever he did, parries out of a run round him fell from 79 to 10 %.
- **A roll at the last moment still earns its perfect dodge** (`rolledOut`). A blow is judged only when it finds the hero in its
  zone, so one that no longer follows him would pass a hero who rolls aside without ever asking him: the best answer in the game
  would earn nothing. A hero who is untouchable in a roll as the blow lands is judged where he left its line, as far along it as he
  is now; the roll's own rules say what it is worth (perfect in the last 0.2 s, else a plain dodge). It can never hurt him. It counts only if the
  roll was under way as the blow landed and the blow could have reached him there: a roll begun after it has gone by, or behind the
  cover that stops a beam, earns nothing.
- **Only his aim is this.** A beat's own motion (`d.beatMotion`: a vanish, a strafe, a beam's mouth) is handed the hero as he really is.
- **A beam runs from his real eyes or palm** (`duelist/beamLine.js`). Every figure is DRAWN leaning away from the camera
  (`player/model.js` `installLean`), so a boss's eyes are drawn about 1.1 m further up the screen than they are, his palm 0.7 m. No melee
  blow is judged from a drawn point. The beams were: The Stare, White Glare, Crossed Glare, Tian Lei's tides and Anselm's Absolution,
  Pentecost and Revelation left the drawn eye or palm and were judged along the line from there. Up or down the screen that is the same line; across
  it, the beam ran up to a metre beside its mark and passed a hero who had not moved. With `a` the beam is judged from the real
  point; it still leaves the drawn eye, and its far end is drawn with the lean of what stands there, so the light crosses the drawn hero where
  the real beam crosses the real one.
- **Tian Lei's straight beams keep the rule too:** Rising Tide, Twin Tide and Thousand-Li Tide fixed their own line a little before the
  glint, the second palm of Twin Tide half a second ahead of a hero who runs; now at the glint, on the spot. The swept ones (Rising Tide
  in forms 2 and 3, Heaven-Splitting Tide, White Glare, Crossed Glare, Wen Yao's Heaven-Devouring Howl) are dragged after the hero on purpose: a roll is their answer.
- **A straight blow of a string is over when the next one begins.** Varr Nihil's Chained Lightning was live for one frame more, in which he had
  already begun to turn for the next bolt: at 5 m that swung the one that had passed back across the hero.
- Running straight away saves no one. **[owner, 2026-11-12]** "it should sprint and catch up ... instead of the player able
  to kite it out easily": kept.

Standing, a guard, a parry, a roll and running straight away do what they do today; stepping aside is one answer more. In `brain.js`, `_motion` asks `lineSense` for the hero as
the beat may see him, and the test of the blow asks `rolledOut` about the roll; the timing, reach, zone and damage of every blow are untouched, and the air watch (ADR-301) still reads the real hero.

**What a review found** (a fresh reader, the same day; every one of these had passed all of the above):

- Sent straight AT him, a hero was led past the boss, who spun round in the middle of his own warning (more than 30 degrees off at the
  blow in 33 of 50). Half of it was the first version's own doing, half the game's (ADR-face-the-hero). Now 1 of 50.
- Wen Yao's Fox-Fire Pounce flew past a hero who ran under it; Tian Lei's vanish no longer led the hero it follows, and Xin Yi's Iron Rain slid at
  another pace, because a beat's own motion was handed the changed hero. All three are as before.
- A roll behind cover, or begun after the blow, was called a perfect dodge.
- A Thousand Li tests its own hit along the path Lu Wusheng crossed (`sheathed.js` `_pathHit`), and that test did not ask `rolledOut`: 20 -> 10 of 20 last-moment
  rolls earned their perfect dodge. It asks now, and all 20 do. Of the other 177 straight blows, every phase, none had lost any. **A new blow with a hit test
  of its own (`selfHit`) asks `rolledOut`, or `rolledOff` for a beam.**

**Consequences.**

- With `a`: a straight blow hurts a hero who runs aside 7 - 11 % of the time and one who sprints aside 4 %; one who turns back
  at the glint 67 - 70 %; one who stands 100 %, one who runs away 96 %, as before. Arcs and rings move by 1 % at most.
- A hero who stands still in the middle of a move's range is hit by the same blows at the same moments in every phase: all 145 moves
  with a straight blow (in one, Iron Rain, two slugs of a burst meet him a frame earlier; the beams, which now run through him, as often or once more).
- A roll begun 0.03 - 0.17 s before a straight blow is a perfect dodge as often as today or more, whichever way it goes: aside 74 -> 93 %,
  back 85 -> 85 %, in 84 -> 85 %; out of a run round him aside 65 -> 87 %, back 75 -> 81 %, in 70 -> 81 %; out of a run straight at him aside 42 -> 93 %,
  back 41 -> 83 %, in 44 -> 81 %. (Without `rolledOut` the first six were 50, 86, 86, 37, 6 and 64 %.)
- A parry pressed 0.05 - 0.2 s before a straight blow meets it as often as today out of a run round him, 76 -> 76 of 80, and more often out of a run straight at
  him, 46 -> 80 of 80: today he has turned his back.
- About one blow in four is a straight one (17 % with Varr Nihil to 39 % with Anselm). The fight does not fall apart: whole fights in
  every phase against a hero who only circles and never guards, hits for every 100 blows 100 -> 88; one who sprints round him 92 -> 79.
  The air meter's bar (ADR-301) holds on all nine.
- His pace holds: cues a minute, all five switches of the pass on, are within 4 % of today's in every phase of all nine (48 one-minute fights a phase; Anselm
  33, Tian Lei 32) and 1 % lower on average. Anselm, who has the most straight blows: 48.6 / 53.4 / 58.2 / 58.6 -> 47.1 / 52.2 / 57.6 / 58.1.
  (Nine fights had said - 8 % in his phase 4, eight - 6 % in Tian Lei's third form and - 6 % in Lu Wusheng's second phase. It was chance: count thirty before
  believing a few percent.) The share of his cues that wants a dodge moves by 3 points at most.
- **Bai Wuji's third phase shifts the most** (66 -> 64 cues a minute). A red blow that goes where it was aimed leaves him further from a hero who rolled out of it (3.0
  -> 3.9 m after Everywhere), so he throws his three strings of close blows less often (91 -> 55 times in twelve minutes) and his palms and sparks more: plain blows
  26 -> 18 % of his cues, in one fight of eight under the suite's 12 %. If `a` is picked, his strings get some weight back.
- The suites' bars on three fixed fights fall in five places with everything on (Xin Yi, Wen Yao, Varr Nihil, Anselm, Halcyon). They do on other fights today too: of 4600
  such checks today's game misses 3.2 %, everything on 3.3 %. The suites run `0`; the bars are measured again if `a` becomes the default. One more bar is a single fixed
  shot: Heaven-Splitting Tide no longer takes the top off that one butte; over 24 shots at six buttes it takes 40 tops where today's takes 42.
- **One who runs straight away** is caught in the open as before: whole fights in which he does nothing else, straight blows that hit him 90 -> 97 % at a run,
  73 -> 71 % at a sprint. At the arena's edge he can only run along it, which is running round the boss: 77 -> 61 % and 40 -> 15 %. All blows together he is
  hurt 24.5 -> 23.5 times a minute at a run, 9.2 -> 7.0 at a sprint (most of it Varr Nihil's). Moves that bring the boss out at his side, like Tian Lei's
  Mirage, are the same case: to run on is to step aside.
- **From eight sides** (every move of every phase whose first blow is straight, 70 of them, 16 runs each): a hero who runs round him is hit 84 % of the time
  today and 11 % with `a`; one who stands is hit from every side. The Stare found a hero who stood still from 6 of 8 sides, White Glare from 7
  (from 4 at 2.4 m), and a parry met The Stare from 2 of the 4 sides of the screen; with `a` 8 of 8, 8 of 8 and 4 of 4. The first tests
  only ever stood the hero straight up the screen, the one line on which the lean does not show.
- What of the straight ones still catches a side-stepper, each for a reason of its own: the pull of Grasp and Sever and Drawn Under and the Lord's
  Crushing Dark (2.2 - 2.4 m across), Bai Wuji's Point Blank (a burst round his palm) and The Last Null (7 m across), Wen Yao's Thousand-Body Round
  (his copies stand all round), Xin Yi's Borrowed Wall (it comes from behind: he runs along
  its line), and a long wind-up at a hero who runs on in one straight line (by the glint he is running away). Halcyon's The Stare aimed
  itself, its line fixed 0.24 s before the impact; with `a` it is fixed at the glint like the others (`halcyon/glare.js`).
- If the owner keeps today's aim, the beams' fault stays with it: then fix that alone, as a bug.
- The headless suites have no page and run `0`; `tests/integration/clarity.mjs` (task `clarity`) holds each boss's
  straight openers (standing and running away as before, running aside clear, the roll aside, the parry), the standing hero in every phase, and
  from the four sides of the screen the beams and the three blows that turned after him their own way.
