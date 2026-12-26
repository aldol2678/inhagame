import * as pc from 'playcanvas';
import { farHills } from './far-town.js';
import { SKY_FRAGMENT_GLSL, SKY_FRAGMENT_WGSL, SKY_VERTEX_GLSL, SKY_VERTEX_WGSL } from './sky-shader.js';

/** One triangle behind everything, drawn after the campus so hidden sky costs nothing. */
export function createAnimeSky({ app }) {
  const device = app.graphicsDevice;
  const material = new pc.ShaderMaterial({
    uniqueName: 'anime-canal-sky',
    attributes: { vertex_position: pc.SEMANTIC_POSITION },
    vertexGLSL: SKY_VERTEX_GLSL, fragmentGLSL: SKY_FRAGMENT_GLSL,
    vertexWGSL: SKY_VERTEX_WGSL, fragmentWGSL: SKY_FRAGMENT_WGSL
  });
  material.name = 'anime-canal-sky';
  material.cull = pc.CULLFACE_NONE;
  material.depthWrite = false;
  material.blendType = pc.BLEND_NONE;
  const hills = new pc.Texture(device, {
    name: 'anime-canal-hills', width: 360, height: 1, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [new Uint8Array(farHills().flatMap(([near, far]) => [near * 4, far * 4, 0, 255]))]
  });
  material.setParameter('uAcHills', hills);
  material.update();
  const mesh = pc.createMesh(device, [-1, -1, 0, 3, -1, 0, -1, 3, 0], { indices: [0, 1, 2] });
  const instance = new pc.MeshInstance(mesh, material);
  instance.cull = false;
  const entity = new pc.Entity('AnimeCanalSky');
  entity.addComponent('render', {
    type: 'asset', castShadows: false, receiveShadows: false, layers: [pc.LAYERID_SKYBOX], meshInstances: [instance]
  });
  entity.enabled = false;
  app.root.addChild(entity);
  let blended = false;

  return {
    entity,
    /** weight 0 hides the dome, 1 covers the old sky completely. */
    setWeight(weight) {
      entity.enabled = weight > .001;
      const next = weight < .999;
      if (next !== blended) {
        blended = next;
        material.blendType = next ? pc.BLEND_NORMAL : pc.BLEND_NONE;
        material.update();
      }
      device.scope.resolve('uAcWeight').setValue(weight);
    },
    destroy() { entity.destroy(); for (const thing of [mesh, material, hills]) thing.destroy(); }
  };
}
