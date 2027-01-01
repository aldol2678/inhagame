// One synchronous crop per public design per visit, shared by the picker and all copies
// on the desk. No journal, album or user-provided images are involved.
import * as pc from "playcanvas";
import { paintPostcard } from "../ui/campus-postcard.js";
import { LIFE_POSTCARD_IDS } from "./life-loop-catalog.js";
import { PRINT } from "./desk-frame.js";

export function createFramePictures({ app, doc }) {
  const cache = new Map();

  function picture(id) {
    if (!LIFE_POSTCARD_IDS.includes(id)) return null;
    if (cache.has(id)) return cache.get(id);
    let texture, material;
    try {
      const card = doc.createElement("canvas"), canvas = doc.createElement("canvas");
      if (!paintPostcard(card, [id], id)) return null;
      // Only the painted landscape. The rest of the public card is a walk itinerary.
      canvas.width = 504; canvas.height = 385;
      canvas.getContext("2d").drawImage(card, 18, 18, 504, 385, 0, 0, 504, 385);
      texture = new pc.Texture(app.graphicsDevice, {
        name: id, width: canvas.width, height: canvas.height, mipmaps: true,
        addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE
      });
      texture.setSource(canvas);
      material = new pc.StandardMaterial();
      material.name = id;
      material.diffuse.set(.28, .28, .28); material.diffuseMap = texture;
      material.emissive.set(.9, .9, .9); material.emissiveMap = texture;
      material.update();
      cache.set(id, { canvas, texture, material });
      return cache.get(id);
    } catch {
      texture?.destroy(); material?.destroy();
      return null; // Keep the frame operable. A second selection may retry.
    }
  }

  function display(entity, id) {
    const plate = picture(id), image = entity.children[0];
    if (!plate) { image?.destroy(); return; }
    if (image) { image.render.meshInstances[0].material = plate.material; return; }
    const { width, height, y, z } = PRINT, x = width / 2, bottom = y - height / 2, top = y + height / 2;
    // Mirror U for the room's (1, 1, -1) root. Canvas V increases downwards.
    const mesh = pc.createMesh(app.graphicsDevice, [-x,bottom,z, x,bottom,z, x,top,z, -x,top,z], {
      normals: [0,0,1, 0,0,1, 0,0,1, 0,0,1], uvs: [1,1, 0,1, 0,0, 1,0], indices: [0,1,2, 0,2,3]
    });
    const face = new pc.Entity("life-postcard", app);
    face.addComponent("render", { type: "asset", meshInstances: [new pc.MeshInstance(mesh, plate.material)], castShadows: false });
    entity.addChild(face);
  }

  function clear() {
    for (const { texture, material } of cache.values()) { material.destroy(); texture.destroy(); }
    cache.clear();
  }
  return { picture, display, clear, get size() { return cache.size; } };
}
