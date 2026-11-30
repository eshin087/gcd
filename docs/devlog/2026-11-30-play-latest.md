## 2026-11-30 — `play-latest`: the newest `main` on localhost, in a folder nobody edits (`docs/play-latest-rule`)

**Goal:** the owner tests every merged PR on their PC before pressing Deploy live (ADR-319). Their first
try, `git pull` in the main checkout, stopped with "local changes": that folder held unfinished Halcyon
edits that the 77 new merges also touched, so the foundry level never appeared. They want a way that is
automatic and cannot collide with anyone's work.

**Changed:** no game code. A script outside the repo, `E:\Vibe Coding\play-latest.ps1` (and a double-click
`play-latest.cmd`): clone `eshin087/gcd` into `E:\Vibe Coding\gcd-latest` the first time, then every run
`fetch`, `checkout -f --detach origin/main`, `clean`, `npm install`, `npm run dev` with `PORT=5180`.
5173 stays the work-in-progress server (it was taken by someone's `node scripts/serve.mjs` when this was
set up), so the two never show each other's code. The dev server reads files from disk, so if 5180 is already
serving, the script only updates the folder and says to reload the page. CLAUDE.md ("Deploy live", the next bullet) tells agents to point the owner to it and never to
`git pull` the main checkout or work in `gcd-latest`.

**Why outside the repo:** it works before any PR merges, costs no CI or Vercel run, and the folder it
resets must never be a place anyone works.

**Open / next:** nothing checks that a given level is in the served build; the owner looks. If a merge adds a
package, the running server keeps its old modules until it is restarted.
