import * as pc from 'playcanvas';
import { VehicleShape, both } from '../mounts/vehicle-shape.js';
import { HUMAN_HEIGHT, PLAYER_ORIGIN_Y } from '../player-dimensions.js';

const SNOW = '#f6fcff', COAL = '#283449', TWIG = '#854f35', CREAM = '#fff3d6';
const WOOL = { berry: '#d63356', pine: '#158365', sky: '#338cd5' };
const SMALL = { sides: 7, rows: 4 };
const ROUND = { sides: 20, rows: 12 };

function snowball() {
  const shape = new VehicleShape();
  shape.ball([0, 1, 0], [1, 1, 1], SNOW, ROUND);
  // Small clumps make the spin visible even when lighting is flat.
  for (const [x, y, z] of [[.36, .5, .77], [-.81, .13, .52], [.56, -.57, -.54], [-.28, .51, -.76]]) {
    shape.ball([x, y + 1, z], [.12, .12, .12], '#d6eaff', SMALL);
  }
  // The shared painter shades points near ground level. Move the pivot to the centre afterwards.
  for (let i = 1; i < shape.positions.length; i += 3) shape.positions[i] -= 1;
  return shape;
}

function dress(shape, style) {
  const wool = WOOL[style];
  const band = (y, h, r, color) => shape.tube([[0, y, 0], [0, y + h, 0]], r, color, 18);
  // Draped scarf and two cream stripes.
  shape.tube([[0, 1.54, 0], [0, 1.69, 0], [0, 1.82, 0]], [.84, .81, .74], wool, 18);
  shape.tube([[.4, 1.73, .64], [.44, 1.39, .85], [.51, 1.03, .93], [.54, .88, .92]], .16, wool, 8, { flat: .42 });
  for (const y of [.96, 1.08]) shape.block([.52, y, .996], [.28, .048, .03], CREAM);
  if (style === 'berry') {
    shape.ball([0, 2.76, 0], [.69, .58, .69], wool, ROUND);
    band(2.62, .16, .72, '#9d244e');
    band(2.71, .045, .727, CREAM);
    shape.ball([0, 3.36, 0], [.18, .18, .18], CREAM);
  } else if (style === 'pine') {
    band(2.69, .09, .88, COAL);
    band(2.77, .62, .55, wool);
    band(2.8, .13, .565, '#ffbd50');
    for (const [x, y, z] of [[.34, 2.9, .45], [.45, 2.88, .36], [.4, 2.99, .41]]) {
      shape.ball([x, y, z], [.08, .08, .08], WOOL.berry, SMALL);
    }
  } else {
    // A curved headband with fleece-lined earmuffs.
    shape.tube(Array.from({ length: 13 }, (_, i) => {
      const angle = i * Math.PI / 12;
      return [.77 * Math.cos(angle), 2.36 + .73 * Math.sin(angle), 0];
    }), .072, COAL);
    both(s => {
      shape.ball([s * .74, 2.35, 0], [.17, .31, .3], CREAM);
      shape.ball([s * .86, 2.35, 0], [.12, .27, .26], wool);
    });
  }
}

// One painted mesh per outfit, scaled at the feet by the server's base radius.
function snowman(style) {
  const shape = new VehicleShape();
  shape.ball([0, .93, 0], [1, .96, 1], '#e8f5ff', ROUND);
  shape.ball([0, 2.31, 0], [.76, .72, .76], SNOW, ROUND);
  both(s => {
    shape.tube([[.72 * s, 1.21, 0], [1.11 * s, 1.43, .04], [1.42 * s, 1.76, .06]], [.075, .06, .036], TWIG);
    shape.tube([[1.2 * s, 1.52, .04], [1.5 * s, 1.55, .08]], [.048, .026], TWIG);
    shape.ball([.25 * s, 2.4, .705], [.082, .104, .065], COAL);
    shape.ball([.25 * s - .021, 2.44, .758], [.025, .026, .022], SNOW, SMALL);
    shape.ball([.411 * s, 2.23, .626], [.112, .064, .058], '#ffabb3', SMALL);
  });
  shape.tube([[0, 2.26, .72], [0, 2.3, 1.11]], [.1, .013], '#ff822d', 9);
  for (let n = -2; n <= 2; n++) {
    shape.ball([n * .092, 2.06 + n * n * .014, .7], [.033, .033, .035], COAL, SMALL);
  }
  for (const [y, z] of [[1.26, .95], [.91, .999], [.55, .927]]) shape.ball([0, y, z], [.08, .08, .058], COAL, SMALL);
  if (style) dress(shape, style);
  return shape;
}

export function createSnowModels({ app, root = app.root }) {
  const group = new pc.Entity('WinterSnowObjects', app);
  root.addChild(group);
  const material = new pc.StandardMaterial();
  material.name = 'winter-snow';
  material.diffuseVertexColor = material.vertexColorGamma = true;
  material.specular.set(0, 0, 0);
  material.gloss = .1;
  material.emissive.set(1, 1, 1);
  material.emissiveVertexColor = true;
  material.emissiveIntensity = .09;
  material.update();
  const meshes = new Map(), models = new Map();
  const axis = new pc.Vec3(), spin = new pc.Quat();
  let destroyed = false;

  function spawn(id, kind, key) {
    if (!meshes.has(key)) {
      const shape = kind === 'ball' ? snowball() : snowman(key === 'snowman' ? null : key);
      const mesh = new pc.Mesh(app.graphicsDevice);
      mesh.setPositions(shape.positions);
      mesh.setNormals(shape.normals);
      mesh.setColors32(shape.colors);
      mesh.setIndices(shape.indices);
      mesh.update(pc.PRIMITIVE_TRIANGLES);
      mesh.incRefCount(); // Retain across decorations, despawns and late joins.
      meshes.set(key, mesh);
    }
    const entity = new pc.Entity('winter-' + kind + '-' + id, app);
    entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: true,
      meshInstances: [new pc.MeshInstance(meshes.get(key), material)] });
    group.addChild(entity);
    const model = { entity, key };
    models.set(id, model);
    return model;
  }

  function update(objects, dt, local) {
    if (destroyed) return;
    const blend = 1 - Math.exp(-12 * dt);
    for (const obj of objects) {
      const { id, kind, radius, mode } = obj;
      const ball = kind === 'ball';
      const key = !ball && Object.hasOwn(WOOL, obj.style) ? obj.style : kind;
      let model = models.get(id);
      const fresh = model?.key !== key;
      if (fresh) {
        model?.entity.destroy();
        model = spawn(id, kind, key);
      }
      model.seen = true;
      const { entity } = model;
      entity.setLocalScale(radius, radius, radius);
      if (!ball) {
        entity.setLocalPosition(obj.x, obj.y, obj.z);
        entity.setLocalEulerAngles(0, obj.yaw ?? 0, 0);
        continue;
      }

      // Predict only the local grip. Ownership, size and release point always come from the room.
      const mine = obj.holder && obj.holder === local?.sid;
      let { x, y, z } = obj;
      if (mine || mode === 'carry') {
        // Room positions are the drop point, .75 ahead of the carrier. Move a
        // carried ball back to the hands while keeping its drop point intact.
        const a = (mine ? local.yaw : obj.yaw ?? 0) * Math.PI / 180;
        const reach = (mode === 'carry' ? radius + .21 : .75) - (mine ? 0 : .75);
        x = (mine ? local.x : x) + Math.sin(a) * reach;
        z = (mine ? local.z : z) + Math.cos(a) * reach;
        if (mine) y = local.y - PLAYER_ORIGIN_Y;
      }
      y += mode === 'carry' ? HUMAN_HEIGHT * .57 : radius;
      const prev = entity.getLocalPosition();
      const dx = x - prev.x, dz = z - prev.z, length = Math.hypot(dx, dz);
      const snap = fresh || mine || !obj.holder || length > 4;
      const t = snap ? 1 : blend;
      if (!fresh && mode === 'roll' && length > .00001 && length <= 4) {
        axis.set(dz / length, 0, -dx / length);
        spin.setFromAxisAngle(axis, length * t / radius * 180 / Math.PI);
        entity.setLocalRotation(spin.mul(entity.getLocalRotation()));
      }
      entity.setLocalPosition(prev.x + dx * t, prev.y + (y - prev.y) * t, prev.z + dz * t);
    }
    for (const [id, model] of models) {
      if (model.seen) model.seen = false;
      else {
        model.entity.destroy();
        models.delete(id);
      }
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    group.destroy();
    models.clear();
    for (const mesh of meshes.values()) {
      mesh.decRefCount();
      mesh.destroy();
    }
    meshes.clear();
    material.destroy();
  }
  return { update, destroy };
}
