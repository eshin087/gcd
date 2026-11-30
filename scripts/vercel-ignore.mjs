// vercel.json's `ignoreCommand`: whether Vercel builds this push. Exit 0 = skip it, exit 1 = build it.
//
// - A push to `live` (Vercel's production branch) always builds: only the "Deploy live" workflow
//   (.github/workflows/deploy-live.yml) moves it, when the owner asks, so every push there is a deploy
//   someone asked for (ADR-319). It may carry many merges at once, so the last commit's diff says
//   nothing about whether the game changed: it builds.
// - A push to any other branch, `main` included, builds NOTHING, unless its last commit message holds
//   "[preview]": a preview build is asked for, never a side effect of pushing or merging
//   (CLAUDE.md "Showing the owner a change").
// Anything this cannot work out builds, as before the gate. tests/gatecheck.mjs holds it to this.
import { pathToFileURL } from 'node:url';

export const PRODUCTION_BRANCH = 'live';
export const ASK = '[preview]';

// ref: the branch Vercel is building ('' when it gives none); message: the last commit's message
export function decide({ ref, message }) {
  if (ref === PRODUCTION_BRANCH) return { build: true, why: `${ref}: a deploy, asked for with the Deploy live workflow` };
  if (ref) {
    return message.includes(ASK)
      ? { build: true, why: `branch ${ref}: the commit message asks for a preview (${ASK})` }
      : { build: false, why: `branch ${ref}: no ${ASK} in the commit message (production deploys from ${PRODUCTION_BRANCH})` };
  }
  return { build: true, why: 'no branch given: building' };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let verdict;
  try {
    verdict = decide({ ref: process.env.VERCEL_GIT_COMMIT_REF || '', message: process.env.VERCEL_GIT_COMMIT_MESSAGE || '' });
  } catch (e) {
    verdict = { build: true, why: `the gate failed (${e?.message}): building` };
  }
  console.log(`vercel-ignore: ${verdict.build ? 'build' : 'skip'} (${verdict.why})`);
  process.exit(verdict.build ? 1 : 0);
}
