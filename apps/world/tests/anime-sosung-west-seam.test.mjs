import test from 'node:test';
import assert from 'node:assert/strict';
import {realMap,sosungWestTransition,stretch} from '../src/anime-canal/real-map.js';
import {nullApp} from './helpers/anime-canal-app.mjs';
await nullApp();
const {laySosungWest}=await import('../src/anime-canal/real-ground.js');
const {Sheets,PAINT}=await import('../src/anime-canal/road-tools.js');
import {SOSUNG_RO,GATE_DORM_PATHS} from '../src/main-gate-road-layout.js';
import {canOccupy,moveAroundObstacles} from '../src/world-collision.js';
import {FLAT_GROUND_Y as G} from '../src/flat-ground-surface.js';
const s=realMap().streets.find(s=>s.name==='소성로'),join=sosungWestTransition(s);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const at=(k,o)=>k.point.map((x,i)=>x+k.normal[i]*o);
test('west paint transition closes the 4.6-unit source discontinuity at authored road and both sidewalks',()=>{
  const raw=stretch(s.points,...s.open[0]).at(-1),a=join.knots[0],b=join.knots.at(-1);
  assert.ok(distance(raw,join.old[0])>4.60);
  assert.deepEqual(b.point,join.old[0]);
  assert.deepEqual(a.point,join.prefix.at(-1));
  const v=join.old[1].map((x,i)=>x-join.old[0][i]),d=Math.hypot(...v);
  assert.ok(Math.abs(dot(v,b.normal))<1e-10);
  assert.ok(Math.abs(Math.hypot(...b.normal)-1)<1e-10);
  for(const [id,sign,width] of [['sosung_north_sidewalk_west',-1,b.walkNorth],['sosung_south_sidewalk',1,b.walkSouth]]) {
    const path=GATE_DORM_PATHS.find(p=>p.id===id),expected=[path.vertices[0].x,path.vertices[0].z];
    assert.equal(width,path.width);
    assert.ok(distance(at(b,sign*(s.wide/2+width/2)),expected)<1e-9);
  }
  assert.equal(a.walkNorth,s.walk);assert.equal(a.walkSouth,s.walk);
  for(let i=1;i<join.knots.length;i++) {
    const a=join.knots[i-1],b=join.knots[i];
    assert.ok(dot(a.normal,b.normal)>.995);
    assert.ok(dot(b.point.map((x,i)=>x-a.point[i]),v)>0);
  }
  assert.ok(realMap().streets.filter(s=>sosungWestTransition(s)).length===1);
  assert.equal(s.open[0][1],118.6);
  console.log('west raw gap',distance(raw,join.old[0]),'corrected',distance(b.point,join.old[0]),'endpoint sidewalk gap <= 1e-9');
});
test('generated strips have finite nondegenerate faces and their heights approach the authored cap from below',()=>{
  const sheets=new Sheets({paints:Object.values(PAINT)});
  laySosungWest(sheets,join,s.wide/2);
  assert.ok(sheets.tags.length>800);
  assert.equal(sheets.corners.length,sheets.tags.length*9);
  assert.ok(sheets.corners.every(Number.isFinite));
  let found=new Set(),minY=Infinity,maxY=-Infinity;
  for(let i=0;i<sheets.corners.length;i+=9) {
    const [x,y,z,X,Y,Z,a,b,c]=sheets.corners.slice(i,i+9);
    assert.ok(Math.abs((X-x)*(c-z)-(Z-z)*(a-x))>1e-8);
    minY=Math.min(minY,y,Y,b);maxY=Math.max(maxY,y,Y,b);
    const end=join.knots.at(-1);
    for(const [px,py,pz] of [[x,y,z],[X,Y,Z],[a,b,c]]) {
      if(Math.abs(dot([px-end.point[0],pz-end.point[1]],end.normal))<7.1 &&
        Math.abs((px-end.point[0])*end.normal[1]-(pz-end.point[1])*end.normal[0])<1e-8) found.add(py.toFixed(4));
    }
  }
  for(const k of ['SURFACE','EDGE','PAINT','DETAIL']) assert.ok(found.has((G[k]-.0004).toFixed(4)),k);
  assert.ok(minY>=.009999&&maxY<G.DETAIL);
  console.log('transition triangles',sheets.tags.length,'height range',minY,maxY);
});
test('both sidewalk centre lines and road are sweepable in both directions using current collision authority',()=>{
  for(const side of [-1,0,1]) for(const reverse of [false,true]) {
    const path=join.knots.map(k=>at(k,side*(s.wide/2+(side>0?k.walkSouth:k.walkNorth)/2)));
    if(reverse) path.reverse();
    let [x,z]=path[0],pos={x,y:1.15,z};
    assert.ok(canOccupy(pos));
    for(const [x,z] of path.slice(1)) {
      const a=pos,n=Math.ceil(Math.hypot(x-a.x,z-a.z)/.15);
      for(let step=0;step<n;step++) pos={...moveAroundObstacles(pos,(x-a.x)/n,(z-a.z)/n),y:1.15};
      assert.ok(Math.hypot(pos.x-x,pos.z-z)<.01);
    }
  }
});
test('both yellow lines bridge the original first unit of authored road without lifting the old road',()=>{
  const sheets=new Sheets({paints:Object.values(PAINT)}),end=join.knots.at(-1),f=[-end.normal[1],end.normal[0]];
  laySosungWest(sheets,join,s.wide/2);
  const inside=(p,a,b,c)=>{const sign=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const sides=[sign(a,b,p),sign(b,c,p),sign(c,a,p)];return sides.every(v=>v>=-1e-8)||sides.every(v=>v<=1e-8);};
  for(const o of [-.12,.12])for(const t of [.01,.5,.99]){
    const q=at(end,o).map((x,i)=>x+f[i]*t);
    let covered=false;
    for(let i=0;i<sheets.tags.length;i++){
      if(sheets.paints[sheets.tags[i]].paint!==PAINT.yellow.paint)continue;
      const coords=sheets.corners.slice(i*9,i*9+9),points=[0,3,6].map(k=>[coords[k],coords[k+2]]);
      if(inside(q,...points)&&[1,4,7].every(k=>Math.abs(coords[k]-(G.PAINT-.0004))<1e-9)){covered=true;break;}
    }
    assert.ok(covered,'centre paint '+o+' at '+t);
  }
});
