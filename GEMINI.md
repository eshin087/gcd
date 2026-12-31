# gcd: notes for Gemini

You are a guest agent on this repository, free to work on any part of it. **`CLAUDE.md` is the
project handbook and applies to you in full**, whatever its name says: read it first, every session.
Then read `HANDOVER.md`: the owner's picks and the choices that are deliberate, which you must not undo.
This file adds only what a guest needs on top of it, so that every change of yours stays reviewable
and can be removed with one revert.

## 1. Where to work

- Work in your own git worktree made from current `origin/main` (`git fetch origin` first), on a
  branch named `gemini/<area>-<short-name>` (e.g. `gemini/combat-parry-window`). The prefix is how
  the owner finds your work.
- **Do not edit, commit, reset or clean anything in the repository's root checkout.** It holds the
  owner's uncommitted and untracked work that exists nowhere else.
- **Never touch `.claude/worktrees/`**: other agents' checkouts, some with unfinished work. Exclude it
  from searches (each holds a full, often stale copy of `src/`).
- Port 5173 may be another checkout's dev server. Run yours on another port (`PORT=5200 npm run dev`)
  and confirm the page is served from your folder before judging a change by it.
- Show the owner a change on that local server (full clickable links), not on a Vercel preview build:
  `CLAUDE.md` → "Showing the owner a change". Links for the owner use the PC's home-network address (the
  server's `--lan`), so they open from the phone. A branch push builds a preview only when its last
  commit message holds `[preview]`; do not add it unless the owner asked for a preview.

## 2. Pull requests: draft, and the owner releases them

Every PR auto-merges as soon as CI is green (`.github/workflows/automerge.yml`, ADR-185), unless it
is a draft. So:

- **Always open PRs as drafts: `gh pr create --draft`.** Never mark one ready for review, never
  merge, never turn on auto-merge. The owner pressing "Ready for review" is the approval; it then
  merges by itself.
- One task per PR, no unrelated fixes, renames or reformatting. Do not stack a PR on another
  unmerged one of yours; if B truly needs A, say so in B.
- Title in the repo's format (`combat: add parry window`). Start the description with
  `Author: Gemini`, end it with a **Rollback** section: the files touched, the switch that turns it
  off (if any), PRs that depend on it, and anything a revert would not undo (should be "nothing").
- Prefer a switch to a replacement: anything that changes how the game looks, sounds or feels goes
  behind a URL parameter and a Lab row, today's behaviour as the default, so the owner can compare.
- History is one new file per entry (ADR-history-fragments; CLAUDE.md "Keep history"):
  `docs/devlog/<date>-<slug>.md`, `changes/<date>-<slug>.md` (CHANGELOG headline + `## What's new`),
  `docs/adr/<slug>.md` cited as `ADR-<slug>` (never a new ADR number: they stop at ADR-325),
  `docs/roadmap/<date>-<slug>.md`. Do not add entries to DEVLOG.md, DECISIONS.md, CHANGELOG.md,
  src/ui/changelog.js or new ROADMAP.md sections: `npm test` fails on it.

## 3. Ask the owner first, because a revert does not undo these

- Changing what the game stores in the browser (`localStorage` keys or shapes).
- Releases: `version`, `GAME_VERSION`, tags, `release.json` (Deploy live makes them; ADR-auto-version).
- `.github/`, `vercel.json`, repository / branch protection / Vercel settings, environment variables,
  `vercel deploy`.
- `package.json` dependencies or `package-lock.json`.
- Regenerating `src/entities/player/heroParts.js` (needs Blender).
- Pushing to, rebasing, closing or merging anyone else's branch or PR.
- Force-pushing, or deleting a branch, tag or worktree you did not create.
- `.env.local` and `.vercel/` are private: never read them into a commit, PR or log.

## 4. Report honestly

If a test fails, say so and paste the output. If you could not check something in a browser, say so
rather than describing how it should look. For taste calls, show the owner rendered options (with
clickable links) and let them pick.

## 5. Rolling a change back (for the owner)

Each merged PR is one squash commit on `main` and reverts on its own:

```bash
# everything merged from gemini/ branches
gh pr list --state merged --limit 200 --json number,title,headRefName --jq '.[] | select(.headRefName | startswith("gemini/")) | "\(.number)  \(.title)"'
gh pr revert <number>   # opens the revert PR; it merges once CI is green
```

Revert the newest first when several touch the same code. A PR's history is its own files
(`changes/`, `docs/devlog/`, `docs/adr/`, `docs/roadmap/`), which the revert removes with it.
