import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FACILITIES } from '../src/campus-facilities.js';
import { HITECH_ENTRY, fillHitechEntry } from '../src/hitech-entry-geometry.js';
import { MAIN_HALL_APPROACH as H, HALL_STAIR_FLIGHTS, hallApproachHeight, hallPoint } from '../src/main-hall-approach.js';
import { IIAC_HITECH_WALK } from '../src/back-approach-layout.js';
import { distanceToRoad,roadFrame } from '../src/campus-road-layout.js';
import { polygonOverlap } from '../src/polygon-collision.js';

// Resolve the runtime modules after the test loader has registered.
const { HALL_TOPIARY, fillHallStairs } = await import('../src/main-hall-stairs.js');
const { FacilityMeshBatch } = await import('../src/facility-mesh-batch.js');

test('High-Tech portico faces IIAC and reaches the existing forecourt, without obstructing its walk',()=>{
 const facility=FACILITIES.find(f=>f.id==='bldg_hitech'), batch=new FacilityMeshBatch();
 fillHitechEntry(batch,facility);
 const entry=HITECH_ENTRY(facility), endpoint=IIAC_HITECH_WALK.points.at(-1);
 assert.ok(Math.hypot(endpoint.x-entry.landing.x,endpoint.z-entry.landing.z)<.9);
 assert.ok(polygonOverlap(entry.door.x,entry.door.z,facility.rings[0],.2));
 assert.ok(!polygonOverlap(entry.landing.x,entry.landing.z,facility.rings[0]));
 assert.ok(entry.clearance>=1.9);
 const frames=IIAC_HITECH_WALK.points.slice(1).map((p,i)=>({frame:roadFrame(IIAC_HITECH_WALK.points[i],p)}));
 assert.ok(entry.groundFixtures.every(p=>frames.every(s=>distanceToRoad(p,s)>IIAC_HITECH_WALK.width/2+p.r)));
 assert.ok(batch.groups.size>=5);
 for(const g of batch.groups.values()) assert.ok(g.positions.every(Number.isFinite));
});
test('Main Hall planting is rooted on the original terraces and clears both stairs and the upper crossing',()=>{
 const batch=fillHallStairs(new FacilityMeshBatch());
 assert.ok(HALL_TOPIARY.length>=7);
 assert.ok(new Set(HALL_TOPIARY.map(x=>x.h)).size>=5);
 for(const {u,v,r,h} of HALL_TOPIARY){
   assert.ok(v-r>H.landing&&v+r<H.landing+H.run);
   assert.ok(HALL_STAIR_FLIGHTS.every(s=>Math.abs(s.u-u)>s.width/2+r+.1));
   const {x,z}=hallPoint(u,v);
   assert.ok(hallApproachHeight(x,z)>0);
   assert.ok(h>0);
 }
 assert.ok(batch.groups.has('#52683f'));
 assert.ok(batch.groups.has('#d2cfc2'));
});
