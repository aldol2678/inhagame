import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadWorldNpcRuntime} from "../src/runtime/world-npc-startup.js";
import {originalNpcStartup} from "./fixtures/world-npc-startup-legacy.mjs";
const legacyAuth=originalNpcStartup.slice(originalNpcStartup.indexOf("      getAiSession: async"),originalNpcStartup.indexOf("      onConversationOpen:"));
const legacyBody=originalNpcStartup.replace("await import('../npc-factory/dev-runtime.mjs')","await loadRuntimeModule()").replace(legacyAuth,"      getAiSession: getAiSession,\n");
const legacy=new Function("d","with(d){ "+legacyBody+"; return loadOptionalNpcRuntime(); }");
const urls=["/api/npc-ai","/api/world-quest","/api/npc-dialogue-route","/api/npc-shared-state","/api/npc-relationship"];
const flags=["ENABLED","DISABLED","UNAVAILABLE"];
async function run(c, old) {
 const log=[], probes=[], retries=[], shown=[];
 let opts,runtimeCurrent=null, signedIn=false, currentFunnel, currentOnline;
 const canon=x=>JSON.parse(JSON.stringify(x,(k,v)=>typeof v==="function"?"[function]":v)??"null");
 const record=(name,...args)=>log.push([name,...args.map(canon)]);
 const fn=(name,result)=> (...args)=>{record(name,...args);return result};
 const makeFunnel=name=>Object.fromEntries(["firstGoalSeen","questStarted","nextGoalSeen","firstReward","rewardSeen","coreLoopComplete"].map(key=>[key,fn(name+"."+key)]));
 currentFunnel=makeFunnel("funnel-old");
 currentOnline={userId:"before",network:{placeZoneId:"before",setNpcTalk:fn("online.before.setNpcTalk"),remotes:{inZone:fn("online.before.remotes",["before"])}}};
 const runtime={getQuestStatus:fn("runtime.getQuestStatus",c.fallback?null:{quest:{stage:1},main2Quest:{stage:2}}),getStatus:fn("runtime.getStatus",{quest:{stage:3},main2Quest:{stage:4}}),setAiSignedIn:fn("runtime.setAiSignedIn"),setQuestEnabled:fn("runtime.setQuestEnabled"),setRelationshipEnabled:fn("runtime.setRelationshipEnabled"),observeNavigation:fn("runtime.observeNavigation"),observeAutoMove:fn("runtime.observeAutoMove")};
 const d={
   npcEnabled:c.enabled,npcAiPilotMode:c.pilot,npcSharedAuthorityPreviewMode:c.preview,npcTestMode:c.test,npcPreviewMode:c.preview,startupParams:{get:fn("startupParams.get",c.preview?"preview":null)},npcProductionMode:c.production,
   probeFeatureFlag:url=>{record("probe",url);return new Promise((resolve,reject)=>probes.push({url,resolve,reject}));},FLAG_ENABLED:"ENABLED",FLAG_UNAVAILABLE:"UNAVAILABLE",
   loadRuntimeModule:()=>{record("loadRuntimeModule");if(c.failure==="import")return Promise.reject(Error("import"));return Promise.resolve({createNpcDevRuntime: async options=>{
    record("createRuntime",options);opts=options;
    // callback may run synchronously during asynchronous creation before publication.
    record("earlySession",await options.getAiSession());
    options.onQuestStateChange({quest:{enabled:true,signedIn:true,ready:true,stage:1}});
    if(c.failure==="create")throw Error("create");
    return runtime;
   }});},
   app:{id:"app"},campusRoot:{id:"campusRoot"},player:{id:"player"},orbit:{id:"orbit"},npcSharedScheduleMode:c.preview,worldClock:{id:"worldClock"},
   places:{getCurrentPlaceZone:fn("places.getCurrentPlaceZone",{id:"place"})},npcRecastRuntimeShadowMode:c.preview,lobbyWorld:{active:false},get online(){return currentOnline;},busyNpcIds:fn("busyNpcIds",["busy"]),
   npcRosterPreviewMode:false,npcSocialPreviewMode:c.preview,npcObservedConversationMode:c.preview,npcSocialMode:c.production,npcSocialBehaviorPreviewMode:c.preview,
   inputFocus:{can:fn("inputFocus.can",true)},hudContext:{snapshot:fn("hud.snapshot",{mode:"EXPLORE"})},lobbyTransition:{active:false},rooms:{insideRoom:false},
   mcmEventUi:{openState:false,showReward:(...args)=>{record("mcmEventUi.showReward",...args);if(args[1]?.onShown)shown.push(args[1].onShown);}},mcmEventRuntime:{isDialogueOpen:fn("mcmEventRuntime.isDialogueOpen",false)},fullMap:{openState:false},inkyungSideEvent:{id:"event"},
   wallet:{balance:fn("wallet.balance",200),refresh:fn("wallet.refresh")},progression:{snapshot:{totalExp:42},refresh:fn("progression.refresh")},environment:{status:fn("environment.status",{targetWeather:"rain",targetTime:3})},
   nextDiscovery:{syncProgress:fn("nextDiscovery.syncProgress",{goal:"next"})}, get core15Funnel(){return currentFunnel;},FIRST_CAMPUS_REWARD_ID:"first",inventory:{refresh:fn("inventory.refresh")},getAiSession:async()=>{record("getAiSession");return signedIn?"token":null;},
   getNpcAiSessionId:c.getNpcAiSessionId,
   npcDialogueInput:{acquire:fn("input.acquire"),release:fn("input.release")},emoteMenu:{setOpen:fn("emoteMenu.setOpen")},accompany:{active:true,session:{inviteeId:"later"},end:fn("accompany.end")},
   publishRuntime(r){this.npcTest=r;},get npcTest(){return runtimeCurrent;},set npcTest(val){record("publishRuntime",val===runtime?"runtime":"other");runtimeCurrent=val;},
   questRuntime:{update:s=>{record("questRuntime.update",s);if(c.failure==="publish")throw Error("publish");}},
   inkyungLivingMoment:{setNpcAvailable:fn("inkyungLivingMoment.setNpcAvailable")},get npcAiSignedIn(){return signedIn;},retryFeatureFlag:(url,options)=>{record("retryFeatureFlag",url);retries.push(options.onResolved);},
   navigation:{getSnapshot:fn("navigation.getSnapshot",{status:"active"})},playerAutoMove:{snapshot:fn("playerAutoMove.snapshot",c.noAuto?null:{active:c.preview})},lobbyQuestHighlight:{update:fn("lobbyQuestHighlight.update")},backGateLock:{refresh:fn("backGateLock.refresh")}
 };
 const warn=console.warn;console.warn=(message,error)=>record("warn",message,error.message);
 try {
 const task=old?legacy(d):loadWorldNpcRuntime(d);
 assert.equal(probes.length,c.enabled&&c.production?5:0,"all flags start in same synchronous turn");
 // sign-in changes even before flag probes resolve and runtime publishes
 signedIn=true;
 if(probes.length) {
  for(const p of [...probes].reverse()){
   if(c.failure==="probe"&&p.url===urls[0])p.reject(Error("probe"));else p.resolve(c.flags[urls.indexOf(p.url)]);
   await Promise.resolve();
  }
 }
 try { const result=await task; record("result",result===runtime?"runtime":result); }
 catch(error){record("reject",error.message);}
 if(opts){
  c.onOptions?.(opts);
  currentOnline={userId:"later",network:{placeZoneId:"later",setNpcTalk:fn("online.later.setNpcTalk"),remotes:{inZone:fn("online.later.remotes",["later"])}}};
  currentFunnel=makeFunnel("funnel-later");
  record("getShared",opts.getSharedAuthorityPlaceZoneId());
  record("held",opts.isSimulationHeld());
  opts.onNpcTalk("npc1",321);record("busy",opts.getBusyNpcIds(321));
  record("blocked",opts.isObservedConversationBlocked());d.lobbyWorld.active=true;record("blocked",opts.isObservedConversationBlocked());
  record("economic",opts.getTmlShadowEconomicState());record("dialogue",opts.getDialogueWorldContext());
  opts.onQuestStateChange(null);
  opts.onQuestStateChange({quest:{enabled:true,signedIn:true,ready:true,stage:5}});
  opts.onQuestStateChange({quest:{enabled:true,signedIn:true,ready:true,stage:0}});
  opts.onQuestStateChange({quest:{enabled:true,signedIn:true,ready:true,stage:2}});
  for(const reward of [{rewardId:"first",status:"SUCCESS",replayed:false,entries:[{grantType:"ITEM"},{grantType:"EXP"}]},{rewardId:"first",status:"SUCCESS",replayed:true,entries:[{grantType:"ITEM"}]},{rewardId:"other",status:"SUCCESS",entries:[{grantType:"CURRENCY"},{grantType:"ITEM"}]},{rewardId:"first",status:"FAIL",entries:[]}]) opts.onQuestReward(reward);
  currentFunnel=makeFunnel("funnel-shown");
  shown.forEach(cb=>cb());
  opts.onConversationOpen();opts.onConversationClose();
  record("lateSession",await opts.getAiSession());
 }
 // Both false then true, then stale runtime replacement. Late retries no longer mutate stale runtime.
 retries.forEach(cb=>cb(false));retries.forEach(cb=>cb(true));
 runtimeCurrent={stale:true};retries.forEach(cb=>cb(true));
 return log;
 }finally {console.warn=warn;}
}
test("NPC boot differential: all 243 production flag combinations plus failures, preview, disabled and stale callbacks",async()=>{
 const cases=[];
 for(let i=0;i<243;i++)cases.push({enabled:true,production:true,flags:urls.map((_,j)=>flags[Math.floor(i/3**j)%3]),fallback:i%5===0,noAuto:i%7===0});
 for(const base of [{enabled:false,production:true},{enabled:true,production:false,pilot:true,test:true},{enabled:true,production:false,preview:true},{enabled:true,production:false}])cases.push({...base,flags:urls.map(()=>flags[2])});
 for(const failure of ["probe","import","create","publish"])cases.push({enabled:true,production:true,flags:urls.map(()=>flags[2]),failure});
 for(const c of cases)assert.deepEqual(await run(c,false),await run(c,true),JSON.stringify(c));
});
test("Main retains original auth token matching and publication; startup only uses that callback",()=>{
 const main=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 const module=readFileSync(new URL("../src/runtime/world-npc-startup.ts",import.meta.url),"utf8");
 const auth=legacyAuth.trim().replace(/^getAiSession: async \(\) => /,"getAiSession: async () => ");
 assert.ok(main.includes(auth),"verbatim authority callback");
 assert.match(main,/publishRuntime: runtime => \{ npcTest = runtime; \}/);
 assert.match(main,/get npcAiSignedIn\(\) \{ return npcAiSignedIn; \}/);
 assert.match(main,/get npcTest\(\) \{ return npcTest; \}/);
 assert.match(module,/getAiSession: d.getAiSession/);
 assert.doesNotMatch(module,/supabase|auth\.getSession|access_token|\.rpc\(/);
});

test("Only enabled production chat gets a live device session, separate from legacy Bearer auth",async()=>{
 for(const [production,flag] of [[true,"ENABLED"],[true,"DISABLED"],[true,"UNAVAILABLE"],[false,"ENABLED"]]){
  let sid="device-a", options;
  await run({enabled:true, production, pilot:!production, flags:[flag,...urls.slice(1).map(()=>"DISABLED")],
   getNpcAiSessionId:()=>sid, onOptions:value=>{options=value;}},false);
  assert.ok(options);
  if(production && flag==="ENABLED"){
   assert.equal(options.getNpcAiSessionId(),"device-a");
   sid="device-b";
   assert.equal(options.getNpcAiSessionId(),"device-b");
   assert.equal(await options.getAiSession(),"token");
   sid=null;
   assert.equal(options.getNpcAiSessionId(),null);
  }else assert.equal(options.getNpcAiSessionId,undefined);
 }
});
