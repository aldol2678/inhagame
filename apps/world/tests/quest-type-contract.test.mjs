// The .d.ts files shadow the .js files for TypeScript, so tsc alone cannot notice when they drift.
// Two layers cover that. The value checks need no TypeScript: they compare the declarations with
// the loaded modules and with what the real quest clients report. The strict consumer needs tsc and
// also covers what values cannot show, such as parameters and types that were only widened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createQuestClient } from '../npc-factory/quest-client.mjs';
import { createMain2QuestClient } from '../npc-factory/main2-quest-client.mjs';
import { QUEST_ID } from '../npc-factory/quest-contract.mjs';
import { MAIN2_QUEST_ID } from '../npc-factory/main2-quest-contract.mjs';
import * as registry from '../src/quest/quest-registry.js';
import * as questRuntime from '../src/quest/quest-runtime.js';

const raw = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const withoutComments = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const registryTypes = withoutComments(raw('../src/quest/quest-registry.d.ts'));
const runtimeTypes = withoutComments(raw('../src/quest/quest-runtime.d.ts'));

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

// Every state the real clients can report, with the runtime snapshot each one produces.
async function clientSamples() {
  const samples = [];
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  async function run({ main1 = 0, main2 = 0, available = false, enabled = true, ok = true, retryDelays = [] }) {
    const runtime = questRuntime.createQuestRuntime();
    const options = {
      enabled, endpoint: '/quest', getSession: async () => 'token', statusRetryDelays: retryDelays,
      setTimer: () => 1, clearTimer: () => {},
      fetcher: async (_url, init) => ({ ok, json: async () => JSON.parse(init.body).quest_id
        ? { quest_id: MAIN2_QUEST_ID, stage: main2, available }
        : { quest_id: QUEST_ID, stage: main1 } })
    };
    const quest = createQuestClient(options);
    const main2Quest = createMain2QuestClient(options);
    const record = () => {
      const input = { quest: quest.status(), main2Quest: main2Quest.status() };
      samples.push({ ...input, snapshot: runtime.update(input) });
    };
    record();
    quest.setSignedIn(true);
    main2Quest.setSignedIn(true);
    record();
    await flush();
    record();
  }
  for (let stage = 0; stage <= 5; stage++) await run({ main1: stage });
  for (let stage = 0; stage <= 9; stage++) await run({ main1: 5, main2: stage, available: true });
  await run({ ok: false });
  await run({ ok: false, retryDelays: [1000] });
  await run({ enabled: false });
  return samples;
}
const samples = await clientSamples();
const snapshots = samples.map(sample => sample.snapshot);
const runtimeQuests = snapshots.flatMap(snapshot => snapshot.quests);

const KIND = {
  boolean: 'boolean', number: 'number', string: 'string', null: 'null', undefined: 'undefined',
  QuestId: 'string', LegacyQuestProgressId: 'string', QuestState: 'string', QuestType: 'string',
  Main2StatusState: 'string', QuestObjective: 'object'
};
function declaredKinds(type) {
  return new Set(type.split('|').map(part => part.trim()).filter(Boolean).map(part => {
    if (/^'.*'$|^typeof QUEST_/.test(part)) return 'string';
    if (/^readonly .*\[\]$|^Readonly</.test(part)) return 'object';
    assert.ok(KIND[part], `unknown declared type: ${part}`);
    return KIND[part];
  }));
}
// A required field must show every declared kind, null included, and no other. An optional field may
// leave a declared kind unused.
function checkValues(source, name, values, { except = [] } = {}) {
  assert.ok(values.length > 0, name);
  for (const [, key, optional, type] of block(source, name).matchAll(/^ {2}readonly (\w+)(\??): ([^;]+);$/gm)) {
    if (except.includes(key)) continue;
    const observed = new Set(values.map(value => value[key] === null ? 'null' : typeof value[key]));
    const declared = declaredKinds(type);
    if (optional) for (const kind of observed) assert.ok(declared.has(kind), `${name}.${key}: ${kind}`);
    else assert.deepEqual(sorted(observed), sorted(declared), `${name}.${key}`);
  }
}
function checkRuntimeValues(source) {
  checkValues(source, 'Main1ProgressInput', samples.map(sample => sample.quest));
  checkValues(source, 'Main1ProgressInput', samples.map(sample => sample.main2Quest));
  checkValues(source, 'Main2ProgressInput', samples.map(sample => sample.main2Quest));
  checkValues(source, 'QuestRuntimeSnapshot', snapshots);
  checkValues(source, 'RuntimeQuest', runtimeQuests);
}

test('real client states and runtime snapshots have the declared value types and nullability', () => {
  checkRuntimeValues(runtimeTypes);
  checkValues(registryTypes, 'QuestDefinition', registry.QUEST_DEFINITIONS);
  checkValues(registryTypes, 'QuestObjective', registry.QUEST_DEFINITIONS.flatMap(item => item.objectives));
  assert.deepEqual(sorted(new Set(samples.map(sample => sample.main2Quest.statusState))),
    alias(runtimeTypes, 'Main2StatusState'));
});

test('runtime values stay inside their documented ranges', () => {
  const { AVAILABLE, ACTIVE } = registry.QUEST_STATE;
  for (const { quest, main2Quest, snapshot } of samples) {
    const actionable = snapshot.quests.filter(item => [AVAILABLE, ACTIVE].includes(item.state));
    assert.equal(snapshot.loading, snapshot.signedIn && !quest.ready && !main2Quest.ready);
    assert.equal(snapshot.main2StatusState,
      main2Quest.enabled && main2Quest.signedIn ? main2Quest.statusState : null);
    assert.equal(snapshot.trackedQuestId !== null, actionable.length > 0);
    assert.deepEqual(snapshot.quests.filter(item => item.tracked).map(item => item.questId),
      snapshot.trackedQuestId === null ? [] : [snapshot.trackedQuestId]);
    for (const item of snapshot.quests) {
      const total = registry.getQuestDefinition(item.questId).objectives.length;
      assert.ok(Number.isInteger(item.stage) && item.stage >= 0 && item.stage <= total);
      assert.deepEqual(item.progress, { completed: item.stage, total });
      assert.equal(item.currentObjective !== null, actionable.includes(item));
    }
  }
  const stageOf = stage => questRuntime.createQuestRuntime()
    .update({ quest: { signedIn: true, ready: true, stage } }).quests[0];
  for (const invalid of [-1, 2.5, Number.NaN, '2', null, undefined]) assert.equal(stageOf(invalid).stage, 0);
  // The clients reject a stage above the last one; the runtime itself only caps the progress count.
  assert.deepEqual([stageOf(99).stage, stageOf(99).progress.completed], [99, 5]);
});

// [file, declared text, changed text]. Every change must break the strict consumer.
const MUTATIONS = [
  ['quest-runtime.d.ts', 'readonly ready: boolean;\n  readonly stage: number;', 'readonly ready: boolean;\n  readonly stage: string;'],
  ['quest-runtime.d.ts', 'readonly ready: boolean;\n  readonly stage: number;', 'readonly ready: boolean;\n  readonly stage: number | null;'],
  ['quest-runtime.d.ts', 'readonly ready: boolean;\n  readonly stage: number;', 'readonly ready: boolean;\n  readonly stage: any;'],
  ['quest-runtime.d.ts', 'readonly signedIn: boolean;\n  /** True', 'readonly signedIn?: boolean;\n  /** True'],
  ['quest-runtime.d.ts', 'readonly available: boolean;', 'readonly available?: boolean;'],
  ['quest-runtime.d.ts', "  | 'UNAVAILABLE'\n", ''],
  ['quest-runtime.d.ts', 'readonly state: QuestState;\n  readonly stage: number;', 'readonly state: QuestState;\n  readonly stage: number | string;'],
  ['quest-runtime.d.ts', 'readonly state: QuestState;', 'readonly state: string;'],
  ['quest-runtime.d.ts', 'currentObjective: QuestObjective | null;', 'currentObjective: QuestObjective;'],
  ['quest-runtime.d.ts', '{ completed: number; total: number }', '{ completed: number; total: number | null }'],
  ['quest-runtime.d.ts', 'readonly loading: boolean;', 'readonly loading: boolean | null;'],
  ['quest-runtime.d.ts', 'main2StatusState: Main2StatusState | null;', 'main2StatusState: Main2StatusState;'],
  ['quest-runtime.d.ts', 'readonly quests: readonly RuntimeQuest[];', 'readonly quests: RuntimeQuest[];'],
  ['quest-runtime.d.ts', 'tracked(): RuntimeQuest | null;', 'tracked(): RuntimeQuest;'],
  ['quest-runtime.d.ts', 'setTrackedQuestId(questId: string): boolean;', 'setTrackedQuestId(questId: string): void;'],
  ['quest-runtime.d.ts', '=> void): () => boolean;', '=> void): void;'],
  ['quest-registry.d.ts', 'readonly sequence: number;', 'readonly sequence: string;'],
  ['quest-registry.d.ts', "  EXPIRED: 'EXPIRED';", "  EXPIRED: 'ENDED';"],
  ['quest-registry.d.ts', "'TALK' | 'VISIT' | 'INTERACT'", 'string'],
  ['quest-registry.d.ts', 'questId: string | null | undefined): QuestDefinition | null;', 'questId: string | null | undefined): QuestDefinition;']
];
function mutate(source, from, to) {
  assert.equal(source.split(from).length, 2, `mutation target must occur once: ${from}`);
  return source.replace(from, () => to);
}

test('value checks reject a wrong value type and wrong nullability without TypeScript', () => {
  for (const [field, from, to] of [
    ['Main1ProgressInput.stage', 'readonly ready: boolean;\n  readonly stage: number;', 'readonly ready: boolean;\n  readonly stage: string;'],
    ['RuntimeQuest.currentObjective', 'currentObjective: QuestObjective | null;', 'currentObjective: QuestObjective;'],
    ['QuestRuntimeSnapshot.loading', 'readonly loading: boolean;', 'readonly loading: boolean | null;']
  ]) {
    const changed = withoutComments(mutate(raw('../src/quest/quest-runtime.d.ts'), from, to));
    assert.throws(() => checkRuntimeValues(changed), error => error.message.startsWith(field), field);
  }
});

function findTsc() {
  const world = fileURLToPath(new URL('../', import.meta.url));
  const pinned = join(world, 'typescript', 'node_modules/.bin/tsc');
  if (process.env.WORLD_REQUIRE_QUEST_TYPE_CONTRACT === '1') return existsSync(pinned) ? pinned : null;
  for (const owner of ['typescript', '.', '../..', '../../packages/worldforge-schema', '../induckup']) {
    const bin = join(world, owner, 'node_modules/.bin/tsc');
    if (existsSync(bin)) return bin;
  }
  return spawnSync('tsc', ['--version']).status === 0 ? 'tsc' : null;
}

test('strict consumer accepts the contract and real values, and rejects every mutation', t => {
  const tsc = findTsc();
  if (!tsc) {
    assert.notEqual(process.env.WORLD_REQUIRE_QUEST_TYPE_CONTRACT, '1', 'Public CI requires the pinned TypeScript compiler');
    return t.skip('TypeScript is not installed; only the value checks ran');
  }
  const root = mkdtempSync(join(tmpdir(), 'quest-types-'));
  try {
    const consumer = raw('types/quest-contract.consumer.ts');
    const files = [];
    const project = (name, change) => {
      const write = (path, text) => {
        mkdirSync(dirname(join(root, name, path)), { recursive: true });
        writeFileSync(join(root, name, path), text);
      };
      for (const file of ['quest-registry.d.ts', 'quest-runtime.d.ts']) {
        const text = raw(`../src/quest/${file}`);
        write(`src/quest/${file}`, change?.[0] === file ? mutate(text, change[1], change[2]) : text);
      }
      write('tests/types/consumer.ts', consumer);
      files.push(`${name}/tests/types/consumer.ts`);
      return write;
    };
    project('contract')('tests/types/values.ts', `
import type { QuestDefinition } from '../../src/quest/quest-registry.js';
import type { QuestProgressInput, QuestRuntimeSnapshot } from '../../src/quest/quest-runtime.js';
const inputs = ${JSON.stringify(samples.map(({ quest, main2Quest }) => ({ quest, main2Quest })))} as const;
const snapshots = ${JSON.stringify(snapshots)} as const;
const definitions = ${JSON.stringify(registry.QUEST_DEFINITIONS)} as const;
export const checked: [readonly QuestProgressInput[], readonly QuestRuntimeSnapshot[], readonly QuestDefinition[]] =
  [inputs, snapshots, definitions];
`);
    files.push('contract/tests/types/values.ts');
    MUTATIONS.forEach((change, index) => project(`mutation-${index}`, change));
    writeFileSync(join(root, 'tsconfig.json'), JSON.stringify({ compilerOptions: {
      noEmit: true, strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true,
      target: 'ES2022', lib: ['ES2022'], types: [], module: 'NodeNext', moduleResolution: 'NodeNext'
    }, files }));
    const result = spawnSync(tsc, ['-p', 'tsconfig.json', '--pretty', 'false'], { cwd: root, encoding: 'utf8' });
    assert.equal(result.error, undefined);
    const errors = result.stdout.split('\n').filter(line => /error TS\d+/.test(line));
    assert.deepEqual(errors.filter(line => !line.startsWith('mutation-')), [], 'the contract itself must compile');
    MUTATIONS.forEach(([, from, to], index) => assert.ok(
      errors.some(line => line.startsWith(`mutation-${index}/tests/types/consumer.ts(`)), `not caught: ${from} → ${to}`));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
