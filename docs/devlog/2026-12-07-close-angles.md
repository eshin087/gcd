## 2026-12-07 — Move films: a very close shot of the hands and a close-up (moves/close-angles)

The owner, 2026-12-07: "on the next audit i want to see the guard stance close up in different view distances, one
very close to see how the hands and arms look in the guard, and a general close up". At the game camera and in the
full-body side clips the hands and arms in a guard are too small to judge.

- `scripts/moves/page.js` angleFrame: two new angles for `sheet.mjs --angles`: `hands` (the midpoint of both wrists,
  framed 0.42 m tall) and `close` (the chest, framed 1 m tall), both from ahead and to his right (like `head`).
- `scripts/moves/decide.mjs` labels them ("Very close on the hands and arms", "Close up"); `sheet.mjs`'s usage names
  them. Use: `node scripts/moves/sheet.mjs --actor hero --move guardHeld --angles hands,close,right,front,back`.
- First built on branch player/tripo-sword (the Tripo sword, scrapped by the owner the same day); this is that piece
  alone, used to film the sword's rounds 2 and 3.

**Files:** scripts/moves/page.js, scripts/moves/decide.mjs, scripts/moves/sheet.mjs.
**Tested by:** filmed idle and guardHeld on the hero with both angles (the sword's round 2 and 3 pages).
Next: every hero audit shows both (the owner's rule).
