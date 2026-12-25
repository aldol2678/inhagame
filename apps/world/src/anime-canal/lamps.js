import * as pc from 'playcanvas';
import { campusLamps } from './campus-map.js';
import { PlantMesh } from './plant-mesh.js';
import { createCulledDraw, instanceRows } from './trees.js';
import { createSight, pickLevels } from './view-cull.js';
import { addChunks } from './shader-common.js';
import { hideFromCamera } from './hide.js';
import { lanternPlace } from './pond-pavilion.js';
import { LAMP_CHUNKS } from './plant-shader.js';

// The pale lamps of the campus: one post, two half circles with spokes like a fan, a
// globe hanging from each outer end, a thin bar for banners. See lamp-places.js for
// where they stand; the night module's lights are left alone.

const HIGH = 4.5;     // so high the lamp is drawn here; each is made as high as it really is

const SPRING = 4.1, ARCH = .385;     // where the half circles begin, and their radius
function lampMesh() {
  const mesh = new PlantMesh();
  const post = (points, segments) => { const from = mesh.part.length / 4; mesh.tube(points, segments); for (let i = from; i < mesh.part.length / 4; i++) { mesh.part[i * 4] = 0; mesh.part[i * 4 + 3] = 0; } };
  post([[0, 0, 0, .15], [0, .06, 0, .15], [0, .10, 0, .085], [0, 1.2, 0, .075], [0, 3.72, 0, .060]], 6);
  post([[0, 3.70, 0, .046], [0, SPRING + .04, 0, .042]], 5);
  for (const side of [-1, 1]) {
    const on = turn => [side * (ARCH + Math.cos(turn) * ARCH), SPRING + Math.sin(turn) * ARCH, 0], middle = [side * ARCH, SPRING, 0];
    ribbon(mesh, Array.from({ length: 9 }, (_, i) => on(Math.PI * (1 - i / 8))), .026);
    ribbon(mesh, [[0, SPRING, 0], [side * ARCH * 2, SPRING, 0]], .018);
    for (const turn of [.25, .5, .75]) ribbon(mesh, [middle, on(Math.PI * turn)], .013);
    globe(mesh, [side * ARCH * 2, SPRING - .25, 0], .185);
    globe(mesh, [side * ARCH * 2, SPRING - .06, 0], .055, 0, 3, 4);
  }
  ribbon(mesh, [[-.42, 3.42, 0], [.42, 3.42, 0]], .015);
  return mesh;
}

/** A thin three-sided bar along points in the x-y plane. */
function ribbon(mesh, points, r) {
  const rows = points.map(([x, y, z], i) => {
    const p = points[Math.max(0, i - 1)], q = points[Math.min(points.length - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    return [0, 2.094, 4.189].map(turn => { const c = Math.cos(turn), s = Math.sin(turn); return [-dy / l * c, dx / l * c, s]; })
      .map(n => mesh.vertex([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, [0, 0, 0, 0], [0, 1, .5, 0]));
  });
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < 3; k++) {
    const a = rows[i - 1][k], b = rows[i - 1][(k + 1) % 3], c = rows[i][(k + 1) % 3], d = rows[i][k];
    mesh.indices.push(a, b, c, a, c, d);
  }
}

function globe(mesh, [x, y, z], r, part = 1, rings = 5, segments = 7) {
  const rows = Array.from({ length: rings + 1 }, (_, i) => Array.from({ length: segments }, (_, k) => {
    const p = Math.PI * i / rings, a = k / segments * Math.PI * 2, n = [Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a)];
    return mesh.vertex([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, [0, 0, 0, 0], [part, 1, .5, 0]);
  }));
  for (let i = 0; i < rings; i++) for (let k = 0; k < segments; k++) {
    const a = rows[i][k], b = rows[i][(k + 1) % segments], c = rows[i + 1][(k + 1) % segments], d = rows[i + 1][k];
    if (i > 0) mesh.indices.push(a, b, c);
    if (i < rings - 1) mesh.indices.push(a, c, d);
  }
}

export function createAnimeLamps({ app, groundAt = () => 0 }) {
  const device = app.graphicsDevice, lamps = campusLamps(), root = new pc.Entity('AnimeCanalLamps');
  const material = new pc.StandardMaterial();
  material.name = 'anime-canal-lamp';
  material.specular.set(0, 0, 0); material.gloss = 0; material.cull = pc.CULLFACE_NONE;
  material.setAttribute('aAcCard', pc.SEMANTIC_ATTR8);
  material.setAttribute('aAcPart', pc.SEMANTIC_ATTR9);
  [11, 12, 14, 15].forEach((slot, i) => material.setAttribute(`instance_line${i + 1}`, pc[`SEMANTIC_ATTR${slot}`]));
  addChunks(material, LAMP_CHUNKS);
  material.update();
  const mesh = lampMesh().build(device);
  const items = lamps.map(lamp => {
    const pole = lamp.center ?? lamp.head;
    // Arches run along the road, so both globes hang over the kerb line.
    return { x: pole.x, y: 0, z: pole.z, yaw: Math.atan2(lamp.head.z - pole.z, lamp.head.x - pole.x) + Math.PI / 2, scale: lamp.head.y / HIGH, extra: [0, 0, 0, groundAt(pole.x, pole.z)] };
  });
  const spheres = items.map(({ x, z, scale }) => ({ x, y: HIGH / 2 * scale, z: -z, radius: 2.5 * scale }));
  root.enabled = false;
  app.root.addChild(root);
  const draw = createCulledDraw({ device, root, name: 'anime_canal_lamps', mesh, material, rows: instanceRows(items), castShadows: true });
  const sight = createSight(), hidden = new Map(), moved = new Map();
  return {
    count: lamps.length,
    follow(view) {
      const wide = sight.look(view);
      if (wide) draw.show(pickLevels(spheres, wide)[0]);
    },
    setActive(active) {
      root.enabled = active;
      if (active) for (const lamp of lamps) for (const part of ['prop', 'bulb']) {
        app.root.findByName(`night_${lamp.id}_${part}`)?.forEach(node => {
          if (!node.render || hidden.has(node)) return;
          hidden.set(node, hideFromCamera(node.render));
        });
      } else {
        for (const [node, layers] of hidden) if (node.render) node.render.layers = layers;
        hidden.clear();
      }
      // The lights under the roof of the pavilion hang in its lantern.
      for (const [node, place] of moved) node.setLocalPosition(place);
      moved.clear();
      if (active) for (let k = 0; k < 8; k++) {
        const node = app.root.findByName(`inkyung_gazebo_fixture_${k}`), { x, y, z } = lanternPlace(k);
        if (!node) continue;
        moved.set(node, node.getLocalPosition().clone());
        node.setLocalPosition(x, y, z);
      }
    },
    destroy() { this.setActive(false); draw.destroy(); root.destroy(); mesh.destroy(); material.destroy(); }
  };
}
