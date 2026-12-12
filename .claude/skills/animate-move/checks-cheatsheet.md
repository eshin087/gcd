# The move checks: a cheat sheet

`tests/integration/moveChecks.mjs` (full reference: `tests/integration/moveChecks.README.md`). Report only:
**there are no pass / fail bars** until the owner's ratings fit some. A number tells you where the move sits
against the cast and against the hero's approved moves, and how it moved since the base. It does not tell
you the move is good. Never chase a number the pictures do not agree with.

```bash
node tests/integration/moveChecks.mjs . <actor> <move>                          # one-move report (~5 s)
node tests/integration/moveChecks.mjs . <actor> <move> --base <unchanged>       # + base and Δ columns
node tests/integration/moveChecks.mjs . all                                     # the whole cast's spread: ~3-4 min, heavy; only when you need it
node tests/integration/moveChecks.mjs . <actor> <move> --base . --query x=1 --base-query x=0   # a switch on against off
```

The checks build the hero the PLAYER sees: the Tripo look with every browser default on (its fixes, its arm, its
clips, the stance, the combo the game plays), plus any `--query` switches (ADR-move-checks-game-hero). Before
2026-12-10 they built the test suites' hero instead; `--headless` still does, and its numbers are not the game's.

Columns: `value`, (`base`, `Δ`), the cast's min / median / max (only after an `all` in this checkout;
otherwise only the good set is shown), the hero's good set's min / max. `!` = an outlier of the whole cast on
the bad side; `·` = past the good set's range on the bad side. Neither is a fail. The `strikes` line at the
bottom gives each strike's peak times RELATIVE TO THE CONTACT (s) for hips, chest, shoulder, elbow, hand, tip:
read it like the sheet's peak order.

## Which numbers for which symptom

| the owner's word | look at | bad side | what a bad value looked like on real moves |
|---|---|---|---|
| stiff / robotic | `peakSpread`, `curveSim`, `elbowRange`, `kneeRange`, `frozen`, `holdSnap` | low spread, high sim, low ranges | seven boss strikes: spread 0.00-0.07 s, sim 0.76-0.99 (the hero's five cuts: 0.03-0.23 s, 0.56-0.87) |
| no weight / power | `order`, `lead`, `follow`, `sink`, `antic`, `anticT`, `contrast` | low | `follow` 0 on plumThrust, lunge, foxBite, flick, benediction; `lead` -0.22 on the hero's hit 5 |
| hard to read | `held`, `clearTip`, `clearHeld`, `bladeFore`, `bladeVert`, `depth`, `strokePx` | low (depth: high) | snapJab: `clearTip` 4 px, `strokePx` 5; flick: `clearTip` -1, `depth` 0.69 |
| broken anatomy | `wrist`, `wristOver`, `elbowWrong`, `kneeWrong`, `gapHead`, `gapBody`, `freeIn`, `cross`, `neckYaw`, `neckPitch`, `twist`, `slide` | high (gaps, cross: low) | benediction `slide` 0.4 m; the hero's dodge `neckPitch` 43° |
| pops at the join | `popIn`, `popOut`, `popJoin`, `popMax` (with `at`: the joint and time), `jumpV` | high | a one-frame hand jump on plumThrust: `popMax` 219 → 544 at `elR @0.37s` |

## Traps found while testing these tools (2026-11-29)

- **A pop makes the stiff numbers look BETTER.** A one-frame jump of the sword hand raised `peakSpread`
  0.02 → 0.12 and dropped `curveSim` 0.96 → 0.34 on plumThrust, as if the move had gained overlap. Read the pops
  first; if `popMax` jumped, ignore what the stiff group says until the pop is gone.
- **On the hero, the windup's opening snap owns the peaks.** His combo cuts start with a one-frame chest/hips
  turn (by design). The strike window includes it, so `peakSpread`, `order` and `lead` read that snap, not the
  cut's own overlap: removing the hips' lead from hit 1 left `peakSpread` at 0.10 and even "improved" `order`
  and `lead`, while the hips' real peak inside the cut moved from 0.08 to 0.12 s (after the blade). For the
  hero's overlap, read the sheet's curves (or the `strikes` line) inside the cut, not the summary numbers.
- **Removing a windup shows in `antic` / `anticT` / `elbowRange`** (plumThrust with its cock keys deleted:
  `anticT` 0.22 → 0, `elbowRange` 94 → 35), not in `held` (it went UP: the arm now sits still at full reach).
- **A bent wrist shows clearly** (`wrist` 40 → 103, `wristOver` 0 → 1, `bladeVert` 0 → 66). The rig clamps the
  wrist (`anim.js _wristLimit`) and makes a duelist's arm follow his blade, so keys alone rarely break it; a
  high `wrist` on the hero's cuts (hit 1: 128) is today's shipped look, not something you introduced.
- **Dash-carried blows look tiny.** Speeds and strokes are in his own frame, travel out: plumThrust's tip
  reads 7.6 m/s and a 27 px stroke though he crosses 4 m. That is true (the arm barely moves; the body is
  carried), but compare with the base, not with a standing cut.
- **Bare hands: "tip" is the right fist** (`kit.blade.tip`). A kick (Bai Wuji's `flick`) or a left jab reads
  as a fist that barely moves (`strokePx` 1). Say which limb really strikes before quoting any tip number.
- **Not measured at all:** a boss's walk, circle, idle, reactions; the hero's heavy, sprint attack, techniques;
  the effects, cloth and hair (the sheet shows those). A move that needs a set piece may print `FAIL trigger
  refused`.
- The hero's shipped combo is the "good set", and it snaps by design (pops over 1000 mm/f²). Compare a boss's
  pops with the bosses' spread (run `all` once), not with the hero's.

## After a change: how to read `--base`

1. The Δ of the metrics of the ONE symptom you named: did they move toward the good side, by more than the
   noise (an unchanged copy gives Δ 0 on every metric: the run is deterministic)?
2. The other four groups: did anything get worse? Especially pops (any new `popMax ... at` near your edit).
3. Then the pictures (`--base` on the sheet): does the change show at the game camera? A number that moved
   with nothing visible is not a fix the owner will see.
