# Motion anatomy checks

Run from the checkout root with the existing game dependencies installed. These developer tools do not enter the game bundle. They observe the game's own pose solver and use the existing move harness.

```sh
node scripts/anatomy/run.mjs --list
node scripts/anatomy/run.mjs --actor hero --take combo --take guard --frames
node scripts/anatomy/run.mjs --actor ash --take crane --actor foundry --take trueFrame
node scripts/anatomy/run.mjs --actor veil --take longStep --phases
node scripts/anatomy/run.mjs --actor cinderwood --take bite
node scripts/anatomy/run.mjs --actor interchange --take stomp
node --test scripts/anatomy/check.test.mjs
```

Each line of stdout is JSON for one take. Redirect it outside the checkout if needed. Progress and the final count go to stderr. A refused entry, missing expected action or unknown name exits nonzero. Omit filters to run the roster. Multiple actors run sequentially in separate processes to bound retained game state. The complete sweep takes considerably longer than the registered smoke suite.

## Coverage at the introducing revision

| Source | Regular probes | With `--phases` |
| --- | ---: | ---: |
| Hero | 105 | 105 |
| Nine duelists | 605 | 1002 |
| Cinder Wyrm | 58 | 130 |
| Hauler | 22 | 58 |
| All | 790 | 1295 |

Use `--list` for the current inventory. Each take has a name, driver or kind and, where applicable, a form or phase. The browser defaults select the hero's appearance and combo. The seeded headless driver samples 60 simulation ticks per second. An event frame is the **later** zero-based frame of a pair.

- Hero probes include the move recorder, all combo families and legacy variant choices, each heavy branch, locomotion, guard, recovery, rests and idle acts, flurry arts, finishers and the alternate endings. Some outcomes use debug or internal entry points. The three `isolated-*` probes place a legacy clip on the matching attack definition. They show its motion in isolation. The reported keys, clips and idle actions describe what actually ran. The dealt sequence can differ from the displayed clip, especially for a draw finisher.
- Duels enumerate every `kit.MOVES` entry, including hidden continuations and transitions. `--phases` adds later forms where the move has weight or is a manual or counter action. Each `kit.CLIP` also gets an isolated reaction probe in form one. Forced entry says nothing about AI choice. The phase-four terrain probes restore the props consumed by the transition for Offertory and Crucible. The result records this in `resetTerrain`.
- Human action probes generally include six lead-in ticks. Duels also retain 24 frames at the end. The recorder's own hero recipes keep their native start and end points. Use the named take with `--frames` to locate state changes, releases and impact frames. The browser Lab has its own scheduling, hit pause and presentation clock. Match state, clip and action time before comparing indices across these two drivers.
- The Wyrm and Hauler start from their debug ability lists. The longer sweep tries later phases as well. The Wyrm delegates to the existing articulated rig audit with its native timing. Its speed, hinge, bend, surface, stride and wing flags use that suite's conventions. The browser loads a separately skinned creature. Inspect that skin in a rendered capture. The Hauler uses six preframes, splits the vehicle mechanism from the Tripo body, records each switch, distinguishes rolling wheels and measures boot geometry in robot form. Some vehicle helper points retract inside the body during a fold.

## Reading a human result

`source.peak` contains the maximum value and frame for each available metric. `events` gives inspection cues. `--frames` includes the underlying human trace. Each measurement reads the solved graph, including a temporary local matrix when an animator has disabled matrix updates. Angles are degrees and distance metrics in `m` are centimetres. Raw root travel, lift and hip height in the trace use metres. Raw yaw uses radians. `yawStep` is wrapped in degrees.

- `elbowTurnR/L` carries the previous bend direction along the shortest shoulder-to-wrist turn, then compares the new direction. Knee measurements use hip-to-ankle. An axis shorter than 5 cm, a bend radius under 4 cm or an axis change over 60° leaves the pole angle undefined. Inspect the sweep and displacement there. Elbow and knee steps are relative to chest and pelvis respectively. Compare the corresponding world values to distinguish a limb reversal from a body turn. The hand endpoint is the solved wrist. The head is measured locally, relative to the root and in world space.
- Cuff measures use the two rim frames of the Tripo wrist bridge. They describe the glove inlet, its roll and the gap spanned by the bridge. A centre gap alone does not identify an exposed hole. The off-hand measurement uses the displayed grip mesh's wrist attachment, alongside the solver's requested reach. Intentional tosses are excluded from cuff peaks.
- Boot measurements use drawn vertices under each foot. Combined skins use vertices with at least half their weight on that foot. `shoeTravel` tracks the same low vertex while both frames are near ground, and `lockedTravel` additionally checks the animator's foot lock. `hipOffset` projects the pelvis onto the ground and measures to the segment between the low points, or to the one low point available. This is a visual cue for weight transfer. It cannot determine centre of mass or ground reaction forces.
- Hidden frames and root travel over 40 cm per tick skip the main peak and event comparison. Review the `breaks` and the full trace for teleports, debug starts, rapid flight and dashes. A rapid facing change is marked separately. Pole turns above 65° with more than 10 cm displacement, broad sweeps, head changes and abrupt cuff motion are prompts to inspect adjacent frames. No threshold grants visual approval.

## Comparing a submitted pose

`makeReplay(H, { install })` accepts a human presentation adapter. For each freshly built game the installer receives `(game, actorId)` and returns an object with a writable `onPose` callback. Invoke it once inside the render wrapper while the final pose is applied. The replay samples both the simulation graph and that callback, rejecting a count mismatch. This adapter covers the human rigs. Creature skin and vehicle presentation need browser verification.

`geometry.js` is an import-free optional inspection camera. Call `createGeometry(game, role, width, height)` once per take, with role `player` or `boss`. Call `draw()` synchronously while the submitted pose is live. It returns a JPEG data URL and a column-major world-to-clip matrix. Pass the exact matrix to `draw(view)` on the paired capture to preserve framing. Call `dispose()` at the end. Use a regular camera when the factory or draw returns null. Complex shared skins, the vehicle and the Wyrm are deliberately excluded. Blue marks the right arm, orange its glove, green the bridge and gold the left arm. The image uses actual submitted vertices with inspection materials. It does not show gameplay shading or establish whether the motion reads at gameplay scale.

For the Tripo hero, an optional fifth argument `'hand'` or `'handBack'` follows the submitted right glove with its long axis upright. The first view looks across the palm. The other exposes the curled fingertips from the opposite side. Lavender identifies the prop. Both use a fixed close crop that deliberately leaves the far end of the forearm and prop outside the frame. The rest of the body is hidden. Pair these views with the full-body camera to judge arm movement.

Use `handL` and `handLBack` to inspect the support hand against the other sleeve. The camera tracks the left wrist from either of two fixed headings. The hand can change shape without changing the camera basis. Gold marks the left forearm and hand. Blue shows the opposite sleeve. An overlapping silhouette can still be separated in depth. Step the same frame on both sides before concluding the surfaces cross.

For the Wyrm, Hauler and shared skins, use the [support camera](supportView.md) in place of `geometry.js`. It can identify points on the skinned paws and exposed tires, mark vertices below the ground plane and reproduce the same crop on both takes. The ground plane assumes a flat stage.
