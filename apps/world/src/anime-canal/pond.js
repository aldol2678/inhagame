import * as pc from 'playcanvas';
import { triangulatePolygon } from '../reality-adapter.js';
import { POND_RING } from '../roadview-layout.js';
import { campusLamps } from './campus-map.js';
import { createDuckHouses } from './duck-houses.js';
import { hideFromCamera } from './hide.js';
import { POND_ID, POND_WATER_Y } from './pond-frame.js';
import { paintPondMirror, POND_MIRROR } from './pond-mirror.js';
import { POND_FRAGMENT_GLSL, POND_FRAGMENT_WGSL, POND_VERTEX_GLSL, POND_VERTEX_WGSL } from './pond-shader.js';

const SHALLOWS = 1.4;              // campus units from the bank to the open water

/** The outline of today's pond moved inwards. */
export function innerRing(ring, by) {
  const turn = Math.sign(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.x * q.z - q.x * p.z; }, 0));
  const side = (a, b) => { const long = Math.hypot(b.x - a.x, b.z - a.z); return { x: -(b.z - a.z) / long * turn, z: (b.x - a.x) / long * turn }; };
  return ring.map((p, i) => {
    const m = side(ring[(i || ring.length) - 1], p), n = side(p, ring[(i + 1) % ring.length]), k = by / (1 + m.x * n.x + m.z * n.z);
    return { x: p.x + (m.x + n.x) * k, z: p.z + (m.z + n.z) * k };
  });
}

/** The surface of today's pond: the same outline and height, with the way from the bank in every corner. */
export function pondSurface() {
  const inner = innerRing(POND_RING, SHALLOWS), count = POND_RING.length, points = [...POND_RING, ...inner];
  const rim = POND_RING.flatMap((_, i) => { const j = (i + 1) % count; return [i, j, count + j, i, count + j, count + i]; });
  return {
    positions: points.flatMap(({ x, z }) => [x, POND_WATER_Y, -z]), shore: points.map((_, i) => i < count ? 0 : 1),
    indices: [...rim, ...Array.from(triangulatePolygon(inner), i => count + i)]
  };
}

/** 인경호 in the anime look, with its duck houses. Today's water only leaves the picture; the game goes on using it. */
export function createAnimePond({ app, plants, prisms, material: solid, groundAt }) {
  const device = app.graphicsDevice, { width, rowHeight, rows } = POND_MIRROR;
  const mirror = new pc.Texture(device, {
    name: 'anime-pond-mirror', width, height: rowHeight * rows, format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
    minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [paintPondMirror({ plants, lamps: campusLamps(), prisms })]
  });
  device.scope.resolve('uAcPondMirror').setValue(mirror);
  const material = new pc.ShaderMaterial({
    uniqueName: 'anime-pond-water', attributes: { vertex_position: pc.SEMANTIC_POSITION, aAcShore: pc.SEMANTIC_ATTR8 },
    vertexGLSL: POND_VERTEX_GLSL, fragmentGLSL: POND_FRAGMENT_GLSL, vertexWGSL: POND_VERTEX_WGSL, fragmentWGSL: POND_FRAGMENT_WGSL
  });
  material.name = 'anime-pond-water';
  material.cull = pc.CULLFACE_NONE;
  material.update();
  const { positions, shore, indices } = pondSurface(), mesh = new pc.Mesh(device), entity = new pc.Entity('AnimePondWater');
  mesh.setPositions(positions);
  mesh.setVertexStream(pc.SEMANTIC_ATTR8, shore, 1);
  mesh.setIndices(indices);
  mesh.update();
  entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: false, meshInstances: [new pc.MeshInstance(mesh, material)] });
  entity.enabled = false;
  app.root.addChild(entity);
  const houses = createDuckHouses({ app, material: solid, groundAt });
  let old = null, oldLayers = null;
  return {
    houses,
    setActive(active) {
      entity.enabled = active;
      houses.setActive(active);
      if (active && !oldLayers && (old = app.root.findByName(POND_ID))?.render) oldLayers = hideFromCamera(old.render);
      if (!active && oldLayers) { if (old.render) old.render.layers = oldLayers; oldLayers = null; }
    },
    setPolicy({ lite }) {
      if (material.getDefine('AC_LITE') === lite) return;
      material.setDefine('AC_LITE', lite);
      material.update();
    },
    follow(view, dt) { houses.follow(view, dt); },
    destroy() { this.setActive(false); houses.destroy(); entity.destroy(); mesh.destroy(); material.destroy(); mirror.destroy(); }
  };
}
