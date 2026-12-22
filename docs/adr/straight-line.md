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

- **Up to the glint** he faces the hero himself, not the place the hero is running to. A hero who backs away is still led.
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
  is now; the roll's own rules say what it is worth (perfect in the last 0.2 s, else a plain dodge). It can never hurt him.
- Running straight away saves no one. **[owner, 2026-11-12]** "it should sprint and catch up ... instead of the player able
  to kite it out easily": kept.

So nothing a player does today stops working: stepping aside is one answer more. In `brain.js`, `_motion` asks `lineSense` for the hero as
the beat may see him, and the test of the blow asks `rolledOut` about the roll; the timing, reach, zone and damage of every blow are untouched, and the air watch (ADR-301) still reads the real hero.

**Consequences.**

- With `a`: a straight blow hurts a hero who runs aside 15 - 19 % of the time and one who sprints aside 4 %; one who turns back
  at the glint 67 - 70 %; one who stands 100 %, one who runs away 96 %, as before. Arcs and rings move by 1 % at most.
- A hero who stands still in the middle of a move's range is hit by the same blows at the same moments in every phase: all 145 moves
  with a straight blow (in one, Iron Rain, two slugs of a burst meet him a frame earlier).
- A roll begun 0.03 - 0.17 s before a straight blow is a perfect dodge more often than today, whichever way it goes: aside 73 -> 93 %,
  back 86 -> 86 %, in 86 -> 87 %; out of a run round him aside 64 -> 86 %, back 76 -> 77 %, in 74 -> 82 %. (Without `rolledOut` it was 50, 86,
  86, 37, 6 and 64 %.)
- A parry pressed 0.04 - 0.18 s before a straight blow, out of a run round him, meets it as often as today: 130 -> 131 of 159. The one that
  does not is pressed in the last two frames: he has run half round the boss by then.
- About one blow in four is a straight one (17 % with Varr Nihil to 37 % with Anselm). The fight does not fall apart: whole fights in
  every phase against a hero who only circles and never guards, hits for every 100 blows 100 -> 90; one who sprints round him 92 -> 80.
  The air meter's bar (ADR-301) holds on all nine.
- His pace holds: cues a minute over 8 - 12 fights, all four switches on, are within 5 % of today's in every phase of every boss, 1 %
  lower on average (a blow that passes gets no follow-up). The suites' pace bars sit close to three fixed fights, and nine of their checks
  fall just under with everything on (Wen Yao, Tian Lei, the Lord, Anselm): the suites run `0`; the bars are measured again if `a`
  becomes the default.
- What of the straight ones still catches a side-stepper: those drawn broad (the Lord's Grasp and Sever and Crushing Dark, 2.2 - 2.4 m
  across; Tian Lei's Rising Tide, a wave), Xin Yi's Borrowed Wall (it comes from behind: he runs along its line), and a long wind-up at a
  hero who runs on in one straight line (by the glint he is running away). Halcyon's The Stare aimed itself, its line fixed 0.24 s
  before the impact; with `a` it is fixed at the glint like the others (`halcyon/glare.js`).
- The headless suites have no page and run `0`; `tests/integration/clarity.mjs` (task `clarity`) holds each boss's
  straight openers (standing and running away as before, running aside clear, the roll aside, the parry) and the standing hero in every phase.
