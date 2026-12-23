import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAT_GROUND_Y, FLAT_GROUND_MAX_Y } from '../src/flat-ground-surface.js';
import { fillCampusRoadBatch } from '../src/campus-road-geometry.js';
import { fillMainGateRoads } from '../src/main-gate-road-geometry.js';
import { fillBackGatePaving } from '../src/back-gate-geometry.js';
import { fillBackApproaches } from '../src/back-approach-geometry.js';
import { fillCulturePaving } from '../src/culture-street-geometry.js';
import { fillNorthSideGatePaving } from '../src/north-side-gate-geometry.js';
import { fillInteriorBase } from '../src/market-interior-geometry.js';
import { fillBackStreetPaving } from '../src/back-street-geometry.js';
import { fillNorthRoads, fillFiveGardenPaths } from '../src/north-campus-geometry.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';

// The back gate and High-Tech Center walks follow the terrain, so they are measured from
// the ground under each vertex in their own test, not from y=0.
// Stone, border and seam are separate layers on each walk.
const TERRAIN_WALK_LIFT=new Map([
  ['#aaa69e',.031],['#938173',.032],['#96938c',.034],
  ['#bcb7aa',.031],['#a48a73',.032],['#9e998d',.034]
]);
const TERRAIN_WALK_COLORS=new Set(TERRAIN_WALK_LIFT.keys());

function captureSurface(run) {
  const vertices=[];
  const add=(color,...points)=>{for(const p of points)if(Array.isArray(p))vertices.push({color,p});};
  run({quad:add,triangle:add,box(){},tube(){},crown(){}});
  assert.ok(vertices.every(({p})=>p.every(Number.isFinite)));
  return vertices;
}

const cases=[
  ['campus roads',fillCampusRoadBatch,FLAT_GROUND_Y.UNDERLAY],
  ['main gate / Sosung-ro',fillMainGateRoads,FLAT_GROUND_Y.UNDERLAY],
  ['back gate paving',fillBackGatePaving,FLAT_GROUND_Y.UNDERLAY],
  ['back approaches',fillBackApproaches,FLAT_GROUND_Y.UNDERLAY],
  ['culture street paving',fillCulturePaving,FLAT_GROUND_Y.UNDERLAY],
  ['north side gate paving',fillNorthSideGatePaving,FLAT_GROUND_Y.UNDERLAY],
  ['market interior paving',fillInteriorBase,FLAT_GROUND_Y.UNDERLAY],
  ['back street paving',fillBackStreetPaving,FLAT_GROUND_Y.UNDERLAY],
  ['north campus roads',fillNorthRoads,FLAT_GROUND_Y.UNDERLAY],
  ['Building 5 garden paths',fillFiveGardenPaths,FLAT_GROUND_Y.UNDERLAY]
];

test('flat walkable render layers stay inside their documented near-ground envelope',()=>{
  assert.ok(FLAT_GROUND_Y.UNDERLAY>.018);
  assert.ok(FLAT_GROUND_Y.DETAIL<FLAT_GROUND_MAX_Y);
  for(const [name,run,minY] of cases){
    const ys=captureSurface(run).filter(({color})=>run!==fillBackApproaches||!TERRAIN_WALK_COLORS.has(color)).map(({p})=>p[1]);
    assert.ok(ys.length>0,name+': no captured surface geometry');
    assert.ok(Math.min(...ys)>=minY-1e-9,name+': below documented presentation underlay');
    assert.ok(Math.max(...ys)<=FLAT_GROUND_MAX_Y+1e-9,
      name+': flat presentation surface above logical-ground envelope: '+Math.max(...ys));
  }
});

test('terrain-following back approach walks keep a thin constant lift over the real ground',()=>{
  const walks=captureSurface(fillBackApproaches).filter(({color})=>TERRAIN_WALK_COLORS.has(color));
  assert.deepEqual(new Set(walks.map(({color})=>color)),TERRAIN_WALK_COLORS);
  for(const {color,p:[x,y,z]} of walks){
    const lift=y-roadviewGroundHeight(x,z);
    assert.ok(lift>=.031-1e-9&&lift<=.034+1e-9,'walk leaves the ground: '+lift);
    assert.ok(Math.abs(lift-TERRAIN_WALK_LIFT.get(color))<=1e-9,'incorrect lift for '+color+': '+lift);
  }
});
