import test from 'node:test';
import assert from 'node:assert/strict';
import { POND_RING, roadviewGroundHeight } from '../src/roadview-layout.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';
import { campusNavPolylines, createCampusNavigation } from '../src/navigation/campus-navigation.js';
import { STUDENT_BACK_GATE_WALK } from '../src/back-approach-layout.js';
import { FISHING_SPOTS } from '../src/activity/fishing-spots.js';
import { roadFrame } from '../src/campus-road-layout.js';
import { SITE_FEATURES } from '../src/basic-campus.js';
import * as pond from '../src/pond-surroundings-geometry.js';
import * as grounds from '../src/campus-grounds.js';
import { FacilityMeshBatch } from '../src/facility-mesh-batch.js';
const mesh=(fn,...args)=>{const b=new FacilityMeshBatch();fn(b,...args);return b.groups;};
const vertices=(g)=>Array.from({length:g.positions.length/3},(_,i)=>g.positions.slice(i*3,i*3+3));
test('north shore visibly meets the existing back-gate route and remains walkable both ways',()=>{
  const route=campusNavPolylines().find(q=>q.id==='inkyung_north_shore');
  assert.ok(route,'missing shore walking line');
  assert.deepEqual(route.points.at(-1),STUDENT_BACK_GATE_WALK.points[2]);
  const solver=createCampusNavigation().solver;
  const a=route.points[0],b=STUDENT_BACK_GATE_WALK.points[0];
  for(const [start,end] of [[a,b],[b,a]]){
    const solved=solver.solve(start,end);
    assert.equal(solved.mode,'NETWORK');
    assert.equal(solved.accessDistance,0);
    assert.equal(solved.egressDistance,0);
    assert.ok(solved.points.some(p=>Math.hypot(p.x-route.points[2].x,p.z-route.points[2].z)<.01));
  }
  const g=mesh(pond.fillPondNorthShore);
  assert.ok(g.has(pond.POND_COLORS.northWalk));
  assert.ok(vertices(g.get(pond.POND_COLORS.northWalk)).every(([x,,z])=>!polygonOverlap(x,z,POND_RING)));
  for (const points of [route.points,[...route.points].reverse()]) for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.13);
    for(let j=0;j<n;j++){
      const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
      const p={x,y:1.15+roadviewGroundHeight(x,z),z};
      const dx=(b.x-a.x)/n,dz=(b.z-a.z)/n;
      assert.ok(canOccupy(p));
      const next=moveAroundObstacles(p,dx,dz);
      assert.ok(Math.hypot(next.x-x-dx,next.z-z-dz)<.001);
    }
  }
  assert.ok(FISHING_SPOTS.every(({position})=>canOccupy({...position,y:1.15})));
});
test('central basin gets one blue rim on the existing footprint, and the stone edge stays out of the path and water',()=>{
  const pool=SITE_FEATURES.find(f=>f.id==='site_218220690').vertices;
  assert.equal(typeof grounds.fillCentralCanalFinish,'function');
  const colors=grounds.CENTRAL_CANAL_COLORS,g=mesh(grounds.fillCentralCanalFinish,pool);
  assert.ok(g.has(colors.rim)&&g.has(colors.stone));
  for(const id of ['site_481241657','site_258995842']){
    const path=SITE_FEATURES.find(f=>f.id===id);
    assert.equal(grounds.campusPathSurfaceColor(path,path.vertices.length-1),colors.path);
    assert.notEqual(grounds.campusPathSurfaceColor(path,1),colors.path);
  }
  const stone=vertices(g.get(colors.stone));
  const path=SITE_FEATURES.find(f=>f.id==='site_481241657');
  const [a,b]=path.vertices.slice(-2),f=roadFrame(a,b);
  const side=([x,,z])=>((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x))/f.length;
  assert.ok(stone.every(p=>side(p)>=2.8),'stone stays outside the shoulder on land side');
  assert.ok(vertices(g.get(colors.hedge)).every(p=>side(p)<-2.8),'planting does not narrow either shoulder');
  assert.ok(stone.every(([x,y,z])=>!polygonOverlap(x,z,pool)&&y<=roadviewGroundHeight(x,z)+.03+1e-7));
  assert.ok(vertices(g.get(colors.rim)).every(([,y])=>y>=0&&y<=.08+1e-7));
});
