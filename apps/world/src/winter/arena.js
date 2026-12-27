import * as pc from 'playcanvas';
import { VehicleShape, both } from '../mounts/vehicle-shape.js';

const RED = '#e7425e', BLUE = '#277bea', GOLD = '#ffb42b', INK = '#203659', WHITE = '#fffefa';
const SMALL = { sides: 8, rows: 5 };

// A single camera and a private layer. Leaving a game never has to restore the
// campus camera, scene lights, collisions or the player's outdoor coordinates.
export function createWinterStage({ app, name }) {
  const layer = new pc.Layer({ name });
  app.scene.layers.push(layer);
  const root = new pc.Entity(name, app);
  root.setLocalPosition(0, 1024, 0);
  app.root.addChild(root);
  const camera = new pc.Entity(name + 'Camera', app);
  camera.addComponent('camera', {
    projection: pc.PROJECTION_ORTHOGRAPHIC, nearClip: .1, farClip: 75,
    priority: 500, layers: [layer.id], clearColor: new pc.Color(.55, .74, .87)
  });
  root.addChild(camera);
  camera.setLocalPosition(0, 26, 15);
  camera.setLocalEulerAngles(-60, 0, 0);

  // Bake a cool rim and a warm key into vertex colours so arena visibility
  // stays the same at noon and midnight, without a second set of lights.
  const material = new pc.StandardMaterial();
  material.name = name + 'Paint';
  material.useLighting = material.useFog = material.useTonemap = false;
  material.diffuse.set(0, 0, 0);
  material.emissive.set(1, 1, 1);
  material.emissiveVertexColor = material.vertexColorGamma = true;
  // The campus terrain transform also runs on private layers. Keep the court
  // aligned with its server coordinates without changing the campus uniforms.
  material.setDefine('AC_FLAT_STAGE', true);
  material.update();
  const meshes = new Map();
  let disposed = false;

  function add(label, key, draw) {
    if (!meshes.has(key)) {
      const shape = new VehicleShape();
      // Keep the shared shape painter's ground shading below the game board.
      shape.inside({ at: [0, 2, 0] }, () => draw(shape));
      const { positions, normals, colors, indices } = shape;
      for (let i = 0, j = 0; i < positions.length; i += 3, j += 4) {
        positions[i + 1] -= 2;
        const light = Math.min(1, .83 + .16 * normals[i + 1] - .14 * normals[i] + .06 * normals[i + 2]);
        colors[j] *= light;
        colors[j + 1] *= .3 + .7 * light;
        colors[j + 2] *= .65 + .35 * light;
      }
      const mesh = new pc.Mesh(app.graphicsDevice);
      mesh.setPositions(positions);
      mesh.setNormals(normals);
      mesh.setColors32(colors);
      mesh.setIndices(indices);
      mesh.update(pc.PRIMITIVE_TRIANGLES);
      mesh.incRefCount();
      meshes.set(key, mesh);
    }
    const entity = new pc.Entity(label, app);
    entity.addComponent('render', {
      type: 'asset', meshInstances: [new pc.MeshInstance(meshes.get(key), material)],
      layers: [layer.id], castShadows: false, receiveShadows: false
    });
    root.addChild(entity);
    return entity;
  }

  function fit(halfWidth, halfHeight) {
    const { width, height } = app.graphicsDevice;
    camera.camera.orthoHeight = Math.max(halfHeight / .64, halfWidth * height / Math.max(1, width));
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    root.destroy();
    app.scene.layers.remove(layer);
    for (const mesh of meshes.values()) {
      mesh.decRefCount();
      mesh.destroy();
    }
    meshes.clear();
    material.destroy();
  }
  return { root, camera, add, fit, destroy };
}

export function snowPine(shape, x, z, size) {
  const trunk = (y, h, r, tip, tint) => shape.tube([[x, y, z], [x, y + h * size, z]], [r * size, tip * size], tint, 8);
  shape.ball([x, -.33, z], [size, .14, size * .8], '#8dbcd6', SMALL);
  trunk(-.36, .65, .15, .12, '#995d49');
  for (let level = 0; level < 3; level++) {
    const foot = level * .5 * size, width = .87 - level * .16;
    trunk(foot, 1.09, width, .025, level === 0 ? '#245665' : '#217878');
    trunk(foot + .19 * size, .96, width * .89, .035, '#f5fdff');
  }
}

function flake(shape, x, y, z, radius, tint) {
  for (let k = 0; k < 6; k++) {
    const s = Math.sin(k * Math.PI / 3) * radius, c = Math.cos(k * Math.PI / 3) * radius;
    const point = (along, across) => [x + along * s + across * c, y, z + along * c - across * s];
    shape.flat([point(0, -.037), point(1, -.037), point(1, .037), point(0, .037)], [0, 1, 0], tint);
    both(t => shape.flat([point(.46, 0), point(.72, .26 * t), point(.82, .26 * t), point(.56, 0)], [0, 1, 0], tint));
  }
}

function court(s) {
  s.block([0, -.58, 0], [60, .48, 60], '#a7cee9');
  s.block([0, -.2, 0], [13.9, .32, 11.9], '#5793bc', .11);
  s.block([0, -.08, 0], [13.65, .16, 11.65], '#e5f5ff', .075);
  flake(s, 0, .012, 0, 1.65, '#b0d8ec');
  for (let i = -7; i <= 7; i++) {
    if (Math.abs(i) >= 3) s.block([0, .006, i * .68], [.075, .012, .35], WHITE);
  }
  both(side => {
    const color = side < 0 ? RED : BLUE;
    flake(s, side * 4.6, .012, 0, .7, WHITE);
    // Striped bumpers are outside the playable footprint.
    for (let i = -5; i <= 5; i++) {
      s.block([side * 6.64, .16, i], [.38, .34, .997], i % 2 ? color : WHITE, .045);
    }
    for (let i = -6; i <= 6; i++) {
      s.block([i, .13, side * 5.64], [.997, .29, .38], i % 2 ? (i < 0 ? RED : BLUE) : WHITE, .045);
    }
    for (const [dx, dz, scale] of [[7.9, -4, .92], [8.7, -1.8, 1.36], [8, 2.9, 1], [9.5, 4.4, 1.24],
      [5.6, -7, 1.1], [3.7, -7.9, .71], [5.4, 8.8, 1.45], [3.9, 8.6, .81]]) {
      snowPine(s, dx * side, dz, scale);
    }
    for (let i = -3; i <= 3; i++) {
      flake(s, side * (11.2 + (i % 2) * .81), -.32, 2.6 * i, i % 2 ? .91 : .45, '#e5f6ff');
    }
    flake(s, -.8 * side, -.322, 9.6 * side, 1.07, '#e5f6ff');
  });
  // Winter festival pennants behind the far rail.
  for (const x of [-4, 4]) {
    s.tube([[x, -.34, -6.1], [x, 1.6, -6.1]], .057, INK);
    s.ball([x, 1.62, -6.1], [.12, .12, .12], GOLD, SMALL);
  }
  const rope = x => [x, 1.08 + .03 * x * x, -6.1];
  s.tube(Array.from({ length: 17 }, (_, i) => rope(i / 2 - 4)), .024, INK);
  for (let i = -5; i <= 5; i++) {
    const x = i * .7, tip = rope(x);
    tip[1] -= .41;
    tip[2] += .24;
    s.flat([rope(x - .26), tip, rope(x + .26)], [0, .4, 1], i % 2 ? WHITE : i === 0 ? GOLD : i < 0 ? RED : BLUE);
  }
}

function athlete(s, tint, mine) {
  // Stand on a dark round base so white players remain visible against the snow.
  s.tube([[0, .016, 0], [0, .064, 0]], mine ? .59 : .49, INK, 18);
  s.tube([[0, .063, 0], [0, .09, 0]], mine ? .54 : .45, mine ? GOLD : tint, 18);
  s.ball([0, .39, 0], [.36, .34, .36], WHITE);
  s.tube([[0, .57, 0], [0, .71, 0]], .34, tint, 12);
  s.ball([0, .83, 0], [.334, .3, .334], WHITE);
  both(side => {
    s.ball([side * .36, .48, .075], [.116, .125, .12], tint, SMALL);
    s.ball([side * .121, .942, .28], [.043, .053, .048], INK, SMALL);
  });
  s.tube([[0, .856, .32], [0, .974, .49]], [.055, .01], '#f37727');
  s.ball([0, 1.04, -.095], [.32, .175, .306], tint);
  s.ball([0, 1.214, -.11], [.09, .09, .09], mine ? GOLD : WHITE, SMALL);
  if (mine) s.tube([[0, 1.51, 0], [0, 1.8, 0]], [.018, .205], GOLD, 5);
}

export function createArena({ app }) {
  const stage = createWinterStage({ app, name: 'WinterArena' });
  stage.add('WinterCourt', 'court', court);
  const pieces = new Map();
  let ended = false;
  function move(id, key, draw, x, y, z, blend) {
    let item = pieces.get(id);
    if (item?.key !== key) {
      item?.entity.destroy();
      item = { key, entity: stage.add(id, key, draw) };
      pieces.set(id, item);
      blend = 1;
    }
    item.seen = true;
    const entity = item.entity, p = entity.getLocalPosition();
    // The server uses north-positive z. A camera above the board sees -Z up.
    entity.setLocalPosition(p.x + (x - p.x) * blend, p.y + (y - p.y) * blend, p.z + (-z - p.z) * blend);
    return entity;
  }
  function update(match, dt, sid) {
    if (ended) return;
    stage.fit(7.1, 5.35);
    const blend = match.phase === 'playing' ? 1 - Math.exp(-20 * dt) : 1;
    for (const p of match.players) {
      const mine = p.sid === sid;
      const tint = p.team === 'red' ? RED : p.team === 'blue' ? BLUE : mine ? '#109d83' : '#914fc0';
      const hit = p.hitUntil > match.now;
      const piece = move('player-' + p.sid, tint + mine, s => athlete(s, tint, mine), p.x, 0, p.z, blend);
      piece.setLocalEulerAngles(0, 0, hit ? 16 * Math.sin((p.hitUntil - match.now) / 50) : 0);
      piece.setLocalScale(1, hit ? .78 : 1, 1);
    }
    for (const b of match.shots) {
      move('shot-' + b.id, 'shot', s => {
        s.ball([0, 0, 0], [.2, .2, .2], '#4985c1', SMALL);
        s.ball([0, .046, .026], [.174, .174, .174], WHITE, SMALL);
      }, b.x, b.y, b.z, blend);
    }
    for (const [id, item] of pieces) {
      if (item.seen) item.seen = false;
      else { item.entity.destroy(); pieces.delete(id); }
    }
  }
  function destroy() {
    ended = true;
    pieces.clear();
    stage.destroy();
  }
  return { update, destroy };
}
