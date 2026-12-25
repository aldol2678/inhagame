import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GROUPS, outputKey, runAllPaths, select } from './group-filter.mjs';
import { declaredPaths, GUARDED_WORKFLOWS, matchPath } from './phone-surface-scope.mjs';
import { contractPaths, describeChecks, describeExecution, GUARD, loadContract, parseJobs, parseWorkflow, standaloneState, suiteJobs } from './suite-contract.mjs';

const contract = loadContract();
const entries = Object.entries(contract.suites);
const url = file => new URL('../workflows/' + file, import.meta.url);
// Comment lines inside a paths block would end the parse early; drop them first.
const read = file => readFileSync(url(file), 'utf8').replace(/^\s*#.*\n/gm, '');
const guardFor = (name, env = {}) => Object.hasOwn(GUARDED_WORKFLOWS, name) ? [{ ...GUARD, env: { ...GUARD.env, ...env } }] : [];

// Nothing at workflow level may narrow, cancel or re-permission a run.
function checkWorkflow({ events, permissions, concurrency }, manual, label) {
  assert.deepEqual(events, manual ? ['pull_request', 'workflow_dispatch'] : ['pull_request'], label + ' triggers');
  assert.deepEqual(permissions, ['contents: read'], label + ' permissions');
  assert.match(concurrency.group, /^[a-z0-9-]+-\$\{\{ github\.event\.pull_request\.number(?: \|\| github\.ref)? \}\}$/, label + ' concurrency');
  assert.deepEqual(concurrency, { group: concurrency.group, 'cancel-in-progress': 'true' }, label + ' concurrency');
  return concurrency.group.split('$')[0];
}
function checkStandalone(suite, text) {
  const { workflow: file, name, paths, checks, execution, manual } = contract.suites[suite];
  assert.deepEqual(declaredPaths(text, name), paths, file + ' paths differ from suite-contract.json');
  const parsed = parseWorkflow(text), jobs = Object.values(parsed.jobs);
  const actual = describeChecks(jobs);
  assert.deepEqual(actual.checks, checks, file + ' checks differ from suite-contract.json');
  assert.deepEqual(describeExecution(jobs), execution, file + ' execution differs from suite-contract.json');
  assert.deepEqual(actual.guards, guardFor(name), file + ' phone-scope guard');
  return checkWorkflow(parsed, manual, file);
}

// The selector and the gate below are the only things a group may add to a suite's jobs.
function checkSelector(id, job, manual) {
  const keys = Object.keys(GROUPS[id].suites).map(outputKey);
  const command = 'node .github/ci/group-filter.mjs ' + id + ' >> "$GITHUB_OUTPUT"';
  const sha = '${{ github.event.pull_request.head.sha' + (manual ? ' || github.sha' : '') + ' }}';
  assert.deepEqual(job, {
    'runs-on': 'ubuntu-latest', 'timeout-minutes': '5',
    outputs: keys.map(key => key + ': ${{ steps.filter.outputs.' + key + ' }}'),
    steps: [
      { uses: 'actions/checkout@v4', with: { ref: sha, 'fetch-depth': '0', 'persist-credentials': 'false' } },
      { uses: 'actions/setup-node@v4', with: { 'node-version': '24.19.0' } },
      { run: ['node --test .github/ci/group-filter.test.mjs'] },
      { id: 'filter',
        env: { ...(manual && { CI_EVENT: '${{ github.event_name }}' }), CI_BASE_SHA: GUARD.env.CI_BASE_SHA, CI_HEAD_SHA: GUARD.env.CI_HEAD_SHA },
        // A manual run selects only the suites whose original workflow supported it.
        run: !manual ? [command] : ['if [[ "$CI_EVENT" == "workflow_dispatch" ]]; then',
          "  printf '" + keys.map((key, i) => key + '=' + Boolean(contract.suites[Object.keys(GROUPS[id].suites)[i]].manual) + '\\n').join('') + "mode=manual\\n' >> \"$GITHUB_OUTPUT\"",
          'else', '  ' + command, 'fi'] }
    ]
  }, id + ' selector');
}
function ungate(job, suite) {
  const gate = "needs.select.outputs." + outputKey(suite) + " != 'false' }}";
  assert.ok(job.needs?.includes('select'), suite + ' must need the selector');
  assert.ok(['${{ !cancelled() && ' + gate, '${{ always() && ' + gate].includes(job.if), suite + ' gate: ' + job.if);
  return { ...job, needs: job.needs.filter(need => need !== 'select'), if: job.if.startsWith('${{ always()') ? '${{ always() }}' : undefined };
}
function checkGroup(id, text) {
  const suites = Object.keys(GROUPS[id].suites);
  const parsed = parseWorkflow(text), { select: selector, ...rest } = parsed.jobs;
  const manual = suites.some(suite => contract.suites[suite].manual);
  assert.ok(selector, id + ' selector');
  checkSelector(id, selector, manual);
  assert.equal(suites.flatMap(suite => suiteJobs(rest, suite, suites)).length, Object.keys(rest).length, id + ' has an unowned job');
  for (const suite of suites) {
    const { name, checks, groupChecks = checks, execution, groupExecution = execution } = contract.suites[suite];
    const jobs = suiteJobs(rest, suite, suites).map(job => ungate(job, suite));
    const actual = describeChecks(jobs);
    assert.deepEqual(actual.checks, groupChecks, id + '/' + suite + ' checks differ from suite-contract.json');
    assert.deepEqual(describeExecution(jobs), groupExecution, id + '/' + suite + ' execution differs from suite-contract.json');
    // The guard looks its paths up by the original display name.
    assert.deepEqual(actual.guards, guardFor(name, { CI_WORKFLOW_NAME: name }), id + '/' + suite + ' phone-scope guard');
  }
  return checkWorkflow(parsed, manual, id);
}

test('the contract covers exactly the grouped suites', () => {
  const grouped = Object.entries(GROUPS).flatMap(([group, { suites }]) => Object.keys(suites).map(suite => group + '/' + suite));
  assert.deepEqual(entries.map(([suite, { group }]) => group + '/' + suite).sort(), grouped.sort());
  assert.equal(new Set(entries.map(([, { name }]) => name)).size, entries.length);
  for (const [suite, { checks, execution }] of entries) assert.ok(checks.length && execution.length, suite + ' has no checks');
  for (const [name, file] of Object.entries(GUARDED_WORKFLOWS)) {
    assert.ok(contractPaths(contract, name)?.includes('apps/world/src/main.js'), name);
    assert.equal(entries.find(([, entry]) => entry.name === name)[1].workflow, file);
  }
  assert.equal(contractPaths(contract, 'Unknown'), null);
  assert.equal(contractPaths(null, 'Unknown'), null);
});

// Suites whose standalone workflow is gone: only the group runs them now. Adding one here is
// a decision, so it is listed by hand next to `retired` in suite-contract.json.
const RETIRED = ['world-stability'];
test('standalone workflows match the contract until they are explicitly retired', () => {
  // A retired suite has no second copy; losing its entry would lose the check itself.
  assert.equal(entries.length, 40, 'a suite was added or dropped');
  const retired = [];
  for (const [suite, entry] of entries) {
    const file = GROUPS[entry.group].legacy[suite];
    if (standaloneState(entry, file, existsSync(url(entry.workflow))) === 'active') checkStandalone(suite, read(file));
    else {
      retired.push(suite);
      const uploads = (entry.groupExecution ?? entry.execution).flatMap(job => job.actions).filter(({ uses }) => uses.startsWith('actions/upload-artifact@'));
      assert.ok(uploads.length, suite + ' keeps no evidence');
    }
  }
  assert.deepEqual(retired.sort(), RETIRED);
});

test('a half-finished retirement is rejected', () => {
  const workflow = 'x.yml', retired = '2026-12-23 the group runs it';
  assert.equal(standaloneState({ workflow }, workflow, true), 'active');
  assert.equal(standaloneState({ workflow, retired }, undefined, false), 'retired');
  for (const [entry, legacyFile, exists] of [
    [{ workflow }, undefined, false], [{ workflow }, workflow, false], [{ workflow }, undefined, true], [{ workflow }, 'y.yml', true],
    [{ workflow, retired }, workflow, true], [{ workflow, retired }, workflow, false], [{ workflow, retired }, undefined, true],
    [{ workflow, retired: '' }, undefined, false], [{ workflow, retired: '2026-12-23' }, undefined, false], [{ workflow, retired: true }, undefined, false]])
    assert.throws(() => standaloneState(entry, legacyFile, exists), /retired/, JSON.stringify([entry, legacyFile, exists]));
});

test('every group reacts to exactly the contract paths', () => {
  for (const [suite, { group, workflow, paths, groupPaths = [] }] of entries) {
    const own = GROUPS[group].suites[suite];
    assert.deepEqual(own.filter(path => !paths.includes(path) && !groupPaths.includes(path)), [], suite + ' has paths missing from the contract');
    for (const pattern of [...paths, ...groupPaths]) {
      if (pattern === '.github/workflows/' + workflow) continue;
      assert.ok(own.includes(pattern) || runAllPaths(group).includes(pattern), suite + ' lost trigger ' + pattern);
      // Same pattern text selects the same files; probe one concrete path too.
      const probe = pattern.replaceAll('**', 'x/y').replaceAll('*', 'x');
      assert.ok(matchPath(pattern, probe), pattern);
      assert.equal(select(group, [probe]).suites[suite], true, suite + ' not selected for ' + probe);
    }
  }
});

// A smoke's own script and the test helpers it imports decide its result as much as the
// product code does. Node unit tests are left out: Public CI runs all of them every time.
test('a suite reacts to every browser test file its smokes load', () => {
  const root = new URL('../../', import.meta.url), folder = 'apps/world/tests/browser/';
  for (const [suite, { group, checks, groupChecks = checks }] of entries) {
    const commands = JSON.stringify(groupChecks);
    const smokes = [...commands.matchAll(/apps\/world\/tests\/browser\/[\w-]+\.mjs/g)].map(([file]) => file);
    // Matrix jobs name their smokes in the matrix, not in the command.
    const listed = [...commands.matchAll(/"\s*(?:- )?(?:smoke: )?([a-z0-9-]+)(?:\.mjs)?"/g)].flatMap(([, name]) => [name + '.mjs', name + '-smoke.mjs']).map(name => folder + name);
    const queue = [...smokes, ...listed].filter(file => existsSync(new URL(file, root))), seen = new Set();
    assert.ok(queue.length, suite + ' has no smoke');
    while (queue.length) {
      const file = queue.pop();
      if (seen.has(file)) continue;
      seen.add(file);
      for (const [, path] of readFileSync(new URL(file, root), 'utf8').matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) {
        const next = new URL(path, new URL(file, root)).href.slice(root.href.length);
        if (next.startsWith('apps/world/tests/') && existsSync(new URL(next, root))) queue.push(next);
      }
    }
    assert.deepEqual([...seen].filter(file => !select(group, [file]).suites[suite]), [], suite + ' would not run for a file its smokes load');
  }
});

// All existing Jeongseok coverage is required even if a viewport times out.
test('Jeongseok browser shards retain every viewport and mode and aggregate failure', () => {
  const expected = [
    'desktop|public,synthetic,preview,floors|test-results/jeongseok-interior/desktop|720s',
    'portrait|public,preview,floors|test-results/jeongseok-interior/portrait|540s',
    'landscape|public,preview,floors|test-results/jeongseok-interior/landscape|540s'
  ];
  for (const [file, job] of [['jeongseok-interior-browser.yml', 'chromium'], ['world-places-browser.yml', 'jeongseok-interior']]) {
    const step = parseJobs(read(file))[job].steps.find(s => s.run?.some(line => line.includes('jeongseok-interior-smoke.mjs')));
    assert.ok(step, file + ' missing real browser step');
    const simulate = fail => spawnSync('bash', ['-e', '-c', [
      'timeout() { printf "%s|%s|%s|%s\\n" "$JSL_B_VIEWPORTS" "$JSL_B_MODES" "$JSL_B_QA_OUTPUT" "$3"; if [ "$JSL_B_VIEWPORTS" = "$FAIL_VIEWPORT" ]; then return 124; fi; return 0; }',
      ...step.run
    ].join('\n')], { encoding: 'utf8', env: { ...process.env, JSL_B_QA_OUTPUT: step.env.JSL_B_QA_OUTPUT, FAIL_VIEWPORT: fail } });
    for (const fail of ['', 'desktop', 'portrait', 'landscape']) {
      const result = simulate(fail);
      assert.equal(result.status, fail ? 1 : 0, file + ': ' + result.stderr);
      assert.deepEqual(result.stdout.trim().split('\n').filter(line => line.includes('|')), expected, file + ' lost or duplicated coverage');
    }
  }
});

test('every group runs the contract checks', () => {
  for (const [id, group] of Object.entries(GROUPS)) checkGroup(id, read(group.workflow));
  for (const [suite, { groupChecks, groupExecution, groupDifference }] of entries)
    assert.equal(Boolean(groupChecks || groupExecution), Boolean(groupDifference), suite + ' must explain its difference');
  const differing = key => entries.filter(([, entry]) => entry[key]).map(([suite]) => suite).sort();
  assert.deepEqual(differing('groupChecks'), ['guestbook-load-retry', 'north-walkway', 'photo-mode']);
  assert.deepEqual(differing('groupExecution'), ['guestbook-load-retry', 'life-housing', 'photo-mode']);
});

test('no two workflows share a concurrency group and cancel each other', () => {
  const names = [...entries.filter(([suite, { group }]) => GROUPS[group].legacy?.[suite]).map(([suite, { workflow }]) => checkStandalone(suite, read(workflow))),
    ...Object.entries(GROUPS).map(([id, group]) => checkGroup(id, read(group.workflow)))];
  assert.equal(new Set(names).size, names.length);
});

// describeExecution() reads the defaults of the shared setup action as these values.
test('the shared setup action still installs what the contract assumes', () => {
  const action = readFileSync(new URL('../actions/setup-world-browser/action.yml', import.meta.url), 'utf8');
  assert.deepEqual([...action.matchAll(/^ {2}([a-z-]+):\n {4}description: .+\n {4}required: false\n {4}default: '(.*)'$/gm)].map(([, key, value]) => [key, value]),
    [['node-version', '24.19.0'], ['playwright-browser', ''], ['playwright-install-args', '--with-deps'], ['korean-fonts', 'false']]);
  assert.doesNotMatch(action, /continue-on-error|\|\| true/);
  assert.deepEqual(action.match(/^ {4,6}(?:- )?if: .+$/gm).map(line => line.trim()),
    ["if: inputs.playwright-browser != ''", "if: inputs.korean-fonts == 'true'"]);
  for (const command of ['npm ci --ignore-scripts --no-audit --no-fund', 'npx --no-install playwright install $PLAYWRIGHT_INSTALL_ARGS "$PLAYWRIGHT_BROWSER"', 'bash "$GITHUB_WORKSPACE/.github/actions/setup-world-browser/install-fonts-noto-cjk.sh"'])
    assert.ok(action.includes(command), command);
});

// Each edit below would skip a check, cut it short, hide its failure or change what it runs
// on. It is applied to every place it fits in every workflow, one at a time.
const jobStarts = lines => lines.flatMap((line, i) => /^ {2}[a-z0-9-]+:$/.test(line) && i > lines.indexOf('jobs:') ? [i] : []);
const stepStarts = lines => lines.flatMap((line, i) => /^ {6}- (?:name|uses|run|id|if): /.test(line) && i > lines.indexOf('jobs:') ? [i] : []);
const setKey = (starts, depth, key, value) => lines => starts(lines).map(start => {
  const end = lines.findIndex((line, i) => i > start && line.trim() && line.search(/\S/) < depth);
  const own = lines.slice(start, end < 0 ? undefined : end);
  const at = own.findIndex((line, i) => line.startsWith(' '.repeat(depth) + key + ':') || (!i && line.trim().startsWith('- ' + key + ':')));
  const next = [...own];
  if (at === 0) next[0] = ' '.repeat(depth - 2) + '- ' + key + ': ' + value;
  else if (at > 0) next[at] = ' '.repeat(depth) + key + ': ' + value;
  else next.splice(1, 0, ' '.repeat(depth) + key + ': ' + value);
  return [...lines.slice(0, start), ...next, ...lines.slice(start + own.length)].join('\n');
});
const onLines = (pattern, change) => lines => lines.flatMap((line, i) => pattern.test(line)
  ? [[...lines.slice(0, i), ...change(line), ...lines.slice(i + 1)].join('\n')] : []);
const EDITS = {
  'job if': setKey(jobStarts, 4, 'if', 'false'),
  'job needs': setKey(jobStarts, 4, 'needs', 'other'),
  'job continue-on-error': setKey(jobStarts, 4, 'continue-on-error', 'true'),
  'job timeout': setKey(jobStarts, 4, 'timeout-minutes', '1'),
  'job runner': setKey(jobStarts, 4, 'runs-on', 'self-hosted'),
  'step if': setKey(stepStarts, 8, 'if', 'false'),
  'step continue-on-error': setKey(stepStarts, 8, 'continue-on-error', 'true'),
  'step timeout': setKey(stepStarts, 8, 'timeout-minutes', '1'),
  'browser install': onLines(/playwright install|playwright-browser:/, line => [line.replace(/chromium|webkit/, 'firefox')]),
  'font install': onLines(/^ {10}korean-fonts:|^ {6}korean-fonts:/, () => []),
  'Node version': onLines(/node-version:/, line => [line.replace(/'[\d.]+'/, "'20.0.0'")]),
  'checked-out commit': onLines(/^ {10}ref:/, () => []),
  'missing evidence allowed': onLines(/if-no-files-found: error/, line => [line.replace('error', 'ignore')]),
  'evidence renamed': onLines(/^ {10}name: /, line => [line + '-other']),
  'evidence taken from elsewhere': onLines(/^ {10}path: [^|]/, line => [line + '-other']),
  'evidence kept shorter': onLines(/retention-days:/, line => [line.replace(/\d+/, '1')]),
  'evidence not uploaded': lines => stepStarts(lines).flatMap(start => {
    const next = lines.findIndex((line, at) => at > start && line.trim() && line.search(/\S/) < 8);
    const end = next < 0 ? lines.length : next;
    return lines.slice(start, end).some(line => line.includes('actions/upload-artifact@')) ? [[...lines.slice(0, start), ...lines.slice(end)].join('\n')] : [];
  }),
  'selector output': onLines(/steps\.filter\.outputs/, line => [line.replace(/\$\{\{.*/, "'false'")]),
  'selector command': onLines(/group-filter\.mjs [a-z-]+ >>/, line => [line + ' || true']),
  'failure ignored in a script': onLines(/^ {6}(?:- | {2})run: node /, line => [line + ' || true']),
  'trigger filter': onLines(/^ {2}pull_request:$/, line => [line, '    types: [labeled]']),
  'workflow defaults': onLines(/^permissions:$/, line => ['defaults:', '  run:', '    shell: bash {0} || true', line])
};
test('any single edit to how a check runs is noticed', () => {
  const targets = [...entries.filter(([suite, { group }]) => GROUPS[group].legacy?.[suite]).map(([suite, { workflow }]) => [workflow, text => checkStandalone(suite, text)]),
    ...Object.entries(GROUPS).map(([id, { workflow }]) => [workflow, text => checkGroup(id, text)])];
  for (const [edit, apply] of Object.entries(EDITS)) {
    let applied = 0;
    for (const [file, check] of targets) {
      const text = read(file);
      for (const changed of apply(text.split('\n'))) {
        if (changed === text) continue; // Already so, and recorded as such.
        applied++;
        assert.throws(() => check(changed), undefined, edit + ' went unnoticed in ' + file);
      }
    }
    assert.ok(applied, edit + ' never applied');
  }
});

test('the workflow reader rejects what it cannot read', () => {
  const job = body => 'name: X\njobs:\n  a:\n    steps:\n' + body;
  assert.deepEqual(describeChecks(Object.values(parseJobs(job(
    "      - run: npm ci --ignore-scripts\n      - name: Check\n        env:\n          A: '1'\n        run: |\n          mkdir x\n          node check.mjs\n")))),
    { checks: [{ env: { A: '1' }, run: ['mkdir x', 'node check.mjs'] }], guards: [] });
  assert.throws(() => parseJobs('name: X\n'));
  assert.throws(() => parseJobs(job('')));
  assert.throws(() => parseJobs(job('      - run: >\n          node a.mjs\n')));
  assert.throws(() => parseJobs(job('      - env: { A: 1 }\n         run: node a.mjs\n        run: node b.mjs\n      -  run: node c.mjs\n')));
});
