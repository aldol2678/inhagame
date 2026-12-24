import test from 'node:test';
import assert from 'node:assert/strict';
import {nullApp} from './helpers/anime-canal-app.mjs';
import {station4Plan,stationPaint} from '../src/anime-canal/station-plan.js';
const {pc,app}=await nullApp(),{CampusChunkRenderer}=await import('../src/campus-chunk-renderer.js'),{RenderChunkRegistry}=await import('../src/render-chunk-registry.js'),{collectGround}=await import('../src/anime-canal/ground-tiles.js'),{layRoads}=await import('../src/anime-canal/road-plan.js');
const c=new pc.Entity('CampusCoordinateFrame');c.setLocalScale(1,1,-1);app.root.addChild(c);
const {base}=new CampusChunkRenderer(app,c,new RenderChunkRegistry());
const p=station4Plan(),paving=stationPaint(p);
const legacy=layRoads(collectGround(base),{westSosung:false});
const road=layRoads(collectGround(base));
const both=layRoads(collectGround(base),{stationPaving:paving});
const local=(g,minX,maxX,minZ,maxZ)=>Array.from({length:g.faces.count},(_,i)=>({v:Array.from(g.faces.corners.subarray(i*9,i*9+9)),paint:g.paints[g.faces.tags[i]]})).filter(({v})=>Math.max(v[0],v[3],v[6])>=minX&&Math.min(v[0],v[3],v[6])<=maxX&&Math.max(v[2],v[5],v[8])>=minZ&&Math.min(v[2],v[5],v[8])<=maxZ);
test('actual ground station paving leaves corrected west road untouched, and vice versa',()=>{
  const a=local(legacy,-76,-20,-110,-60),b=local(road,-76,-20,-110,-60),c=local(both,-76,-20,-110,-60);
  assert.notDeepEqual(a,b);
  assert.deepEqual(c,b);
  const xs=paving.map(p=>p[0]),zs=paving.map(p=>p[1]),box=[Math.min(...xs)-1,Math.max(...xs)+1,Math.min(...zs)-1,Math.max(...zs)+1];
  const d=local(legacy,...box),e=local(road,...box),f=local(both,...box);
  assert.deepEqual(d,e);
  assert.notDeepEqual(e,f);
  assert.ok(f.length>e.length);
  console.log('actual triangle counts seam legacy/road/both',a.length,b.length,c.length,'station legacy/road/both',d.length,e.length,f.length);
});
test('preview closed footprint blocks map selection, cannot be used by automatic route, and disabled guide reverts exactly',async()=>{
  const {createGuide}=await import('../src/anime-canal/guide.js');
  const {stationSolids}=await import('../src/anime-canal/station-plan.js');
  const {polygonOverlap}=await import('../src/polygon-collision.js');
  const solid=stationSolids(p),baseline=createGuide(),preview=createGuide({extraSolids:solid});
  const inside=p.at(0,-1),insideOff=baseline.mapPointTarget(inside,'campus');
  assert.deepEqual(preview.mapPointTarget(inside,'campus'),{supported:false,reason:'BLOCKED',cancelActiveGoal:true});
  assert.equal(insideOff.cancelActiveGoal,undefined);
  const clear=baseline.mapPointTarget({x:0,z:-90},'campus');
  assert.deepEqual(preview.mapPointTarget({x:0,z:-90},'campus'),clear);
  assert.equal(preview.mapPointTarget(inside,'personal-room').reason,'INDOOR');
  for(const [from,to] of [[p.at(-3,-1),p.at(3,-1)],[p.at(3,-1),p.at(-3,-1)]]) {
    const route=preview.solver.solve(from,to);
    if(route.ok===false)assert.equal(route.reason,'BLOCKED');
    else for(let i=1;i<route.points.length;i++){
      const a=route.points[i-1],b=route.points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.1)||1;
      for(let k=0;k<=n;k++)assert.ok(!polygonOverlap(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n,solid[0].polygon,.29));
    }
  }
  const disabled=createGuide();
  assert.deepEqual(disabled.mapPointTarget(inside,'campus'),insideOff);
  console.log('off map click',insideOff.supported,insideOff.reason,'on BLOCKED/cancelActiveGoal, direct crossing contained');
});
