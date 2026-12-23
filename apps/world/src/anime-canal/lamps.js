import * as pc from 'playcanvas';
import { campusLamps } from './campus-map.js';
import { PlantMesh } from './plant-mesh.js';
import { createCulledDraw, instanceRows } from './trees.js';
import { createSight, pickLevels } from './view-cull.js';
import { addChunks } from './shader-common.js';
import { hideFromCamera } from './hide.js';
import { LAMP_CHUNKS } from './plant-shader.js';

// The cream lamps of the campus paths: one post, two arches, two hanging globes.
// They stand on today's lamp posts and leave the night module's lights alone.

function lampMesh() {
  const mesh = new PlantMesh();
  const post = (points, segments) => { const from = mesh.part.length / 4; mesh.tube(points, segments); for (let i = from; i < mesh.part.length / 4; i++) { mesh.part[i * 4] = 0; mesh.part[i * 4 + 3] = 0; } };
  post([[0, 0, 0, .13], [0, .22, 0, .12], [0, .30, 0, .065], [0, 1.2, 0, .052], [0, 4.25, 0, .040]], 6);
  post([[0, 4.2, 0, .075], [0, 4.32, 0, .075], [0, 4.5, 0, .012]], 5);
  for (const side of [-1, 1]) {
    const arc = Array.from({ length: 7 }, (_, i) => { const t = i / 6, a = Math.PI * (1 - t * 1.05); return [side * (.31 + Math.cos(a) * .31), 4.12 + Math.sin(a) * .44, 0]; });
    ribbon(mesh, arc, .024);
    ribbon(mesh, [[0, 3.72, 0], [side * .17, 3.98, 0], [side * .30, 4.30, 0]], .016);
    globe(mesh, [side * .62, 3.90, 0], .165);
    globe(mesh, [side * .62, 4.07, 0], .055, 0, 3, 4);
  }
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
    return { x: pole.x, y: 0, z: pole.z, yaw: Math.atan2(lamp.head.z - pole.z, lamp.head.x - pole.x) + Math.PI / 2, scale: 1.04, extra: [0, 0, 0, groundAt(pole.x, pole.z)] };
  });
  const spheres = items.map(({ x, z }) => ({ x, y: 2.3, z: -z, radius: 2.6 }));
  root.enabled = false;
  app.root.addChild(root);
  const draw = createCulledDraw({ device, root, name: 'anime_canal_lamps', mesh, material, rows: instanceRows(items), castShadows: true });
  const sight = createSight(), hidden = new Map();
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
    },
    destroy() { this.setActive(false); draw.destroy(); root.destroy(); mesh.destroy(); material.destroy(); }
  };
}
