// Runs the real dev-runtime quest wiring with the real quest clients and Quest Runtime. Only the
// network and the surrounding NPC UI are replaced, so a switch is observed exactly as main.js sees it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

import { CHAT_IDS } from '../npc-factory/npc-chat-policy.mjs';
import { createQuestClient } from '../npc-factory/quest-client.mjs';
import { createMain2QuestClient } from '../npc-factory/main2-quest-client.mjs';
import { QUEST_ID } from '../npc-factory/quest-contract.mjs';
import { MAIN2_QUEST_ID } from '../npc-factory/main2-quest-contract.mjs';
import { createQuestRuntime, QUEST_ID_MAIN_NAVIGATION_INTRO } from '../src/quest/quest-runtime.js';

const source = readFileSync(new URL('../npc-factory/dev-runtime.mjs', import.meta.url), 'utf8');
const between = (start, end) => {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `dev-runtime.mjs wiring moved: ${start.trim()} … ${end.trim()}`);
  return source.slice(from + start.length, to);
};
const wiring = between('    onConversationClose: syncConversationLifecycle\n  });\n', '\n  setAiSignedIn(false);\n');

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const PROGRESS = {
  A: { [QUEST_ID]: { stage: 5 }, [MAIN2_QUEST_ID]: { stage: 4, available: true } },
  B: { [QUEST_ID]: { stage: 1 }, [MAIN2_QUEST_ID]: { stage: 0, available: false } }
};

function harness() {
  let account = null;
  let held = null;
  const published = [];
  const runtime = createQuestRuntime();
  const options = {
    enabled: true, endpoint: '/quest',
    getSession: async () => account,
    fetcher: async (_url, init) => {
      const owner = init.headers.Authorization.replace('Bearer ', '');
      const questId = JSON.parse(init.body).quest_id ?? QUEST_ID;
      if (held) await held;
      return { ok: true, json: async () => ({ quest_id: questId, ...PROGRESS[owner][questId] }) };
    }
  };
  const quest = createQuestClient(options);
  const main2Quest = createMain2QuestClient(options);
  const noop = () => {};
  const context = createContext({
    quest, main2Quest,
    onQuestStateChange: progress => published.push({ progress, snapshot: runtime.update(progress) }),
    renderQuestChoice: noop, aiEnabled: () => false,
    CHAT_IDS, chat: null, closeConversation: () => { context.activeConversation = null; },
    sideEvent: null, tmlMain2Shadow: { resetScope: noop }, playerRelationship: { setSignedIn: noop },
    nameplates: new Map(), first: { actors: [] }, production: true, aiSignedIn: false, aiPilot: false,
    aiPilotIds: new Set(), pilotStatus: null, aiLoginHint: null, activeConversation: null, pendingPilotAction: null
  });
  runInContext(`${wiring}\nglobalThis.signIn = setAiSignedIn;`, context);
  return {
    runtime,
    openChat(id) { context.chat = {}; context.activeConversation = { id }; },
    isOpen: () => Boolean(context.activeConversation),
    // Same call as main.js: only "signed in" is passed on, never which account it is.
    switchTo(next) {
      account = next;
      published.length = 0;
      context.signIn(next !== null);
      return [...published];
    },
    since: () => [...published],
    hold() { let release; held = new Promise(resolve => { release = resolve; }); return () => { held = null; release(); }; }
  };
}
const main2Stages = entries => entries.map(({ progress }) => progress.main2Quest.stage);

test('a direct A to B switch never publishes the previous account progress', async () => {
  const h = harness();
  h.switchTo('A');
  await flush();
  assert.equal(h.runtime.trackedQuestId, QUEST_ID_MAIN_NAVIGATION_INTRO);
  assert.equal(h.runtime.tracked().stage, 4);

  const during = h.switchTo('B');
  assert.ok(during.length > 0, 'the switch itself is published');
  for (const { progress, snapshot } of during) {
    assert.equal(progress.quest.ready, false);
    assert.equal(progress.main2Quest.ready, false);
    assert.equal(progress.main2Quest.stage, 0, 'Main 2 stage of the previous account');
    assert.deepEqual(snapshot.quests, []);
    assert.equal(snapshot.trackedQuestId, null);
    assert.equal(snapshot.loading, true);
  }

  await flush();
  assert.ok(!main2Stages(h.since()).includes(4));
  assert.deepEqual(h.runtime.snapshot.quests.map(({ stage, state }) => [stage, state]), [[1, 'ACTIVE'], [0, 'LOCKED']]);
});

test('a late reply for A is not published after B signs in', async () => {
  const h = harness();
  const release = h.hold();
  h.switchTo('A');
  await flush();
  h.switchTo('B');
  release();
  await flush();
  assert.ok(!main2Stages(h.since()).includes(4));
  assert.equal(h.runtime.snapshot.quests[0].stage, 1);
});

test('signing out clears both quests at once and signing in again still publishes progress', async () => {
  const h = harness();
  h.switchTo('A');
  await flush();
  for (const { snapshot } of h.switchTo(null)) {
    assert.equal(snapshot.signedIn, false);
    assert.deepEqual(snapshot.quests, []);
  }
  assert.equal(h.runtime.snapshot.signedIn, false);
  h.switchTo('A');
  await flush();
  assert.deepEqual(h.runtime.snapshot.quests.map(({ stage }) => stage), [5, 4]);
});

test('a pilot conversation closes on direct identity replacement and sign-out, for all three NPCs', () => {
  for (const id of CHAT_IDS) {
    const h = harness();
    h.switchTo('A');
    h.openChat(id);
    h.switchTo('B');
    assert.equal(h.isOpen(),false);
    h.openChat(id);
    h.switchTo(null);
    assert.equal(h.isOpen(),false);
  }
});
