import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldEnvironmentScene, bindWorldEnvironmentPresentation, bindWorldCampusWeather } from '../src/environment/world-environment-scene.js';

test('scene builds directional light, graphics, camera, environment in the original order with persisted pagehide guard',()=>{
  const log=[], listeners={};
  class Entity {constructor(name){this.name=name;this.light={};this.camera={};log.push(['entity',name]);}
    addComponent(type,value){log.push([type,value]);}setEulerAngles(...angles){log.push(['angles',angles]);}}
  class Color {constructor(...rgb){this.rgb=rgb;}}
  const app={root:{addChild:e=>log.push(['root',e.name])},scene:{},on:(name,fn)=>{listeners[name]=fn;log.push(['on',name]);}};
  const target={innerWidth:360,innerHeight:844,devicePixelRatio:0,addEventListener:(name,fn)=>{listeners[name]=fn;log.push(['on',name]);}};
  const graphics={tier:'LOW',destroy:()=>log.push(['destroy'])};
  const environment={};
  const d={pc:{Entity,Color,TONEMAP_NEUTRAL:5},app,device:{maxTextureSize:0},target,matchMedia:query=>{log.push(['query',query]);return{matches:true};},
    createGraphicsPresetController:o=>{assert.equal(o.app,app);log.push(['graphics',o.viewport]);return graphics;},
    createEnvironmentDirector:o=>{log.push(['environment',o.lightEntity.name,o.camera.name,o.initialTime,o.initialWeather]);return environment;},
    resolveEnvironmentRuntimeTime:(params,o)=>{assert.equal(o.previewHost,true);log.push(['resolve-time']);return params.get('envTime');},
    resolveEnvironmentRuntimeWeather:(params,o)=>{assert.equal(o.previewHost,true);log.push(['resolve-weather']);return params.get('envWeather');},
    startupParams:new URLSearchParams('envTime=night&envWeather=rain'),previewHost:true};
  const result=createWorldEnvironmentScene(d);
  assert.equal(result.graphics,graphics);assert.equal(result.environment,environment);assert.equal(result.camera.camera.toneMapping,5);
  assert.deepEqual(log.map(x=>x[0]),['entity','light','angles','root','query','graphics','on','on','entity','camera','root','resolve-time','resolve-weather','environment']);
  assert.deepEqual(log[5][1],{width:360,height:844,dpr:1,mobile:true,maxTextureSize:0});
  assert.deepEqual(log[1][1].color.rgb,[1,.94,.81]);assert.equal(log[9][1].nearClip,.3);assert.equal(log[9][1].farClip,700);
  listeners.pagehide({persisted:true});assert.equal(log.at(-1)[0],'environment');
  listeners.pagehide({persisted:false});listeners.destroy();assert.deepEqual(log.slice(-2),[['destroy'],['destroy']]);
});

test('environment HUD/sky registration is ordered, live, and preview mutators are absent on production',()=>{
 for(const previewHost of [false,true]){
  const events=[], callbacks=[], target={};const app={on:(name,cb)=>{assert.equal(name,'update');callbacks.push(cb);}};
  let graphics={tier:'LOW'}, time='NIGHT';const rec=name=>(...args)=>events.push([name,...args]);
  const environment={update:rec('environment'),status:()=>({time}),copySkyVisualState:out=>{out.time=time;},setTimeOfDay:rec('setTime'),setWeather:rec('setWeather')};
  const environmentWorldTime={update:rec('clock'),status:()=>({time})};
  let sky;
  const out=bindWorldEnvironmentPresentation({app,camera:{},light:{},graphics,worldTimeEl:null,environmentWorldTime,environment,target,previewHost,
    createWorldTimeHud:opts=>({update:dt=>events.push(['hud',dt,opts.getStatus().time]),status:opts.getStatus}),
    createSkyVisuals:opts=>{sky=opts;return{update:rec('sky'),status:()=>({tier:opts.getGraphicsTier()})};}});
  assert.equal(callbacks.length,2);callbacks.forEach(cb=>cb(.1));
  assert.deepEqual(events,[['clock'],['environment',.1],['hud',.1,'NIGHT'],['sky',.1]]);
  time='DAY';graphics.tier='HIGH';const state={};sky.copyEnvironmentSkyState(state);
  assert.deepEqual(state,{time:'DAY'});assert.equal(out.worldTimeHud.status().time,'DAY');assert.equal(target.__INHAGAME_SKY__.status().tier,'HIGH');
  assert.equal('setWeather' in target.__INHAGAME_ENVIRONMENT__,previewHost);
  if(previewHost){target.__INHAGAME_ENVIRONMENT__.setWeather('RAIN',{immediate:true});assert.deepEqual(events.at(-1),['setWeather','RAIN',{immediate:true}]);}
  assert.ok(Object.values(target).every(Object.isFrozen));
 }
});

test('weather bindings use late mount/room/realm state and keep exact update and winter status order',()=>{
 const events=[], callbacks=[], target={}, configs={};let position=[0,0], mount=false, rooms=null, realm=null, lateReads=0, accumulation=.3;
 const make=name=>opts=>{configs[name]=opts;events.push(['create',name]);return {update:(...args)=>events.push(['update',name,...args]),status:()=>{events.push(['status',name]);return name},getAccumulation:()=>accumulation};};
 const graphics={tier:'LOW'},environment={artificialLightFactor:()=>1,rainIntensity:()=>.2,wetnessFactor:()=>.4,snowIntensity:()=>.7};
 const result=bindWorldCampusWeather({app:{on:(event,fn)=>{assert.equal(event,'update');callbacks.push(fn);}},campusRoot:{},player:{getLocalPosition:()=>position},target,graphics,environment,
 getController:()=>{lateReads++;return{mounted:mount};},getRooms:()=>{lateReads++;return rooms;},getBiryongRealm:()=>{lateReads++;return realm;},
 createNightStreetLights:make('street'),createTrafficSignals:make('traffic'),createNightBuildingWindows:make('windows'),createRainWeatherEffects:make('rain'),createSnowWeatherEffects:make('snow'),createSnowObjectEffects:make('objects'),createSnowDepthEffects:make('depth'),createSnowThawEffects:make('thaw'),createMeltwaterEffects:make('meltwater'),winterPerformanceSnapshot:x=>{events.push(['winter',x]);return x;}});
 assert.equal(lateReads,0,'no late references read during assembly');
 assert.deepEqual(events.map(x=>x[1]),['street','traffic','windows','rain','snow','objects','depth','thaw','meltwater']);
 events.length=0;callbacks.forEach(cb=>cb(0.25));assert.deepEqual(events,[['update','street',.25],['update','traffic',.25],['update','windows'],['update','rain',.25],['update','snow',.25],['update','objects'],['update','depth'],['update','thaw'],['update','meltwater',.25]]);
 assert.equal(configs.snow.getFootprintsEnabled(),true);assert.equal(lateReads,3);
 mount=true;assert.equal(configs.snow.getFootprintsEnabled(),false);assert.equal(lateReads,4,'mount short circuits room and realm');
 mount=false;rooms={insideRoom:true};assert.equal(configs.snow.getFootprintsEnabled(),false);assert.equal(lateReads,6);
 rooms={insideRoom:false};realm={inBiryong:true};assert.equal(configs.snow.getFootprintsEnabled(),false);
 realm={inBiryong:false};graphics.tier='HIGH';position=[4,5];accumulation=.9;
 assert.equal(configs.snow.getFootprintsEnabled(),true);assert.deepEqual(configs.street.getPlayerPosition(),position);
 assert.equal(configs.meltwater.getSnowAccumulation(),.9);assert.equal(result.snowWeatherEffects.getAccumulation(),.9);
 assert.equal(configs.rain.getGraphicsTier(),'HIGH');events.length=0;
 assert.deepEqual(target.__INHAGAME_WINTER_QA__.status(),{tier:'HIGH',snow:'snow',objects:'objects',depth:'depth',thaw:'thaw',meltwater:'meltwater'});
 assert.deepEqual(events.map(x=>x.slice(0,2)),[['status','snow'],['status','objects'],['status','depth'],['status','thaw'],['status','meltwater'],['winter',{tier:'HIGH',snow:'snow',objects:'objects',depth:'depth',thaw:'thaw',meltwater:'meltwater'}]]);
 assert.ok(Object.values(target).every(Object.isFrozen));
});
