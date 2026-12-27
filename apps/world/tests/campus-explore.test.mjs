import test from 'node:test';
import assert from 'node:assert/strict';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { createCampusNavigation } from '../src/navigation/campus-navigation.js';
import { createNavigationState } from '../src/navigation/navigation-state.js';
import { createCampusExplore, exploreChoices } from '../src/ui/campus-explore.js';

const source = createMiniMapDataSource({isPlaceDiscovered:()=>false});
const guide = createCampusNavigation();
const lake = 'poi.inkyung-pond', five = 'poi.building-5', hall = 'poi.main-hall', gate = 'poi.main-gate';
const dest = id => guide.poiTarget(source.poiRegistry().get(id));
const position = dest(lake).approach;
const data = {source,guide,position};
const filtered = filter => ({poiRegistry:()=>({get:id=>filter(source.poiRegistry().get(id))})});
const ids = opts => exploreChoices({...data,...opts}).map(c=>c.id);

function rig(solver = guide.solver) {
  const navigation = createNavigationState({solver});
  const events = [];
  navigation.onChange((_,event)=>events.push(event));
  const state = {position:{...position},account:'guest',space:'campus',enabled:true,busy:false,
    signedIn:false,nextPending:false,shortcut:null,source,guide};
  const q = {loading:false,signedIn:false};
  const service = createCampusExplore({navigation,quests:{snapshot:q},
    ...Object.fromEntries(Object.keys(state).map(k=>[k,()=>state[k]]))});
  return {navigation,state,q,service,events};
}

test('UI26 public route cards use map markers and network approach distances independently',()=>{
  const cards = exploreChoices(data);
  assert.deepEqual(cards.map(c=>c.id),[five,hall,gate]);
  assert.deepEqual(cards.map(c=>c.name),['5호관 앞','본관 앞','정문']);
  for (const c of cards) {
    assert.ok(c.image.endsWith('.webp'));
    assert.equal(c.path.mode,'NETWORK');
    assert.match(c.direct,/^직선 /);
  }
  assert.notEqual(cards[1].direct,'직선 '+cards[1].distance);
  assert.deepEqual(ids({position:dest(hall).approach,current:dest(five)}),[gate]);
  assert.deepEqual(ids({source:filtered(p=>p.poiId===five?p:null)}),[five]);
  for (const patch of [{visible:false},{validPosition:false},{presentation:'LOCKED'},
    {presentation:'UNDISCOVERED'},{x:NaN},{surfaces:[]},{poiId:'poi.biryong-tower'}]) {
    assert.deepEqual(ids({source:filtered(p=>({...p,...patch}))}),[]);
  }
  assert.deepEqual(ids({position:null}),[]);
  for (const solve of [()=>null,()=>({ok:true,mode:'DIRECT'}),()=>{throw Error('unavailable');}]) {
    assert.deepEqual(ids({guide:{poiTarget:guide.poiTarget,solver:{solve}}}),[]);
  }
});

test('UI25 guest or member gets one optional shortcut only when idle and eligible',()=>{
  const {service,state,q,events} = rig();
  assert.equal(service.browse(),null);
  service.finish();
  assert.equal(service.browse().choices.length,3);
  for (const [key,value] of Object.entries({enabled:false,space:'room',busy:true,signedIn:true,
    nextPending:true,shortcut:{kind:'tour'},source:filtered(()=>null)})) {
    const old=state[key];
    state[key]=value;
    assert.equal(service.browse(),null,key);
    state[key]=old;
  }
  state.account='member';
  assert.equal(service.browse(),null);
  state.signedIn=q.signedIn=true;
  service.finish();
  q.loading=true; assert.equal(service.browse(),null); q.loading=false;
  for (const value of ['LOADING','RETRY','UNAVAILABLE']) {
    q.main2StatusState=value; assert.equal(service.browse(),null);
  }
  q.main2StatusState='READY'; state.shortcut={kind:'quest'};
  assert.equal(service.browse(),null);
  state.shortcut=null;
  assert.ok(service.browse());
  service.clear();
  assert.equal(service.browse(),null);
  assert.deepEqual(events,[]);
});

test('UI27 opens and backs without navigation. Only an explicit confirm emits a destination once',()=>{
  const {service,navigation,events}=rig();
  service.finish();
  const list=service.browse(), choice=list.choices[0];
  service.browse();
  assert.equal(navigation.destination,null);
  assert.equal(service.confirm(list,choice,true),false);
  assert.deepEqual(events,[]);
  assert.equal(service.confirm(list,choice,false),true);
  assert.equal(service.confirm(list,choice,false),false);
  assert.equal(navigation.destination.poiId,five);
  assert.deepEqual(events,['destination']);
  const alternate=service.browse(), next=alternate.choices[0];
  assert.equal(service.confirm(alternate,next,false),false);
  assert.equal(navigation.destination.poiId,five);
  assert.equal(service.confirm(alternate,next,true),true);
  assert.equal(navigation.destination.poiId,hall);
  assert.deepEqual(events,['destination','destination']);
});

test('UI27 changes of user, position, route, campus or session invalidate old buttons',()=>{
  for (const change of [
    r=>r.state.account='other', r=>r.state.space='room', r=>r.state.position.x+=3,
    r=>r.state.position=null, r=>r.state.enabled=false, r=>r.state.busy=true,
    r=>r.q.loading=true, r=>r.state.nextPending=true, r=>r.state.source=filtered(()=>null),
    r=>r.navigation.setDestination(dest(gate),{position}),r=>r.service.clear()
  ]) {
    const r=rig();
    r.service.finish();
    r.navigation.setDestination(dest(hall),{position});
    const list=r.service.browse();
    change(r);
    const before=r.navigation.destination, n=r.events.length;
    assert.equal(r.service.confirm(list,list.choices[0],true),false);
    assert.equal(r.navigation.destination,before);
    assert.equal(r.events.length,n);
  }
});

test('UI27 rechecks current marker permissions and coordinates before changing routes',()=>{
  for (const patch of [{visible:false},{presentation:'LOCKED'},{title:'새 이름'},{x:position.x,z:position.z}]) {
    const {service,state,navigation,events}=rig();
    let update={};
    state.source=filtered(p=>p.poiId===five?{...p,...update}:p);
    service.finish();
    navigation.setDestination(dest(hall),{position});
    const list=service.browse();
    update=patch;
    assert.equal(service.confirm(list,list.choices[0],true),false);
    assert.equal(navigation.destination.poiId,hall);
    assert.deepEqual(events,['destination']);
  }
});

test('UI27 late solve failures keep the same route and notify no guidance or quest listeners',()=>{
  let fail=null;
  const solver={solve:(a,b)=>fail?fail():guide.solver.solve(a,b)};
  const {service,navigation,events}=rig(solver);
  service.finish();
  navigation.setDestination(dest(hall),{position});
  const before=navigation.getSnapshot(), list=service.browse();
  const path=list.choices[0].path;
  for (fail of [()=>{throw Error('lost');},()=>({...path,mode:'DIRECT'}),()=>({...path,ok:false}),
    ()=>({...path,points:[position]}),()=>({...path,distance:NaN}),()=>({...path,points:[position,{x:NaN,z:0}]})]) {
    assert.equal(service.confirm(list,list.choices[0],true),false);
    assert.equal(navigation.getSnapshot(),before);
    assert.deepEqual(events,['destination']);
  }
  fail=null;
  assert.equal(service.confirm(list,list.choices[0],true),true);
  assert.deepEqual(events,['destination','destination']);
});
