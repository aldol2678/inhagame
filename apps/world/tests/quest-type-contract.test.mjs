// The .d.ts files shadow the .js files for TypeScript, so tsc alone cannot notice when they drift.
// This check needs no TypeScript: it compares declared names and literals with the loaded modules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import * as registry from '../src/quest/quest-registry.js';
import * as questRuntime from '../src/quest/quest-runtime.js';

const read = name => readFileSync(new URL(`../src/quest/${name}`, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const registryTypes = read('quest-registry.d.ts');
const runtimeTypes = read('quest-runtime.d.ts');

const sorted = values => [...values].sort();
const matches = (source, pattern) => [...source.matchAll(pattern)].map(match => match[1]);
const literals = source => matches(source, /'([^']+)'/g);
const declaredValues = source => sorted([
  ...matches(source, /^export (?:const|function) (\w+)/gm),
  ...matches(source, /^export \{([^}]*)\}/gm).flatMap(list => list.split(',').map(name => name.trim()))
]);
function block(source, name) {
  const from = source.search(new RegExp(`^export interface ${name}\\b`, 'm'));
  assert.notEqual(from, -1, `missing interface: ${name}`);
  return source.slice(from, source.indexOf('\n}', from));
}
const members = (source, name) =>
  sorted(matches(block(source, name), /^ {2}(?:readonly )?(\w+)\??[:(]/gm));
function alias(source, name) {
  const match = source.match(new RegExp(`export type ${name} =([^;]*);`));
  assert.ok(match, `missing type: ${name}`);
  return sorted(literals(match[1]));
}

test('declared exports match the modules', () => {
  assert.deepEqual(declaredValues(registryTypes), sorted(Object.keys(registry)));
  assert.deepEqual(declaredValues(runtimeTypes), sorted(Object.keys(questRuntime)));
});

test('declared enums and ids match the registry values', () => {
  for (const name of ['QUEST_TYPE', 'QUEST_STATE']) {
    const declaration = registryTypes.match(new RegExp(`export const ${name}: Readonly<\\{([^}]*)\\}>`))[1];
    const pairs = [...declaration.matchAll(/(\w+): '(\w+)'/g)].map(([, key, value]) => [key, value]);
    assert.deepEqual(Object.fromEntries(pairs), { ...registry[name] });
  }
  for (const name of ['QUEST_ID_MAIN_FIRST_CAMPUS', 'QUEST_ID_MAIN_NAVIGATION_INTRO', 'QUEST_CAMPAIGN_ONBOARDING'])
    assert.ok(registryTypes.includes(`export const ${name}: '${registry[name]}';`), name);
  assert.deepEqual(alias(registryTypes, 'LegacyQuestProgressId'),
    sorted(registry.QUEST_DEFINITIONS.map(definition => definition.legacyProgressId)));
});

test('every definition has exactly the declared fields and allowed literals', () => {
  const objectiveTypes = literals(block(registryTypes, 'QuestObjective'));
  for (const definition of registry.QUEST_DEFINITIONS) {
    assert.deepEqual(sorted(Object.keys(definition)), members(registryTypes, 'QuestDefinition'));
    assert.equal(definition.repeatPolicy, 'ONCE');
    for (const objective of definition.objectives) {
      assert.deepEqual(sorted(Object.keys(objective)), members(registryTypes, 'QuestObjective'));
      assert.ok(objectiveTypes.includes(objective.type), objective.type);
    }
    for (const requirement of definition.requirements) {
      assert.deepEqual(sorted(Object.keys(requirement)), members(registryTypes, 'QuestRequirement'));
      assert.equal(requirement.type, 'QUEST_COMPLETED');
    }
  }
});

test('runtime handle, snapshot and quests have exactly the declared fields', () => {
  const runtime = questRuntime.createQuestRuntime();
  assert.deepEqual(sorted(Object.keys(runtime)), members(runtimeTypes, 'QuestRuntime'));
  assert.deepEqual(sorted(Object.keys(runtime.snapshot)), members(runtimeTypes, 'QuestRuntimeSnapshot'));

  const picked = literals(runtimeTypes.match(/extends Pick<([\s\S]*?)>/)[1]);
  const declared = sorted([...members(runtimeTypes, 'RuntimeQuest'), ...picked]);
  const snapshot = runtime.update({
    quest: { signedIn: true, ready: true, stage: 5 },
    main2Quest: { signedIn: true, ready: true, stage: 0, available: true, enabled: true, statusState: 'READY' }
  });
  assert.equal(snapshot.quests.length, 2);
  for (const quest of snapshot.quests) assert.deepEqual(sorted(Object.keys(quest)), declared);
});
