import * as pc from 'playcanvas';
import { SKY_FRAGMENT_GLSL, SKY_FRAGMENT_WGSL, SKY_VERTEX_GLSL, SKY_VERTEX_WGSL } from './sky-shader.js';

/** One box around the camera, drawn after the campus so hidden sky costs nothing. */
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
  material.update();
  const s = 200;
  const corners = [-s, -s, -s, s, -s, -s, s, s, -s, -s, s, -s, -s, -s, s, s, -s, s, s, s, s, -s, s, s];
  const indices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2];
  const mesh = pc.createMesh(device, corners, { indices });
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
    destroy() { entity.destroy(); mesh.destroy(); material.destroy(); }
  };
}
