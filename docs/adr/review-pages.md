## ADR-review-pages — Comparisons reach the owner as one decision page (2026-12-02)

**Superseded 2026-12-27 by ADR-motion-lab-reviews:** the owner retired the decision page; reviews are Motion Lab reviews.

**Context.** On 2026-12-02 an agent handed the owner fourteen before / after clips, three feature switches and a
list of letters (`a`, `b`, `c`) for two small changes. The owner could not tell what to look at or what to decide,
and the clips did not even load: the dev server sends `.mp4` as a download, has no range requests, and the files
had their index at the end. The page that finally worked (two clips, a sentence each, a blinking box on what to
watch that fades, the question) was built by hand over many steps.

**Decision.** `scripts/moves/decide.mjs` builds that page from a short JSON spec: per decision a heading, a plain
sentence, the clip re-encoded for the browser with a blinking yellow box and label on the thing to watch (faded out
after `seconds`, 2.5 by default, so the motion plays clean), and the question; it serves only that folder with range
requests and prints a markdown link (`--lan`: the phone opens it). `decide.mjs grid <clip>` draws a labelled pixel
grid on a frame to read the box off. `CLAUDE.md` makes it the rule for every comparison the owner must decide on:
one clip per decision, no variants the owner need not choose between, plain words, never a folder of files.

**Update, same day.** The first run-and-roll hand-over (another session) showed only the close-up of the roll, with no
view of how it reads as the player sees it. So the player's camera is now required: `decide.mjs` takes a
`sheet.mjs --base` folder (`compare.mp4` = the game camera beside the close-up, today over new) and refuses a bare
clip; it also shows the move from other sides (`sheet.mjs --angles`, default right / front / back: one more run per
angle with the camera at a fixed bearing round him, `compare-<angle>.mp4`), labels every clip TODAY / NEW, and plays
each at real speed then 0.4x.

**Update, 2026-12-03: the owner answers on the page.** For the wyrm audit (fourteen problem clips, nothing changed
yet) the page was given, under each clip, a Yes / No and a note, the agent's questions as tap-to-answer choices, and a
button that copies a whole brief for a Claude session (where the work is, what was found, the tools, the owner's
answers). The owner answered all of it from the phone and pasted it back, and asked for that layout on every review
page. `decide.mjs` builds it from the spec (`choices`, `questions`, `brief`, `finding`, `next`); CLAUDE.md makes it
the rule, for audits as well as before / after comparisons. The answers live in the page's browser (localStorage):
answers given on the phone are not on the PC. A rule in CLAUDE.md, not a skill or a memory note, because every chat
reads CLAUDE.md first; the tool does the layout, so no chat has to remember it.

**Consequences.** A hand-over is one command and a short spec instead of an afternoon of ffmpeg and HTML. The box is
fixed in the frame (a thing that travels far leaves it; give it room or use `--follow` on the sheet). The page
reaches the home network only (`--lan`); away from home the owner gets the clip itself (`SendUserFile`) instead.
