import * as pc from 'playcanvas';
import { addChunks } from './shader-common.js';
import { beyond, LAND, landHeight, townPlan } from './town-plan.js';
import { HOUSE_CHUNKS, LAND_CHUNKS } from './town-shader.js';
import { createCulledDraw, instanceRows } from './trees.js';
import { createSight, pickLevels } from './view-cull.js';

const STEP = 16, UNDER = -.04;        // spacing of the land's points, and how far its edge lies below the campus

/** The land right outside the terrain, down to one level. The picture raises it by the edge of the campus, so that is taken off here. */
function landMesh(device, heightAt) {
  const { minX, maxX, minZ, maxZ, reach } = LAND, positions = [], normals = [], indices = [], known = new Map();
  const lines = (from, to) => Array.from({ length: (to - from) / STEP + 1 }, (_, i) => from + i * STEP), xs = lines(minX - reach, maxX + reach), zs = lines(minZ - reach, maxZ + reach);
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

/** The neighbourhood: land beyond the terrain and low houses on it. Nothing of it can be reached or touched. */
export function createAnimeTown({ app, groundAt = null, plan = townPlan() }) {
  const device = app.graphicsDevice, root = new pc.Entity('AnimeTown'), heightAt = groundAt ?? (() => LAND.level);
  root.enabled = false;
  app.root.addChild(root);
  const land = new pc.StandardMaterial(), wall = new pc.StandardMaterial();
  for (const [material, name, chunks] of [[land, 'anime-town-land', LAND_CHUNKS], [wall, 'anime-town-houses', HOUSE_CHUNKS]]) {
    material.name = name;
    material.specular.set(0, 0, 0); material.gloss = 0;
    addChunks(material, chunks);
  }
  [11, 12, 14, 15].forEach((slot, i) => wall.setAttribute(`instance_line${i + 1}`, pc[`SEMANTIC_ATTR${slot}`]));
  land.update(); wall.update();
  const ground = landMesh(device, heightAt), part = new pc.MeshInstance(ground, land), entity = new pc.Entity('anime_town_land');
  part.cull = false;                                   // it lies all around the camera
  entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: false, meshInstances: [part] });
  root.addChild(entity);
  const draws = [false, true].map(gable => {
    const houses = plan.houses.filter(house => house.gable === gable), mesh = houseMesh(device, gable);
    // instanceRows() scales evenly; a house has a width, a depth and a height of its own.
    const rows = instanceRows(houses.map(({ x, z, yaw, wall: paint, roof, seed }) => ({ x, y: 0, z, yaw, extra: [code(paint), code(roof), seed, landHeight(x, z, heightAt)] })));
    houses.forEach(({ wide, deep, high }, i) => [wide, high, deep].forEach((size, line) => { for (let k = 0; k < 3; k++) rows[i * 16 + line * 4 + k] *= size; }));
    const spheres = houses.map(({ x, z, wide, deep, high }) => ({ x, y: high / 2, z: -z, radius: Math.hypot(wide, deep, high) / 2 + 3 }));
    return { mesh, spheres, draw: createCulledDraw({ device, root, name: `anime_town_${gable ? 'gables' : 'flats'}`, mesh, material: wall, rows }) };
  });
  const sight = createSight();
  let least = 0;
  return {
    status: () => ({ houses: plan.houses.length }),
    setPolicy({ lite }) { const next = lite ? 1 / 60 : 1 / 120; if (next !== least) { least = next; sight.forget(); } },
    follow(view) {
      const wide = sight.look(view);
      if (wide) for (const { draw, spheres } of draws) draw.show(pickLevels(spheres, wide, [], least)[0]);
    },
    setActive(active) { root.enabled = active; if (active) sight.forget(); },
    destroy() {
      for (const { draw, mesh } of draws) { draw.destroy(); mesh.destroy(); }
      root.destroy(); ground.destroy(); land.destroy(); wall.destroy();
    }
  };
}
