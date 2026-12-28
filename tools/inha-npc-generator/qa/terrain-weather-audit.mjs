/** Source-derived audit only. Does not enable any NPC weather behavior. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = new URL('../../../apps/world/', import.meta.url);
const appPath = fileURLToPath(root);

export function pointOnBridge({ x, z }, drawnFeet, backOf, BRIDGE, radius = .24) {
  if (![x,z,drawnFeet].every(Number.isFinite)) return 'UNKNOWN';
  const [u,b] = backOf(x,z);
  if (u >= BRIDGE.sides[0] + radius && u <= BRIDGE.sides[1] - radius &&
      b >= BRIDGE.house + radius && b <= BRIDGE.pier - radius) {
    // Player feet must not influence this decision. A roof must clear the body.
    if (drawnFeet + .875 <= BRIDGE.under) return 'SHELTERED_SOURCE_BRIDGE';
    if (drawnFeet >= BRIDGE.deck) return 'UNKNOWN_DECK_EXPOSURE';
  }
  // A center point on/near the edge is deliberately not considered sheltered.
  return 'UNKNOWN';
}

export function sampleSegment(previous, current) {
  if (!previous || current.ms <= previous.ms || !previous.moving || !current.moving ||
      previous.scheduleIndex !== current.scheduleIndex) return null;
  const horizontal = Math.hypot(current.x - previous.x, current.z - previous.z);
  const vertical = current.drawnFeet - previous.drawnFeet;
  if (!Number.isFinite(horizontal) || !Number.isFinite(vertical) || horizontal < .001) return null;
  return { horizontal, vertical, grade: Math.abs(vertical) / horizontal,
    distance3d: Math.hypot(horizontal, vertical) };
}

const sources = ['src', 'npc-factory', 'tests/helpers'];
// Loading and entrance cinematics do not participate in this audit.
const excluded = ['src/lobby/', 'src/cinematic/'];
function allFiles(dir, base) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name), relative = join(base, entry.name);
    return entry.isDirectory() ? allFiles(path, relative) : entry.isFile() ? [relative] : [];
  });
}
function fingerprint() {
  const hash = createHash('sha256');
  for (const name of sources.flatMap(dir => allFiles(join(appPath, dir), dir)).filter(name => !excluded.some(prefix => name.startsWith(prefix))).sort()) {
    hash.update(name + '\0'); hash.update(createHash('sha256').update(readFileSync(join(appPath,name))).digest());
  }
  return hash.digest('hex');
}

export async function audit({ stepMs = 5000 } = {}) {
  if (!Number.isInteger(stepMs) || stepMs < 100 || stepMs > 5000) throw Error('stepMs must be 100..5000');
  const { nullApp } = await import(new URL('tests/helpers/anime-canal-app.mjs',root));
  const { app } = await nullApp();
  const [{ DAY_MS, peopleOfTheCampus }, { createSolids }, { loadLiftField }, { LIFT_GRID }, { backAt, backOf, BRIDGE }, { peopleGroundHeight, roadviewGroundHeight }, { WALK_SHAPE }] = await Promise.all([
    'tests/helpers/people-day.mjs','src/anime-canal/solids.js','src/anime-canal/lift.js',
    'src/anime-canal/lift-shader.js','src/anime-canal/hall-back.js','src/roadview-layout.js','src/player-dimensions.js'
  ].map(name => import(new URL(name,root))));
  const player = { x:40,z:-118,y:WALK_SHAPE.footOffset };
  const solids = createSolids({ getPlayerPosition:()=>player });
  const people = await peopleOfTheCampus(), field = loadLiftField(), rows = [];
  const {loadNpcPopulation}=await import(new URL('npc-factory/npc-population-loader.mjs',root));
  const {batch}=await loadNpcPopulation({fetcher:async url=>{
    const bytes=readFileSync(new URL(url.replace(/^\//,''),root));
    return {ok:true,status:200,json:async()=>JSON.parse(bytes),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)};
  }});
  const populationIds=batch.npcs.map(npc=>npc.npc_id);
  const missingIds=populationIds.filter(id=>!people.ids.includes(id));
  const bump = (o,k) => { o[k] = (o[k]??0)+1; };
  const inGrid = (x,z) => x>=LIFT_GRID.minX && z>=LIFT_GRID.minZ &&
    x<=LIFT_GRID.minX+LIFT_GRID.columns-1 && z<=LIFT_GRID.minZ+LIFT_GRID.rows-1;
  try {
    solids.setActive(true);
    // A known bridge witness is checked on both sides of the player's height state.
    const bridge = backAt(-1.2,(BRIDGE.house+BRIDGE.pier)/2);
    const ground = peopleGroundHeight(bridge.x,bridge.z), lift = field.heightAt(bridge.x,bridge.z);
    Object.assign(player,{...bridge,y:WALK_SHAPE.footOffset+BRIDGE.deck-lift});
    const bridgeProbe = { npcFeetBefore:ground, npcFeetAfter:peopleGroundHeight(bridge.x,bridge.z),
      playerGround:roadviewGroundHeight(bridge.x,bridge.z),
      exposure:pointOnBridge(bridge,ground+lift,backOf,BRIDGE) };
    Object.assign(player,{x:40,z:-118,y:WALK_SHAPE.footOffset});
    for (const id of people.ids) {
      let previous = null;
      const row = { id, sampled:0, visible:0, hidden:0, transfer:0, unknownHeight:0,
        activities:Object.create(null), exposure:Object.create(null), motion:{pairs:0, gradeOver50Percent:0, maxGrade:0,maxVerticalWU:0,horizontalWU:0,distance3dWU:0,witness:null}};
      for(let ms=0;ms<DAY_MS;ms+=stepMs){
        row.sampled++;
        const state=people.at(id,ms);
        if(state.transfer){ row.transfer++; previous=null; continue; }
        if(!state.visible){row.hidden++;previous=null;continue;}
        row.visible++;
        bump(row.activities,state.activity??(state.moving?'MOVING':'NONE'));
        const {x,z}=state.position;
        if(!inGrid(x,z)||![x,z].every(Number.isFinite)){row.unknownHeight++;bump(row.exposure,'UNKNOWN');previous=null;continue;}
        // The lift changes rendered height; the camera-relative offset cancels in differences.
        const drawnFeet=peopleGroundHeight(x,z)+field.heightAt(x,z);
        if(!Number.isFinite(drawnFeet)){row.unknownHeight++;bump(row.exposure,'UNKNOWN');previous=null;continue;}
        bump(row.exposure,pointOnBridge({x,z},drawnFeet,backOf,BRIDGE));
        const sample={ms,x,z,drawnFeet,moving:state.moving,scheduleIndex:state.scheduleIndex};
        const segment=sampleSegment(previous,sample);
        if(segment){
          const m=row.motion;
          m.pairs++; if(segment.grade>.5) m.gradeOver50Percent++; m.horizontalWU+=segment.horizontal; m.distance3dWU+=segment.distance3d;
          m.maxVerticalWU=Math.max(m.maxVerticalWU,Math.abs(segment.vertical));
          if(segment.grade>m.maxGrade){m.maxGrade=segment.grade;m.witness={from:previous,to:sample};}
        }
        previous=sample;
      }
      rows.push(row);
    }
    return { schema:'inha-npc-source-terrain-weather-v1', scope:'OFFLINE_SOURCE_DERIVED_ONLY',
      runtimeVerified:false, releaseReady:false, weatherExposureComplete:false,
      sourceSha256:fingerprint(), sourceRoots:sources, sourceExclusions:excluded, stepMs, dayMs:DAY_MS,
      expectedPopulation:48, loadedPopulation:populationIds.length, scheduledActors:people.ids.length,
      missingFromScheduleAudit:missingIds.length, missingIds, bridgeProbe, rows };
  } finally { solids.destroy(); app.destroy(); }
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const stepMs=process.argv[2]===undefined?5000:Number(process.argv[2]);
  console.log(JSON.stringify(await audit({stepMs}),null,2));
}
