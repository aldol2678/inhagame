import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

// Decided on 2026-12-24: a pull request is measured against the main commit it starts
// from, with the original budgets. The cost added since the original #365 baseline is
// reported next to it (north-walkway-since-october.json) and compared by hand.
export const OCTOBER_BASELINE = '2b9a09615f7986e3d5e5b93d731fba21f33afbdd';
export const REVIEWED_RELEASE_BRANCH = 'release/2026-10-13-ci-runtime-diagnostics';
export const REVIEWED_RELEASE_BASE = '2ceb251c11538c80dcfc020c4af4b91948e2caf2';
export function selectWalkwayBaseline({headRef = '', baseSha = '', mergeBase = ''} = {}) {
  if (headRef === REVIEWED_RELEASE_BRANCH) {
    if (baseSha !== REVIEWED_RELEASE_BASE) throw new Error('Unreviewed release base: fail closed');
    return REVIEWED_RELEASE_BASE;
  }
  if (headRef.startsWith('release/')) throw new Error('Unreviewed release branch: fail closed');
  if (!/^[0-9a-f]{40}$/.test(mergeBase)) throw new Error('The main commit this pull request starts from is unknown: fail closed');
  return mergeBase;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const baseSha = process.env.WALKWAY_PR_BASE ?? '';
  const mergeBase = /^[0-9a-f]{40}$/.test(baseSha) ? execFileSync('git', ['merge-base', 'HEAD', baseSha], {encoding: 'utf8'}).trim() : '';
  console.log(selectWalkwayBaseline({headRef: process.env.WALKWAY_HEAD_REF, baseSha, mergeBase}));
}
