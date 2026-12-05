## 2026-12-02 — The decision page for comparison clips, and the rule that agents use it (claude/player-joins-feet-338103, ADR-review-pages)

**Goal:** the owner was confused by a pile of comparison clips and switch letters (the joins / feet films) and asked
for every future comparison to come as one page: text, a box on what to watch, the clip, the question. And a rule so
no agent skips it.

**Built:** `scripts/moves/decide.mjs`: `grid <clip>` (a frame with a labelled 100 px grid to pick the box),
`<spec.json>` builds the clips (re-encoded with the index first; the box and label drawn on a keyed layer that fades
out after `seconds`) and the page, then serves only that folder with range requests (`--lan` for the phone;
`--no-serve` to only build). What went wrong on the way (the reasons for its design): the dev server cannot serve
video (`.mp4` as a download, no ranges), so the page has its own server; `drawbox` on a transparent layer leaves the
alpha at 0, so the box is drawn on opaque black, keyed out, then faded; `localhost` can resolve to another server's
IPv6 socket, so the check uses `127.0.0.1`.

**Same day, second pass:** the run / roll session's hand-over had no player camera, so the tool now REQUIRES it: it is fed a
`sheet.mjs --base` folder and refuses a bare clip. `sheet.mjs` gained `--angles right,front,back,left | none` (default
right, front, back): the same deterministic run once more per angle, the camera at a fixed bearing round the hero (the
four sides' placement, world and boss drawn so the ground shows the feet; `page.js angleFrame`), `clip-<angle>.mp4`
and, with `--base`, `compare-<angle>.mp4`. The page shows the player's camera beside the close-up, then the other
sides, every clip labelled TODAY / NEW and played at real speed then 0.4x. The front view is the tightest (his hat
and sword arm fill it): the camera sits 3 x his height away.

**Rule:** `CLAUDE.md` "Hand every comparison over as a decision page"; also in `scripts/moves/README.md` and the
`animate-move` skill's "What goes to the owner".

**Files:** `scripts/moves/decide.mjs`, `scripts/moves/sheet.mjs`, `scripts/moves/page.js`, `scripts/moves/README.md`, `CLAUDE.md`, `.claude/skills/animate-move/SKILL.md`.
**Tested by:** run by hand on the joins / feet clips (built, served, played in the browser pane, range requests
answered, the box faded); no suite covers the tool (it needs ffmpeg and clips).
**Next / open:** `show=` review links for things that are not a clip (a look in the arena) still go as links
(ADR-review-links); a spec helper that takes a `sheet.mjs` compare folder directly could save the box-picking step.
