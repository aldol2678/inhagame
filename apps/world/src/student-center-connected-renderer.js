import * as pc from 'playcanvas';
import {FacilityMeshBatch} from './facility-mesh-batch.js';
import {EVERY_PART} from './campus-parts.js';
import {surface} from './campus-render-kit.js';
import {STUDENT_FRONT_COLORS as PHOTO_STUDENT_COLORS} from './student-center-palette.js';
import {buildStreetSigns} from './street-sign-renderer.js';
import {fillStudentCenterConnected,studentCenterPlazaSign} from './student-center-connected-geometry.js';
export {fillStudentCenterConnected};
const detailMaterials=new WeakMap();
const materialProfiles=new Map([[PHOTO_STUDENT_COLORS.glass,'glass'],[PHOTO_STUDENT_COLORS.wall,'brick'],[PHOTO_STUDENT_COLORS.trim,'concrete'],[PHOTO_STUDENT_COLORS.stairRed,'paint'],[PHOTO_STUDENT_COLORS.foyerGlass,'glass'],[PHOTO_STUDENT_COLORS.landing,'concrete'],[PHOTO_STUDENT_COLORS.fascia,'concrete'],['#596065','metal'],['#6d5845','wood'],['#b5a487','concrete'],['#c7b596','concrete'],['#f2cb5b','paint']]);
function detailMaterial(source){
 if(!detailMaterials.has(source)){
  const material=source.clone(),top=[PHOTO_STUDENT_COLORS.trim,PHOTO_STUDENT_COLORS.warmWindow].some(c=>source.name.endsWith(c));
  // Preserve #135's depth-only decal offset and current-main optical profile.
  // Never mutate the shared BASE material or introduce the old batch-hook API.
  material.depthBias=top?-2:-1;material.slopeDepthBias=top?-2:-1;
  material.update();detailMaterials.set(source,material);
 }
 return detailMaterials.get(source);
}
export function buildStudentCenterConnected(root,tier='BASE',{parts=EVERY_PART,...options}={}){
 const batch=new FacilityMeshBatch();if(parts.has('bldg_07'))fillStudentCenterConnected(batch,tier,options);
 const group=new pc.Entity(`bldg_07_connected_${tier}`);root.addChild(group);
 batch.finish(group,`student_connected_${tier}`,{castShadows:tier==='BASE'});
 for(const component of group.findComponents('render'))for(const mesh of component.meshInstances){
  const color=mesh.material.name.slice(-7),profile=materialProfiles.get(color);
  const source=profile?surface(color,profile):mesh.material;
  mesh.material=tier==='NEAR'?detailMaterial(source):source;
 }
 if(tier==='BASE'&&options.view!=='cutaway'&&parts.has('student_center_plaza_lettering'))buildStreetSigns(group,[studentCenterPlazaSign(options)],'student_center_plaza_lettering',{textColor:'#3a4748',tracking:56});
 return group;
}
