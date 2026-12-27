import * as pc from 'playcanvas';
import { FAR_CHUNKS, FAR_TOP } from './far-shader.js';
import { FAR_AROUND, FAR_RINGS, farHeight, farPoint, farTowers } from './far-town.js';
import { addChunks } from './shader-common.js';
import { finish } from './steps.js';
import { TOWN_MAP, townMapSteps } from './town-map.js';
import { beyond, LAND, landHeight, townPlan } from './town-plan.js';
import { HOUSE_CHUNKS, LAND_CHUNKS } from './town-shader.js';
import { createCulledDraw, instanceRows } from './trees.js';
import { createSight, pickLevels } from './view-cull.js';

const UNDER = -.04;                                  // how far the edge of the land lies below the campus
const NEAR = 8, OUT = [8, 16, 32, 48, 64, 80, 96, 112, 128];   // spacing of its points along the campus, and their distances from it

/** The land right outside the terrain, as far as it is mapped. The picture raises it by the edge of the campus, so that is taken off here. */
function landMesh(device, heightAt) {
  const { minX, maxX, minZ, maxZ } = LAND, positions = [], normals = [], indices = [], known = new Map();
  const lines = (from, to) => [...OUT.map(d => from - d).reverse(), ...Array.from({ length: (to - from) / NEAR + 1 }, (_, i) => from + i * NEAR), ...OUT.map(d => to + d)], xs = lines(minX, maxX), zs = lines(minZ, maxZ);
  const point = (x, z) => {
    const key = `${x},${z}`;
    if (!known.has(key)) {
      known.set(key, positions.length / 3);
      // The mesh reaches a little under the campus, so no gap can open.
      const inX = Math.min(maxX - 2, Math.max(minX + 2, x)), inZ = Math.min(maxZ - 2, Math.max(minZ + 2, z)), edge = beyond(x, z) === 0;
      positions.push(edge ? inX : x, UNDER + landHeight(x, z, heightAt) - heightAt(x, z), -(edge ? inZ : z));
      normals.push(0, 1, 0);
    }
    return known.get(key);
  };
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) {
    const x = (xs[i - 1] + xs[i]) / 2, z = (zs[j - 1] + zs[j]) / 2;
    if (!beyond(x, z)) continue;
    const [a, b, c, d] = [point(xs[i - 1], zs[j - 1]), point(xs[i], zs[j - 1]), point(xs[i], zs[j]), point(xs[i - 1], zs[j])];
    indices.push(a, b, c, a, c, d);
  }
  return pc.createMesh(device, positions, { normals, indices });
}

/**
 * The land beyond that in one mesh, heights in the points and how far they lie above
 * the ground beside them: a town is as high as its small houses, woods and the sea are
 * level with the ground. Towards the campus a wall closes the town.
 */
function farMesh(device) {
  const positions = [], over = [], indices = [], many = FAR_RINGS * FAR_AROUND;
  const point = (j, k, high) => { const { x, y, z, kind } = farPoint(j, k); positions.push(x, y, -z); over.push(high ?? (kind ? 0 : FAR_TOP), kind); };
  const strip = (inner, outer) => { for (let k = 0; k < FAR_AROUND; k++) { const [a, b] = [k, (k + 1) % FAR_AROUND]; indices.push(inner + a, inner + b, outer + b, inner + a, outer + b, outer + a); } };
  for (let j = 0; j < FAR_RINGS; j++) for (let k = 0; k < FAR_AROUND; k++) point(j, k);
  for (let j = 1; j < FAR_RINGS; j++) strip((j - 1) * FAR_AROUND, j * FAR_AROUND);
  const normals = pc.calculateNormals(positions, indices);
  for (let k = 0; k < FAR_AROUND; k++) { point(0, k, -2); normals.push(0, 1, 0); }
  strip(many, 0);
  const mesh = new pc.Mesh(device);
  mesh.setPositions(positions); mesh.setNormals(normals); mesh.setVertexStream(pc.SEMANTIC_ATTR11, over, 2); mesh.setIndices(indices);
  mesh.update();
  return mesh;
}

/** The haze of the scene lets nothing through beyond 1200 units on a clear day. Over the town it thins out from 400 on, for one sees tall houses many kilometres away. */
const HAZE = {
  [pc.SHADERLANGUAGE_GLSL]: ['fogFactor = (fog_end - depth) / (fog_end - fog_start);', 'float acNear = min(depth, 400.0); fogFactor = (fog_end - acNear) / (fog_end - fog_start) * exp((acNear - depth) / (fog_end - fog_start) * .45);'],
  [pc.SHADERLANGUAGE_WGSL]: ['return evaluateFogFactorLinear(depth, uniform.fog_start, uniform.fog_end);', 'let acNear = min(depth, 400.0); return evaluateFogFactorLinear(acNear, uniform.fog_start, uniform.fog_end) * exp((acNear - depth) / (uniform.fog_end - uniform.fog_start) * .45);']
};
function thinHaze(device, material) {
  for (const [language, [line, ours]] of Object.entries(HAZE)) material.getShaderChunks(language).add({ fogPS: pc.ShaderChunks.get(device, language).get('fogPS').replace(line, ours) });
}

/** A house one unit wide, deep and high, without its floor: flat with a stair head, or with a ridge along x. */
function houseMesh(device, gable) {
  const positions = [], normals = [], indices = [];
  const face = (normal, ...corners) => {
    const at = positions.length / 3;
    for (const corner of corners) { positions.push(...corner); normals.push(...normal); }
    for (let k = 2; k < corners.length; k++) indices.push(at, at + k - 1, at + k);
  };
  const walls = (x0, x1, z0, z1, y0, y1) => {
    face([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    face([0, 0, -1], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    face([1, 0, 0], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    face([-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  };
  const top = (x0, x1, z0, z1, y) => face([0, 1, 0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
  if (gable) {
    const eave = .66, over = .56;
    walls(-.5, .5, -.5, .5, 0, eave);
    face([1, 0, 0], [.5, eave, .5], [.5, eave, -.5], [.5, 1, 0]);
    face([-1, 0, 0], [-.5, eave, -.5], [-.5, eave, .5], [-.5, 1, 0]);
    face([0, .8, .6], [-over, eave - .04, over], [over, eave - .04, over], [over, 1, 0], [-over, 1, 0]);
    face([0, .8, -.6], [over, eave - .04, -over], [-over, eave - .04, -over], [-over, 1, 0], [over, 1, 0]);
  } else {
    walls(-.5, .5, -.5, .5, 0, 1);
    top(-.5, .5, -.5, .5, 1);
    walls(-.36, -.06, -.30, .06, 1, 1.13);
    top(-.36, -.06, -.30, .06, 1.13);
  }
  return pc.createMesh(device, positions, { normals, indices });
}

const code = hex => parseInt(hex.slice(1), 16);

/** The neighbourhood: land beyond the terrain and the houses on it. Nothing of it can be reached or touched. */
export function* animeTownSteps({ app, groundAt = null, plan = townPlan() }) {
  const picture = yield* townMapSteps(), device = app.graphicsDevice, root = new pc.Entity('AnimeTown'), heightAt = groundAt ?? (() => LAND.level);
  root.enabled = false;
  app.root.addChild(root);
  const land = new pc.StandardMaterial(), wall = new pc.StandardMaterial(), far = new pc.StandardMaterial();
  for (const [material, name, chunks] of [[land, 'anime-town-land', LAND_CHUNKS], [wall, 'anime-town-houses', HOUSE_CHUNKS], [far, 'anime-town-far', FAR_CHUNKS]]) {
    material.name = name;
    material.specular.set(0, 0, 0); material.gloss = 0;
    addChunks(material, chunks);
    thinHaze(device, material);
  }
  [11, 12, 14, 15].forEach((slot, i) => wall.setAttribute(`instance_line${i + 1}`, pc[`SEMANTIC_ATTR${slot}`]));
  const map = new pc.Texture(device, {
    name: 'anime-town-map', width: TOWN_MAP.columns, height: TOWN_MAP.rows, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [picture]
  });
  land.setParameter('uAcTown', map);
  far.setAttribute('aAcOver', pc.SEMANTIC_ATTR11);
  for (const material of [land, wall, far]) material.update();
  const grounds = [[landMesh(device, heightAt), land, 'anime_town_land', 127], [farMesh(device), far, 'anime_town_far', 1]].map(([mesh, material, name, bucket]) => {
    const part = new pc.MeshInstance(mesh, material), entity = new pc.Entity(name);
    part.cull = false;                                 // it lies all around the camera
    part.drawBucket = bucket;                          // the far land comes last: most of it is hidden
    entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: false, meshInstances: [part] });
    root.addChild(entity);
    return mesh;
  });
  const all = [...plan.houses, ...farTowers()], levelOf = ({ x, z }) => farHeight(x, z, heightAt);
  const draws = [false, true].map(gable => {
    const houses = all.filter(house => house.gable === gable), mesh = houseMesh(device, gable);
    // instanceRows() scales evenly; a house has a width, a depth and a height of its own.
    const rows = instanceRows(houses.map(({ x, z, yaw, wall: paint, roof, front, seed }) => ({ x, y: 0, z, yaw, extra: [code(paint), code(roof), front + Math.floor(seed * 62 + 1) / 64, levelOf({ x, z })] })));
    houses.forEach(({ wide, deep, high }, i) => [wide, high, deep].forEach((size, line) => { for (let k = 0; k < 3; k++) rows[i * 16 + line * 4 + k] *= size; }));
    const spheres = houses.map(({ x, z, wide, deep, high }) => ({ x, y: high / 2 + levelOf({ x, z }) - heightAt(x, z), z: -z, radius: Math.hypot(wide, deep, high) / 2 + 3 }));
    return { mesh, spheres, draw: createCulledDraw({ device, root, name: `anime_town_${gable ? 'gables' : 'flats'}`, mesh, material: wall, rows }) };
  });
  const sight = createSight();
  let least = 0;
  return {
    status: () => ({ houses: all.length }),
    setPolicy({ lite }) {
      const next = lite ? 1 / 60 : 1 / 120;
      if (next === least) return;
      least = next; sight.forget();
      far.setDefine('AC_LITE', lite); far.update();
    },
    follow(view) {
      const wide = sight.look(view);
      if (wide) for (const { draw, spheres } of draws) draw.show(pickLevels(spheres, wide, [], least)[0]);
    },
    setActive(active) { root.enabled = active; if (active) sight.forget(); },
    destroy() {
      for (const { draw, mesh } of draws) { draw.destroy(); mesh.destroy(); }
      root.destroy(); map.destroy();
      for (const thing of [...grounds, land, wall, far]) thing.destroy();
    }
  };
}
/** The same in one go. */
export const createAnimeTown = world => finish(animeTownSteps(world));
