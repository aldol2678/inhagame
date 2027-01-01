// A small turning picture of what a recipe makes. It has its own little WebGL2 canvas, like the showroom of
// the dorm shop, and only while the workbench is open. Where that cannot be had, an icon takes its place and
// the workbench works just the same.
import * as pc from "playcanvas";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { LIFE_ITEM, LIFE_ITEM_BY_ID } from "./life-loop-catalog.js";
import { madeItem } from "./life-loop-shapes.js";

const WIDTH = 256, HEIGHT = 192, TURN = 32;
const VIEW = Object.freeze({ [LIFE_ITEM.FRAME]: { height: .265, middle: .175 }, [LIFE_ITEM.CUSHION]: { height: .34, middle: .07 } }), SMALL = Object.freeze({ height: .2, middle: .06 });

const webgl2 = canvas => pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGL2], antialias: true, alpha: false });

/** The little scene. Only its test names a device of its own, one that draws nothing. */
export async function createPreviewStage(canvas, reducedMotion, createDevice = webgl2) {
  const device = await createDevice(canvas), options = new pc.AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem];
  options.resourceHandlers = [];
  const app = new pc.AppBase(canvas);
  try {
    app.init(options);
    app.setCanvasResolution(pc.RESOLUTION_FIXED, WIDTH, HEIGHT);
    app.scene.ambientLight = new pc.Color(.62, .66, .74);
    const camera = new pc.Entity("camera", app), sun = new pc.Entity("sun", app), table = new pc.Entity("table", app), material = blockMaterial("life-preview");
    camera.addComponent("camera", { projection: pc.PROJECTION_ORTHOGRAPHIC, nearClip: .01, farClip: 10, clearColor: new pc.Color(.83, .91, .98) });
    sun.addComponent("light", { type: "directional", color: new pc.Color(1, .97, .9), intensity: 1 });
    sun.setEulerAngles(45, 35, 0);
    app.root.addChild(camera); app.root.addChild(sun); app.root.addChild(table);
    let angle = 25, held = false, last = performance.now(), request = 0;
    // Not app.start(): on every tick an app makes itself the engine's current one. Whatever the World builds
    // between two of its own frames, somebody's character for one, would then end up in this little scene.
    const draw = at => {
      request = requestAnimationFrame(draw);
      if (device.contextLost) return;
      const dt = Math.max(0, Math.min(.1, (at - last) / 1000));
      last = at;
      if (!held && !reducedMotion()) angle += dt * TURN;
      table.setLocalEulerAngles(0, angle, 0);
      app.update(dt); app.render();
    };
    request = requestAnimationFrame(draw);
    return {
      show(itemId) {
        for (const child of [...table.children]) child.destroy();
        const parts = madeItem(itemId), { height, middle } = VIEW[itemId] ?? SMALL;
        if (parts) table.addChild(blockEntity({ app, name: "made", parts, material }));
        camera.camera.orthoHeight = height;
        camera.setPosition(0, middle + 1.1, 1.8); camera.lookAt(0, middle, 0);
      },
      turn(degrees) { angle += degrees; },
      hold(value) { held = value; },
      dispose() { cancelAnimationFrame(request); table.destroy(); material.destroy(); app.destroy(); }
    };
  } catch (error) { app.destroy(); throw error; }
}

export function createCraftedPreview({ doc = document, reducedMotion = () => false, load = createPreviewStage }) {
  const element = doc.createElement("div"), icon = doc.createElement("span");
  element.className = "life-preview"; icon.className = "life-preview-icon"; element.append(icon);
  element.setAttribute("role", "img");
  let canvas = null, stage = null, visit = 0, itemId = null;

  function show(next) {
    itemId = next;
    const item = LIFE_ITEM_BY_ID.get(next);
    icon.textContent = item.icon; element.setAttribute("aria-label", `${item.name} 미리보기`);
    stage?.show(next);
  }
  function close() { visit++; stage?.dispose(); stage = null; canvas?.remove(); canvas = null; element.dataset.state = "icon"; }
  async function open(next) {
    close(); show(next);
    const mine = visit, fresh = doc.createElement("canvas");
    fresh.width = WIDTH; fresh.height = HEIGHT;
    let made = null;
    try { made = await load(fresh, reducedMotion); } catch (error) { console.warn("Life loop preview unavailable, showing the icon:", error?.message ?? error); return false; }
    if (mine !== visit) { made.dispose(); return false; }
    stage = made; canvas = fresh; element.append(canvas); element.dataset.state = "model";
    let from = null;
    canvas.addEventListener("pointerdown", event => { from = event.clientX; stage?.hold(true); canvas?.setPointerCapture?.(event.pointerId); });
    canvas.addEventListener("pointermove", event => { if (from === null) return; stage?.turn((event.clientX - from) * .8); from = event.clientX; });
    for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { from = null; stage?.hold(false); });
    stage.show(itemId);
    return true;
  }
  element.dataset.state = "icon";
  return Object.freeze({ element, open, show, close, get live() { return stage !== null; } });
}
