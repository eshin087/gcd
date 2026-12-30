# Motion Lab

Use a clean source checkout with `npm ci`. Run `npm run dev`, then open `/scripts/motion/index.html` on that server. Pick a take, choose a camera and click a review question. The game runs in a separate page with its own in-memory storage. The source mode shows actual gameplay and a cyan proposal on the same image. No edits to a fighter are applied by this page.

## One interface for new and resumed reviews

Use the tracked media-free [template](portable.html) for portable pages and versioned collections. Use the [live player](index.html) for streamed recordings with the same review controls. Keep project capture, camera and actor adapters separate. Start from the current branch containing Motion Lab and check upstream changes when resuming. A running server or an old exported page keeps its previous code until refreshed.

1. Run `node scripts/motion/template.mjs` before editing and before handoff. On the shared workstation reread the current Astra master and sibling guide in the Codex templates folder both times. Elsewhere the repository pin works independently. Set `MOTION_LAB_MASTER` to an alternate astra-animation-audit.html path to check that pair. Run the command with exported HTML paths to verify their controls too.
2. For a standard review embed audit-config and audit-data with `embedPage` in portable.js. Set take changes, builds, cameras and a stable notesKey. For a measured collection set collection and measured true, bookScope, reviewLists, baseline and candidate. Provide versions, versionsText and history.reason per take. Keep stable take IDs and source digests for previous, new, original and optional latest versions. Reduced playback leaves the chosen source intact. Accept New clears the note, follow-up and request frame. Undo restores them in this tab. Test both Revisit and More Edits during playback and check late dictation results.
3. Keep a private copy of the previous interface. Retain the origin, recording IDs, round keys, scope, picks, notes and prior versions. Refresh affected active clients without replacing recordings. Never commit private media, feedback, reference guides or the example master. Keep decision exports private.
4. When controls change, reconcile parallel changes in the shared master and guide together. Use stripExample from template.mjs on LF-normalized master text. Inspect the resulting portable.html diff for private content before updating the SHA-256 pins for the raw master, raw guide, normalized shell and live files listed in checkTemplate. Update the live adapter, tests and this guide together. Run `node tests/motioncheck.mjs`. Never resolve a mismatch by merely changing a hash.
5. Verify desktop and phone playback, camera and actor tools, joint markers, 4× detail, slow play, loop, stepping, timeline, event jumps, B swap, W wipe, frame links, dictation, persisted picks and notes, JSON, feedback export and offline reopen. For playable rounds give tested review and training links with controls and idle opponent checked. Label desktop or LAN access and what to inspect. Distinguish recorded gameplay, rig proposals and rendered changes. Visual approval belongs to the owner.

## Shared controls

Use **Play list** for a single pass from the selected take. Every take opens on **ASCII · Player**, in a playlist too, whichever camera the take before was watched from. A take recorded without that view opens on the camera it names. A copied frame link keeps its camera. The page's own address leaves it out, so a reload starts on the player's view as well. Notes and decisions keep playback running. Pause manually to hold a frame. The regular player loops one take. **What changed** uses the take’s `changes` description, falling back to the original hint. A long description and a long list of questions each scroll in their own box, so the film stays on the same screen. A jump brings the question it belongs to into view. Decisions and notes keep the same scope and take keys. Decisions also record the frame, view and camera when available.

**Save page** packages the selected camera, both available recordings, measurements, prompts and starting frame in a self-contained HTML file. Open the file locally. It keeps its own notes. The page and frame JSON omit private feedback. Use **TXT** for feedback. The media-free portable shell in portable.html follows the shared master identified in portable.js. To refresh it, replace only the audit-config and audit-data script bodies with {} and [] respectively, then verify the master hash, live controls and offline round trip together.

## Compare two real builds

From the checkout that contains these tools, run the following with a local Chrome or Edge installation. Supply real game roots with installed dependencies, and a new local output folder per round. Both roots may be the same for a feature flag comparison.

```sh
node scripts/motion/capture.mjs --before=../production --after=../candidate --flags=astraHero=1 --takes=combo,brace --angles=all --out=.moves/arms
node scripts/motion/serve.mjs .moves/arms --port=5364
```

Open the URL printed by the server. Leave out `--after` for a single reference with proposed corrections. The built-in takes are in `takes.js`. `--takes=all` runs the entire set. `--angles=all` records close-up and four gameplay views. `front,side,back,quarter` are model turnarounds. The optional surface renderer uses a separate rig audit checkout and requires an explicit mount when using the capture API. The server defaults to loopback. Use `--lan` only on a trusted network to make these named captures available to other devices. Each browser and origin keeps its own feedback.

Every capture has a seeded frame table, receipt of the current checkout revision, game query, picture digest and image lengths. The pictures are JPEG or WebP. The viewer, the still server and the exports label them by their first bytes. A recording made by another surface renderer can bring a `legend` (a `title` and a list of `[color, text]` pairs) to replace the key under its views. Use clean commits for release comparisons. Set --scope to a distinct ID for a new round. Use --angles=ascii-all for the four matching ASCII camera IDs. Existing game, left, frontgame and right links still work. Archived reviews preload the other gameplay camera recordings one file at a time unless the browser requests reduced data use. Switching views cancels pending reads. Where multiple angles include gameplay, the recorder counts the renderer’s random calls in the back view. A new visible object can make that count differ on a side camera. The inspection render consumes the recorded count so it cannot change the next random reaction. Both game views run with their own original random stream. The tool checks the same seed, frame count, clock, movement, guard, health, invulnerability, event locations, action phases and camera before pairing. A frame comparison does not prove visual approval or a speed improvement. Hardware and scheduling can change individual pixels on repeated runs.

## Review

In **Track a point**, choose **L elbow shift** or **R elbow shift** to isolate arm travel relative to the chest between draws, in centimeters. The ordinary elbow landmark includes the whole body's travel. **Wrist span** compares the distance between sleeve and glove openings in the forearm's local scale. The wrist mesh can bridge this distance. Check the hand surfaces before reporting a detached glove. Compare only at the same sampling rate. The dial for a cuff angle and the width of the bridge answer different questions.

On paired flat Training Room recordings, track **Left knee** or **Right knee** in split view for signed joint height. Near the ground, a short line marks the floor directly under the joint. A red negative value puts the knee pivot below the floor. The inspector still reports travel between frames. Clothing can extend lower than a joint.

| Keys | Action |
| --- | --- |
| Space, ←, → | Play or pause, step back, step forward |
| [ and ] | Previous and next take even in clean view |
| −, + and 1 | Slow down, speed up, return to normal speed |
| J and L | Previous and next labeled review stop |
| E and Shift+E | Next and previous event |
| C and Shift+C | Cycle cameras, including gameplay back, left, front and right |
| T | Trace a joint through the preceding and following 0.2 seconds. A solid path shows earlier positions and a dashed path shows later positions. All samples use this frame’s camera. Only recorded positions appear. |
| W | Wipe between the same two frames. Drag horizontally to reveal the difference. Double-click to center the line. |
| V and A | Cycle comparison modes and switch actor |
| O and H | Hide overlays inline or expand a clean view |
| R and ? | Show the current review questions or all shortcuts |
| N and Shift+N | Write a note or insert a frame reference |
| / | Search across phases, characters and review questions |
| Z | Toggle detail or enlarge the instruction on a recorded interface |
| B | Swap the matched versions at the current frame |
| K and X | Accept or request more edits. More edits focuses the note. Keep original and Revisit are available beside them. Clear preserves the note. A pick counts while another camera of the same take is still loading. On a take that has not shown yet the lab says so and saves nothing. |
| M | Start or stop dictation. Auto frame tags the first phrase with the frame, actor, view and camera. Browser speech recognition can use an online service. |
| U | Skip to the next take without a decision |

For variable-rate simulation, pass an array of positive step durations in seconds as `shot.steps`. The recorder saves the interval that produced each frame as `displayDt`. The review player, motion path and diagnostic samplers use that timing. The two takes must have identical intervals. The frame slider always advances one recorded image at a time. A separate portable viewer that only reads `fps` may play these cases at an even rate.

The orange marker follows the game and the cyan marker follows the second recording or a labeled proposal. The 4× crop and dotted source ring help locate small shifts. The arm direction meter follows the bend around the reach axis. It can change quickly near a straight arm. Inspect the surface before deciding whether that motion looks wrong. The separate transfer view only appears with two compatible skeletons.

**Copy frame link** reopens a paused frame. **Export JSON** includes measurements, clock and selection. **Include frames** adds both recordings as embedded images for import in the portable animation audit template. Large paired recordings can produce files of several hundred megabytes. Wait for the download before changing the take or camera, which cancels an in-progress export. Feedback is independent of capture export. **Copy all for Codex** groups local notes and picks across the round. The review index lists saved takes and can filter them to show just revision requests, notes or either version. Copy and TXT always include every saved take in this round. Save TXT before clearing site data. There is no automatic submission.

## A shared review list

The review server reads `library.json` from the capture folder. The `scope` is the saved feedback key for a round. Use stable, distinct take names and a new scope when revising the footage. A phase card can set `start` to its first take name. An optional `first` list holds the names for a short cross-phase review. Each item in `routes` has an id, title and `items` keyed by take name. The route may override the default camera or questions and shares that take's feedback. A question can specify a `cam` to jump to a particular camera at the same time.

A review can name its own versions and decisions. These fields are optional, and without them both pages read as before.

- `labels` holds the names of the two versions, for example `["PREVIOUS","NEW"]`. The mode buttons, wipe captions, callouts, checks, index page and exports use them. A take’s own `labels` still take precedence.
- `picks` renames the decisions, for example `{"keep":"Accept New","stock":"Keep Previous"}`. The saved keys and the stored words do not change, so decisions from earlier rounds stay readable.
- `routesFirst: true` lists the playlists before the phases on the index page and in the viewer.
- `play` on a take holds one query per version, `{"previous":"level=ash&anatomy=0","new":"level=ash&anatomy=a"}`. With `play.after` set to the port of a running build, the viewer shows the master’s **Play encounter** links for the selected take. They use the address the review was opened at, so they also work from a phone.
- `changes` can contain line breaks. The live viewer keeps them. The portable page shows one paragraph.

Use `kind: "interface"` for full-screen recordings with a HUD. Each optional `regions` entry supplies the first applicable frame `from`, the left edge `x`, the vertical center `y` (both fractions of the original dimensions) and a magnification `scale`. Both panes use the same crop. Clean view always shows the full recording.

### Unobstructed body views

If the selected joint has moved out of frame, press **F** in a recorded comparison. The viewer pauses at that frame and checks the other cameras using just their measurements. It loads the first match and keeps the frame and joint selection. A marker inside a camera may still be occluded by the model.

Press **I** or choose **Body only** to isolate the subject and use Back, Left, Front or Right. Press **I** again to return to the scene from that direction, or to the scene camera the take has when that direction was not filmed. Choosing the other actor also leaves the body view, for the close-up or else that scene camera. When the other actor hides a gesture, the optional Body cameras show the measured surface from the front, back and both sides. They keep the subject’s initial facing and a fixed orthographic scale. They follow the production hips through a jump. Humanoid Body views cancel the shear introduced by the overhead camera while preserving the posture of the rig. The projection is computed from the inverse production root at each frame. Both versions use this one camera. Normal Gameplay and the Anatomy view retain the original presentation. For the dragon and the transforming machine, pass one production world-space bounding box for each frame as the fourth argument to `bodyViews`. Each box uses the three minimum coordinates followed by the three maximum coordinates of the visible model. This keeps the same scale and offset through the full take. Gameplay cameras remain available for judging the original framing and depth. The body views cannot tell you whether a foot slides against the floor.

Record a production gameplay take first. For a humanoid with a geometry renderer, use `bodyViews(gameTake, angle, width / height)` from `record.js` as `referenceViews` on both builds. The angle IDs are `bodyFront`, `bodyLeft`, `bodyRight` and `bodyBack`. Match the gameplay take’s input, time and render draws, then check the pair before adding it to the library.

## New characters or review rounds

Use the exported `launch`, `capture` on the returned object, `saveClip` and `readClip` from `capture.mjs`. Run the recorder from the game root. Mount trusted modules with `launch({recipes:{demo:absoluteFile}})`. Call `capture(root,spec,shot,{recipe:'demo',flags})`. The same input module runs in both builds.

- `spec` contains a short alphanumeric take name (hyphens and underscores are allowed), actor (`player` or `boss`), build label and angle. Set `screen:true` to capture the game's own interface. Set `expect` to a game property that must be active.
- `shot` supplies level, frames, optional fps, camera radius, target offset and game query. A module may export `prepare(game,shot,tick)`, `input(game,shot)` returning a zero-based input function, `playerPoints(game)` for extra hero landmarks, `points(game)` for extra boss landmarks and `inspect(game,index)` for optional per-frame observations. The recorder advances the game after input. Do not tick twice. Always close the recorder in a finally block.
- On recordings at least 1920 pixels wide, the viewer can decode up to three upcoming frames per pane ahead of playback. It skips this for unsupported browsers and limits the moving window on low-memory devices.
- Each pair must pass `checkPair(a,b)` from `pair.js`. Set `spec.traceDraws` on the gameplay view and pass that recording’s `draws` array as `referenceDraws` on other cameras of the same build. Check extra views with `checkPair(back,side,{acrossViews:true})`. A surface comparison uses the original camera table as `referenceViews` and mounts the separate diagnostic renderer as `geometry`. The optional camera modules supply the full surface, right hand (`hand`, `handBack`), left wrist (`handL`, `handLBack`) and support on the ground plane. A hand camera rides on the hand it shows. When a new stance carries that hand elsewhere, record both versions without `referenceViews`: the pair passes through one lens, and the markers, crops and exports of each film use its own view. Use only supported rigs. A body hidden by its own skin cannot be judged from an inferred bone position.
- A pair agrees on every rule of the fight. Only a contact point and the camera may land less than a millimetre apart, since another stance starts the same blow from elsewhere. When a correction gives one press another attack, set `spec.departs` to that frame on both builds. The clock and the camera still match to the end, so give both builds one camera path. Everything before that frame matches in full, and the viewer names both attacks after it. Say in the take's `changes` that the attack itself differs.
- Write `library.json` last, next to the capture files. Include `title`, `round`, a stable `scope`, optional `phases` with unique string IDs and titles, and `takes`. An optional `first` array of unique take names produces the short route. Group related takes by `group`, use unique names across the review, set `sourceTake` when reusing a base recording under another review name, and provide `review` as a list of zero-based frame, point and text objects. `angles` maps each angle to one or two clip IDs in playback order. Set `kind` to `interface` for a full desktop HUD or `effect` for effect comparisons. IDs refer to local .frames and .json.gz pairs. Never put source videos, user notes or absolute paths in the manifest.

Run `node tests/motioncheck.mjs`. In a browser, load a take, play, scrub, switch cameras, reload a note, copy a paused frame link and open the exported data in the portable audit template. Repeat in the narrow layout. Close the review server when done. The review folder can then be removed without changing the game.

## Visual index

Once every take has a review question, run `node scripts/motion/buildFrames.mjs <review-directory>` to generate a searchable set of marked frames. Supply a free browser debugging port after the folder to override 9674. The generator opens the existing archive with a fresh browser profile. It captures just the image area and the viewer’s own labels and pointers. Set a take's optional `card` to a zero-based question number to feature a specific moment. The default is its first question.

Restart the review server and choose **Browse marked frames**. Search by character, joint or question, filter by review group or saved feedback, then open a card to pause on the same frame. The browser’s Back button returns to the filters. The playlist filter chooses which takes to display. Each card opens the take in its original phase. Use **[** and **]** to turn pages, and **/** for search.

The local archive contains the generated `review-card-*.jpg` images and the final `review-cards.json` file. Keep them with the recordings. The server checks each card’s digest and the matching archive. A different library ignores the old set. Regenerate the images after changing a guide, a recording or a pointer. No cards are needed to play the recordings.

For an airborne subject that exits **Close-up**, a capture recipe can set `shot.closeHeight` to a list of world heights, one per frame. Use one track from the production recording on both sides. The distance and direction stay fixed. Play the matched gameplay view to check how far the actor really travels above the floor.
