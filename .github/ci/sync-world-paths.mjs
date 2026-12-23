// Regenerate only pull_request.paths in managed group/standalone workflows.
// Existing order is retained; paths cannot disappear without an explicit review.
// Usage: node .github/ci/sync-world-paths.mjs --write | --check
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { GROUPS, triggerPaths } from './group-filter.mjs';
import { loadContract } from './suite-contract.mjs';
import { declaredPaths } from './phone-surface-scope.mjs';

const mode = process.argv[2];
if (!['--write', '--check'].includes(mode)) throw Error('Supply --write or --check');
const managed = Object.entries(GROUPS).map(([id, group]) => ({
  workflow: group.workflow, name: group.name, paths: triggerPaths(id), grouped: true
}));
for (const [suite, entry] of Object.entries(loadContract().suites)) {
  const active = GROUPS[entry.group].legacy[suite];
  if (active) managed.push(entry);
  else assert.equal(existsSync(new URL('../workflows/' + entry.workflow, import.meta.url)), false,
    suite + ': legacy workflow exists without legacy mapping');
}
let changed = 0;
for (const { workflow, name, paths, grouped } of managed) {
  const file = new URL('../workflows/' + workflow, import.meta.url);
  const text = readFileSync(file, 'utf8');
  const current = declaredPaths(text.replace(/^\s*#.*\n/gm, ''), name);
  assert.ok(current, workflow + ' unsupported paths block');
  assert.equal(new Set(current).size, current.length, workflow + ' duplicate path');
  const extras = current.filter(path => !paths.includes(path));
  assert.deepEqual(extras, [], workflow + ' no removal without explicit review');
  const additions = paths.filter(path => !current.includes(path));
  if (!additions.length) {
    if (!grouped) assert.deepEqual(current, paths, workflow + ' path order drift');
    continue;
  }
  assert.equal(mode, '--write', workflow + ' stale paths: ' + additions.join(', '));
  // Preserve original comments and order. declaredPaths consumes contiguous
  // list lines; validate against the comment-stripped form, then scan the real
  // block including indented comments (character-model has such a block).
  const lines = text.split('\n');
  const start = lines.findIndex((line, i) => line === '    paths:' &&
    lines.slice(Math.max(0, i - 2), i).includes('  pull_request:'));
  assert.ok(start >= 0, workflow + ' missing physical paths block');
  let end=start+1;
  const physical=[];
  while (end<lines.length && /^      (?:- |#)/.test(lines[end])) {
    const item=lines[end].match(/^      - '([^']+)'$/);
    if (item) physical.push(item[1]);
    else assert.match(lines[end], /^      #/, workflow+' unsupported path indentation');
    end++;
  }
  assert.deepEqual(physical,current,workflow+' physical path block mismatch');
  if(!grouped)assert.deepEqual([...current,...additions],paths,workflow+' legacy append order drift');
  lines.splice(end,0,...additions.map(path=>"      - '"+path+"'"));
  writeFileSync(file,lines.join('\n'));
  changed++;
}
console.log('World path register: ' + managed.length + ' workflows, ' + changed + ' updated (' + mode + ')');
