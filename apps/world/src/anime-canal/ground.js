import * as pc from 'playcanvas';
import { collectGround, groundTiles } from './ground-tiles.js';
import { GROUND_CHUNKS } from './ground-shader.js';
import { addChunks } from './shader-common.js';
import { finish } from './steps.js';

/** One material for every flat surface: kind and colour come with the vertices. */
export function createGroundMaterial() {
  const material = new pc.StandardMaterial();
  material.name = 'anime-canal-ground';
  material.specular.set(0, 0, 0);
  material.gloss = 0;
  material.diffuseVertexColor = true;
  material.vertexColorGamma = true;
  addChunks(material, GROUND_CHUNKS);
  material.update();
  return material;
}

/**
 * The ground of the whole campus as a few large tiles. Today's pieces stay where
 * they are and only stop drawing while the look runs. `field` is the height field
 * the tiles are cut along.
 */
export function* animeGroundSteps({ app, base, field = null, scene = collectGround(base) }) {
  const meshes = yield* groundTiles(app.graphicsDevice, scene, field), material = createGroundMaterial(), root = new pc.Entity('AnimeGround');
  root.enabled = false;
  app.root.addChild(root);
  meshes.forEach((mesh, i) => {
    const entity = new pc.Entity(`anime_ground_${i}`);
    entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: true, meshInstances: [new pc.MeshInstance(mesh, material)] });
    root.addChild(entity);
  });
  const old = [...scene.pieces, ...scene.hedges];      // the low hedges beside the water are drawn again in plants.js
  return {
    /** What this module draws instead of today's campus. */
    covers: new Set(old),
    status: () => ({ tiles: meshes.length, pieces: scene.pieces.length, faces: scene.faces.count }),
    setPolicy({ lite }) {
      if (material.getDefine('AC_LITE') === lite) return;
      material.setDefine('AC_LITE', lite);
      material.update();
    },
    setActive(active) {
      root.enabled = active;
      for (const instance of old) instance.visible = !active;
    },
    destroy() { this.setActive(false); root.destroy(); for (const mesh of meshes) mesh.destroy(); material.destroy(); }
  };
}
export const createAnimeGround = options => finish(animeGroundSteps(options));
