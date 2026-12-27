import test from 'node:test';
import assert from 'node:assert/strict';
import { createWalkJournal, journalName } from '../src/ui/campus-journal.js';
import { requestCard } from '../src/ui/campus-journal-view.js';
import { paintPostcard } from '../src/ui/campus-postcard.js';

const ids=['poi.main-hall','poi.inkyung-pond','poi.building-5','poi.main-gate'];
function setup() {
  const state={user:null,space:'campus',enabled:true,x:1,z:2};
  const navigation={onChange(fn){state.emit=fn;return ()=>{state.emit=null;};}};
  const target=poiId=>({id:'poi:'+poiId,poiId,arrivalRadius:3,approach:{x:1,z:2},
    mapSourceId:'campus',source:'POI',title:'PRIVATE NICKNAME'});
  const service=createWalkJournal({
    navigation,account:()=>state.user,space:()=>state.space,enabled:()=>state.enabled,
    position:()=>state,source:()=>({poiRegistry:()=>({get:poiId=>({
      poiId,x:1,z:2,validPosition:true,visible:true,presentation:'NORMAL',surfaces:['FULL_MAP'],...state.poi
    })})}),guide:()=>({poiTarget:poi=>target(poi.poiId)})
  });
  const start=(id,overrides={})=>{
    const destination=navigation.destination={...target(id),...overrides};
    const route={destination,status:'ARRIVED',currentSpaceId:'campus',active:true,directDistance:0};
    state.emit({...route,status:'GUIDING'},'destination');
    return route;
  };
  const arrive=(id,overrides)=>state.emit(start(id,overrides),'arrived');
  return {state,start,arrive,service};
}
test('one confirmed public stop per place in order, independent from the end of the walk',()=>{
  const {service,state,arrive}=setup();
  for(const id of [...ids,...ids].reverse()) arrive(id);
  state.emit({},'walk-finish');
  assert.deepEqual(service.read(),[...ids].reverse());
  assert.deepEqual(service.read().map(journalName),['정문','5호관 앞','인경호','본관']);
  assert.throws(()=>service.read().push('private'));
  service.destroy();
  assert.equal(state.emit,null);
});
test('no entry for pass-through, choosing a target, a stale arrival, or a replay after clearing',()=>{
  const {state,start,service,arrive}=setup();
  const r=start(ids[0]);
  state.emit(r,'position'); state.emit(r,'arrived-dismiss');
  state.emit({...r,destination:{...r.destination}},'arrived');
  assert.equal(service.read().length,0);
  state.emit(r,'arrived');
  const old=service.read(); assert.equal(old.length,1);
  service.clear(); state.emit(r,'arrived');
  assert.notEqual(old,service.read()); assert.equal(service.read().length,0);
  arrive(ids[0]); assert.equal(service.read().length,1);
});
test('arrival needs the live campus target, outdoor space and two independent radius checks',()=>{
  const {state,start,arrive,service}=setup();
  for(const override of [{source:'MAP_POINT'},{mapSourceId:'room'},{id:'poi:fake'},
    {approach:{x:1,z:1}},{arrivalRadius:900},{arrivalRadius:NaN}]) arrive(ids[0],override);
  for(const bad of [{status:'GUIDING'},{active:false},{currentSpaceId:'BIRYONG_REALM'},
    {directDistance:-1},{directDistance:3.01},{directDistance:NaN}]) state.emit({...start(ids[0]),...bad},'arrived');
  for(const poi of [{visible:false},{presentation:'HIDDEN'},{validPosition:false},{surfaces:[]},{poiId:ids[1]}]){
    state.poi=poi; arrive(ids[0]);
  }
  state.poi={}; arrive('poi.jungseok'); arrive('poi.biryong-tower');
  state.space='room';arrive(ids[0]);state.space='campus';
  state.enabled=false;arrive(ids[0]);state.enabled=true;
  state.x=4.01; arrive(ids[0]); assert.equal(service.read().length,0);
  state.x=4;state.emit({...start(ids[0]),directDistance:3},'arrived');
  assert.deepEqual(service.read(),[ids[0]]);
});
test('guest → A → guest drops in-flight guidance, old snapshots and old visits',()=>{
  const {service,state,start,arrive}=setup();
  arrive(ids[0]);const r=start(ids[1]),before=service.read();
  state.user='A';state.emit(r,'arrived');
  assert.deepEqual(service.read(),[]);arrive(ids[1]);assert.deepEqual(service.read(),[ids[1]]);
  state.user=null;assert.deepEqual(service.read(),[]);assert.notEqual(before,service.read());
});

function harness(){
  const words=[],urls=[],clicks=[],timers=[];
  const ctx=new Proxy({fillText:v=>words.push(v),createLinearGradient:()=>({addColorStop(){}})},
    {get:(t,k)=>t[k]||(()=>{})});
  const canvas={getContext:()=>ctx,toBlob(fn){canvas.finish=fn;}};
  const a={download:'',click:()=>clicks.push(a.download)};
  const doc={createElement:tag=>tag==='a'?a:canvas};
  const win={URL:{createObjectURL:()=>{urls.push('blob');return 'blob';},revokeObjectURL:u=>urls.push('release '+u)},
    setTimeout:fn=>timers.push(fn)};
  const data={doc,win,visits:ids,cover:ids[1],valid:()=>true};
  return {data,ctx,words,urls,clicks,timers,canvas,a};
}
test('only allowlisted text and the selected scene appear in any card, including art fallback',()=>{
  for(const cover of ids) {
    const {canvas,words,ctx}=harness();
    assert.equal(paintPostcard(canvas,ids,'poi.unvisited'),false);
    assert.equal(paintPostcard(canvas,[...ids,'nickname'],cover),false);
    assert.equal(paintPostcard(canvas,[ids[0]],ids[1]),false);
    if (cover===ids[2]) ctx.createLinearGradient=()=>{throw Error('no art');};
    assert.equal(paintPostcard(canvas,ids,cover,true),true);
    assert.deepEqual([canvas.width,canvas.height],[1080,1350]);
    assert.deepEqual(words.slice(-8).filter((_,i)=>i%2),ids.map(journalName));
    assert.deepEqual(words.filter(w=>ids.map(journalName).includes(w)),[journalName(cover),...ids.map(journalName)]);
    assert.ok(words.every(w=>!/(poi\.|PRIVATE|nickname)/.test(w)));
  }
});
test('discard delayed output after account change, manual clear, or cancellation',async()=>{
  for(const action of ['account','clear','cancel']){
    const {data,canvas,clicks,urls}=harness(),{state,service,arrive}=setup();
    ids.forEach(id=>arrive(id));
    const visits=service.read();
    let live=true;
    const result=requestCard({...data,visits,valid:()=>live && service.read()===visits});
    if(action==='account')state.user='B';
    if(action==='clear')service.clear();
    if(action==='cancel')live=false;
    canvas.finish({size:100,type:'image/png'});
    assert.equal(await result,'cancelled');
    assert.deepEqual(clicks,[]);assert.deepEqual(urls,[]);
  }
});
test('unsupported, encoding failure, denied write, low space and abort are retryable',async()=>{
  const {data,canvas,a,urls,timers,clicks}=harness();
  const {toBlob}=canvas;
  canvas.toBlob=null;assert.equal(await requestCard(data),'unsupported');
  canvas.toBlob=fn=>fn(null);assert.equal(await requestCard(data),'failed');
  for(const name of ['NotAllowedError','QuotaExceededError','AbortError']){
    canvas.toBlob=()=>{throw new DOMException('',name);};
    assert.equal(await requestCard(data),name==='AbortError'?'cancelled':'failed');
  }
  assert.deepEqual(urls,[]);assert.deepEqual(clicks,[]);
  canvas.toBlob=toBlob;
  const click=a.click;a.click=()=>{throw Error('blocked');};
  const bad=requestCard(data);canvas.finish({size:10,type:'image/png'});assert.equal(await bad,'failed');
  a.click=click;
  const good=requestCard(data);canvas.finish({size:10,type:'image/png'});assert.equal(await good,'requested');
  assert.deepEqual(clicks,['INHA-World-Walk.png']);
  timers.forEach(fn=>fn());assert.deepEqual(urls,['blob','blob','release blob','release blob']);
});
