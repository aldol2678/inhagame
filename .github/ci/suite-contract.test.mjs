import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GROUPS, runAllPaths, select } from './group-filter.mjs';
import { declaredPaths, GUARDED_WORKFLOWS, matchPath } from './phone-surface-scope.mjs';
import { contractPaths, describeChecks, loadContract, parseJobs, suiteJobs } from './suite-contract.mjs';

const contract = loadContract();
const entries = Object.entries(contract.suites);
const url = file => new URL('../workflows/' + file, import.meta.url);
// Comment lines inside a paths block would end the parse early; drop them first.
const read = file => readFileSync(url(file), 'utf8').replace(/^\s*#.*\n/gm, '');
const guardFor = name => Object.hasOwn(GUARDED_WORKFLOWS, name) ? 1 : 0;

test('the contract covers exactly the grouped suites', () => {
  const grouped = Object.entries(GROUPS).flatMap(([group, { suites }]) => Object.keys(suites).map(suite => group + '/' + suite));
  assert.deepEqual(entries.map(([suite, { group }]) => group + '/' + suite).sort(), grouped.sort());
  assert.equal(new Set(entries.map(([, { name }]) => name)).size, entries.length);
  for (const [suite, { checks }] of entries) assert.ok(checks.length, suite + ' has no checks');
  for (const [name, file] of Object.entries(GUARDED_WORKFLOWS)) {
    assert.ok(contractPaths(contract, name)?.includes('apps/world/src/main.js'), name);
    assert.equal(entries.find(([, entry]) => entry.name === name)[1].workflow, file);
  }
  assert.equal(contractPaths(contract, 'Unknown'), null);
  assert.equal(contractPaths(null, 'Unknown'), null);
});

// `legacy` lists the standalone workflows that still exist. Retiring one means deleting
// the file and its `legacy` line together; its contract entry stays.
test('standalone workflows still match the contract', () => {
  for (const [suite, { group, workflow, name, paths, checks }] of entries) {
    const file = GROUPS[group].legacy?.[suite];
    assert.equal(existsSync(url(workflow)), file !== undefined, suite + ': retire the file and its legacy entry together');
    if (!file) continue;
    assert.equal(file, workflow, suite);
    const text = read(file);
    assert.deepEqual(declaredPaths(text, name), paths, file + ' paths differ from suite-contract.json');
    const actual = describeChecks(Object.values(parseJobs(text)));
    assert.deepEqual(actual.checks, checks, file + ' checks differ from suite-contract.json');
    assert.equal(actual.guards.length, guardFor(name), file + ' phone-scope guard');
  }
});

test('every group reacts to exactly the contract paths', () => {
  for (const [suite, { group, workflow, paths }] of entries) {
    const own = GROUPS[group].suites[suite];
    assert.deepEqual(own.filter(path => !paths.includes(path)), [], suite + ' has paths missing from the contract');
    for (const pattern of paths) {
      if (pattern === '.github/workflows/' + workflow) continue;
      assert.ok(own.includes(pattern) || runAllPaths(group).includes(pattern), suite + ' lost trigger ' + pattern);
      // Same pattern text selects the same files; probe one concrete path too.
      const probe = pattern.replaceAll('**', 'x/y').replaceAll('*', 'x');
      assert.ok(matchPath(pattern, probe), pattern);
      assert.equal(select(group, [probe]).suites[suite], true, suite + ' not selected for ' + probe);
    }
  }
});

test('every group runs the contract checks', () => {
  const differing = [];
  for (const [id, group] of Object.entries(GROUPS)) {
    const suites = Object.keys(group.suites);
    const jobs = parseJobs(read(group.workflow));
    const { select: selector, ...rest } = jobs;
    assert.ok(selector, id + ' selector');
    assert.equal(suites.flatMap(suite => suiteJobs(rest, suite, suites)).length, Object.keys(rest).length, id + ' has an unowned job');
    for (const suite of suites) {
      const { name, checks, groupChecks, groupDifference } = contract.suites[suite];
      const actual = describeChecks(suiteJobs(rest, suite, suites));
      assert.deepEqual(actual.checks, groupChecks ?? checks, id + '/' + suite + ' checks differ from suite-contract.json');
      // The guard looks its paths up by the original display name.
      assert.deepEqual(actual.guards, guardFor(name) ? [name] : [], id + '/' + suite + ' phone-scope guard');
      assert.equal(Boolean(groupChecks), Boolean(groupDifference), suite + ' must explain its difference');
      if (groupChecks) differing.push(suite);
    }
  }
  assert.deepEqual(differing.sort(), ['guestbook-load-retry', 'north-walkway', 'photo-mode']);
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
