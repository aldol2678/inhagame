import test from 'node:test';
import assert from 'node:assert/strict';
import { pointOnBridge, sampleSegment, audit } from './terrain-weather-audit.mjs';
const bridge={sides:[-4,1.46],house:21,pier:28.6,under:4.5,deck:4.85};
const local=(x,z)=>[x,z];
test('bridge classification fails closed at edges, deck, unknown and insufficient clearance',()=>{
  assert.equal(pointOnBridge({x:0,z:24},2.5,local,bridge),'SHELTERED_SOURCE_BRIDGE');
  assert.equal(pointOnBridge({x:0,z:24},4.85,local,bridge),'UNKNOWN_DECK_EXPOSURE');
  for(const [x,z,y] of [[-4,24,2],[0,21,2],[0,29,2],[0,24,4],[NaN,24,2]]) assert.equal(pointOnBridge({x,z},y,local,bridge),'UNKNOWN');
});
test('motion compares only consecutive moving samples in one schedule leg and measures 3D length',()=>{
  const a={ms:0,x:0,z:0,drawnFeet:0,moving:true,scheduleIndex:1}, b={...a,ms:1000,x:3,drawnFeet:4};
  assert.deepEqual(sampleSegment(a,b),{horizontal:3,vertical:4,grade:4/3,distance3d:5});
  assert.equal(sampleSegment(a,{...b,moving:false}),null);
  assert.equal(sampleSegment(a,{...b,scheduleIndex:2}),null);
  assert.equal(sampleSegment(a,{...b,x:0}),null);
});
test('actual current campus audit accounts for all schedule samples, preserves conservative gate',async()=>{
  const r=await audit();
  assert.equal(r.runtimeVerified,false);
  assert.equal(r.releaseReady,false);
  assert.equal(r.weatherExposureComplete,false);
  assert.equal(r.loadedPopulation,r.expectedPopulation);
  assert.equal(r.scheduledActors+r.missingFromScheduleAudit,r.expectedPopulation);
  assert.equal(r.missingIds.length,r.missingFromScheduleAudit);
  assert.equal(new Set(r.rows.map(x=>x.id)).size,r.scheduledActors);
  assert.match(r.sourceSha256,/^[a-f0-9]{64}$/);
  assert.equal(r.bridgeProbe.npcFeetBefore,r.bridgeProbe.npcFeetAfter);
  assert.ok(r.bridgeProbe.playerGround>r.bridgeProbe.npcFeetAfter+2);
  assert.equal(r.bridgeProbe.exposure,'SHELTERED_SOURCE_BRIDGE');
  for(const row of r.rows){
    assert.equal(row.sampled,row.visible+row.hidden+row.transfer);
    assert.equal(row.visible,Object.values(row.exposure).reduce((a,b)=>a+b,0));
    assert.equal(row.visible,Object.values(row.activities).reduce((a,b)=>a+b,0));
    assert.ok(row.motion.distance3dWU>=row.motion.horizontalWU-1e-9);
    assert.equal(Object.hasOwn(row.exposure,'EXPOSED'),false);
  }
  assert.ok(r.rows.some(x=>x.motion.maxGrade>0));
});
