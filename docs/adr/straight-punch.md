## ADR-straight-punch — Two punches on a straight line (2026-12-22)

**Context.** Two of the owner's notes of 2026-11-30 were still true of the bosses' December models. Tian Lei's Snap Jab:
"needs to be a straight attack, right now its an angle attack". Wen Yao's Fox Bite: "make the right arm be straight more,
not so curved". Measured in each fighter's own frame:

- the Snap Jab's fist came in from 13 cm outside his centre line and went back 36 cm outside it, a hook of 49 cm from side
  to side; the arm itself was straight at the blow;
- the Fox Bite's elbow stood at 119 degrees at the blow and 124 in the hold after it. Its dash ends 1.0 m from the hero, so the
  contact (ADR-259) stops the fist early and folds the arm; and the keys after the blow turn with his body, so the fist
  leaves its line by 34 degrees on the way back.

**Decision.** On by default: the owner's pick, 2026-12-22 ("Cleaner moves"). `?straight=0` is the two blows before (`duelist/straight.js`; read
live; the Lab's LOOKS row on the two levels):

- the Snap Jab's own keys (`ascendant/motion.js` `straightJab`): the fist leaves the shoulder, goes out along his centre
  line and comes back on it. The other jabs that share its clip are left alone;
- Wen Yao's straight blows (`thousandFox/limbs.js`): the keys after the contact are aimed on the contact's own line, a long
  arm out and a long arm in the hold; and the Fox Bite's dash stops 24 cm further out (`LINE.biteStop` 1.24 m), so the
  arm has room to be straight when it lands.

**Consequences.**

- Snap Jab: 49 -> 9 cm from side to side, shoulder high all the way, elbow 172 degrees at the blow. Fox Bite: elbow 119 -> 158 -
  166 degrees at the blow, 124 -> 159 - 165 in the hold, its worst jolt 45 -> 17 cm a frame.
- Every blow lands at the same moment with the same result; only the Fox Bite's fighter stands 24 cm further out as it does.
- Blind readers of the two films, not told what they were: "a straight right-hand strike ... a flat line ... arm at full
  reach" and "the left fist goes straight out at shoulder height and back". Of today's: "the arm then swings out to his left".
- They also say what is NOT mended: neither punch has a wind-up a player could read, only its glint. That is the owner's own
  design for the snap blows (thrown from the guard); docs/roadmap/2026-12-22-boss-clarity.md keeps it open.
