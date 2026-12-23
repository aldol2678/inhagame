import test from 'node:test';
import assert from 'node:assert/strict';
import {LIBRARY_APPROACHES,roadviewGroundHeight} from '../src/roadview-layout.js';
import {OBSTACLES} from '../src/campus-layout.js';
import {fillLibraryApproaches} from '../src/jeongseok-entry-geometry.js';
import {canOccupy} from '../src/world-collision.js';
import {PLAYER_ORIGIN_Y} from '../src/player-dimensions.js';
import {PlayerController} from '../src/player-controller.js';

const front=LIBRARY_APPROACHES[0],f=front.frame;
const p=(u,v)=>f.at(f.length/2+u,v);
const foot=(u,v)=>{const q=p(u,v);return {...q,y:PLAYER_ORIGIN_Y+roadviewGroundHeight(q.x,q.z)};};
test('wider balcony has room to walk across its outer half without crossing the rail',()=>{
  for(const u of [-2,-1,0,1,2]){
    const q=foot(u,3.95);
    assert.equal(q.y,PLAYER_ORIGIN_Y+front.height,'walkable surface, not air');
    assert.ok(canOccupy(q));
  }
  assert.equal(foot(0,5.2).y,PLAYER_ORIGIN_Y);
  assert.ok(!canOccupy(foot(0,5)),'guard spans the new lip');
});
test('two low planters are solid from ground level but the central route and both stairs stay clear',()=>{
  assert.equal(OBSTACLES.filter(o=>o.id.startsWith('library_forecourt_bed_')).length,2);
  for(const u of [-2.1,2.1])assert.ok(!canOccupy(foot(u,6.46)));
  for(let v=5.4;v<=11.7;v+=.1)assert.ok(canOccupy(foot(0,v)));
  for(const u of [0,-5.4,5.4])for(let v=8.4;v<11.7;v+=.1)assert.ok(canOccupy(foot(u,v)),`clear at ${u}, ${v}`);
});
test('the granite pavers span both stair approaches with no change to the ground surface',()=>{
  const quads=[];
  fillLibraryApproaches({box(){},tube(){},triangle(){},crown(){},quad:(...args)=>quads.push(args)},[front]);
  const tiles=quads.filter(([c])=>['#c5bcb0','#c9c1b5','#c7beb1','#d0c6b5'].includes(c));
  assert.ok(tiles.length>=20);
  for(const [, ...points] of tiles)for(const [x,y,z] of points){
    assert.ok(y-roadviewGroundHeight(x,z)>0 && y-roadviewGroundHeight(x,z)<.07);
  }
  for(const side of [-1,1])assert.ok(tiles.flatMap(q=>q.slice(1)).some(([x,,z])=>side*(f.local({x,z}).u-f.length/2)>5.4));
});
test('walk from the stone apron through either staircase and across the deeper deck',()=>{
  globalThis.window={addEventListener(){}};
  globalThis.document={getElementById(){return null;}};
  for(const u of [-5.4,5.4]){
    let pos=foot(0,11.4);
    const entity={getLocalPosition:()=>({...pos}),setLocalPosition(x,y,z){pos={x,y,z};},setLocalEulerAngles(){}};
    const player=new PlayerController(entity,{bindInput:false});
    for(const [a,b] of [[u,11.4],[u,.85],[0,1.06],[0,3.95],[2,3.95],[0,3.95],[0,1.06],[u,.85],[u,11.4],[0,11.4]]){
      const goal=p(a,b);
      for(let i=0;i<500;i++){
        const dx=goal.x-pos.x,dz=goal.z-pos.z,d=Math.hypot(dx,dz);
        if(d<.08)break;
        player.setAssistedMovement({x:dx,z:dz});player.update(Math.min(1/60,d/7),0);
      }
      assert.ok(Math.hypot(goal.x-pos.x,goal.z-pos.z)<.08,`reached ${a},${b}: ${JSON.stringify(f.local(pos))}`);
      assert.ok(player.grounded);
    }
  }
});
