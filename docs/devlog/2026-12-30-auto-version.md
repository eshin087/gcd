## 2026-12-30 — The version number moves by itself, and Deploy live cuts the release (`claude/auto-version`, ADR-auto-version)

**Goal.** The owner saw a new deploy still call itself v0.4.0 and asked for versions with no manual step.

**What changed.** The version is worked out from the release tags and a `bump:` line in each change file. `main`
shows `0.5.0-dev.N`; Deploy live tags the release, writes the GitHub Release and gives `live` a `release.json`.
WHAT'S NEW goes by release. `npm run history -- release` is removed.

**Why this way.** Nothing is committed to `main`, so no branch protection to pass and no open PR falls behind.
The commit on `live` keeps the author of main's commit, because Vercel can refuse one it does not know.

**Files:** `scripts/version.mjs`, `scripts/release.mjs` (new), `scripts/history.mjs`, `scripts/build.mjs`,
`scripts/serve.mjs`, `src/ui/changelog.js`, `.github/workflows/deploy-live.yml`, `package.json`.

**Tested by:** `node tests/versioncheck.mjs .` (a real release on a git repository of its own: merges, a second
press, a failed push, the site's shallow clone, the game's list); `changelogcheck`, `gatecheck`, `pagecheck`.

**Next.** The first Deploy live after this merges releases 0.5.0.
