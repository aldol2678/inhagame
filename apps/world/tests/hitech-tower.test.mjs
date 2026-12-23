import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FACILITIES,FACILITY_COLLIDERS,towerParts } from '../src/campus-facilities.js';
import { HITECH_TOWER,fillHitechTower,hitechTowerSigns } from '../src/hitech-tower-geometry.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { canOccupy,resolveHeight } from '../src/world-collision.js';

// Resolve the runtime modules after the test loader has registered.
const { FacilityMeshBatch } = await import('../src/facility-mesh-batch.js');

const f=FACILITIES.find(f=>f.id==='bldg_hitech');
test('High-Tech uses one attached upper slab and the same upper collision volume, with original ground footprint',()=>{
 const [t,...rest]=towerParts(f);
 assert.equal(rest.length,0);
 assert.equal(HITECH_TOWER.totalFloors,15);
 assert.equal(t.height,HITECH_TOWER.top);
 assert.ok(t.height>2.4*f.height);
 assert.ok(t.vertices.every(p=>polygonOverlap(p.x,p.z,f.rings[0])));
 assert.ok(t.vertices.reduce((s,p)=>s+p.x/4,0)>f.center.x+8);
 const c=FACILITY_COLLIDERS.find(c=>c.id===t.id);
 assert.deepEqual(c.polygon,t.vertices);
 assert.equal(c.minY,f.height);assert.equal(c.maxY,t.height);
 const base=FACILITY_COLLIDERS.filter(c=>c.id.startsWith(f.id+'_')&&c.minY===0);
 assert.deepEqual(base.map(c=>c.polygon),f.parts);
 assert.ok(base.every(c=>c.maxY===f.height));
 const pos={x:t.vertices.reduce((s,p)=>s+p.x/4,0),z:t.vertices.reduce((s,p)=>s+p.z/4,0),y:f.height+2};
 assert.equal(canOccupy(pos,undefined,[c]),false);
 assert.equal(resolveHeight({...pos,y:t.height+5},1.15,1.15,[c]),t.height+1.15);
});
test('The elevated window spans and readable road-facing title are emitted in bounded batches',()=>{
 const [t]=towerParts(f);
 const base=fillHitechTower(new FacilityMeshBatch(),f,t,'BASE');
 const detail=fillHitechTower(new FacilityMeshBatch(),f,t,'DETAIL');
 assert.ok(base.groups.size>=2&&base.groups.size<=4);
 assert.ok(detail.groups.size>=2&&detail.groups.size<=4);
 for(const layer of [base,detail])for(const g of layer.groups.values())assert.ok(g.positions.every(Number.isFinite));
 const sign=hitechTowerSigns(f,t);
 assert.equal(sign.map(s=>s.label).join(''),'인하대학교');
 assert.ok(sign.slice(1).every((s,i)=>s.corners[0][1]<sign[i].corners[0][1]));
 assert.ok(sign.every(s=>s.normal[2]>.5&&s.corners[2][1]<t.height));
});
