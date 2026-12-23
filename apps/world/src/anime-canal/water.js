import * as pc from 'playcanvas';
import { campusLamps, canalPool, POOL_ID } from './campus-map.js';
import { MIRROR, paintMirror } from './mirror-map.js';
import { hideFromCamera } from './hide.js';
import { WATER_FRAGMENT_GLSL, WATER_FRAGMENT_WGSL, WATER_VERTEX_GLSL, WATER_VERTEX_WGSL } from './water-shader.js';

export function createAnimeWater({ app, base, plants }) {
  const device = app.graphicsDevice;
  const lamps = campusLamps().map(lamp => ({ pole: lamp.center ?? lamp.head, head: lamp.head }));
  const mirror = new pc.Texture(device, {
    name: 'anime-canal-mirror', width: MIRROR.width, height: MIRROR.rowHeight * 2, format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
    minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [paintMirror({ plants, lamps })]
  });
  device.scope.resolve('uAcMirror').setValue(mirror);
  const material = new pc.ShaderMaterial({
    uniqueName: 'anime-canal-water', attributes: { vertex_position: pc.SEMANTIC_POSITION },
    vertexGLSL: WATER_VERTEX_GLSL, fragmentGLSL: WATER_FRAGMENT_GLSL,
    vertexWGSL: WATER_VERTEX_WGSL, fragmentWGSL: WATER_FRAGMENT_WGSL
  });
  material.name = 'anime-canal-water';
  material.cull = pc.CULLFACE_NONE;
  material.update();
  // Same outline and height as today's water, a hair above it.
  const ring = canalPool(), y = .026;
  const mesh = pc.createMesh(device, ring.flatMap(({ x, z }) => [x, y, -z]), { indices: [0, 1, 2, 0, 2, 3] });
  const entity = new pc.Entity('AnimeCanalWater');
  entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: false, meshInstances: [new pc.MeshInstance(mesh, material)] });
  entity.enabled = false;
  app.root.addChild(entity);
  const old = base.findByName(POOL_ID);
  let oldLayers = null;
  return {
    setActive(active) {
      entity.enabled = active;
      if (!old?.render) return;
      if (active && !oldLayers) oldLayers = hideFromCamera(old.render);
      if (!active && oldLayers) { old.render.layers = oldLayers; oldLayers = null; }
    },
    setPolicy({ lite }) {
      if (material.getDefine('AC_LITE') === lite) return;
      material.setDefine('AC_LITE', lite);
      material.update();
    },
    destroy() { this.setActive(false); entity.destroy(); mesh.destroy(); material.destroy(); mirror.destroy(); }
  };
}
