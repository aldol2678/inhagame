import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import {
  compositionPaths, PLANNED_WORLD_TS, TYPED_WORLD_PATHS, COMPOSITION_REGISTER_PATH,
  HARNESS_SUITES, HARNESS_PATHS, CONTRACT_INFRA_PATHS, inheritedSuitePaths
} from './world-path-contract.mjs';
import { BASE_GROUPS, BASE_COMMON_INFRA, GROUPS, SHARED_PATHS, select, triggerPaths } from './group-filter.mjs';
import { declaredPaths, matchPath, classify, GUARDED_WORKFLOWS } from './phone-surface-scope.mjs';
import { loadContract } from './suite-contract.mjs';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const sourceContract = JSON.parse(read('.github/ci/suite-contract.json'));
const effective = loadContract();
const main = 'apps/world/src/main.js';
const isMatch = (patterns, file) => patterns.some(pattern => matchPath(pattern, file));
const workflowPaths = (workflow, name) => declaredPaths(read('.github/workflows/' + workflow).replace(/^\s*#.*\n/gm, ''), name);
const literalProbe = pattern => pattern.replaceAll('**', 'probe/nested').replaceAll('*', 'probe');
const oldMain = Object.entries(sourceContract.suites).filter(([, entry]) => isMatch(entry.paths, main)).map(([suite])=>suite);
const oldShared = id => [...SHARED_PATHS, ...BASE_COMMON_INFRA, '.github/workflows/' + BASE_GROUPS[id].workflow];

test('all emitted TS pairs are registered and paths match strict compiler list', () => {
  assert.equal(PLANNED_WORLD_TS.length,37,'reviewed M30 planned module count');
  assert.equal(new Set(TYPED_WORLD_PATHS).size,74);
  assert.deepEqual(compositionPaths({files:PLANNED_WORLD_TS}), TYPED_WORLD_PATHS);
  // This CI PR can land before TypeScript, and staged slices may use a subset.
  // In either case, the workflow path contract is the entire planned set.
  if (existsSync(new URL('../../'+COMPOSITION_REGISTER_PATH,import.meta.url))) {
    const config=JSON.parse(read(COMPOSITION_REGISTER_PATH));
    const actual=compositionPaths(config);
    const emit=read('apps/world/typescript/emit.mjs');
    const modules=emit.match(/const modules=\[([^\]]+)\];/)?.[1].match(/'[^']+'/g).map(s=>s.slice(1,-1));
    assert.ok(modules?.length,'unsupported compiler emit allowlist');
    assert.deepEqual(modules.map(m=>'apps/world/src/'+m+'.ts').sort(),
      actual.filter(path=>path.endsWith('.ts')).sort());
    for (const file of actual) {
      assert.ok(TYPED_WORLD_PATHS.includes(file),'unregistered module: '+file+' (update planned register and regenerate)');
      assert.ok(existsSync(new URL('../../'+file,import.meta.url)),'missing actual source/generated file '+file);
    }
  } else {
    assert.equal(existsSync(new URL('../../apps/world/typescript/emit.mjs',import.meta.url)),false,
      'compiler emitter exists but TS config missing');
  }
  for (const files of [[], ['../../outside.ts'], ['../src/a.ts','../src/a.ts'], [42]]) {
    assert.throws(()=>compositionPaths({files}));
  }
});

test('legacy and grouped on.pull_request.paths inherit every old main.js suite for both source and generated JS', () => {
  assert.equal(oldMain.length, 19, 'frozen main responsibilities: explicit review if changed');
  for (const [id, old] of Object.entries(BASE_GROUPS)) {
    const group = GROUPS[id];
    const groupDispatch = workflowPaths(group.workflow, group.name);
    assert.deepEqual([...groupDispatch].sort(), [...triggerPaths(id)].sort());
    for (const file of [...TYPED_WORLD_PATHS, COMPOSITION_REGISTER_PATH]) {
      const response=select(id,[file]);
      for(const suite of Object.keys(old.suites).filter(name=>oldMain.includes(name))) {
        assert.ok(isMatch(groupDispatch,file),id+': '+file+' no workflow dispatch');
        assert.equal(response.suites[suite],true,suite+': '+file+' selected false');
        assert.ok(isMatch(effective.suites[suite].paths,file),suite+' contract '+file);
        if (group.legacy[suite]) {
          const entry=effective.suites[suite];
          const legacyPaths=workflowPaths(entry.workflow,entry.name);
          assert.ok(isMatch(legacyPaths,file),suite+': '+file+' no legacy dispatch');
          // Guarded legacy and group steps must not subsequently fast-skip a new path.
          if(Object.hasOwn(GUARDED_WORKFLOWS,entry.name))
            assert.equal(classify([file],{workflowName:entry.name,triggers:entry.paths,prTitle:'Typed World refinement'}).skip,false);
        }
      }
    }
    for (const path of CONTRACT_INFRA_PATHS) {
      const probe = literalProbe(path);
      assert.ok(isMatch(groupDispatch,probe),id+' routing infra not dispatched');
      assert.equal(select(id,[probe]).mode,'all',id+' routing infra not full-group');
    }
  }
});

const HARNESS = HARNESS_PATHS[0];
const browserRoot = 'apps/world/tests/browser/';
function localImports(file) {
  const text=read(file);
  // Static relative import/export-from and literal dynamic imports used by
  // the audited browser scripts. Do not classify package/external imports.
  return [...text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](\.[^"']+)["']/g)]
    .map(m=>normalize(join(dirname(file),m[1])));
}
function closure(start,seen=new Set()) {
  if (seen.has(start)) return seen;
  seen.add(start);
  for (const child of localImports(start)) {
    if (/\.(?:mjs|js)$/.test(child) && !child.includes('/node_modules/')) closure(child,seen);
  }
  return seen;
}
function contractScripts(name,entry) {
  const combined=JSON.stringify([...entry.checks,...(entry.groupChecks??[])]);
  const scripts=new Set([...combined.matchAll(/apps\/world\/tests\/browser\/[\w.-]+\.mjs/g)].map(m=>m[0]));
  // The one dynamic matrix template emits these paths from concrete smoke names.
  if(name==='life-housing')for(const line of entry.checks[0].job.strategy){
    const smoke=line.match(/^    - (\S+)$/)?.[1];if(smoke)scripts.add(browserRoot+smoke+'-smoke.mjs');
  }
  return scripts;
}

test('harness consumers and direct/transitive paths stay complete, preserving prior unrelated routes', () => {
  // An import addition rotates the explicit path register instead of silently
  // losing dispatch. Includes source helper dependencies, not just the harness.
  assert.deepEqual([...closure(HARNESS)].sort(), [...HARNESS_PATHS].sort());
  const actual = Object.entries(sourceContract.suites).filter(([name,entry])=>
    [...contractScripts(name,entry)].some(file=>closure(file).has(HARNESS))).map(([name])=>name);
  assert.deepEqual(actual.sort(), [...HARNESS_SUITES].sort());
  assert.equal(actual.length,33);
  for(const file of HARNESS_PATHS) for(const suite of actual) {
    const entry=effective.suites[suite];
    const group=GROUPS[entry.group];
    assert.ok(isMatch(triggerPaths(entry.group),file),suite+' no group trigger '+file);
    assert.equal(select(entry.group,[file]).suites[suite],true,suite+' no group selection '+file);
    if(group.legacy[suite])
      assert.ok(isMatch(workflowPaths(entry.workflow,entry.name),file),suite+' no legacy trigger '+file);
    if(Object.hasOwn(GUARDED_WORKFLOWS,entry.name))
      assert.equal(classify([file],{workflowName:entry.name,triggers:entry.paths,prTitle:'Harness dependency change'}).skip,false);
  }
});

test('additions preserve all old group and standalone paths; old triggered decisions never reduce',()=>{
  for(const [id,old] of Object.entries(BASE_GROUPS)){
    const oldPaths=[...new Set([...Object.values(old.suites).flat(),...oldShared(id)])];
    const newPaths=triggerPaths(id);
    for(const pattern of oldPaths) assert.ok(newPaths.includes(pattern),id+' removed '+pattern);
    for(const [suite,paths] of Object.entries(old.suites))
      for(const pattern of paths) assert.ok(GROUPS[id].suites[suite].includes(pattern),suite+' lost '+pattern);
    for(const path of new Set(oldPaths.map(literalProbe))){
      const oldAll=isMatch(oldShared(id),path);
      const result=select(id,[path]);
      for(const [suite,patterns] of Object.entries(old.suites))
        if(oldAll||isMatch(patterns,path))assert.equal(result.suites[suite],true,id+'/'+suite+' lost '+path);
    }
  }
  for(const [suite,entry] of Object.entries(sourceContract.suites)){
    const active=GROUPS[entry.group].legacy[suite];
    const expanded=inheritedSuitePaths(suite,entry.paths);
    assert.deepEqual(expanded.slice(0,entry.paths.length),entry.paths,'legacy original order/paths lost '+suite);
    if(active)assert.deepEqual(workflowPaths(active,entry.name),expanded,suite+' dispatch drift');
  }
});

test('commerce modal and compiled shop transport changes both select shop QA', () => {
  for (const file of [
    'apps/world/src/inventory/world-commerce-panel-bindings.ts',
    'apps/world/src/inventory/world-commerce-panel-bindings.js',
    'apps/world/release/cloudflare-live/overrides/src/shop/shop-router.js',
    'apps/world/release/cloudflare-live/overrides/src/shop/shop-client.js',
    'apps/world/release/cloudflare-live/campus.patch'
  ]) {
    assert.ok(isMatch(triggerPaths('npc-shop'), file), 'group trigger ' + file);
    for (const suite of ['npc-shop-routing', 'shop-panel-focus']) {
      assert.equal(select('npc-shop', [file]).suites[suite], true, suite + ': ' + file);
      const entry = effective.suites[suite];
      assert.ok(isMatch(entry.paths, file), 'contract ' + suite + ': ' + file);
      assert.ok(isMatch(workflowPaths(entry.workflow, entry.name), file), 'standalone ' + suite + ': ' + file);
      if (Object.hasOwn(GUARDED_WORKFLOWS, entry.name))
        assert.equal(classify([file], {workflowName: entry.name, triggers: entry.paths, prTitle: 'Commerce modal'})
          .skip, false, 'guard ' + suite + ': ' + file);
    }
  }
});
