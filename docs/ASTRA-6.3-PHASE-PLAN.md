# Astra 6.3 phase plan

The first review used gcd and Shen Hui to decide how the animation audit should work. This round starts from the site build at `bc4303d7`. The separate parry work stays independent. Each phase has its own draft and a way to test it on its own. A passing test does not constitute visual approval.

| Phase | Draft | What to review | How to isolate it |
| --- | --- | --- | --- |
| 1 • Motion Lab | [#363](https://github.com/eshin087/gcd/pull/363) | Reproduce a hand, foot or movement fault, scrub to a cue and compare views at the same time. Inspect the guide separately from measured surfaces. | Open `/scripts/motion/index.html` on the source server or serve a local review as described in [the guide](../scripts/motion/README.md). |
| 2 • gcd | [#361](https://github.com/eshin087/gcd/pull/361) | Movement reversals, chain transitions, running and rolling attacks, guard, airborne skills, finisher, recovery, hit reactions, idles and clothing. Inspect the wrist, off hand, shoulders and foot support. | Use `?astraHero=1` on this branch's source server. |
| 3 • Opponents | [#362](https://github.com/eshin087/gcd/pull/362) | Test each family in motion. Inspect all of Shen Hui's moves, the Wyrm's breathing and support, each form and change of phase, kicks and robot transformations. | Use `?astraCast=1` on the source server. |
| 4 • Feedback | [#359](https://github.com/eshin087/gcd/pull/359) | Compare miss, hit, guard, parry, posture break and execution, then the gather, flight and decay of Tian Lei's shots. Look for missing white timing marks during Shen Hui’s projectile volleys. Preserve other spells and settled sound choices. | Use `?astraFx=1` with optional `&astraFxReduced=1`. |
| 5 • Practice | [#358](https://github.com/eshin087/gcd/pull/358) | Try each drill, miss and retry, inspect advice after a real lethal event, and compare practice progress with a scored run. | Use `?astraPractice=1`, or add `&drill=breath`. |
| Independent audit | [#360](https://github.com/eshin087/gcd/pull/360) | Review reach, pole reversals, cuff rotation, limb and garment crossings, foot clearance and interruptions across real move definitions. Inspect the largest excursions in rendered frames. | Run the anatomy tools on their own. Their optional diagnostic cameras inspect the actual skin with substitute colors. |

### A separate change to the game

[Interrupted finisher reset #364](https://github.com/eshin087/gcd/pull/364) is a distinct bug fix. Reset the training encounter during the toss and after the catch, then inspect the next parry. A stale transform can change where the next contact appears. This change would run by default if merged. The five phase previews can be reviewed without it.

## Decision process

1. Use the same input, actor, time and projection. Compare at 1× from the gameplay camera, then single-step the marked frames on both sides. Verify an apparent flip in a second view. The two close-ups use the same crop. Press **I** on recordings with body views to isolate an obstructed turn from the front, either side or behind. The inspection camera follows the hips, so use gameplay to assess foot sliding.
2. Inspect startup, active beats, holds, cancel windows and release. In a freeze the last submitted pose should remain fitted. Grades, guard, health, movement, contact windows and the camera should agree across the comparison. This version of the game has guard and recovery clocks in place of a stamina meter.
3. Test the same state again after a miss, interruption or change of direction. A passing animation check only accounts for the recorded cases. Monitor garment visibility, clearance and timing separately. Test high and low frame rates, the crowded effects case, smaller screens and controls.
4. Check the independent audit against actual geometry. Inspect the fourth light, Horizon Cleave's left hand, the turn in Rising Moon, both hands during the long pause and the finishing pass. Track the hinge and cuff from two angles. Check the same transitions from a standing start and after a canceled action.
5. Keep or revise individual takes. Preserve the original recordings and saved notes between rounds by using a different review scope. Keep each experiment behind its own switch. Closing a draft discards it from the merge queue. A later squash can be reversed by reverting that phase's one squash commit.

## When changes overlap

The first three phases are source tools or source-only previews. On a checkout that also has a contact renderer, its active solve takes priority over the pose pass. Check the last frame before contact, every held pose and the first frame after release. Compare the three duels covered by #356 separately from other encounters. The effects and practice switches remain independent. Test an ordinary game with no switches before choosing any default.

The production model and previous comparisons remain available throughout review. Rebuilding geometry is a separate decision if skin deformation or the existing mesh remains the limiting factor. Public code and scripts contain no private reference footage or captured owner feedback.
