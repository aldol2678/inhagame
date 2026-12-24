import * as pc from 'playcanvas';
import { NEXT_FRAME } from './steps.js';

const PATIENCE = 240;     // frames the graphics driver gets before the look enters anyway

/**
 * A program that is asked for only when it is needed holds the picture up until
 * the driver has built it. This asks for the programs of `roots` and `facades`
 * while nothing of them shows yet, one per step, and waits until they are ready.
 */
export function* warmUp({ app, camera, roots, facades }) {
  const { graphicsDevice: device, renderer, scene } = app, lens = camera.camera?.camera, asked = new Set();
  if (!lens || !renderer.renderForwardPrepareMaterials) return;
  const ask = (instance, layer) => {
    // The same questions the engine asks before it draws; the look always has some haze.
    const { type } = scene.fog;
    scene.fog.type = pc.FOG_LINEAR;
    renderer.initViewUniformFormat(scene.clusteredLightingEnabled);
    const pass = lens.shaderPassInfo?.index ?? pc.SHADER_FORWARD, target = lens.renderTarget ?? device.backBuffer;
    const list = renderer.renderForwardPrepareMaterials(lens, target, [instance], layer.splitLights, layer, pass, renderer.viewUniformFormat);
    for (const { shader } of list.shaderInstances) asked.add(shader);
    list.clear();
    scene.fog.type = type;
  };
  for (const root of roots) for (const { layers, meshInstances } of root.findComponents('render')) {
    const layer = scene.layers.getLayerById(layers[0]);
    if (layer) for (const instance of meshInstances) { ask(instance, layer); yield; }
  }
  yield* facades.tryOn(instance => ask(instance, scene.layers.getLayerById(pc.LAYERID_WORLD)));
  const ready = ({ failed, impl }) => failed || (impl.isLinked?.(device) ?? true);
  for (let i = 0; i < PATIENCE && ![...asked].every(ready); i++) yield NEXT_FRAME;
}
