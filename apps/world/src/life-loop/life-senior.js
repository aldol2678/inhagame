// The people of the practice yard: the senior of the living club beside the main gate and the one who buys at
// the stall. The World's own list of people does not know them: no quest and no other conversation is attached.
// Both figures are students the World already ships; nothing new was made or bought for them.
import * as pc from "playcanvas";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { LIFE_BUYER, LIFE_SENIOR } from "./life-loop-places.js";
import { readyMarker } from "./life-loop-shapes.js";

const FIGURES = Object.freeze({
  [LIFE_SENIOR.id]: { model: new URL("../../assets/npcs/inkyung-daily-v031/phone-walk.glb", import.meta.url).href, root: "Life_Senior" },
  [LIFE_BUYER.id]: { model: new URL("../../assets/npcs/lod-pilot/026/mid.glb", import.meta.url).href, root: "Life_Buyer" }
});
const IDLE = "Idle_Breathe", GREET = "Guide_Gesture_Smoke", MODEL_SCALE = .5;
const LOAD_REACH = 55, SHOW_REACH = 45, MARKER_REACH = 30, NOTICE_REACH = 7, TURN_SPEED = 220;
const HEAD = .98;
/** Should the model not arrive, somebody still stands there to talk to. */
const PLAIN = [
  { at: [-.06, 0, 0], size: [.08, .36, .09], color: "#27324a" }, { at: [.06, 0, 0], size: [.08, .36, .09], color: "#27324a" },
  { at: [0, .36, 0], size: [.25, .3, .15], color: "#2f4f86" }, { at: [-.16, .38, 0], size: [.07, .27, .08], color: "#efe6d2" }, { at: [.16, .38, 0], size: [.07, .27, .08], color: "#efe6d2" },
  { at: [0, .67, 0], size: [.17, .17, .16], color: "#eec3a0" }, { at: [0, .79, -.01], size: [.19, .07, .19], color: "#3a2c28" }
];
const loadContainer = app => url => new Promise((resolve, reject) => app.assets.loadFromUrl(url, "container", (error, asset) => error ? reject(new Error(String(error))) : resolve(asset)));
const turnTo = (from, to, most) => { const gap = ((to - from) % 360 + 540) % 360 - 180; return from + Math.max(-most, Math.min(most, gap)); };

export function createLifeSenior({ app, campusRoot, groundAt = () => 0, reducedMotion = () => false, load = loadContainer(app), person = LIFE_SENIOR }) {
  const { x, z } = person.position, figureOf = FIGURES[person.id], blocks = blockMaterial(person.id), lights = blockMaterial(`${person.id}-light`, { glow: .85 });
  const root = new pc.Entity(figureOf.root, app), body = new pc.Entity("body", app);
  root.setLocalPosition(x, groundAt(x, z), z); body.setLocalEulerAngles(0, person.yaw, 0);
  root.addChild(body); campusRoot.addChild(root);
  const marker = blockEntity({ app, name: "marker", parts: readyMarker(), material: lights, castShadows: false });
  marker.setLocalScale(1.7, 1.7, 1.7); marker.enabled = false; root.addChild(marker);
  root.enabled = false;
  let state = "WAITING", figure = null, asset = null, seconds = 0, yaw = person.yaw, clip = null, gone = false;

  const release = loaded => { try { loaded.unload(); app.assets.remove(loaded); } catch { /* the application is closing */ } };
  function stand(resource) {
    const entity = resource.instantiateRenderEntity({ castShadows: true });
    entity.setLocalScale(MODEL_SCALE, MODEL_SCALE, MODEL_SCALE);
    const phone = entity.findByName("slot_hand_prop_phone");
    if (phone) phone.enabled = false; // empty hands: this one is not on the phone
    const tracks = [IDLE, GREET].map(name => [name, resource.animations.find(entry => entry.resource?.name === name)?.resource]).filter(([, track]) => track);
    if (!tracks.some(([name]) => name === IDLE)) throw new Error("The figure has no way to stand.");
    body.addChild(entity);
    entity.addComponent("anim", { activate: true });
    entity.anim.loadStateGraph(new pc.AnimStateGraph({ layers: [{ name: "Base", states: [{ name: "START" }, ...tracks.map(([name]) => ({ name, speed: 1, loop: name === IDLE }))], transitions: [{ from: "START", to: IDLE }] }], parameters: {} }));
    for (const [name, track] of tracks) entity.anim.assignAnimation(name, track, "Base", 1, name === IDLE);
    return entity;
  }
  async function fetchModel() {
    state = "LOADING";
    let loaded = null;
    try {
      loaded = await load(figureOf.model);
      if (gone) return release(loaded);
      figure = stand(loaded.resource); asset = loaded; state = "READY";
    } catch (error) {
      if (loaded) release(loaded);
      if (gone) return;
      console.warn("Life loop figure unavailable:", error);
      figure = blockEntity({ app, name: "plain", parts: PLAIN, material: blocks, castShadows: true });
      body.addChild(figure); state = "PLAIN";
    }
  }
  function play(name) {
    if (state !== "READY" || clip === name) return;
    const base = figure.anim.baseLayer;
    if (!base.states.includes(name)) return;
    clip = name; base.transition(name, .25);
  }
  return Object.freeze({
    root,
    /** `calls`: something can be accepted or reported here. `talking`: the conversation is open. */
    update(dt, player, { calls = false, talking = false } = {}) {
      const distance = Math.hypot(player.x - x, player.z - z), shown = distance <= SHOW_REACH;
      if (state === "WAITING" && distance <= LOAD_REACH) void fetchModel();
      if (root.enabled !== shown) root.enabled = shown;
      if (!shown) return;
      seconds += dt;
      const still = reducedMotion(), wanted = distance <= NOTICE_REACH && distance > .05 ? Math.atan2(player.x - x, player.z - z) * 180 / Math.PI : person.yaw;
      yaw = turnTo(yaw, wanted, still ? 360 : TURN_SPEED * dt); body.setLocalEulerAngles(0, yaw, 0);
      play(talking && !still ? GREET : IDLE);
      if (state === "READY") figure.anim.speed = still ? 0 : 1;
      const marked = calls && !talking && distance <= MARKER_REACH;
      if (marker.enabled !== marked) marker.enabled = marked;
      if (marked) { marker.setLocalPosition(0, HEAD + (still ? 0 : Math.sin(seconds * 2.4) * .035), 0); marker.setLocalEulerAngles(0, still ? 0 : seconds * 70 % 360, 0); }
    },
    /** Where the name belongs, in the engine's world coordinates. */
    anchor(height = 1.12, out = new pc.Vec3()) { out.copy(root.getPosition()); out.y += height; return out; },
    status: () => ({ state, shown: root.enabled, marked: marker.enabled, yaw }),
    dispose() { gone = true; root.destroy(); blocks.destroy(); lights.destroy(); if (asset) release(asset); asset = null; figure = null; }
  });
}
