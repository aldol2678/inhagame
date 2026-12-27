import { createRouteSolver, polylineLength, type RouteGraph } from "../src/navigation/route-solver.js";
declare const graph: RouteGraph;
const solver = createRouteSolver(graph);
solver.solve({ x: 0, z: 1 }, { x: 10, z: 2 });
// @ts-expect-error malformed coordinate caught by compiler
solver.solve({ x: "0", z: 1 }, { x: 10, z: 2 });
// @ts-expect-error missing coordinate
polylineLength([{ x: 0 }]);
// @ts-expect-error wrong graph contract
createRouteSolver({ node: () => null });
// @ts-expect-error wrong configuration type
createRouteSolver(graph, { directDistance: "10" });
import { metersToWorld, worldToMeters } from "../src/world-scale.js";
const world: number = metersToWorld(10);
worldToMeters(world);
// @ts-expect-error conversion requires a number
worldToMeters("5");
import { createNavigationState, type NavigationSnapshot, type GuidanceSolver } from "../src/navigation/navigation-state.js";
const guide = createNavigationState({solver});
const navigationSnapshot: NavigationSnapshot = guide.setDestination({x:1,z:2});
guide.update({position:{x:0,z:0},spaceId:"campus"});
guide.onChange((snapshot,event)=>{const status:string=snapshot.status;const label:string=event;void status;void label;});
const regional: GuidanceSolver = {solve:()=>({ok:false,reason:"BLOCKED",points:[]})};
createNavigationState({solver:regional});
// @ts-expect-error a solver is required
createNavigationState({});
// @ts-expect-error invalid position
guide.update({position:{x:1}});
// @ts-expect-error snapshots are readonly
navigationSnapshot.status="IDLE";
// @ts-expect-error invalid callback contract
guide.onChange((snapshot:number)=>{void snapshot;});
// @ts-expect-error successful solver needs valid mode and numeric distance
createNavigationState({solver:{solve:()=>({ok:true,mode:"INVALID",points:[],distance:"1",reason:null})}});
import { createPlayerAutoMove, autoMoveIntent, bindAutoMoveManualCancellation } from "../src/navigation/player-auto-move.js";
import { createNavigationHud } from "../src/navigation/navigation-hud.js";
const auto = createPlayerAutoMove({setAssist(intent){const speed:number=intent.x;void speed;}});
auto.start(navigationSnapshot);
auto.update(navigationSnapshot,{x:1,z:2});
bindAutoMoveManualCancellation({autoMove:auto});
autoMoveIntent(navigationSnapshot,{x:0,z:0});
const hudNode=document.createElement("div");
const hud=createNavigationHud({root:hudNode,arrow:hudNode,title:hudNode,detail:hudNode,cancelButton:hudNode});
hud.render(navigationSnapshot);
// @ts-expect-error movement intent cannot have a malformed coordinate
auto.update(navigationSnapshot,{x:"1",z:2});
// @ts-expect-error pause only accepts established reason values
auto.pause("some-new-reason");
// @ts-expect-error Auto Move snapshots are immutable
auto.snapshot().active=false;
// @ts-expect-error required HUD DOM binding missing
createNavigationHud({root:hudNode});
// @ts-expect-error HUD consumes typed navigation snapshot, not arbitrary object
hud.render({status:"GUESS"});
import { createAutoMoveHud } from "../src/navigation/auto-move-hud.js";
createAutoMoveHud({root:hudNode,title:hudNode,detail:hudNode,cancelButton:hudNode,resumeButton:hudNode,getState:()=>auto.snapshot(),onGroundMount:()=>false});
// @ts-expect-error auto-move HUD reads assist snapshots rather than guidance snapshots
createAutoMoveHud({root:hudNode,title:hudNode,detail:hudNode,cancelButton:hudNode,resumeButton:hudNode,getState:()=>navigationSnapshot,onGroundMount:()=>false});
import { createWorldAutoMove, type WorldAutoMoveOptions } from "../src/navigation/world-auto-move.js";
declare const worldAutoOptions: WorldAutoMoveOptions;
const worldAuto=createWorldAutoMove(worldAutoOptions);
worldAuto?.syncNavigation(navigationSnapshot);
// @ts-expect-error world dependency position must contain numeric x and z
createWorldAutoMove({...worldAutoOptions,getPosition:()=>({x:"0",z:1})});
// @ts-expect-error show-world-status is called with a string
createWorldAutoMove({...worldAutoOptions,showWorldStatus:(message:number)=>{void message;}});
import { createFullMapNavigationAdapter, type WorldNavigationProvider, type MapPointResolution } from "../src/navigation/world-map-navigation.js";
declare const mapProvider: WorldNavigationProvider;
const mapAdapter=createFullMapNavigationAdapter({navigation:guide,hasCampusNavigation:true,navigationSpaceId:()=>"campus",navigationProviderFor:()=>mapProvider,setNavigationTarget:()=>true});
const mapResolved:MapPointResolution|undefined=mapAdapter?.resolveMapPoint({x:1,z:2},"campus");
if(mapResolved?.supported)mapAdapter?.setTarget(mapResolved.target);
// @ts-expect-error invalid world coordinate type
mapAdapter?.resolveMapPoint({x:"1",z:2},"campus");
// @ts-expect-error unsupported result cannot advertise an arbitrary reason
const invalidMapPoint:MapPointResolution={supported:false,reason:"MAYBE"};
import {createWorldDailyClients, type DailyReward, type WorldDailyClientOptions} from "../src/life/world-daily-clients.js";
declare const dailyOptions:WorldDailyClientOptions<{rpc:unknown},{quiz:true},{attendance:true}>;
const dailyClients=createWorldDailyClients(dailyOptions);
const quizTrue:true=dailyClients.dailyQuiz.quiz;
const attendanceTrue:true=dailyClients.attendance.attendance;
const fixtureReward:DailyReward={status:"SUCCESS",replayed:false,entries:[{grantType:"CURRENCY",targetId:"currency.induck_coin",status:"GRANTED",granted:1}]};
// @ts-expect-error server granted amount is numeric
const badReward:DailyReward={status:"SUCCESS",replayed:false,entries:[{grantType:"CURRENCY",targetId:"currency.induck_coin",status:"GRANTED",granted:"1"}]};
// @ts-expect-error callbacks must provide the existing reward UI contract
createWorldDailyClients({...dailyOptions,getRewardUi:()=>({showReward(){}})});
// @ts-expect-error cannot supply member and guest transport simultaneously
createWorldDailyClients({...dailyOptions,clientAccess:{getClient:()=>({rpc:null}),getSessionId:()=>"fixture"}});
createWorldDailyClients({...dailyOptions,clientAccess:{getSessionId:()=>null}});
import {createWorldLifePanelBindings, type WorldLifePanelOptions} from "../src/life/world-life-panels.js";
declare const lifePanelOptions:WorldLifePanelOptions;
const lifePanelBindings=createWorldLifePanelBindings(lifePanelOptions);
lifePanelBindings.quiz(hudNode,true);
lifePanelBindings.attendance(null,false);
// @ts-expect-error open state must be boolean
lifePanelBindings.lifeSkillBook(null,"open");
// @ts-expect-error required focus lease has release
createWorldLifePanelBindings({...lifePanelOptions,dailyQuizInput:{acquire(){}}});
import {createWorldFishingBindings, type WorldFishingOptions} from "../src/life/world-fishing-bindings.js";
declare const fishingOptions: WorldFishingOptions;
const fishingBindings=createWorldFishingBindings(fishingOptions);
fishingBindings.onOpenChange(true);
fishingBindings.onSettled();
// @ts-expect-error open state is boolean
fishingBindings.onOpenChange("open");
// @ts-expect-error destroy is required for renderer lifecycle
createWorldFishingBindings({...fishingOptions,fishingVisuals:{setOpen(){},setSuppressed(){},update(){}}});
import {createWorldRoomSessionBindings, type WorldRoomSessionOptions} from "../src/rooms/world-room-session-bindings.js";
declare const roomSessionOptions: WorldRoomSessionOptions;
const roomBindings=createWorldRoomSessionBindings(roomSessionOptions);
roomBindings.onRoomChange({roomId:"ROOM_PERSONAL_BASIC",metadata:{personalRoomId:"room",ownerUserId:"owner",visitRole:"visitor"}});
roomBindings.onAccessLost({role:"owner",reason:"SIGNED_OUT"});
// @ts-expect-error session roles must be valid
roomBindings.onAccessLost({role:"admin",reason:"SIGNED_OUT"});
// @ts-expect-error visit metadata cannot contain a numeric room ID
roomBindings.onRoomChange({roomId:"ROOM_PERSONAL_BASIC",metadata:{personalRoomId:42}});
import {createWorldHousingPanelBindings, type WorldHousingPanelOptions} from "../src/rooms/world-housing-panels.js";
declare const housingOptions: WorldHousingPanelOptions;
const housingBindings=createWorldHousingPanelBindings(housingOptions);
housingBindings.cooking(true);
housingBindings.observeFocus({topOwners:["room-cooking"]});
housingBindings.photoPageHide({persisted:true});
// @ts-expect-error panel state must be boolean
housingBindings.trophy("open");
// @ts-expect-error focus owners must be strings
housingBindings.observeFocus({topOwners:[1]});
// @ts-expect-error owner lifecycle requires release
createWorldHousingPanelBindings({...housingOptions,cookingInput:{acquire(){}}});
import {createWorldRegionBindings, bindBiryongVisualLifecycle, type WorldRegionBindingsOptions, type BiryongVisualLifecycleOptions} from "../src/rooms/world-region-bindings.js";
declare const regionOptions: WorldRegionBindingsOptions;
declare const visualsOptions: BiryongVisualLifecycleOptions;
const regionBindings=createWorldRegionBindings(regionOptions);
regionBindings.roomBusy(true);
regionBindings.roomPreparationChange({active:true,text:"visuals"});
regionBindings.biryongPageHide({persisted:false});
bindBiryongVisualLifecycle(visualsOptions);
// @ts-expect-error busy is boolean
regionBindings.roomBusy("yes");
// @ts-expect-error pagehide has a boolean persisted flag
regionBindings.biryongPageHide({persisted:"yes"});
// @ts-expect-error preparation requires active
regionBindings.roomPreparationChange({text:"visuals"});
import {createWorldFurnitureSceneBindings, type WorldFurnitureSceneOptions, type FurnitureSceneState} from "../src/rooms/world-furniture-scene-bindings.js";
declare const furnitureSceneOptions: WorldFurnitureSceneOptions;
declare const furnitureSceneState: FurnitureSceneState;
const extractedFurnitureScene = createWorldFurnitureSceneBindings(furnitureSceneOptions);
extractedFurnitureScene.onFurnitureChange(furnitureSceneState);
extractedFurnitureScene.moveOutOfFurniture();
// @ts-expect-error editing is an authoritative boolean
extractedFurnitureScene.onFurnitureChange({...furnitureSceneState,editing:"true"});
// @ts-expect-error placement coordinates are numeric
extractedFurnitureScene.onFurnitureChange({...furnitureSceneState,objects:[{id:"x",itemId:"chair",surface:"floor",x:"0",z:0,yaw:0}]});
// @ts-expect-error spawn position requires y
createWorldFurnitureSceneBindings({...furnitureSceneOptions,spawn:{position:{x:0,z:0}}});
import {createWorldFrameStages, type WorldFrameStageOptions} from "../src/runtime/world-frame-stages.js";
declare const frameOptions: WorldFrameStageOptions;
const frameStages=createWorldFrameStages(frameOptions);
const frameHandled: boolean=frameStages.handleGuardedFrame(0.016);
frameStages.updateLocomotion(0.016,false);
// @ts-expect-error dt must be numeric
frameStages.handleGuardedFrame("16");
// @ts-expect-error inside must be boolean
frameStages.updateLocomotion(0.016,"room");
import {resolveNpcStartupModes} from "../src/boot/world-startup-modes.js";
import {createWorldRenderGate, type WorldRenderGateOptions} from "../src/boot/world-boot-bindings.js";
const modes=resolveNpcStartupModes("localhost",new URLSearchParams(),true);
const npcEnabled:boolean=modes.npcEnabled;
// @ts-expect-error preview is a boolean
resolveNpcStartupModes("localhost",new URLSearchParams(),"yes");
declare const gateOptions: WorldRenderGateOptions<{x:number},unknown>;
createWorldRenderGate(gateOptions);
// @ts-expect-error character guard returns boolean
createWorldRenderGate({...gateOptions,isRequiredCharacterUnavailable:()=>"no"});
import {createWorldCommercePanelBindings, type WorldCommercePanelOptions} from "../src/inventory/world-commerce-panel-bindings.js";
declare const commerceOptions: WorldCommercePanelOptions<{visible:boolean;validPosition:boolean;discoveryState:string;gateState:string},Promise<boolean>>;
const commercePanelBindings = createWorldCommercePanelBindings(commerceOptions);
commercePanelBindings.inventoryOpen(null,true);
const commerceInventoryRead: Promise<boolean> = commercePanelBindings.purchase();
commercePanelBindings.acquisitionLocation({poiId:"poi"});
// @ts-expect-error open state must be boolean
commercePanelBindings.wardrobeOpen(null,"true");
// @ts-expect-error POI ID must be text
commercePanelBindings.acquisitionLocation({poiId:12});
// @ts-expect-error ownership lease must have release
createWorldCommercePanelBindings({...commerceOptions,shopInput:{acquire(){}}});

// M14 social/lobby composition positive and negative type probes.
// Add imports to the existing type-contract.ts import section if preferred.
import { createWorldSocialPanelBindings, lobbyMenuTargets, lobbyPlayerSummaryTargets, lobbyPresenceSummaryTargets } from "../src/social/world-social-panels.js";
import type { WorldSocialPanelOptions } from "../src/social/world-social-panels.js";
declare const m14SocialDeps: WorldSocialPanelOptions;
const m14SocialUi = createWorldSocialPanelBindings(m14SocialDeps);
m14SocialUi.playerCard().onOpenChange(true);
m14SocialUi.nearby().getAvailability();
m14SocialUi.guestbook().onOpenProfile({ mine: false, userId: "u", nickname: "hello" });
m14SocialUi.friend().fallbackFocus();
m14SocialUi.accompany().getSelfUserId();
lobbyMenuTargets(m14SocialDeps.document).existingProfileButton;
lobbyPlayerSummaryTargets(m14SocialDeps.document).accountElement;
lobbyPresenceSummaryTargets(m14SocialDeps.document).friendsButton;
// @ts-expect-error focus claims require boolean
m14SocialUi.playerCard().onOpenChange("yes");
// @ts-expect-error guestbook profile must keep userId a string
m14SocialUi.guestbook().onOpenProfile({ mine: false, userId: 123, nickname: "hello" });
// @ts-expect-error nearby inspect uses a session identifier, not a number
m14SocialUi.nearby().onInspect(5);
// @ts-expect-error late dependency must be a getter
createWorldSocialPanelBindings({ ...m14SocialDeps, online: null });
// @ts-expect-error lobby document must supply DOM lookup
lobbyMenuTargets({});
import {createWorldDebugStatus, type WorldDebugStatusReaders, type WorldDebugStatus} from "../src/runtime/world-debug-status.js";
declare const debugReaders: WorldDebugStatusReaders;
const readWorldDebug = createWorldDebugStatus(debugReaders);
const worldDebugSnapshot: WorldDebugStatus = readWorldDebug();
const worldDebugChatOwner: boolean = worldDebugSnapshot.inputFocus.owners.chat;
const worldDebugYaw: number = worldDebugSnapshot.camera.yaw;
void worldDebugChatOwner; void worldDebugYaw;
// @ts-expect-error focus owner status must be boolean
createWorldDebugStatus({...debugReaders, hudMenuInput: {active: "yes"}});
// @ts-expect-error required status reader cannot be omitted
createWorldDebugStatus({...debugReaders, graphics: undefined});
// @ts-expect-error navigation snapshot must contain the existing projected fields
createWorldDebugStatus({...debugReaders, navigation: {getSnapshot: () => ({status: "GO"})}});
// @ts-expect-error no new private navigation field in readback contract
worldDebugSnapshot.navigation?.privateKey;
import { updateWorldContextActions, updateWorldFrameReadbacks, type WorldContextActionDeps, type WorldFrameReadbackDeps } from "../src/runtime/world-frame-readbacks.js";
declare const worldContextDeps: WorldContextActionDeps;
declare const worldReadbackDeps: WorldFrameReadbackDeps;
updateWorldContextActions(worldContextDeps, .05, {x:0,y:2,z:1}, false, false, {id:"campus"});
updateWorldFrameReadbacks(worldReadbackDeps, .05, {x:0,y:2,z:1}, false);
// @ts-expect-error dt is numeric
updateWorldContextActions(worldContextDeps, "0.05", {x:0,y:2,z:1}, false, false, null);
// @ts-expect-error camera takes all 3 coordinates
updateWorldFrameReadbacks(worldReadbackDeps, .05, {x:0,z:1}, false);
// @ts-expect-error camera cannot use context-only dependencies
updateWorldFrameReadbacks(worldContextDeps, .05, {x:0,y:2,z:1}, false);

import {createWorldPhotoBindings, createWorldPhonePresentationBindings, type WorldPhotoBindingsOptions, type WorldPhonePresentationOptions} from "../src/photo/world-photo-bindings.js";
declare const photoOptionsM16: WorldPhotoBindingsOptions<"emote","interaction",{blob:Blob},{epoch:number},{id:string},Promise<{id:string}|null>,readonly string[]>;
const extractedPhotoBindings = createWorldPhotoBindings(photoOptionsM16);
const exactPhotoReadback: Promise<{id:string}|null> = extractedPhotoBindings.onCaptured({blob:new Blob()}, {roomStoryTicket:{epoch:1}});
extractedPhotoBindings.floorHeight(1,2);
// @ts-expect-error coordinate must be numeric
extractedPhotoBindings.floorHeight("1",2);
// @ts-expect-error pass original typed room story ticket
extractedPhotoBindings.onCaptured({blob:new Blob()}, {roomStoryTicket:{epoch:"wrong"}});
// @ts-expect-error persisted must be boolean
extractedPhotoBindings.pageHide({persisted:"true"},{close(){},destroy(){}},{destroy(){}},{destroy(){}});
declare const phoneOptionsM16: WorldPhonePresentationOptions<"interaction",{id:string},{id:string},"day"|"night",number,string>;
const extractedPhoneBindings = createWorldPhonePresentationBindings(phoneOptionsM16);
const phoneCanOpenM16: boolean = extractedPhoneBindings.canOpen();
extractedPhoneBindings.albumViewed({id:"photo"});
// @ts-expect-error photo record ID must be text
extractedPhoneBindings.albumViewed({id:1});

import {loadWorldNpcRuntime, type WorldNpcStartupDeps} from "../src/runtime/world-npc-startup.js";
declare const worldNpcStartupDeps: WorldNpcStartupDeps;
void loadWorldNpcRuntime(worldNpcStartupDeps);
// @ts-expect-error auth getter must return token or null, not a boolean
void loadWorldNpcRuntime({...worldNpcStartupDeps,getAiSession:async()=>true});
// @ts-expect-error flags have bounded three-state outcomes
void loadWorldNpcRuntime({...worldNpcStartupDeps,probeFeatureFlag:async()=>"UNKNOWN"});
// @ts-expect-error NPC sign-in is boolean
void loadWorldNpcRuntime({...worldNpcStartupDeps,npcAiSignedIn:"true"});


// M18 online presentation/lifecycle probes.
import { createOnlinePresentation, bindWorldOnlineEvents, startPopulationLifecycle, bindPopulationPageHide } from "../src/online/world-online-bindings.js";
import type { OnlinePresentationOptions, PopulationLifecycleOptions, PopulationCallbacks } from "../src/online/world-online-bindings.js";
declare const m18Presentation: OnlinePresentationOptions;
const m18Avatar = createOnlinePresentation(m18Presentation).avatarOptions("app", "parent", "camera", "canvas");
m18Avatar.onInspect("session-id");
// @ts-expect-error session identifiers are strings
m18Avatar.onInspect(123);
declare const m18Population: PopulationLifecycleOptions<{ initialPulse: Promise<void> }, { stop(): void }>;
startPopulationLifecycle(m18Population);
bindPopulationPageHide(window, m18Population.getCount);
// @ts-expect-error heartbeat snapshot space must be a fixed population category
const m18BadPopulationSnapshot: PopulationCallbacks = { onRevoked() {}, getSnapshot: () => ({ placeZoneId: null, space: "forbidden" }) };
// @ts-expect-error lifecycle requires late account-independent getter
startPopulationLifecycle({ ...m18Population, online: null });
declare const m18Events: Parameters<typeof bindWorldOnlineEvents<readonly string[]>>[0];
bindWorldOnlineEvents(m18Events, { chatPanel: () => ({ renderFeed(entries: readonly string[]) { return entries.length; } }), follow: { notifyTeleport(id) { return id; } }, accompany: () => null });
// @ts-expect-error feed entries must follow the declared feed type
bindWorldOnlineEvents<readonly string[]>(m18Events, { chatPanel: () => ({ renderFeed(entries: number) { return entries; } }), follow: { notifyTeleport(id) { return id; } }, accompany: () => null });
// @ts-expect-error pagehide count must be read lazily
bindPopulationPageHide(window, { stop() {} });

// Append after adding environment/world-environment-scene.ts to the strict allowlist.
import { bindWorldCampusWeather } from "../src/environment/world-environment-scene.js";
declare const campusWeatherFixture: Parameters<typeof bindWorldCampusWeather>[0];
const environmentSnowProbe: number = bindWorldCampusWeather(campusWeatherFixture).snowWeatherEffects.getAccumulation();
void environmentSnowProbe;
// @ts-expect-error graphics tier must be a string
bindWorldCampusWeather({...campusWeatherFixture, graphics: {tier: 1}});
// @ts-expect-error mount gate is boolean
bindWorldCampusWeather({...campusWeatherFixture, getController: () => ({mounted: "false"})});
// @ts-expect-error optional room state still uses boolean authority
bindWorldCampusWeather({...campusWeatherFixture, getRooms: () => ({insideRoom: 1})});
