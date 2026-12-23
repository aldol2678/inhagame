import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PLAYWRIGHT_DEPS_PATH, PLAYWRIGHT_DEPS_SUITES} from './world-path-contract.mjs';
import {loadContract} from './suite-contract.mjs';
import {GROUPS, select} from './group-filter.mjs';
import {declaredPaths, matchPath} from './phone-surface-scope.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
// As written by actions/runner-images configure-apt-sources.sh.
const RUNNER_MIRRORS = 'http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n';
const OFFICIAL_FALLBACK = 'https://archive.ubuntu.com/ubuntu/\tpriority:2';
const DEMOTED = RUNNER_MIRRORS.replace('priority:1', 'priority:9');

function exercise(t, scenario, {args = ['chromium'], mirrorList = RUNNER_MIRRORS, budget} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'world-deps-prefetch-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const bin = join(dir, 'bin'), mirrors = join(dir, 'apt-mirrors.txt');
  mkdirSync(bin);
  writeFileSync(join(dir, 'trace'), '');
  for (const name of ['update', 'download']) writeFileSync(join(dir, name), '0');
  if (mirrorList) writeFileSync(mirrors, mirrorList);
  // Neither apt nor Playwright is invoked by this test; simulate their observable outcomes.
  const helper = String.raw`#!/usr/bin/env bash
set -eu
count() { local n; n=$(( $(cat "$FIXTURE/$1") + 1 )); echo "$n" > "$FIXTURE/$1"; echo "$n"; }
case "$(basename "$0")" in
sudo) printf 'sudo %s\n' "$*" >> "$FIXTURE/trace"; exec "$@" ;;
timeout) printf 'timeout %s\n' "$*" >> "$FIXTURE/trace"; shift 2; exec "$@" ;;
sed) if [[ "$SCENARIO" == sed-fails && "$1" == -i ]]; then exit 7; fi; exec /usr/bin/env PATH="$REAL_PATH" sed "$@" ;;
npx)
  printf 'npx %s (%s)\n' "$*" "$PWD" >> "$FIXTURE/trace"
  case "$SCENARIO" in
    installed) echo 'All system dependencies are installed.' ;;
    unreadable) echo 'npm error could not determine executable to run'; exit 1 ;;
    wrong-exit) printf 'Missing system dependencies (1):\n  libc6\n'; exit 2 ;;
    no-header) printf 'Some other text\n  libc6\n'; exit 1 ;;
    short-count) printf 'Missing system dependencies (1):\n  libc6\n  libpango-1.0-0\n'; exit 1 ;;
    long-count) printf 'Missing system dependencies (3):\n  libc6\n'; exit 1 ;;
    extra-line) printf 'Missing system dependencies (1):\n  libc6\nwarning: something\n'; exit 1 ;;
    installed-but-failed) echo 'All system dependencies are installed.'; exit 1 ;;
    *) printf 'Missing system dependencies (3):\n  libpango-1.0-0\n  libstdc++6\n  libglib2.0-0t64\n'; exit 1 ;;
  esac ;;
apt-get)
  printf 'apt %s\n' "$*" >> "$FIXTURE/trace"
  case "$*" in
    *'update -qq') case "$SCENARIO:$(count update)" in update-error:*) exit 100 ;; slow-update:1|update-stuck:*) exit 124 ;; esac ;;
    *--download-only*) case "$SCENARIO:$(count download)" in download-error:*) exit 100 ;; slow-download:[12]|slow-once:1|sed-fails:1|download-stuck:*) exit 124 ;; esac ;;
    *) exit 99 ;;
  esac ;;
*) exit 98 ;;
esac
`;
  for (const name of ['sudo', 'timeout', 'npx', 'apt-get', 'sed']) writeFileSync(join(bin, name), helper, {mode: 0o755});
  const run = spawnSync('bash', [join(root, PLAYWRIGHT_DEPS_PATH), ...args], {encoding: 'utf8',
    env: {...process.env, PATH: bin + ':' + process.env.PATH, FIXTURE: dir, SCENARIO: scenario, REAL_PATH: process.env.PATH,
      APT_MIRRORS_FILE: mirrors, ...(budget === undefined ? {} : {PREFETCH_BUDGET_SECONDS: String(budget)})}});
  const trace = readFileSync(join(dir, 'trace'), 'utf8');
  return {status: run.status, output: run.stdout + run.stderr, trace,
    updates: (trace.match(/^apt .*update -qq$/gm) ?? []).length,
    downloads: (trace.match(/^apt .*--download-only/gm) ?? []).length,
    mirrors: existsSync(mirrors) ? readFileSync(mirrors, 'utf8') : null};
}

test('it downloads exactly what Playwright reports missing, without installing anything', t => {
  const r = exercise(t, 'normal', {args: ['webkit']});
  assert.equal(r.status, 0, r.output);
  assert.match(r.trace, /^npx --no-install playwright install-deps --dry-run webkit \(.*apps\/world\/tests\/browser\)$/m);
  assert.match(r.trace, /--no-install-recommends --download-only install libpango-1\.0-0 libstdc\+\+6 libglib2\.0-0t64$/m);
  assert.deepEqual([r.updates, r.downloads, r.mirrors], [1, 1, RUNNER_MIRRORS]);
  // Every apt call is bounded, and the lists are fresh before Playwright is asked.
  assert.equal((r.trace.match(/^timeout --kill-after=5s 60s apt-get /gm) ?? []).length, 2);
  // timeout runs as root too; otherwise it could not stop apt on the runner.
  assert.equal((r.trace.match(/^sudo timeout --kill-after=5s 60s apt-get /gm) ?? []).length, 2);
  assert.match(r.trace, /^timeout --kill-after=5s 60s npx /m);
  assert.ok(r.trace.indexOf('update -qq') < r.trace.indexOf('npx'));
});
test('a timed-out transfer resumes on the fallback mirror', t => {
  const update = exercise(t, 'slow-update'), download = exercise(t, 'slow-download'), noList = exercise(t, 'slow-once', {mirrorList: null});
  assert.deepEqual([update.status, update.updates, update.downloads, update.mirrors], [0, 2, 1, DEMOTED]);
  assert.deepEqual([download.status, download.updates, download.downloads, download.mirrors], [0, 1, 3, DEMOTED]);
  assert.deepEqual([noList.status, noList.downloads, noList.mirrors], [0, 2, null]);
  for (const r of [update, download, noList]) assert.doesNotMatch(r.output, /::warning::/);
  assert.match(download.output, /next: the fallback mirror/);
  assert.match(noList.output, /next: the same mirrors/);
});
test('only the exact runner mirror list is changed, and a failed change is not reported as a switch', t => {
  for (const mirrorList of [
    RUNNER_MIRRORS.replace(OFFICIAL_FALLBACK, 'https://untrusted.invalid/archive.ubuntu.com\tpriority:2'),
    RUNNER_MIRRORS.replace(OFFICIAL_FALLBACK, 'https://archive.ubuntu.com.untrusted.invalid/ubuntu/\tpriority:2'),
    RUNNER_MIRRORS.replace(OFFICIAL_FALLBACK + '\n', ''),
    RUNNER_MIRRORS.replace('http://azure.', 'http://other.azure.')
  ]) {
    const r = exercise(t, 'slow-once', {mirrorList});
    assert.deepEqual([r.status, r.downloads, r.mirrors], [0, 2, mirrorList]);
    assert.match(r.output, /next: the same mirrors/);
  }
  const failed = exercise(t, 'sed-fails');
  assert.deepEqual([failed.status, failed.downloads, failed.mirrors], [0, 2, RUNNER_MIRRORS]);
  assert.match(failed.output, /next: the same mirrors/);
});
test('the whole prefetch stays inside its time budget', t => {
  const script = readFileSync(join(root, PLAYWRIGHT_DEPS_PATH), 'utf8');
  assert.match(script, /PREFETCH_BUDGET_SECONDS:-150\}/);
  const short = exercise(t, 'normal', {budget: 40}), none = exercise(t, 'normal', {budget: 8});
  const limits = [...short.trace.matchAll(/^timeout --kill-after=5s (\d+)s /gm)].map(match => Number(match[1]));
  assert.equal(limits.length, 3);
  assert.ok(limits.every(limit => limit <= 35 && limit >= 5), limits.join());
  assert.deepEqual([none.status, none.trace], [0, '']);
  assert.match(none.output, /::warning::/);
});
for (const [scenario, message, counts] of [
  ['update-error', /package lists could not be refreshed/, [1, 0]],
  ['update-stuck', /package lists could not be refreshed/, [3, 0]],
  ['unreadable', /did not list its packages/, [1, 0]],
  ['wrong-exit', /did not list its packages/, [1, 0]],
  ['no-header', /did not list its packages/, [1, 0]],
  ['installed-but-failed', /did not list its packages/, [1, 0]],
  ['short-count', /list is incomplete/, [1, 0]],
  ['long-count', /list is incomplete/, [1, 0]],
  ['extra-line', /list is incomplete/, [1, 0]],
  ['download-error', /download did not finish/, [1, 1]],
  ['download-stuck', /download did not finish/, [1, 3]]
]) test(scenario + ' warns and leaves the job to Playwright', t => {
  const r = exercise(t, scenario);
  assert.equal(r.status, 0, r.output);
  assert.match(r.output, /::warning::/);
  assert.match(r.output, message);
  assert.deepEqual([r.updates, r.downloads], counts);
});
test('nothing is downloaded when the packages are installed or the call is wrong', t => {
  const done = exercise(t, 'installed');
  assert.deepEqual([done.status, done.downloads], [0, 0]);
  assert.doesNotMatch(done.output, /::warning::/);
  for (const args of [[], ['--with-deps'], ['firefox']]) {
    const r = exercise(t, 'normal', {args});
    assert.deepEqual([r.status, r.trace], [2, '']);
  }
});
test('every workflow prefetches right before the unchanged Playwright install', () => {
  const command = /^(?:cd apps\/world\/tests\/browser && )?npx (?:--no-install )?playwright install (?:--[a-z-]+ )*--with-deps (?:--[a-z-]+ )*(chromium|webkit)$/;
  let installs = 0;
  const notTriggered = [];
  for (const file of readdirSync(join(root, '.github/workflows')).filter(name => name.endsWith('.yml'))) {
    const lines = readFileSync(join(root, '.github/workflows', file), 'utf8').split('\n').map(line => line.trim());
    lines.forEach((line, i) => {
      if (line.startsWith('#') || !/playwright install\b/.test(line)) return;
      const browser = line.match(command)?.[1];
      assert.ok(browser, file + ': unexpected install ' + line);
      assert.equal(lines[i - 1], 'bash "$GITHUB_WORKSPACE/' + PLAYWRIGHT_DEPS_PATH + '" ' + browser, file);
      installs++;
    });
    const yaml = lines.filter(line => !line.startsWith('#')).join('\n');
    if (!yaml.includes(PLAYWRIGHT_DEPS_PATH + '" ')) continue;
    if (/\npull_request:\n(?!paths:)/.test(yaml)) continue; // no path filter: it always runs
    // The pull_request block comes first; a push block must not start reacting to CI helpers.
    const [, pullRequest = '', rest = ''] = yaml.match(/\npull_request:\n([\s\S]*?)\n(push:[\s\S]*?\n)?permissions:/) ?? [];
    if (!pullRequest.includes("'" + PLAYWRIGHT_DEPS_PATH + "'") && !pullRequest.includes("'.github/actions/setup-world-browser/**'")) notTriggered.push(file);
    assert.ok(!rest.includes(PLAYWRIGHT_DEPS_PATH), file);
  }
  assert.ok(installs > 0);
  // This 60-minute review is meant for character changes and releases only, so a helper change does not start it.
  assert.deepEqual(notTriggered, ['private-character-acceptance.yml']);
  const action = readFileSync(join(root, '.github/actions/setup-world-browser/action.yml'), 'utf8');
  const prefetch = action.indexOf(PLAYWRIGHT_DEPS_PATH + '" "$PLAYWRIGHT_BROWSER"');
  assert.ok(prefetch > 0 && prefetch < action.indexOf('playwright install $PLAYWRIGHT_INSTALL_ARGS'));
});
test('the suites that install a browser run when the prefetch script changes', () => {
  const {suites} = loadContract();
  const withDeps = jobs => JSON.stringify(jobs ?? []).includes('--with-deps');
  const consumers = Object.entries(suites).filter(([, entry]) => withDeps(entry.execution) || withDeps(entry.groupExecution)).map(([id]) => id);
  assert.deepEqual([...PLAYWRIGHT_DEPS_SUITES].sort(), consumers.sort());
  for (const id of PLAYWRIGHT_DEPS_SUITES) {
    const entry = suites[id];
    assert.equal(select(entry.group, [PLAYWRIGHT_DEPS_PATH]).suites[id], true, id);
    if (!GROUPS[entry.group].legacy[id]) continue;
    const yaml = readFileSync(join(root, '.github/workflows', entry.workflow), 'utf8').replace(/^\s*#.*\n/gm, '');
    assert.ok(declaredPaths(yaml, entry.name).some(path => matchPath(path, PLAYWRIGHT_DEPS_PATH)), id);
  }
});
