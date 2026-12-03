import {buildCrowdMidAvatar} from './npc-crowd-mid-avatar.mjs';
import { crowdOptions, EXTRA_CROWD_VISUALS, rankCrowdDetails, crowdMidEligible } from './campus-crowd-spike.mjs';
import * as pc from 'playcanvas';
const settings=new URLSearchParams(globalThis.location?.search??'');
// Generated silhouettes are normal; the explicit legacy switch is useful for visual QA.
export const NPC_MODELS_GENERATED=settings.get('npcModels')!=='legacy';
const ENABLED=NPC_MODELS_GENERATED;
const crowd=crowdOptions();
// Only the three reviewed models use skinned mid/far tiers in the live profile.
const lodTrial=Boolean(crowd?.live || (crowd?.fixture && crowd.mid && ['localhost','127.0.0.1'].includes(globalThis.location.hostname) && settings.get('npcLodPilot')==='1'));
const pilotIds=new Map(['003','012','026'].map(n=>['INKYUNG-NPC-'+n,n]));
const paths='/assets/npcs/refresh-72/';
const count=5, radius=11, releaseRadius=16;
let runtime=null;
const entries=new Map();
export function registerNpcRefresh(visual){
 if(!ENABLED)return visual;
 const {avatar,actor,marker,identityMarker}=visual;
 const primitives=avatar.findComponents('render').filter(c=>c.entity!==marker&&c.entity!==identityMarker);
 const record={id:actor.id,visual,primitives,asset:null,node:null,clip:null,pending:false,fallback:false,failed:false,last:null};
 entries.set(avatar,record);
 avatar.once('destroy',()=>{entries.delete(avatar);if(record.light)disposeLight(record);restore(record);});
 visual.refreshPose=(moving,legacyPose=false,{activity,seatPoint,goal,speaking,sitting,bob}={})=>{
  record.speaking=speaking;record.sitting=sitting;
  if(record.mid?.shadow && Number.isFinite(bob)) record.mid.shadow.setLocalPosition(0,.02-bob/visual.worldScale,0);
  record.moving=moving;
  record.seatPoint=seatPoint??null;
  record.special=null;
  if(record.keep && record.node){
   if(seatPoint && record.seatContact)record.special='Campus_Seat';
   else if(!speaking && !sitting){
    if(moving && goal==='READ' && record.sockets.Carry_Book_Walk)record.special='Carry_Book_Walk';
    if(!moving)record.special=({PHOTO:'Campus_Photo',READING:'Campus_Read',COFFEE:'Campus_Coffee',PHONE:'Campus_Phone',EATING:'Campus_Snack'})[activity]??null;
    if(record.special && !record.sockets[record.special])record.special=null;
   }
  }
  record.fallback=Boolean(legacyPose&&!record.special);
  return record.special ? record.sockets?.[record.special]??null : null;
 };
 return visual;
}
function deleteAsset(app,asset){if(asset){asset.unload();app.assets.remove(asset);}}
function hide(record,active,mid=false){
 if((active||mid)&&!record.original){
  record.original=record.primitives.map(c=>c.enabled);
  record.primitives.forEach(c=>{c.enabled=false;});
 }
 if(!active&&!mid&&record.original){
  record.primitives.forEach((c,i)=>{c.enabled=record.original[i];});
  record.original=null;
 }
 if(record.node)record.node.enabled=active;
 if(record.mid&&record.isMid!==mid)record.mid.setEnabled(mid);
 if(crowd?.mid && record.isMid!==mid) {
  if(mid) {
   record.identityEnabled=record.visual.identityMarker.enabled;
   record.visual.identityMarker.enabled=false;
  } else if(record.isMid) record.visual.identityMarker.enabled=record.identityEnabled;
  record.isMid=mid;
 }
}
function restore(record){
 if(lodTrial&&pilotIds.has(record.id)&&record.node){
  const clip=record.node.anim?.baseLayer.activeState;
  record.lastNear=clip?{clip,value:phase(record.node,clip)}:null;
 }
 hide(record,false);
 record.node?.destroy();record.node=null;record.clip=null;record.sockets=null;record.seatContact=null;
 if(record.asset){if(crowd)runtime.evictions++;deleteAsset(runtime.app,record.asset);record.asset=null;}
}
async function load(record,file){
 const {app}=runtime;record.pending=true;if(crowd)runtime.loads++;let newNode=null;
 const asset=new pc.Asset('NPC refresh '+record.id,'container',{url:paths+file+(file==='INKYUNG_NPC_026.glb'?'?v=191d7ca70abe':'')});app.assets.add(asset);
 try{
  await new Promise((res,rej)=>{asset.once('load',res);asset.once('error',rej);app.assets.load(asset);});
  if(!entries.has(record.visual.avatar)||!record.keep){deleteAsset(app,asset);return;}
  const node=newNode=asset.resource.instantiateRenderEntity();
  const names=['Idle_Breathe','Walk_In_Place'];
  const tracks=Object.fromEntries(asset.resource.animations.map(a=>[a.resource.name,a.resource]));
  if(names.some(k=>!tracks[k]))throw Error('missing idle/walk');
  const sockets=Object.fromEntries(Object.entries({
   Campus_Photo:'Campus_Camera_Socket',
   Campus_Read:'Campus_Book_Socket',
   Campus_Coffee:'Campus_Cup_Socket',
   Campus_Phone:'Campus_Phone_Socket',
   Campus_Snack:'Campus_Snack_Socket',
   Carry_Book_Walk:'Campus_Book_Tuck_Socket',
  }).map(([clip,name])=>[clip,tracks[clip] ? node.findByName(name) : null]));
  const seatContact=tracks.Campus_Seat && node.findByName('Campus_Seat_Contact');
  names.push(...Object.keys(sockets).filter(clip=>sockets[clip]));
  if(seatContact)names.push('Campus_Seat');
  node.name='REFRESH_'+record.id;node.setLocalScale(1.37,1.37,1.37);
  node.setLocalEulerAngles(0,record.mirror?180:0,0);
  node.enabled=false;record.visual.avatar.addChild(node);
  node.addComponent('anim',{activate:true});
  node.anim.loadStateGraph(new pc.AnimStateGraph({layers:[{name:'Base',states:[{name:'START'},...names.map(name=>({name,speed:1,loop:true}))],transitions:[{from:'START',to:'Idle_Breathe'}]}],parameters:{}}));
  for(const name of names)node.anim.assignAnimation(name,tracks[name],'Base',1,true);
  record.asset=asset;record.node=node;record.sockets=sockets;record.seatContact=seatContact;
 }catch{record.failed=true;newNode?.destroy();deleteAsset(app,asset);}
 finally{record.pending=false;}
}
function disposeLight(record){
 record.lightTarget=null;
 for(const slot of Object.values(record.light??{})){
  slot.node?.destroy();if(!slot.loading)deleteAsset(runtime.app,slot.asset);
 }
 record.light=null;record.lightShown=null;
}
function phase(node,clip){
 const layer=node?.anim?.baseLayer;
 const duration=layer?.activeStateDuration;
 return layer?.activeState===clip&&duration>0?((layer.activeStateCurrentTime%duration)+duration)%duration/duration:null;
}
function applyLightClip(node,clip,previous,snapshot){
 if(!node)return;
 const l=node.anim.baseLayer;
 const progress=phase(previous,clip)??(snapshot?.clip===clip?snapshot.value:null);
 if(l.activeState!==clip)l.transition(clip,0);
 if(progress!==null&&l.activeStateDuration>0)l.activeStateCurrentTime=progress*l.activeStateDuration;
}
function loadLight(record,tier){
 const {app}=runtime;
 const slots=record.light??={};
 const id=pilotIds.get(record.id);
 const asset=new pc.Asset('NPC pilot '+record.id+' '+tier,'container',{url:'/assets/npcs/lod-pilot/'+id+'/'+tier+'.glb'});
 const slot=slots[tier]={asset,loading:true};
 const failed=()=>{
  if(record.light?.[tier]!==slot){deleteAsset(app,asset);return;}
  slot.node?.destroy();deleteAsset(app,asset);slot.asset=null;slot.node=null;
  slot.loading=false;slot.failed=true;
 };
 asset.once('error',failed);
 asset.once('load',()=>{
  if(record.light?.[tier]!==slot){deleteAsset(app,asset);return;}
  try{
   const tracks=Object.fromEntries(asset.resource.animations.map(a=>[a.resource.name,a.resource]));
   const names=['Idle_Breathe','Walk_In_Place'];
   if(names.some(k=>!tracks[k]))throw Error('pilot idle/walk missing');
   const n=slot.node=asset.resource.instantiateRenderEntity({castShadows:false});
   n.name='LOD_'+tier+'_'+record.id;
   for(const render of n.findComponents('render'))render.castShadows=false;
   n.enabled=false;n.setLocalScale(1.37,1.37,1.37);
   n.setLocalEulerAngles(0,record.mirror?180:0,0);
   record.visual.avatar.addChild(n);
   n.addComponent('anim',{activate:true});
   n.anim.loadStateGraph(new pc.AnimStateGraph({layers:[{name:'Base',states:[{name:'START'},...names.map(name=>({name,speed:1,loop:true}))],transitions:[{from:'START',to:'Idle_Breathe'}]}],parameters:{}}));
   for(const name of names)n.anim.assignAnimation(name,tracks[name],'Base',1,true);
   slot.loading=false;
  }catch{failed();}
 });
 app.assets.add(asset);app.assets.load(asset);
}
function updateLight(record,eligible,detail,clip){
 if(!lodTrial||!pilotIds.has(record.id))return null;
 if(!record.visual.avatar.enabled){if(record.light)disposeLight(record);return null;}
 const old=record.lightShown;
 const previous=record.light?.[old]?.node;
 const tier=eligible?(record.distance>=(record.lightTarget==='far'?8.5:10)?'far':'mid'):null;
 record.lightTarget=tier;
 if(tier&&!record.light?.[tier])loadLight(record,tier);
 // Keep the previous light model while fetching; otherwise show existing batched model.
 const shown=tier?(record.light?.[tier]?.node?tier:(previous?old:null)):null;
 const node=record.light?.[shown]?.node;
 if(node){if(node!==previous||node.anim.baseLayer.activeState!==clip)applyLightClip(node,clip,previous??record.node,record.lastNear);record.lastNear=null;}
 if(detail&&previous&&record.node){applyLightClip(record.node,clip,previous);record.clip=clip;}
 for(const slot of Object.values(record.light??{}))if(slot.node)slot.node.enabled=slot.node===node;
 record.lightShown=shown;
 return shown;
}
export function startNpcRefresh(app,player){
 if(!ENABLED||runtime)return;
 runtime={app,manifest:new Map(),ready:false,error:null,loads:0,evictions:0};let elapsed=0;
 void fetch(paths+'manifest.json?v=191d7ca70abe').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(rows=>{
  if(!Array.isArray(rows)||rows.length!==63)throw Error('invalid generated roster');
  // The retired event is not in the roster; Jeongseok uses its own room-local loader.
  runtime.manifest=new Map(rows.filter(r=>r.kind!=='daily'&&r.kind!=='event'&&r.id!=='JEONGSEOK_LOBBY_GUIDE_01'&&
   typeof r.id==='string'&&/^[A-Za-z0-9_-]+[.]glb$/.test(r.file)).map(r=>[r.id,r.file]));
  if(crowd?.expanded) for(const [id,file] of Object.entries(EXTRA_CROWD_VISUALS)) runtime.manifest.set(id,file);
  runtime.ready=true;
 }).catch(e=>runtime.error=String(e));
 app.on('update',dt=>{
  if(!runtime.ready)return;
  elapsed+=dt;
  if(elapsed<.12)return;const interval=elapsed;elapsed=0;
  const p=player.getPosition(),rank=[];
  for(const r of entries.values()){
   const a=r.visual.avatar;
   const q=a.getPosition(),dist=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
   const step=r.last?Math.hypot(q.x-r.last[0],q.z-r.last[1]):0;r.last=[q.x,q.z];
   r.inferredWalk=step>interval*.1&&step<1.0;
   if(runtime.manifest.has(r.id)&&a.enabled&&!r.failed&&dist<(r.node?releaseRadius:radius))rank.push([dist,r]);
   r.keep=false;
   if(crowd?.mid)r.distance=dist;
  }
  // Preserve the original ranking outside the isolated comparison. A clear proximity win
  // still displaces a resident in sticky mode; the count and distance caps never change.
  const keep=crowd?.sticky ? rankCrowdDetails(rank,count,2) : rank.sort((x,y)=>x[0]-y[0]).slice(0,count);
  for(const [,r] of keep)r.keep=true;
  for(const r of entries.values())if(!r.keep&&r.node)restore(r);
  let buildsLeft=3;
  let occupied=[...entries.values()].filter(r=>r.node||r.pending).length;
  for(const r of entries.values()){
   if(!crowd?.mid&&!r.keep)continue;
   if(r.keep&&!r.node&&!r.pending&&occupied<count){occupied++;void load(r,runtime.manifest.get(r.id));}
   const detail=Boolean(r.keep&&r.node&&!r.fallback);
   const mid=Boolean(crowd?.mid && !r.midFailed && crowdMidEligible({
    visible:r.visual.avatar.enabled,detail,speaking:r.speaking,sitting:r.sitting,
    distance:r.distance,wasMid:r.isMid
   }));
   if(mid&&!r.mid&&buildsLeft>0){
    buildsLeft--;
    try {r.mid=buildCrowdMidAvatar(app.graphicsDevice,r.visual,r.primitives);}
    catch(error){r.midFailed=String(error);}
   }
   const idleWalk=(r.moving??r.inferredWalk)?'Walk_In_Place':'Idle_Breathe';
   const clip=r.special??idleWalk;
   const light=updateLight(r,mid&&!r.fallback,detail,detail?clip:idleWalk);
   if(crowd?.mid || r.node)hide(r,detail,Boolean(light)||(mid&&Boolean(r.mid)));
   if(light&&r.mid){r.mid.setEnabled(false);r.mid.shadow.enabled=true;}
   else if(mid&&r.mid&&lodTrial&&pilotIds.has(r.id))r.mid.setEnabled(true);
   if(!detail)continue;
   if(r.clip!==clip){
    r.node.setLocalPosition(0,0,0);
    r.node.anim.baseLayer.transition(clip,.15);r.clip=clip;
   }
   if(clip==='Campus_Seat' && r.seatPoint && r.seatContact && r.node.anim.baseLayer.activeState===clip && !r.node.anim.baseLayer.transitioning){
    const parent=r.visual.avatar.getWorldTransform();
    const aim=r.visual.avatar.parent.getWorldTransform().transformPoint(r.seatPoint);
    const localCorrection=new pc.Mat4().copy(parent).invert().transformVector(aim.sub(r.seatContact.getPosition()));
    r.node.setLocalPosition(r.node.getLocalPosition().clone().add(localCorrection));
   }
  }
 });
 globalThis.__INHA_NPC_REFRESH_QA__=Object.freeze({status:()=>({
  manifests:runtime.manifest.size,ready:runtime.ready,error:runtime.error,
  registered:[...entries.values()].map(r=>({id:r.id,...(crowd ? {pending:r.pending,mid:Boolean(r.isMid),midFailed:r.midFailed??null,
   legacyDraws:r.primitives.filter(c=>c.enabled || r.original?.[r.primitives.indexOf(c)]).length,
   midDraws:r.lightShown?(r.mid?2:1):r.mid?.draws??0,light:r.lightShown??null,lightClip:r.light?.[r.lightShown]?.node?.anim?.baseLayer?.activeState??null,lightTarget:r.lightTarget??null,pilotSockets:lodTrial&&pilotIds.has(r.id)?Object.keys(r.sockets??{}).filter(k=>r.sockets[k]):null,lightResident:Object.values(r.light??{}).filter(s=>s.node||s.loading).length,lightFailed:Object.values(r.light??{}).some(s=>s.failed),pilotModes:lodTrial&&pilotIds.has(r.id)?Number(!!r.node?.enabled)+Number(Object.values(r.light??{}).some(s=>s.node?.enabled))+Number(Boolean(r.mid?.shadow?.enabled&&!r.lightShown))+Number(r.primitives.some(c=>c.enabled)):null,midTriangles:r.mid?.triangles??0,midShadowCasters:r.mid?.shadowCasters??null} : {}),visible:!!r.node?.enabled,ready:!!r.node,failed:r.failed,legacy:r.fallback,clip:r.clip})),maxResident:count,...(crowd ? {loads:runtime.loads,evictions:runtime.evictions,sceneDrawCalls:app.stats?.drawCalls?.total??null} : {})
 })});
}
