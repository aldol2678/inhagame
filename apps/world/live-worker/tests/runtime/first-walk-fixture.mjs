// Public release disables the legacy quest credential. Supply a synthetic account's saved
// first-walk state to the localhost NPC test reader only. The map still resolves its gate
// using the real quest, spawn registry, destination and movement code.
import assert from 'node:assert/strict';
import { createQuestClient } from '../../../npc-factory/quest-client.mjs';
import { nextQuestStage, QUEST_ID } from '../../../npc-factory/quest-contract.mjs';
import { MAIN_NPC_ID, QUEST_NPC_ID } from '../../../npc-factory/npc-presence.mjs';
import { TOUR_STOPS } from '../../../src/campus-layout.js';
import { POND_RING } from '../../../src/roadview-layout.js';

export async function firstWalkSnapshot() {
  let stage = 0;
  const quest = createQuestClient({
    enabled: true,
    getSession: async () => 'local',
    fetcher: async (_url, request) => {
      const { event } = JSON.parse(request.body);
      stage = nextQuestStage(stage, event);
      return Response.json({ quest_id: QUEST_ID, stage });
    }
  });
  const visit = async (expectedStage, zone, position) => {
    const advanced = Promise.withResolvers();
    const unsubscribe = quest.onChange(advanced.resolve);
    quest.observePlace(zone, position);
    try {
      assert.equal(await advanced.promise, expectedStage);
    } finally { unsubscribe(); }
  };
  await quest.setSignedIn(true);
  await quest.advanceNpc(MAIN_NPC_ID);
  const hall = TOUR_STOPS.find(stop => stop.id === 'main');
  await visit(2, hall.placeZoneId, hall);
  const mean = axis => POND_RING.reduce((sum,p) => sum+p[axis], 0)/POND_RING.length;
  await visit(3, 'AREA_INKYUNG_STUDENT_CENTER', { x: mean('x'), z: mean('z') });
  await quest.advanceNpc(QUEST_NPC_ID);
  await quest.advanceNpc(MAIN_NPC_ID);
  assert.equal(quest.status().complete, true);
  return quest.status();
}

export async function loadFirstWalk(page) {
  const quest = await firstWalkSnapshot();
  await page.waitForFunction(() => !!window.__NPC_TEST__?.getQuestStatus);
  await page.evaluate(quest => {
    const runtime = window.__NPC_TEST__;
    const read = runtime.getQuestStatus;
    if (read().quest.complete) throw Error('Expected an initially locked account');
    runtime.getQuestStatus = () => ({ ...read(), quest });
  }, quest);
}
