import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldRenderGate, prepareWorldInitialScene, installWorldPlayerDiagnostics, reportWorldBootFailure } from '../src/boot/world-boot-bindings.js';

test('initial scene uses the existing room transition and delayed personal-room route', () => {
  const events = [], callbacks = [], timers = [];
  prepareWorldInitialScene({
    player: { getLocalPosition: ()=>'pos' }, streaming:{update:(...a)=>events.push(['streaming',...a])},
    minimapReady:()=>events.push(['ready']), minimap:()=>({update:(...a)=>events.push(['minimap',...a])}),
    previews: { room:false, dorm:false, mcm:false, personal:true }, mcmRoomId:'mcm',
    rooms: { enter:(...a)=>events.push(['enter',...a]), onChange:fn=>{callbacks.push(fn);return ()=>events.push(['off']);},
      enterNested:(...a)=>events.push(['nested',...a]) },
    personalReturn:{position:[1,2,3],yaw:90},transitionCooldownMs:200,setTimeout:(fn,ms)=>{events.push(['timer',ms]);timers.push(fn);},
    lobbyWorld:{active:false},places:{update:()=>{events.push(['places']);return {id:'zone'};}},tour:{update:(...a)=>events.push(['tour',...a])},
    npcTestMode:false, orbit:{yaw:45,apply:(...a)=>events.push(['orbit',...a]),localVisualOccluded:true},
    character:{eyeHeight:1.2,nameplateHeight:1.4,setCameraOccluded:(...a)=>events.push(['occlude',...a])},
    profile:{update:(...a)=>events.push(['profile',...a])}
  });
  assert.deepEqual(events,[['streaming',1,'pos'],['ready'],['minimap',{force:true}],['enter','ROOM_DORM1_LOBBY'],['places'],['tour','pos','zone',45],['orbit','pos',1.2],['occlude',true],['profile',false,1.4]]);
  callbacks[0]({roomId:'ROOM_DORM1_LOBBY'},'exit');callbacks[0]({roomId:'wrong'},'enter');assert.equal(timers.length,0);
  callbacks[0]({roomId:'ROOM_DORM1_LOBBY'},'enter');timers[0]();
  assert.deepEqual(events.slice(-3),[['off'],['timer',220],['nested','ROOM_PERSONAL_BASIC',{fromRoomId:'ROOM_DORM1_LOBBY',returnPosition:[1,2,3],returnYaw:90}]]);
});

test('render gate preserves model availability policy, camera update, streaming and recovery', async()=>{
  for(const guest of [false,true])for(const modelState of ['glb','fallback','missing']){
    const events=[], pending=[1], controller=new AbortController();
    const d={app:{},worldLoading:{setPhase:x=>events.push(x),setEssentialReady:x=>events.push(['ready',x])},
      character:{modelState,ready:Promise.resolve(),eyeHeight:2},lobbyWorld:{active:false},
      isRequiredCharacterUnavailable:()=>guest?!['glb','fallback'].includes(modelState):modelState!=='glb',
      orbit:{apply:(...a)=>events.push(['camera',...a])},player:{getLocalPosition:()=>[0,0,0]}, streaming:{pending},
      recovery:()=>({signal:controller.signal,progress:x=>events.push(['progress',x])})};
    const gate=createWorldRenderGate(d);assert.equal(gate.app,d.app);assert.equal(gate.signal,controller.signal);
    assert.equal(gate.isSceneReady(),false);pending.pop();assert.equal(gate.isSceneReady(),true);
    if(d.isRequiredCharacterUnavailable()){await assert.rejects(gate.ready,{code:'ASSET_LOAD_FAILED'});assert.deepEqual(events,['ASSETS']);}
    else{await gate.ready;assert.deepEqual(events,['ASSETS',['ready',true],'RENDERING',['camera',[0,0,0],2]]);}
    gate.onProgress();assert.deepEqual(events.at(-1),['progress','RENDERING']);
  }
});

test('diagnostics readers are narrow, live, and close settings before returning focus',()=>{
  const events=[], online={network:{state:'ONLINE'}}, rooms={insideRoom:false}, lobbyWorld={active:false};
  let editor={state:'loading'}, biryong={inBiryong:false};
  const menu=name=>({setOpen:(...args)=>events.push([name,...args])});
  const d={install:opts=>opts,app:{},device:{},online:()=>online,inputFocus:{},
    doc:{getElementById:id=>id},navigator:{onLine:true},publicZoneIds:()=>['A','B'],rendererName:'WebGL2',graphics:{tier:'low',preference:'auto'},
    rooms,biryongRealm:()=>biryong,editorWorldStatus:()=>editor,lobbyWorld,player:{getLocalPosition:()=>[]},
    getBiryongRealmPlaceZone:()=>({id:'B'}),places:{getCurrentPlaceZone:()=>({id:'A'})},
    viewSettings:menu('settings'),hudMenu:menu('hud'),lobbyMenu:menu('lobby')};
  const result=installWorldPlayerDiagnostics(d);
  assert.equal(result.online,online);assert.equal(result.opener,'open-runtime-diagnostics');
  assert.deepEqual(result.readState(),{renderer:'WebGL2',quality:'low',qualityPreference:'auto',worldId:'CAMPUS',zoneId:'A',network:'ONLINE'});
  editor={state:'ready-live'};assert.equal(result.readState().worldId,'EDITOR');
  biryong={inBiryong:true};assert.equal(result.readState().worldId,'BIRYONG');assert.equal(result.readState().zoneId,'B');
  rooms.insideRoom=true;assert.equal(result.readState().worldId,'INTERIOR');assert.equal(result.readState().zoneId,null);
  d.navigator.onLine=false;assert.equal(result.readState().network,'OFFLINE');
  result.beforeOpen();assert.deepEqual(events,[['settings',false,{focus:false}],['hud',false,{focus:false}],['lobby',false,{focus:false}]]);
  assert.equal(result.returnFocus(),'hud-menu-toggle');lobbyWorld.active=true;assert.equal(result.returnFocus(),'lobby-menu-toggle');
});

test('boot cancellation is silent; failure reasons prefer explicit asset and graphics timeout codes',()=>{
  class GraphicsUnavailable extends Error {}
  for(const [code,phase,expected] of [['BOOT_CANCELLED','ASSETS',null],['ASSET_LOAD_FAILED','RENDERER','ASSET_LOAD_FAILED'],['GRAPHICS_INIT_TIMEOUT','RENDERER','GRAPHICS_INIT_TIMEOUT'],[undefined,'RENDERER','GRAPHICS_INIT_FAILED'],[undefined,'RENDERING','INITIAL_RENDER_FAILED'],[undefined,'ASSETS','BOOT_INIT_FAILED']]){
    const events=[], hint={style:{},setAttribute:(...a)=>events.push(['hint',...a])};
    let debug;
    const d={GraphicsUnavailableError:GraphicsUnavailable,recovery:()=>({fail:x=>events.push(['recovery',x]),status:()=>({phase})}),
      worldLoading:{status:()=>({phase}),fail:(...args)=>events.push(['loading',...args])},
      telemetry:()=>({track:(...args)=>events.push(['track',...args])}),entry:()=>({error:()=>events.push(['entry'])}),
      rendererEl:{},zoneEl:{},doc:{querySelector:()=>hint},setDebugStatus:x=>{debug=x;},
      logger:{warn:(...a)=>events.push(['warn',...a]),error:(...a)=>events.push(['error',...a])}};
    const thrown=Object.assign(new Error('failure'),{code});
    reportWorldBootFailure(d,thrown);
    if(!expected){assert.deepEqual(events,[]);assert.equal(debug,undefined);}
    else{assert.deepEqual(events[0],['recovery',expected]);assert.equal(d.rendererEl.textContent,'사용 불가');assert.equal(d.zoneEl.textContent,'초기화 실패');
      assert.equal(hint.style.display,'block');assert.equal(debug.getStatus().renderer,'UNAVAILABLE');assert.equal(events.at(-1)[0],'error');}
  }
});

test('unsupported graphics uses its original warning category and message',()=>{
  class GraphicsUnavailable extends Error {}
  const log=[], hint={style:{},setAttribute(){}};
  reportWorldBootFailure({GraphicsUnavailableError:GraphicsUnavailable,recovery:()=>({fail:x=>log.push(x),status:()=>null}),
    worldLoading:{status:()=>({phase:'BOOT'}),fail:(...a)=>log.push(a)},telemetry:()=>null,entry:()=>null,
    rendererEl:{},zoneEl:{},doc:{querySelector:()=>hint},setDebugStatus(){},logger:{warn:(...a)=>log.push(a),error:()=>assert.fail()}},new GraphicsUnavailable('GPU'));
  assert.equal(log[0],'GRAPHICS_INIT_FAILED');assert.match(log[1][0],/3D 렌더링을 사용할 수 없습니다/);assert.match(hint.textContent,/그래픽 드라이버/);
});
