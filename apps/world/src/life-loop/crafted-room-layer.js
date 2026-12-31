// Crafted furniture as it lies in the player's own room. The pieces are drawn beside the room's own layer
// and lend it their boxes to walk around; the saved layout, its editor and its requests never see them.
import * as pc from "playcanvas";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { craftedBox } from "./crafted-furniture-rules.js";
import { createFramePictures } from "./frame-pictures.js";
import { LIFE_ITEM } from "./life-loop-catalog.js";
import { madeItem } from "./life-loop-shapes.js";

export function createCraftedRoomLayer({ app, scene, doc = globalThis.document }) {
  const pictures = createFramePictures({ app, doc });
  const root = new pc.Entity("Life_Crafted_Furniture", app), material = blockMaterial("life-crafted");
  const tint = { free: blockMaterial("life-ghost-free", { glow: .55 }), taken: blockMaterial("life-ghost-taken", { glow: .55 }) };
  tint.free.diffuse.set(.45, 1, .55); tint.free.emissive.set(.12, .7, .22);
  tint.taken.diffuse.set(1, .4, .35); tint.taken.emissive.set(.95, .1, .06);
  for (const ghostly of Object.values(tint)) { ghostly.diffuseTint = true; ghostly.opacity = .72; ghostly.blendType = pc.BLEND_NORMAL; ghostly.update(); }
  root.enabled = false;
  scene.root.addChild(root);
  const pieces = new Map(), boxes = new Set();
  let ghost = null, drawn = null, hidden = null;

  function stand(entity, placement) {
    entity.setLocalPosition(placement.x, craftedBox(placement).minY, placement.z);
    entity.setLocalEulerAngles(0, placement.yaw, 0);
  }
  /** The room's obstacle list is shared: only our own boxes are taken out of it again. */
  function lendBoxes(placements) {
    const { obstacles } = scene.ownedFurniture;
    for (let i = obstacles.length - 1; i >= 0; i--) if (boxes.has(obstacles[i])) obstacles.splice(i, 1);
    boxes.clear();
    for (const placement of placements) if (placement.surface === "floor") { const box = Object.freeze(craftedBox(placement)); boxes.add(box); obstacles.push(box); }
  }
  /** `without` is the piece that is being moved: its place is free meanwhile. */
  function show(placements, { visible = true, without = null, postcards = null } = {}) {
    if (root.enabled !== visible) root.enabled = visible;
    if (drawn?.placements === placements && drawn.visible === visible && hidden === without && drawn.postcards === postcards) return;
    drawn = { placements, visible, postcards }; hidden = without;
    if (!visible) {
      showGhost(null);
      for (const entity of pieces.values()) entity.destroy();
      pieces.clear(); pictures.clear(); lendBoxes([]);
      return;
    }
    const there = new Set(placements.map(({ id }) => id));
    for (const [id, entity] of pieces) if (!there.has(id)) { entity.destroy(); pieces.delete(id); }
    for (const placement of placements) {
      if (!pieces.has(placement.id)) { const entity = blockEntity({ app, name: `crafted_${placement.id}`, parts: madeItem(placement.itemId), material, castShadows: true }); root.addChild(entity); pieces.set(placement.id, entity); }
      if (placement.itemId === LIFE_ITEM.FRAME) pictures.display(pieces.get(placement.id), postcards?.[placement.id]);
      stand(pieces.get(placement.id), placement);
      pieces.get(placement.id).enabled = placement.id !== without;
    }
    lendBoxes(placements.filter(({ id }) => id !== without));
  }
  function showGhost(placement, free = true, postcardId = null) {
    if (!placement) { ghost?.entity.destroy(); ghost = null; return; }
    if (ghost?.itemId !== placement.itemId) { ghost?.entity.destroy(); ghost = { itemId: placement.itemId, entity: blockEntity({ app, name: "crafted_ghost", parts: madeItem(placement.itemId), material: tint.free }) }; root.addChild(ghost.entity); }
    if (placement.itemId === LIFE_ITEM.FRAME && ghost.postcardId !== postcardId) {
      pictures.display(ghost.entity, postcardId);
      ghost.postcardId = postcardId;
    }
    stand(ghost.entity, placement);
    for (const instance of ghost.entity.render.meshInstances) if (instance.material !== tint[free ? "free" : "taken"]) instance.material = tint[free ? "free" : "taken"];
  }
  return Object.freeze({
    show, showGhost,
    canvas(id) {
      const canvas = pictures.picture(id)?.canvas;
      // The drawing may have failed on first entering a saved room.
      if (canvas && drawn?.postcards && Object.values(drawn.postcards).includes(id)) drawn = null;
      return canvas;
    },
    get pictureCount() { return pictures.size; },
    status: () => ({ visible: root.enabled, pieces: pieces.size, boxes: boxes.size, ghost: ghost !== null }),
    /** Where a label for a piece belongs, in the engine's world coordinates. */
    anchor(id, height, out = new pc.Vec3()) { const entity = pieces.get(id); if (!entity) return null; out.copy(entity.getPosition()); out.y += height; return out; },
    dispose() { showGhost(null); lendBoxes([]); root.destroy(); pieces.clear(); pictures.clear(); material.destroy(); tint.free.destroy(); tint.taken.destroy(); }
  });
}
