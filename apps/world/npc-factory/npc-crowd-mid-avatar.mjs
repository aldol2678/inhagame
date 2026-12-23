import * as pc from 'playcanvas';
import { crowdMidPart } from './campus-crowd-spike.mjs';

let shapes, bodyMaterial, shadowMaterial, shadowMesh;

function produceShapes() {
  const sides = 8;
  return {
    box: new pc.BoxGeometry(),
    sphere: new pc.SphereGeometry({radius:.5, latitudeBands:4, longitudeBands:sides}),
    capsule: new pc.CapsuleGeometry({radius:.5,height:2,heightSegments:1,sides}),
    cylinder: new pc.CylinderGeometry({radius:.5, height:1, capSegments:sides, heightSegments:1})
  };
}

function mergeParts(device, components) {
  shapes ??= produceShapes();
  const positions=[], normals=[], colors=[], indices=[];
  const local=new pc.Vec3(), world=new pc.Vec3();
  for (const component of components) {
    const entity=component.entity;
    const geo=shapes[component.type] ?? shapes.box;
    const p=entity.getLocalPosition(), s=entity.getLocalScale(), r=entity.getLocalRotation();
    const {r:red,g:green,b:blue}=component.material.diffuse;
    const offset=positions.length/3;
    for (let i=0; i<geo.positions.length; i+=3) {
      local.set(geo.positions[i]*s.x,geo.positions[i+1]*s.y,geo.positions[i+2]*s.z);
      r.transformVector(local,world);
      positions.push(world.x+p.x,world.y+p.y,world.z+p.z);
      local.set(geo.normals[i]/s.x,geo.normals[i+1]/s.y,geo.normals[i+2]/s.z).normalize();
      r.transformVector(local,world);
      normals.push(world.x,world.y,world.z);
      colors.push(red,green,blue,1);
    }
    for (const index of geo.indices) indices.push(index+offset);
  }
  const mesh=new pc.Mesh(device);
  mesh.setPositions(positions);
  mesh.setNormals(normals);
  mesh.setColors(colors);
  mesh.setIndices(indices);
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  return mesh;
}

function renderPart(name,parent,mesh,material,receiveShadows) {
  const entity=new pc.Entity(name);
  entity.addComponent('render',{type:'asset',castShadows:false,receiveShadows,
    meshInstances:[new pc.MeshInstance(mesh,material)]});
  parent.addChild(entity);
  entity.enabled=false;
  return entity;
}

function contactDisc(device) {
  const pos=[0,0,0], normals=[0,1,0], colors=[0,0,0,1], indices=[];
  const sides=12;
  for(let i=0;i<sides;i++) {
    const a=i*2*Math.PI/sides;
    pos.push(Math.cos(a)*.43,0,Math.sin(a)*.29);
    normals.push(0,1,0); colors.push(0,0,0,0);
    indices.push(0,1+(i+1)%sides,i+1);
  }
  const mesh=new pc.Mesh(device);
  mesh.setPositions(pos);mesh.setNormals(normals);mesh.setColors(colors);mesh.setIndices(indices);
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  return mesh;
}

// Reuse the existing body scale, local transforms, pivots and palette. Five body
// batches share a vertex-colour material; the sixth mesh is a cheap contact shadow.
export function buildCrowdMidAvatar(device, visual, primitives) {
  if(!bodyMaterial) {
    bodyMaterial=new pc.StandardMaterial();
    bodyMaterial.diffuseVertexColor=true;
    bodyMaterial.vertexColorGamma=true;
    bodyMaterial.update();
    shadowMaterial=new pc.StandardMaterial();
    shadowMaterial.diffuse=new pc.Color(0,0,0);
    shadowMaterial.useLighting=false;
    shadowMaterial.opacity=.35;
    shadowMaterial.opacityVertexColor=true;
    shadowMaterial.opacityVertexColorChannel='a';
    shadowMaterial.blendType=pc.BLEND_NORMAL;
    shadowMaterial.depthWrite=false;
    shadowMaterial.update();
    shadowMesh=contactDisc(device);
  }
  const groups=new Map();
  for (const component of primitives) {
    const entity=component.entity;
    if (!crowdMidPart(entity.name)) continue;
    const group=groups.get(entity.parent) ?? [];
    group.push(component);
    groups.set(entity.parent,group);
  }
  const parts=[];
  for (const [parent,components] of groups) {
    const mesh=mergeParts(device,components);
    const entity=renderPart('NPC_MID_BODY',parent,mesh,bodyMaterial,true);
    entity.once('destroy',()=>mesh.destroy());
    parts.push(entity);
  }
  const shadow=renderPart('NPC_MID_CONTACT',visual.avatar,shadowMesh,shadowMaterial,false);
  shadow.setLocalPosition(0,.02,0);
  parts.push(shadow);
  return {
    shadow,
    draws:parts.length,
    shadowCasters:parts.filter(e=>e.render.castShadows).length,
    triangles:parts.reduce((sum,e)=>sum+e.render.meshInstances[0].mesh.primitive[0].count/3,0),
    setEnabled(enabled){for(const e of parts)e.enabled=enabled;}
  };
}
