## 2026-12-03 — The decision page takes the owner's answers and copies a brief for Claude (tools/review-page-answers, ADR-review-pages)

**Goal:** the wyrm audit's review page (fourteen problem clips, nothing changed yet) was given by hand, under each clip, a
Yes / No and a note, the agent's questions as tap-to-answer choices, and one button that copied a whole brief for a Claude
session. The owner answered all of it from the phone, pasted it back, called it "very helpful" and asked that every future
review page work the same way.

**Built:** `scripts/moves/decide.mjs` makes that part of every page. The spec gains `choices` (per item or for the whole
page; default Yes / No), `questions` (`{ q, options, multi }`, each with a note box), `brief` (what a fresh chat needs;
the tool adds the folder, the branch and the command), `finding` (per item, copied with its answer; default `text`) and
`next`. The page keeps the answers in localStorage (a reload loses nothing) and the yellow "Copy everything for Claude"
button copies the brief, every decision with its answer, note and source clip, the answers and `next`. Over plain http
on a phone the clipboard API is refused (not a secure context): the button then falls back to `execCommand('copy')`
from the opened text box, and says so if that fails too.

**Where the rule lives:** CLAUDE.md, the decision page bullet (every chat reads it first), plus `scripts/moves/README.md`,
the animate-move skill and ADR-review-pages. Chosen over a skill (loaded only when an agent thinks it fits) or a memory
note (only on this PC, and only a reminder): the tool builds the layout, so no chat has to remember it.

**Files:** `scripts/moves/decide.mjs`, `scripts/moves/README.md`, `CLAUDE.md`, `.claude/skills/animate-move/SKILL.md`,
`docs/adr/review-pages.md`.

**Tested by:** a two-item test page in the browser pane: the buttons light and toggle, notes and both kinds of question
reach the copied text, the answers survive a reload; `npm test -- --only changelogcheck`.

**Next / open:** the answers live in the browser that gave them (phone answers are not on the PC). The old wyrm audit
page was built with a one-off script (`.moves/film/inject.mjs` in the wyrm-audit worktree); later pages need none.
