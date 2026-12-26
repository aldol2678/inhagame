import * as pc from "playcanvas";

// One material for every mount: the paint is in the corners of the mesh. Panes one sees through have a second.
// Not named campus-material-…: the anime look repaints those as walls, which have no colour in their corners.
let paint = null;
let glass = null;
function vehicleGlass() {
  if (glass) return glass;
  glass = new pc.StandardMaterial();
  glass.name = "vehicle-glass";
  glass.diffuse = new pc.Color(0.8, 0.92, 0.96);
  glass.specular = new pc.Color(0.5, 0.55, 0.6);
  glass.gloss = 0.8;
  glass.opacity = 0.22;
  glass.blendType = pc.BLEND_NORMAL;
  glass.depthWrite = false;
  glass.cull = pc.CULLFACE_NONE;
  glass.update();
  return glass;
}
function vehiclePaint() {
  if (paint) return paint;
  paint = new pc.StandardMaterial();
  paint.name = "vehicle-paint";
  paint.diffuse = new pc.Color(1, 1, 1);
  paint.diffuseVertexColor = true;
  paint.vertexColorGamma = true;
  paint.specular = new pc.Color(0.2, 0.21, 0.22);
  paint.gloss = 0.42;
  paint.update();
  return paint;
}

// Every player carries the mounts along, seen or not, so equal vehicles share one mesh.
const meshes = new Map();
let meshDevice = null;
function vehicleMesh(name, build) {
  const device = pc.Application.getApplication().graphicsDevice;
  if (device !== meshDevice) { meshes.clear(); meshDevice = device; }
  if (meshes.has(name)) return meshes.get(name);
  const shape = build(), mesh = new pc.Mesh(device);
  mesh.setPositions(shape.positions);
  mesh.setNormals(shape.normals);
  mesh.setColors32(shape.colors);
  mesh.setIndices(shape.indices);
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  mesh.incRefCount(); // held here, so it outlives a player who leaves
  meshes.set(name, mesh);
  return mesh;
}

/** Hangs the shape that `build` makes under `parent` as one entity with one draw. */
export function addVehicleMesh(parent, name, build, { glass: pane = false } = {}) {
  const entity = new pc.Entity(name);
  const instance = new pc.MeshInstance(vehicleMesh(name, build), pane ? vehicleGlass() : vehiclePaint());
  entity.addComponent("render", { type: "asset", castShadows: !pane, meshInstances: [instance] });
  parent.addChild(entity);
  return entity;
}
