import test from 'node:test';
import assert from 'node:assert/strict';
import {LIBRARY_APPROACHES, ROADVIEW_OBSTACLES, roadviewGroundHeight, libraryStairHeight} from '../src/roadview-layout.js';
import {fillLibraryApproaches} from '../src/jeongseok-entry-geometry.js';
import {canOccupy} from '../src/world-collision.js';
import {PLAYER_ORIGIN_Y} from '../src/player-dimensions.js';
import {PlayerController} from '../src/player-controller.js';
import {polygonOverlap} from '../src/polygon-collision.js';

const front=LIBRARY_APPROACHES[0];
const p=(u,v)=>front.frame.at(front.frame.length/2+u,v);
const height=(u,v)=>{const a=p(u,v);return roadviewGroundHeight(a.x,a.z);};
const hit=(u,v)=>{const a=p(u,v);return ROADVIEW_OBSTACLES.filter(o=>o.id.startsWith('library_balcony_')).some(o=>polygonOverlap(a.x,a.z,o.polygon,.08));};
test('central lookout extends the entrance landing while both side stair runs keep the original grades',()=>{
  assert.equal(height(0,2.9),front.height,'raised central deck');
  for(const u of [-5,5])for(const v of [1,2.1,3.2,4.3,5.4,6.5,7.6])
    assert.ok(Math.abs(height(u,v)-libraryStairHeight(front,v))<1e-7);
  assert.ok(height(0,5.2)<front.height,'no raised ground outside the terrace');
  assert.equal(height(0,1),front.height,'old front door landing');
});
test('the physical lookout guard follows the curved lip and leaves side stairs and entry clear',()=>{
  assert.ok(hit(0,5));
  assert.ok(!canOccupy({...p(0,5),y:front.height+PLAYER_ORIGIN_Y}),'cannot walk through the deck guard');
  assert.ok(!canOccupy({...p(0,5),y:PLAYER_ORIGIN_Y}),'cannot walk through the retaining wall');
  assert.ok(hit(2.625,3.8609375));
  for(const [u,v] of [[0,1],[-5,2.9],[5,2.9],[0,2.6],[0,7.9]])
    assert.ok(!hit(u,v),`route point ${u},${v} stays clear`);
});
test('front terrace draws a deck, retaining courses and a rail; rear entrance still uses the old batch',()=>{
  const capture=approaches=>{let quads=[],tubes=[];fillLibraryApproaches({box(){},quad:(color,...points)=>quads.push({color,points}),triangle:(color,...points)=>quads.push({color,points}),tube:(...args)=>tubes.push(args)},approaches);return {quads,tubes};};
  const {quads,tubes}=capture([front]);
  assert.ok(quads.length>=30);
  assert.ok(quads.every(q=>q.points.flat().every(Number.isFinite)));
  assert.ok(quads.some(q=>q.points.every(p=>Math.abs(p[1]-front.height)<1e-8)));
  assert.ok(tubes.some(t=>t[1][1]>front.height+.42));
  assert.equal(capture([LIBRARY_APPROACHES[1]]).quads.length,0);
});

test('real movement climbs each side, crosses the upper landing, reaches the balcony and returns',()=>{
  globalThis.window={addEventListener(){}};
  globalThis.document={getElementById(){return null;}};
  for(const sign of [-1,1]){
    const u=sign*5.4;
    let pos={...p(u,8.5),y:height(u,8.5)+1.15};
    const entity={getLocalPosition:()=>({...pos}),setLocalPosition(x,y,z){pos={x,y,z};},setLocalEulerAngles(){}};
    const player=new PlayerController(entity,{bindInput:false});
    for(const [a,b] of [[u,.85],[sign*7.12,1.06],[0,1.06],[0,2.82],[0,1.06],[sign*7.12,1.06],[u,.85],[u,8.5]]){
      const goal=p(a,b);
      for(let i=0;i<500;i++){
        const dx=goal.x-pos.x,dz=goal.z-pos.z,d=Math.hypot(dx,dz);
        if(d<.08)break;
        player.setAssistedMovement({x:dx,z:dz});player.update(Math.min(1/60,d/7),0);
      }
      assert.ok(Math.hypot(goal.x-pos.x,goal.z-pos.z)<.08,`reached ${a},${b}: ${JSON.stringify(front.frame.local(pos))}`);
      assert.ok(player.grounded);
      assert.ok(Math.abs(pos.y-1.15-roadviewGroundHeight(pos.x,pos.z))<1e-6);
    }
  }
});

test('open covered connections reach out from both sides without narrowing the flat walking strip',()=>{
  const boxes=[];
  fillLibraryApproaches({box:(...args)=>boxes.push(args),quad(){},triangle(){},tube(){}},[front]);
  const local=([x,y,z])=>{const q=front.frame.local({x,z});return {u:q.u-front.frame.length/2,v:q.out,y};};
  const beams=boxes.filter(([color])=>color==='#e3dfd1').map(([,p,s])=>({p:local(p),s}));
  assert.equal(beams.length,2,'both wings have a continuous pale lintel');
  for(const side of [-1,1]){
    const b=beams.find(b=>Math.sign(b.p.u)===side);
    assert.ok(Math.abs(b.p.u)-b.s[0]/2<3.57 && Math.abs(b.p.u)+b.s[0]/2>9);
    assert.ok(b.p.y-b.s[1]/2>front.height+1.45);
  }
  const piers=boxes.filter(([color])=>color==='#d2cdc0');
  assert.equal(piers.length,6);
  for(const [,pos,s] of piers){
    const q=local(pos);
    assert.ok(q.v+s[2]/2<1.06-.24,'clear of walking capsule on the upper landing');
    assert.ok(Math.abs(q.y-s[1]/2-front.height)<1e-8);
  }
});

test('each front flight has stepped stone cheeks and matching guards without blocking its center',()=>{
  const cheeks=ROADVIEW_OBSTACLES.filter(o=>/^library_front_cheek_/.test(o.id));
  for(const side of ['left','right'])for(const edge of ['inner','outer']){
    const walls=cheeks.filter(o=>o.id.startsWith(`library_front_cheek_${side}_${edge}_`));
    assert.ok(walls.length>=3,`${side} ${edge} steps down in sections`);
    assert.ok(walls.every((w,i)=>!i||w.maxY<=walls[i-1].maxY));
    assert.ok(walls[0].maxY-walls.at(-1).maxY>=.6);
    for(const wall of walls){
      const guard=ROADVIEW_OBSTACLES.find(o=>o.id===wall.id.replace('cheek','handrail'));
      assert.ok(guard&&Math.abs(guard.minY-wall.maxY)<1e-8);
      assert.ok(guard.maxY>guard.minY+.4);
    }
  }
  assert.ok(!ROADVIEW_OBSTACLES.some(o=>o.id==='library_front_side_0'),'no invisible full-height wall remains');
  for(const side of [-1,1])for(const v of [1.4,2.7,4,5.4,7,7.9]){
    const u=side*5.4;
    assert.ok(canOccupy({...p(u,v),y:height(u,v)+PLAYER_ORIGIN_Y}));
  }
});

test('the long retaining face follows the existing outer side path, not the road or a new platform',async()=>{
  const {LIBRARY_SIDE_RETAINING_FACE,LIBRARY_ROUTE_CELLS}=await import('../src/library-route-layout.js');
  const route=LIBRARY_ROUTE_CELLS.find(q=>q.id==='library_upper_walk_1');
  assert.ok(LIBRARY_SIDE_RETAINING_FACE,'existing raised side path owns the extended retaining facade');
  const {a,b}=LIBRARY_SIDE_RETAINING_FACE;
  assert.deepEqual([a,b],[route.polygon[3],route.polygon[2]]);
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>9);
  assert.equal(a.y,front.height);assert.equal(b.y,front.height);
});
