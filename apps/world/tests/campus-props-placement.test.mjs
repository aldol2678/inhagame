import test from 'node:test';
import assert from 'node:assert/strict';
import { fillWalkwayPaving } from '../src/north-walkway-geometry.js';
import { WALKWAY_SURFACES, WALKWAY_COLORS } from '../src/north-walkway-layout.js';
import { FLAT_GROUND_Y as G, FLAT_GROUND_MAX_Y } from '../src/flat-ground-surface.js';
import { surfaceArea } from '../src/north-walkway-surface.js';
import { polygonOverlap } from '../src/polygon-collision.js';

test('P-07 uses one detailed flush cover at the old anchor, no slab or duplicate disk',()=>{
  const s=WALKWAY_SURFACES.find(s=>s.span&&s.id.endsWith('_3'));
  const f=s.frame, mid=f.at(f.length*.74,s.span.gap*.69*.72);
  const local=[],wet=[];
  fillWalkwayPaving({triangle(color,...v){
    if(v.every(([x,y,z])=>y>=G.DETAIL&&Math.hypot(x-mid.x,z-mid.z)<.321))local.push({color,v});
    if(color===WALKWAY_COLORS.metal&&v.every(([x,y,z])=>y===G.DETAIL)&&v.some(([x,y,z])=>Math.hypot(x-mid.x,z-mid.z)<1e-7))wet.push(v);
  }});
  assert.ok(local.length>=35&&local.length<=90,'expected bounded surface relief rather than the old flat disk');
  assert.ok(new Set(local.map(x=>x.color)).size>=3,'rim, face, and raised hatch need distinct tones');
  assert.equal(wet.length,0,'old flat disk must not remain underneath');
  assert.ok(local.every(({v})=>v.every(([x,y,z])=>y<=FLAT_GROUND_MAX_Y&&s.rings.some(r=>polygonOverlap(x,z,r,1e-7)))));
  assert.ok(local.every(({v})=>surfaceArea(v.map(([x,y,z])=>({x,z})))<0),'all faces render from above');
});
