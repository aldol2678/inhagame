import test from 'node:test';
import assert from 'node:assert/strict';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { FACILITIES } from '../src/campus-facilities.js';
import { fillSports } from '../src/sports-detail-geometry.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { BIRYONG_PLAZA_PATHS } from '../src/biryong/biryong-layout.js';
import { campusNavGraphData } from '../src/navigation/campus-navigation.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { PlayerController } from '../src/player-controller.js';
import { PLAYER_ORIGIN_Y } from '../src/player-dimensions.js';

const geometry=()=>createMiniMapDataSource().geometry();

test('stadium map band uses the exact 3D track vertices and leaves a hollow field',()=>{
  const map=geometry(),index=map.findIndex(x=>x.id==='mapground.stadium_track');
  assert.ok(index>map.findIndex(x=>x.id==='fac_stadium'),'track draws above the facility ground');
  const q=map[index],stadium=FACILITIES.find(x=>x.id==='fac_stadium');
  assert.equal(q.style,'stadium_track');
  const [outer,inner]=q.rings;
  assert.equal(q.rings.length,2);
  assert.ok(polygonOverlap(stadium.center.x,stadium.center.z,inner));
  assert.ok(inner.every(p=>polygonOverlap(p.x,p.z,outer)));
  const pointKey=(x,z)=>x.toFixed(8)+','+z.toFixed(8);
  const rendered=new Set();
  fillSports({quad:(c,...verts)=>{if(c==='#b46e5d')for(const [x,,z] of verts)rendered.add(pointKey(x,z));},tube(){},box(){}},stadium);
  assert.deepEqual(new Set([...outer,...inner].map(({x,z})=>pointKey(x,z))),rendered);
});

test('map adds only the real plaza paving through the tower and echo-stone route',()=>{
  const map=geometry(),graph=campusNavGraphData();
  for(const path of BIRYONG_PLAZA_PATHS){
    assert.equal(graph.edges.filter(e=>e.lineId===path.id).length,path.points.length-1);
    for(let i=1;i<path.points.length;i++){
      const item=map.find(x=>x.id===`mappath.${path.id}.${i-1}`);
      assert.ok(item,'missing rendered plaza paving segment '+i);
      assert.equal(item.kind,'PATH');
      const [a,,,d]=item.rings[0];
      assert.ok(Math.abs(Math.hypot(a.x-d.x,a.z-d.z)-path.width)<1e-8);
    }
  }
});

test('one default player walks the complete plaza paving in both directions',()=>{
  globalThis.window={addEventListener(){}};
  globalThis.document={getElementById(){return null;}};
  for(const {points} of BIRYONG_PLAZA_PATHS)for(const line of [points,[...points].reverse()]){
    const floor=(x,z)=>roadviewGroundHeight(x,z)+PLAYER_ORIGIN_Y;
    const p={...line[0],y:floor(line[0].x,line[0].z)};
    const c=new PlayerController({getLocalPosition:()=>({...p}),setLocalPosition:(x,y,z)=>Object.assign(p,{x,y,z}),setLocalEulerAngles(){}},{bindInput:false});
    for(const q of line.slice(1)){
      const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),n=Math.ceil(d/.075);
      c.setAssistedMovement({x:dx,z:dz});
      for(let j=0;j<n;j++){c.update(d/n/c.walkSpeed);assert.ok(c.grounded);assert.ok(Math.abs(p.y-floor(p.x,p.z))<1e-6);}
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.025,JSON.stringify({p,q}));
    }
  }
});
