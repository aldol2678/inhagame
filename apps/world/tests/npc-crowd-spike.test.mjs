import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadNpcPopulation } from '../npc-factory/npc-population-loader.mjs';
import { crowdOptions, inCrowdNeighborhood, crowdPlazaSlots, EXTRA_CROWD_VISUALS } from '../npc-factory/campus-crowd-spike.mjs';
import { validateDevCandidate, positionAt, safeDwell } from '../npc-factory/dev-runtime-state.mjs';
import { createNpcNavigator } from '../npc-factory/dev-navigation.mjs';
import { createPurposefulRoster } from '../npc-factory/purposeful-roster.mjs';
import { bindSharedSchedule } from '../npc-factory/npc-shared-schedule.mjs';
import { NPC_WORLD_EPOCH_MS as E, NPC_WORLD_PERIOD_MS as P } from '../npc-factory/npc-world-time-contract.mjs';
const file = path => new URL('..'+path, import.meta.url);
const fetcher = async path => new Response(await readFile(file(path)));
test('opt-in 50 preserves the 48 NPCs; base 20 fallback unchanged', async () => {
  const baseline=await loadNpcPopulation({fetcher});
  const spike=await loadNpcPopulation({fetcher,crowdSpike:true});
  assert.equal(baseline.batch.npcs.length,48);
  assert.equal(spike.batch.npcs.length,50);
  assert.equal(spike.roster.npcs.length,50);
  assert.deepEqual(spike.batch.npcs.slice(0,48),baseline.batch.npcs);
  assert.throws(()=>validateDevCandidate(structuredClone(spike.batch)));
  assert.equal((await loadNpcPopulation({crowdSpike:true,fetcher:async p=>p.includes('CAMPUS-28')?new Response(null,{status:404}):fetcher(p)})).batch.npcs.length,20);
  const models=JSON.parse(await readFile(file('/assets/npcs/refresh-72/manifest.json'),'utf8'));
  for(const [id,model] of Object.entries(EXTRA_CROWD_VISUALS)){
    assert.ok(spike.roster.npcs.some(r=>r.npc_id===id));
    const existing=models.find(row=>row.file===model);
    assert.ok(existing.animations.includes('Walk_In_Place')&&existing.animations.includes('Idle_Breathe'));
  }
});
test('loopback guard, chunk hysteresis, 20 safe unique plaza slots', () => {
  assert.equal(crowdOptions(new URL('https://inhagame.app/?npcCrowdFixture=1')).fixture,false);
  assert.equal(crowdOptions(new URL('http://localhost/')),null);
  assert.equal(crowdOptions(new URL('http://127.0.0.1/?npcCrowd=50-chunk')).expanded,true);
  assert.equal(inCrowdNeighborhood({x:-12.1,z:0},{x:0,z:0}),true);
  assert.equal(inCrowdNeighborhood({x:31,z:0},{x:-7,z:0}),false);
  assert.equal(inCrowdNeighborhood({x:31,z:0},{x:-7,z:0},true),true);
  assert.equal(inCrowdNeighborhood({x:70,z:0},{x:0,z:0},true),false);
  const points=crowdPlazaSlots(positionAt('life_student_center',0),safeDwell).map(slot=>slot.a);
  assert.equal(new Set(points.map(p=>JSON.stringify(p))).size,20);
  assert(points.every(safeDwell));
});
test('new NPCs have deterministic shared-clock routes across all five periods', async () => {
  const {batch}=await loadNpcPopulation({fetcher,crowdSpike:true});
  const navigator=createNpcNavigator(batch);
  const roster=bindSharedSchedule(createPurposefulRoster(batch,navigator),navigator,()=>E);
  for(const id of Object.keys(EXTRA_CROWD_VISUALS)) {
    const {controller,schedule,destinations,moveSpeed}=roster.get(id);
    for(let i=0;i<5;i++) for(const s of [0,30,120,450,899.999]){
      const at=E+i*P+s*1000;
      const p=controller.sample(at), next=controller.sample(at+1);
      if(!p.transfer)assert(navigator.walkable(p.position));
      if(p.moving)assert(Math.hypot(next.position.x-p.position.x,next.position.z-p.position.z)<=moveSpeed*.001+1e-5);
      if(s>899)assert.deepEqual(p.position,destinations[schedule[i].destination].position);
    }
  }
});
