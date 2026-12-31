import test from 'node:test';
import assert from 'node:assert/strict';
import { createLakeWalk, lakePreview, lakeSite, topics } from '../src/ui/campus-lake.js';
import { createNavigationState } from '../src/navigation/navigation-state.js';
import { createWalkJournal } from '../src/ui/campus-journal.js';

const id = 'poi.inkyung-pond';
const image = {blob:new Blob(['fixture'],{type:'image/png'})};
function fixture({here = false, preview = true} = {}) {
  const state = {owner:null,space:'campus',enabled:true,x:here ? 0 : 20,z:0,finished:0,now:0};
  const poi = {poiId:id,x:7,z:8,validPosition:true,visible:true,presentation:'NORMAL',surfaces:['FULL_MAP']};
  const target = {id:'poi:'+id,poiId:id,mapSourceId:'campus',source:'POI',x:7,z:8,approach:{x:0,z:0},arrivalRadius:3};
  const navigation = createNavigationState({
    clock:{now:()=>state.now}, solver:{solve:(a,b)=>({ok:!state.noRoute,mode:'NETWORK',points:[a,b],distance:20})}
  });
  const ctx = {
    navigation, enabled:()=>state.enabled, space:()=>state.space, busy:()=>state.busy,
    account:()=>state.owner, position:()=>({x:state.x,z:state.z}),
    guide:()=>({poiTarget:()=>({...target})}),source:()=>({poiRegistry:()=>({get:()=>poi})}),
    view:{valid:()=>!state.covered,show(card){state.card=card;return true;},close(){state.card=null;}},
    mode:{
      subscribe(fn){state.notify=fn;return ()=>{};},
      open(options){state.opened=options;this.active=true;state.notify({active:true});return true;},
      close(){this.active=false;state.notify({active:false});}
    },
    preview, warn:msg=>state.warning=msg, finish:()=>state.finished++,
    save:async(result,context)=>{state.saved=[result,context];return {id:'saved'};}
  };
  const walk = createLakeWalk(ctx), journal=createWalkJournal(ctx);
  const press = name => state.card.actions.find(([id])=>id===name)[2]();
  const update = x => { state.x=x;return navigation.update({position:ctx.position(),spaceId:'campus'}); };
  function hall() {
    navigation.setDestination({...target,id:'poi:poi.main-hall',poiId:'poi.main-hall'}, {position:ctx.position()});
    return navigation.destination;
  }
  return {state,target,poi,ctx,walk,journal,press,update,hall,navigation,counts:()=>walk.status().counts};
}

test('starting a guide never records an arrival; confirmed navigation and its expired banner accept one note',()=>{
  const {walk,state,journal,update,navigation,counts,press}=fixture();
  walk.start(); walk.start();
  assert.equal(counts().started,1);
  assert.equal(navigation.destination.poiId,id);
  const dest=navigation.destination;
  update(3.01);
  assert.deepEqual(journal.read(),[]);
  assert.ok(!walk.ready(dest));
  update(3);
  assert.deepEqual(journal.read(),[id]);
  assert.ok(walk.ready(dest));
  state.now=4200;update(2);
  assert.equal(navigation.destination,null);
  assert.ok(walk.ready(dest));
  walk.start();press('topic-0');
  const shot=walk.beginCapture({});
  shot.png(image);shot.album({id:'saved'},true);
  press('finish');
  assert.equal(state.finished,1);
  assert.equal(counts().guided,1);
  assert.equal(counts().onsite,0);
});

test('declining, failed solve and a stale replacement preserve the exact existing destination',()=>{
  const {walk,state,navigation,press,hall,counts}=fixture();
  const first=hall();
  walk.start();press('keep');
  assert.equal(navigation.destination,first);
  state.noRoute=true;
  walk.start();press('guide');
  assert.equal(navigation.destination,first);
  state.noRoute=false;
  walk.start();
  const second=hall();
  press('guide');
  assert.equal(navigation.destination,second);
  assert.equal(counts().started,0);
  walk.start();press('guide');
  assert.equal(navigation.destination.poiId,id);
  assert.equal(counts().started,1);
});

test('on-site requires a current, finite public target and campus position; no synthetic visit or unlocked list',()=>{
  const {walk,state,ctx,journal,counts,press,navigation}=fixture({here:true});
  assert.ok(lakeSite(ctx).here);
  state.x=3.01;
  assert.equal(lakeSite(ctx).here,false);
  state.x=3;
  walk.start();
  assert.equal(navigation.destination,null);
  press('topic-0');
  const shot=walk.beginCapture({});
  shot.png(image);shot.album({},true);press('finish');
  assert.equal(state.finished,0);
  assert.deepEqual(journal.read(),[]);
  assert.equal(counts().onsite,1);
  for (const [key,patch] of [['state',{enabled:false}],['state',{space:'room'}],['state',{busy:true}],
    ['state',{x:NaN}],['target',{source:'MAP_POINT'}],['target',{poiId:'other'}],['target',{arrivalRadius:Infinity}],
    ['target',{arrivalRadius:0}],['target',{approach:{x:NaN,z:0}}],['poi',{visible:false}],['poi',{surfaces:[]}]]){
    const h=fixture({here:true});
    Object.assign(h[key],patch);
    h.walk.start();
    assert.equal(h.counts().started,0);
  }
});

test('cancelled or stale shots cannot complete a later run, even after returning to the same space',()=>{
  for (const change of [h=>h.walk.clear(),h=>h.ctx.mode.close(),h=>h.state.owner='other',h=>h.state.space='library',
    h=>h.state.busy=true,h=>h.state.covered=true,h=>h.state.x=3.01,h=>h.target.arrivalRadius=2,h=>h.hall()]) {
    const h=fixture({here:true});
    const {walk,press,state,counts}=h;
    assert.equal(walk.beginCapture({}),null);
    walk.start();press('topic-1');
    const shot=walk.beginCapture({});
    change(h);walk.sync();
    assert.equal(walk.status().stage,'idle');
    Object.assign(state,{x:0,space:'campus',owner:null,busy:false,covered:false});
    walk.start();press('topic-0');
    shot.png(image);shot.album({},true);
    assert.equal(counts().captured,0);
    assert.equal(walk.status().stage,'camera');
    assert.equal(counts().cancelled,1);
  }
});

test('a generated PNG, failed album, retry, voluntary retake and finish count separately',async()=>{
  const {walk,press,counts,state}=fixture({here:true});
  walk.start();press('topic-0');
  const old=walk.beginCapture({});
  old.cancel();old.png(image);old.album({},true);
  assert.equal(counts().captured,0);
  const context={scope:'guest'};
  const first=walk.beginCapture(context);
  first.png({blob:new Blob([])}); first.album({},true);
  assert.equal(counts().albumSaved,0);
  first.png(image); first.png(image);
  assert.equal(counts().captured,1);
  assert.equal(counts().finished,0);
  first.album(null,false); first.album({},true);
  assert.match(state.card.status,/앨범에 저장하지 못했어요/);
  assert.equal(state.card.text,topics[0][1]);
  assert.equal(state.card.blob,image.blob);
  await press('retry');
  assert.deepEqual(state.saved,[image,context]);
  press('retake');press('topic-1');
  first.album({},true);
  const second=walk.beginCapture(context);
  second.png(image);second.album({},true);
  assert.equal(state.card.text,topics[1][1]);
  const finish=state.card.actions.find(([id])=>id==='finish')[2];
  finish();finish();
  assert.deepEqual(counts(),{started:1,guided:0,onsite:1,captured:1,finished:1,cancelled:0,
    pngCancelled:1,albumSaved:2,albumFailed:1,albumRetry:1,retake:1});
  walk.start();press('later');
  assert.equal(counts().cancelled,1);
  assert.equal(counts().finished,1);
});

test('a late album retry does not replace a new composition or report a save to the next account',async()=>{
  const {walk,press,counts,ctx}=fixture({here:true});
  let resolve;
  ctx.save=()=>new Promise(done=>{resolve=done;});
  walk.start();press('topic-0');
  const shot=walk.beginCapture({});
  shot.png(image);shot.album(null,true);
  const pending=press('retry');
  press('retake');press('topic-1');
  resolve({id:'old'});await pending;
  assert.equal(walk.status().stage,'camera');
  assert.equal(counts().albumSaved,0);
});

test('only non-main preview and local hosts enable the in-memory counters',()=>{
  for (const host of ['127.0.0.1','test.inha-world-playcanvas-qa.pages.dev','54fb.inhagame-playcanvas-live.pages.dev'])
    assert.equal(lakePreview(host),true);
  for (const host of ['main.inhagame-playcanvas-live.pages.dev','inhagame-playcanvas-live.pages.dev',
    'main.inha-world-playcanvas-qa.pages.dev','abc.inha-world-playcanvas-qa.pages.dev.invalid','example.com'])
    assert.equal(lakePreview(host),false);
  const h=fixture({here:true,preview:false});
  h.walk.start();h.press('later');
  assert.equal(h.counts(),null);
});

test('retries and new topics keep the dialog claim until gameplay resumes',async()=>{
  const {createLakeView}=await import('../src/ui/campus-lake-view.js');
  const {createInputFocusManager}=await import('../src/input/input-focus-manager.js');
  const {createFakeDocument}=await import('./support/fake-dom.mjs');
  const doc=createFakeDocument(), inputFocus=createInputFocusManager(), changes=[];
  doc.body=doc.createElement('body');
  const canvas=doc.createElement('canvas');
  const make=doc.createElement;
  doc.createElement=tag=>{
    const el=make(tag);
    const replace=el.replaceChildren.bind(el);
    el.replaceChildren=(...nodes)=>{ for(const child of el.children) child.parent=null; replace(...nodes); };
    el.showModal=()=>{el.open=true;};
    el.close=()=>{el.open=false;};
    el.remove=()=>{el.parent.children=el.parent.children.filter(x=>x!==el);};
    el.classList.toggle=(name,on)=>on?el.classList.add(name):el.classList.remove(name);
    Object.defineProperty(el,'firstChild',{get:()=>el.children[0]});
    Object.defineProperty(el,'isConnected',{get:()=>doc.body.contains(el)});
    return el;
  };
  const view=createLakeView({doc,inputFocus,canvas});
  inputFocus.subscribe(s=>changes.push(s.worldAction));
  let clicked=0;
  const card={title:'제목',text:'본문',blob:image.blob,actions:[['retry','다시',()=>clicked++]]};
  view.show(card);
  const dialog=doc.body.children[0];
  const original=dialog.children[1].children.at(-1).firstChild;
  original.click();
  view.show({...card,status:'저장 중'});
  original.click();
  view.show({...card,blob:null});
  assert.equal(clicked,1);
  assert.equal(doc.body.children.length,1);
  assert.equal(doc.body.children[0],dialog);
  assert.ok(view.valid());
  assert.deepEqual(changes,[false]);
  view.close();
  assert.deepEqual(changes,[false,true]);
  assert.equal(doc.activeElement,canvas);
});

test('lake topics select different framing points without moving the guide target',()=>{
  for(const i of [0,1]){
    const {state,walk,press,target}=fixture({here:true});
    const before={...target};
    walk.start();press('topic-'+i);
    assert.deepEqual(state.opened,{origin:'LAKE_WALK',lakeView:{x:target.x,z:target.z-(i===0?4.5:2.1),skyline:i===1}});
    assert.deepEqual(target,before);
  }
});

test('a pending album never hides the PNG or reports a premature save',()=>{
  const {walk,press,state,counts}=fixture({here:true});
  walk.start();press('topic-0');
  const shot=walk.beginCapture({});
  shot.png(image);
  assert.equal(shot.saving(true),true);
  assert.equal(state.card.blob,image.blob);
  assert.match(state.card.status,/저장 중/);
  assert.equal(counts().albumSaved,0);
  assert.ok(!state.card.actions.some(([name])=>name==='retry'));
  shot.album(null,true);shot.album({},true);
  assert.match(state.card.status,/저장하지 못/);
  assert.equal(counts().albumFailed,1);
  assert.equal(counts().albumSaved,0);
});

test('delayed album settlement cannot resurrect a finished or superseded card',()=>{
  for(const invalidate of [h=>h.press('finish'),h=>h.press('retake'),h=>{h.state.owner='other';h.walk.sync();},
    h=>h.hall(),h=>h.walk.clear()]){
    const h=fixture({here:true});
    h.walk.start();h.press('topic-0');
    const shot=h.walk.beginCapture({});
    shot.png(image);shot.saving(true);
    invalidate(h);
    const before=h.state.card;
    shot.album({},true);
    assert.equal(h.counts().albumSaved,0);
    assert.equal(h.state.card,before);
  }
});

test('manual PNG download is explicit and scoped to the visible result',()=>{
  const {ctx,state,walk,press}=fixture({here:true});
  let downloads=0;
  ctx.view.manualDownload=true;
  ctx.view.download=()=>downloads++;
  walk.start();press('topic-0');
  const shot=walk.beginCapture({});
  assert.ok(shot.manualDownload);
  shot.png(image);shot.saving(false);shot.album({},false);
  assert.equal(downloads,0);
  assert.equal(state.card.status,'앨범에 저장했어요.');
  const request=state.card.actions.find(([id])=>id==='download')[2];
  request();
  assert.equal(downloads,1);
  press('finish');request();
  assert.equal(downloads,1);
});
