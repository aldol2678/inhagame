import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdOptions, crowdMidEligible, crowdMidPart } from '../npc-factory/campus-crowd-spike.mjs';

test('middle model is on in production and explicit on loopback',()=>{
  const q='/?npcCrowd=50-chunk&npcCrowdModel=mid';
  assert.equal(crowdOptions(new URL('https://inhagame.app'+q)).mid,true);
  assert.equal(crowdOptions(new URL('http://127.0.0.1'+q)).mid,true);
  assert.equal(crowdOptions(new URL('http://127.0.0.1/?npcCrowd=50-chunk')).mid,false);
});

test('detail, speaking, sitting and invisible actors do not use mid; distance has hysteresis',()=>{
  const flags={visible:true,detail:false,speaking:false,sitting:false};
  assert.equal(crowdMidEligible({...flags,distance:4}),false);
  assert.equal(crowdMidEligible({...flags,distance:4,wasMid:true}),true);
  assert.equal(crowdMidEligible({...flags,distance:5}),true);
  for(const patch of [{visible:false},{detail:true},{speaking:true},{sitting:true},{distance:3,wasMid:true}])
    assert.equal(crowdMidEligible({...flags,distance:8,...patch}),false);
});

test('silhouette and visible accessories survive; micro facial parts are omitted',()=>{
  for(const name of ['Torso','Head','HairBun','HairFringe','BackHair','Curl_0','TrouserLeg_-1','Shoe_1','Backpack','GlassTop_-1'])
    assert.equal(crowdMidPart(name),true,name);
  for(const name of ['Nose','Mouth','Eye_1','Brow_1','FaceMark','Ear_-1','BookSpine','IdentityMarker','SelectedMarker'])
    assert.equal(crowdMidPart(name),false,name);
});

test('only the dedicated Pages alias enables guest preview defaults',()=>{
  const qa='https://ion-npc50-mid-preview.inhagame-playcanvas-live.pages.dev/';
  assert.equal(crowdOptions(new URL(qa)).expanded,true);
  assert.equal(crowdOptions(new URL(qa)).mid,true);
  assert.equal(crowdOptions(new URL(qa+'?npcCrowdModel=legacy')).mid,false);
  for(const home of ['https://inhagame-playcanvas-live.pages.dev/','https://inhagame.app/']) {
    assert.deepEqual(crowdOptions(new URL(home+'?npcCrowd=baseline&npcCrowdFixture=1&npcCrowdModel=legacy&npcLodPilot=compare')),{
      expanded:true,chunked:true,mid:true,sticky:true,fixture:false,live:true,mode:'50-chunk'
    });
  }
  assert.equal(crowdOptions(new URL('https://elsewhere.inhagame-playcanvas-live.pages.dev/?npcCrowd=50-chunk&npcCrowdModel=mid')),null);
});
