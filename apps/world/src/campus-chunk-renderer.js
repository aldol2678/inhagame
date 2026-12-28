import * as pc from 'playcanvas';
import { buildCampusFacilities } from './facility-blockout.js';
import { buildCampusLandmarks } from './campus-landmark-candidate-selector.js';
import { buildCampusGrounds, buildCampusLandforms, buildCampusTrees } from './campus-grounds.js';
import { buildGateBlockout, buildGateWalls } from './gate-blockout.js';
import { buildMainGateDetail } from './main-gate-detail.js';
import { buildCentralBlockout } from './central-blockout.js';
import { WORLD_BOUNDS } from './campus-layout.js';
import { buildGateRoadview, buildPondShore } from './roadview-details.js';
import { buildCampusRoads, buildBackStreetDetails } from './campus-road-blockout.js';
import { buildLibraryGardenBase, buildLibraryGardenDetail } from './library-garden-geometry.js';
import { buildCampusTerrain, buildCampusTerrainSides } from './campus-terrain.js';
import { buildStadiumStands } from './stadium-stands-geometry.js';
import { buildLibraryRoute } from './library-route-geometry.js';
import { buildCampusHelicopter } from './mounts/campus-helicopter-render.js';
import { buildPondSurroundingsBase } from './pond-surroundings-geometry.js';
import { isP1AEastQaEnabled } from './pond-east-access-p1a.js';
import { buildP1AEastQaSurface } from './pond-east-access-p1a-render.js';
import { buildMainHallWalkways } from './main-hall-walkway-geometry.js';
import { createCampusContactShading } from './campus-contact-shading.js';
import { BORROWED_PARTS, EVERY_PART } from './campus-parts.js';

import { FacilityMeshBatch } from './facility-mesh-batch.js';
import { fillHallMemorials } from './main-hall-memorials.js';
import { buildStreetSigns } from './street-sign-renderer.js';

function buildHallLawnMemorials(base) {
  const batch=new FacilityMeshBatch();
  fillHallMemorials(batch,'BASE');
  const signs=fillHallMemorials(batch,'DETAIL');
  batch.finish(base,'hall_lawn_memorials');
  buildStreetSigns(base,signs,'hall_lawn_memorial_letters');
}

// The walls of the sunken stadium, which the new look draws itself.
const SPORTS_SIDES='campus_terrain_sports_sides';
const count=root=>1+root.children.reduce((sum,c)=>sum+count(c),0);
// A landmark is one part, so its whole chunk entry is either built or left out.
const landmarksIn=(parts,{buildings})=>buildings.every(id=>parts.has(id));
export class CampusChunkRenderer {
  /** `redrawn`: the new look is on its way, so what it draws itself is not built until complete() asks for it. */
  constructor(app,parent,registry,{redrawn=false,...environmentSignals}={}) {
    this.parent=parent;this.metrics={entitiesCreated:0,entitiesDestroyed:0,nearBuilds:0,detailBuilds:0,baseBuilds:1};
    this.fades=new Map();this.registry=registry;this.handles=new Set();
    const parts=this.parts=redrawn?BORROWED_PARTS:EVERY_PART;
    // Small campus P0: persistent terrain/roads/silhouettes avoid holes and invisible walls.
    const base=new pc.Entity('CampusBase');parent.addChild(base);this.base=base;
    buildCampusTerrain(base,WORLD_BOUNDS);if(!parts.has(SPORTS_SIDES))base.findByName(SPORTS_SIDES).destroy();
    buildCampusGrounds(base);buildCampusLandforms(base);buildCampusRoads(base,parts);buildGateBlockout(base,parts);this.pondWeather=buildCentralBlockout(base,app,environmentSignals);buildPondShore(base);
    buildPondSurroundingsBase(base,parts);buildMainHallWalkways(base);buildHallLawnMemorials(base);
    // QA-only extension from the independent P1A road evidence. Never replace existing pond/seats/Agora.
    if (isP1AEastQaEnabled()) buildP1AEastQaSurface(base);
    if(parts.has('library_garden_base'))buildLibraryGardenBase(base);
    if(parts.has('stadium_stands'))buildStadiumStands(base);
    buildCampusHelicopter(base);
    if(parts.has('library_gate_route'))buildLibraryRoute(base);
    this.#chunksOf(base,parts);
    this.contactShading=createCampusContactShading({app,base,...environmentSignals});
    this.metrics.entitiesCreated+=count(base);
  }
  #chunksOf(base,parts) {
    for(const chunk of this.registry.chunks){
      buildCampusFacilities(base,chunk.facilities,'BASE',parts);
      if(landmarksIn(parts,chunk))buildCampusLandmarks(base,chunk.buildings,'BASE');
    }
  }
  /** Whether the campus stands without the parts that the new look draws itself. */
  get lean() { return this.parts!==EVERY_PART; }
  /** Builds what was left out, everywhere and at once: today's whole campus, for a visit without the new look. */
  complete() {
    if(!this.lean)return;
    const {base,parts:{rest}}=this,before=count(this.parent);
    this.parts=EVERY_PART;
    buildCampusRoads(base,rest);buildGateRoadview(base,rest);buildGateWalls(base,rest);buildMainGateDetail(base,rest);buildPondSurroundingsBase(base,rest);
    buildLibraryGardenBase(base);buildLibraryRoute(base);buildCampusTerrainSides(base,'sports');buildStadiumStands(base);
    this.#chunksOf(base,rest);
    for(const handle of this.handles)for(const [layer,tier] of [[handle.near,'NEAR'],[handle.detail,'DETAIL']])if(layer){
      const root=new pc.Entity(`${layer.name}_REST`);layer.addChild(root);
      const {value,materials}=this.fades.get(layer),added=this.#fill(root,handle,tier,rest);
      for(const material of added){material.alphaDither=value;material.update();}
      materials.push(...added);
    }
    this.metrics.entitiesCreated+=count(this.parent)-before;
  }
  create(chunk) {
    const root=new pc.Entity(chunk.id);this.parent.addChild(root);this.metrics.entitiesCreated++;
    const handle={chunk,root,near:null,detail:null};this.handles.add(handle);
    return handle;
  }
  setViewPolicy(policy) { this.base.enabled=policy.preserveCampus; }
  /** Builds the parts of one layer, and gives back the materials to fade them with. */
  #fill(root,handle,tier,parts) {
    buildCampusFacilities(root,handle.chunk.facilities,tier,parts);
    if(landmarksIn(parts,handle.chunk))buildCampusLandmarks(root,handle.chunk.buildings,tier);
    buildBackStreetDetails(root,handle.chunk.streetscape,tier,parts);
    if(tier==='DETAIL'&&parts.has('library_garden_detail'))buildLibraryGardenDetail(root,handle.chunk.streetscape);
    if(tier==='NEAR'&&parts.has('central_lawn_planting'))buildCampusTrees(root,handle.chunk.trees);
    // Local material copies fade details without touching shared BASE materials.
    // Dither remains in the opaque/depth-writing pass, avoiding glass sort changes.
    const copies=new Map();
    for(const component of root.findComponents('render'))for(const mi of component.meshInstances){
      if(!copies.has(mi.material)){
        const material=mi.material.clone();
        material.opacityDither=pc.DITHER_BAYER8;material.opacityShadowDither=pc.DITHER_BAYER8;
        material.alphaDither=0;material.update();copies.set(mi.material,material);
      }
      mi.material=copies.get(mi.material);
    }
    return [...copies.values()];
  }
  #layer(handle,tier) {
    const root=new pc.Entity(`${handle.chunk.id}_${tier}`);handle.root.addChild(root);
    const materials=this.#fill(root,handle,tier,this.parts);
    // Transparent contact batches are added after opaque fade-material cloning.
    // They share the layer's fade value, not its depth-writing dither shader.
    const contactFade=tier==='NEAR'?this.contactShading.addTrees(root,handle.chunk):null;
    this.fades.set(root,{value:0,target:0,materials,contactFade});
    root.enabled=false;
    root.on('destroy',()=>{this.fades.delete(root);for(const material of materials)material.destroy();});
    this.metrics.entitiesCreated+=count(root);this.metrics[tier==='NEAR'?'nearBuilds':'detailBuilds']++;
    return root;
  }
  setState(handle,state) {
    const near=state==='NEAR'||state==='ACTIVE',detail=state==='ACTIVE';
    // Lazily build each layer once per residency; toggle it on later transitions.
    if(near&&!handle.near)handle.near=this.#layer(handle,'NEAR');
    if(detail&&!handle.detail)handle.detail=this.#layer(handle,'DETAIL');
    for(const [root,visible] of [[handle.near,near],[handle.detail,detail]])if(root){
      this.fades.get(root).target=visible?1:0;
      if(visible)root.enabled=true;
    }
  }
  update(dt) {
    this.contactShading.update();
    for(const [root,fade] of this.fades){
      if(fade.value===fade.target)continue;
      const delta=Math.max(0,dt)/.25;
      fade.value=fade.target>fade.value?Math.min(fade.target,fade.value+delta):Math.max(fade.target,fade.value-delta);
      for(const material of fade.materials){material.alphaDither=fade.value;material.update();}
      fade.contactFade?.(fade.value);
      root.enabled=fade.value>0;
    }
  }
  destroy(handle) { this.metrics.entitiesDestroyed+=count(handle.root);this.handles.delete(handle);handle.root.destroy(); }
  getMetrics() { return {...this.metrics}; }
  getPondWeatherStatus() { return this.pondWeather?.status?.() ?? null; }
}
