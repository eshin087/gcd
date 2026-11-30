// vercel.json's `ignoreCommand`: whether Vercel builds this push. Exit 0 = skip it, exit 1 = build it.
//
// - A push to main deploys, unless its last commit touches only docs / *.md / tests / .github / .claude.
// - A push to any other branch builds NOTHING, unless its last commit message holds "[preview]":
//   a preview build is asked for, never a side effect of pushing (CLAUDE.md "Showing the owner a change").
// Anything this cannot work out builds, as before the gate. tests/gatecheck.mjs holds it to this.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const PRODUCTION_BRANCH = 'main';
export const ASK = '[preview]';

const DOCS_ONLY = ['diff', '--quiet', 'HEAD^', 'HEAD', '--', '.', ':(exclude)docs', ':(exclude)*.md', ':(exclude).github', ':(exclude)tests', ':(exclude).claude'];
// true when the last commit touches nothing a build would show
const docsOnly = () => {
  try {
    execFileSync('git', DOCS_ONLY, { stdio: 'ignore' });
    return true;
  } catch {
    return false; // a difference, or no parent commit to compare with: build
  }
};

// ref: the branch Vercel is building ('' when it gives none); message: the last commit's message
export function decide({ ref, message, isDocsOnly = docsOnly }) {
  if (ref && ref !== PRODUCTION_BRANCH) {
    return message.includes(ASK)
      ? { build: true, why: `branch ${ref}: the commit message asks for a preview (${ASK})` }
      : { build: false, why: `branch ${ref}: no ${ASK} in the commit message` };
  }
  return isDocsOnly()
    ? { build: false, why: `${ref || 'no branch given'}: the last commit touches only docs / tests` }
    : { build: true, why: `${ref || 'no branch given'}: the last commit touches the game` };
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
