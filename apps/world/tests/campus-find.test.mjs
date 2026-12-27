import test from 'node:test';
import assert from 'node:assert/strict';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { createCampusNavigation } from '../src/navigation/campus-navigation.js';
import { createNavigationState } from '../src/navigation/navigation-state.js';
import { createPhoneMapHistory } from '../src/phone/phone-surfaces.js';
import { findResults, describePlace, samePlace, startFindRoute } from '../src/ui/campus-find.js';

const source=createMiniMapDataSource({isPlaceDiscovered:()=>false});
const guide=createCampusNavigation();
const app=(id,name,live=true)=>({id,name,available:()=>live,open:()=>assert.fail('must not launch on search')});
const registry=[app('camera','카메라'),app('album','앨범'),app('hidden','비공개'),app('missing','지원 종료',false)];
const history={favorites:[],recent:[]};
const find=(query,extra={})=>findResults({registry,hidden:['hidden'],history,source,query,...extra});

test('UI28 searches public catalog names and aliases only, exact before partial',()=>{
  assert.deepEqual(find('  사 진 ').apps.map(a=>a.id),['camera','album']);
  assert.deepEqual(find('정석').places.map(p=>p.name),['정석학술정보관']);
  assert.equal(find('５ 호 관').places[0].id,'poi.building-5');
  assert.equal(find('하와이교포기념관').places[0].name,'현경체육관');
  assert.equal(find('기숙사').places[0].id,'poi.dorm-1');
  assert.equal(find('   ').apps.length,2);
  const order=find('앨범',{registry:[app('extra','내 앨범'),app('album','앨범')]}).apps;
  assert.deepEqual(order.map(a=>a.id),['album','extra']);
  for (const query of ['비공개','비룡탑','울림돌','후문','지원 종료','없는검색어']) {
    assert.deepEqual(find(query),{apps:[],places:[]},query);
  }
  assert.equal(find('사진',{hidden:['album']}).apps.length,1);
});

test('UI28 saved and recent names resolve from the currently visible registry, never cached labels',()=>{
  const rows=['poi.jungseok','poi.biryong-tower','poi.back-gate','missing'].map(poiId=>({poiId,mapSourceId:'campus',title:'옛 이름'}));
  rows.push({...rows[0],mapSourceId:'elsewhere'});
  for (const section of ['favorites','recent']) {
    const opts={section,history:{[section]:rows}};
    assert.deepEqual(find('',opts).places.map(p=>p.name),['정석학술정보관']);
    assert.deepEqual(find('옛 이름',opts),{apps:[],places:[]});
    assert.equal(find('사진',opts).apps.length,0);
  }
});

const library=find('정석').places[0];
function setup() {
  const position={x:0,z:-97};
  const navigation=createNavigationState({solver:guide.solver});
  const events=[];
  navigation.onChange((s,e)=>events.push(e));
  const ctx={source:()=>source,guide:()=>guide,navigation,space:()=>'campus',position:()=>position,enabled:()=>true,busy:()=>false};
  return {position,navigation,events,ctx};
}

test('UI29 uses one account-scoped history, preserves favorites, never saves the query',()=>{
  const records=new Map(),store={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)};
  let user='a';
  const h=createPhoneMapHistory({getStorage:()=>store,getScope:()=>user});
  const read=section=>find('',{history:h.snapshot(),section}).places;
  h.toggle(library.poi,'campus');
  h.remember(guide.poiTarget(library.poi),'campus');
  assert.equal(read('favorites')[0].name,library.name);
  assert.equal(read('recent')[0].name,library.name);
  user='b';h.load();
  assert.deepEqual(read('favorites'),[]);assert.deepEqual(read('recent'),[]);
  user='a';h.load();assert.ok(h.has(library.poi,'campus'));
  h.toggle(library.poi,'campus');assert.deepEqual(read('favorites'),[]);
  assert.equal(records.size,1);
  assert.deepEqual(Object.keys(JSON.parse([...records.values()][0])).sort(),['favorites','recent']);
});

test('UI29 indoor, missing and fallback route states cannot give outdoor guidance',()=>{
  const {ctx,events}=setup();
  const room={...ctx,space:()=>'ROOM',position:()=>assert.fail('outdoor measurement indoors')};
  const indoor=describePlace(room,library);
  assert.equal(indoor.direct,'');assert.equal(indoor.path,null);
  assert.equal(startFindRoute(room,indoor,library,false),null);
  for(const solve of [()=>null,()=>({ok:true,mode:'DIRECT'}),()=>{throw Error('no graph');}]) {
    const detail=describePlace({...ctx,guide:()=>({...guide,solver:{solve}})},library);
    assert.equal(detail.path,null);assert.equal(startFindRoute(ctx,detail,library,false),null);
  }
  assert.deepEqual(events,[]);
});

test('UI29 browsing emits nothing, changing guidance requires separate confirmation, no replay',()=>{
  const {ctx,navigation,events}=setup();
  const first=describePlace(ctx,library);
  assert.ok(first.path);
  assert.deepEqual(events,[]);
  assert.equal(startFindRoute(ctx,first,library,false).poiId,'poi.jungseok');
  assert.equal(startFindRoute(ctx,first,library,false),null);
  const five=find('5호관').places[0], replacement=describePlace(ctx,five);
  assert.equal(startFindRoute(ctx,replacement,five,false),null);
  assert.equal(navigation.destination.poiId,'poi.jungseok');
  assert.equal(startFindRoute(ctx,replacement,five,true).poiId,five.id);
  assert.deepEqual(events,['destination','destination']);
});

test('UI30 old controls cannot restore a stale marker, route, origin, space or source',()=>{
  for(const mutate of [(c)=>c.enabled=()=>false,c=>c.space=()=>'room',c=>c.source=()=>({}),
    c=>c.busy=()=>true,c=>c.position=()=>({x:30,z:10}),c=>c.navigation.clearDestination()]) {
    const {ctx,navigation,events}=setup();
    navigation.setDestination(guide.poiTarget(find('5호관').places[0].poi),{position:ctx.position()});
    const before=describePlace(ctx,library);mutate(ctx);
    const count=events.length,original=navigation.destination;
    assert.equal(startFindRoute(ctx,before,library,true),null);
    assert.equal(navigation.destination,original);assert.equal(events.length,count);
  }
  assert.equal(samePlace(library,null),false);
  assert.equal(samePlace(library,{...library,poi:{...library.poi,x:1000}}),false);
});
