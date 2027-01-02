// Everything the life loop draws, as lists of coloured parts for block-mesh.js. Sizes are world units: a
// person is .875 tall and one unit is about two metres. Plain shapes on purpose, made for this stage: no
// model, texture or photograph from elsewhere, so there is no licence to clear.
import { LIFE_ITEM } from "./life-loop-catalog.js";
import { deskFrame } from "./desk-frame.js";

/** The same plant every time: a small seeded sequence instead of Math.random. */
function sequence(seed) {
  let state = (seed * 7919 + 104729) >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
const pick = (next, list) => list[Math.floor(next() * list.length)];

const BLADES = ["#7f9f4c", "#94b25a", "#aebf6e", "#c3c27a"], PLUMES = ["#f4ead0", "#efe0b8", "#fbf4e2"];
export function fiberTuft(seed) {
  const next = sequence(seed), parts = [];
  for (let i = 0; i < 13; i++) {
    const yaw = i * 137.5, lean = 6 + next() * 20, height = .3 + next() * .22;
    parts.push({ at: [Math.sin(i * 2.4) * .07, 0, Math.cos(i * 2.4) * .07], size: [.045, height, .02], taper: .2, yaw, pitch: lean, color: pick(next, BLADES) });
  }
  for (let i = 0; i < 6; i++) {
    const yaw = 40 + i * 60 + next() * 20, lean = 5 + next() * 9, height = .46 + next() * .14, r = Math.sin(lean * Math.PI / 180) * height, a = yaw * Math.PI / 180;
    parts.push({ at: [0, 0, 0], size: [.016, height, .016], taper: .7, yaw, pitch: lean, color: "#c9bd7d" });
    parts.push({ at: [Math.sin(a) * r, Math.cos(lean * Math.PI / 180) * height - .03, Math.cos(a) * r], size: [.05, .2, .05], taper: .3, yaw, pitch: lean + 6, color: pick(next, PLUMES) });
  }
  return parts;
}
export function fiberStubble(seed) {
  const next = sequence(seed + 50);
  return Array.from({ length: 9 }, (_, i) => ({ at: [Math.sin(i * 2.4) * .06, 0, Math.cos(i * 2.4) * .06], size: [.03, .06 + next() * .05, .018], taper: .8, yaw: i * 137.5, pitch: next() * 12, color: pick(next, ["#a5a368", "#b9b57a", "#8f9a58"]) }));
}
const LEAVES = ["#dd7f22", "#efb32f", "#b9481f", "#f6cf4e", "#cf6420", "#a8321c"];
const fallen = (next, x, y, z, tilt) => ({ shape: "leaf", at: [x, y, z], size: [.11 + next() * .04, .018, .16 + next() * .05], yaw: next() * 360, pitch: (next() - .5) * tilt, roll: (next() - .5) * tilt, color: pick(next, LEAVES) });
/** A heap, and some that lie where the wind left them. */
export function leafPile(seed) {
  const next = sequence(seed + 100), parts = [], heap = 58, loose = 12;
  for (let i = 0; i < heap; i++) {
    const share = i / heap, radius = .4 * Math.sqrt(1 - share) * (.5 + next() * .5), a = i * 2.39996;
    parts.push(fallen(next, Math.sin(a) * radius, .012 + share * .2, Math.cos(a) * radius, 56));
  }
  for (let i = 0; i < loose; i++) { const a = i * 2.39996 + 1, radius = .44 + next() * .3; parts.push(fallen(next, Math.sin(a) * radius, .012, Math.cos(a) * radius, 14)); }
  return parts;
}
export function leafRest(seed) {
  const next = sequence(seed + 150);
  return Array.from({ length: 7 }, (_, i) => { const radius = .1 + next() * .5; return fallen(next, Math.sin(i * 2.4) * radius, .012, Math.cos(i * 2.4) * radius, 14); });
}
/** Three bits that fly into the basket. */
export const harvestBit = leaf => leaf
  ? [{ shape: "leaf", at: [0, 0, 0], size: [.12, .02, .17], color: "#efb32f" }]
  : [{ at: [0, 0, 0], size: [.04, .2, .04], taper: .35, color: "#f4ead0" }];
export const readyMarker = () => [
  { shape: "prism", sides: 4, at: [0, 0, 0], size: [0, .07, .06], color: "#ffe08a" }, { shape: "prism", sides: 4, at: [0, .07, 0], size: [.06, .1, 0], color: "#fff3c4" }
];

const WOOD = "#a9794a", WOOD_DARK = "#80572f", WOOD_LIGHT = "#c99a66", CLOTH = "#eadcb8", CLOTH_DARK = "#c9b483", BLUE = "#2f6fb5", WHITE = "#f3f6fa";
const post = (x, z, height, size = .06, color = WOOD_DARK, y = 0) => ({ at: [x, y, z], size: [size, height, size], color });

/** Its front, where people stand, is +z. */
export function workbench() {
  const parts = [post(-.68, .28, .42), post(.68, .28, .42), post(-.68, -.28, 1.38), post(.68, -.28, 1.38),
    { at: [0, .42, 0], size: [1.5, .06, .7], color: WOOD }, { at: [0, .14, 0], size: [1.36, .04, .56], color: WOOD_LIGHT }, { at: [0, .3, .33], size: [1.4, .1, .03], color: BLUE }];
  // The loom at the back, with half a cloth on it.
  parts.push(post(-.62, -.2, .5, .04, WOOD_LIGHT, .48), post(-.1, -.2, .5, .04, WOOD_LIGHT, .48), { at: [-.36, .94, -.2], size: [.6, .05, .05], color: WOOD_LIGHT }, { at: [-.36, .52, -.2], size: [.6, .04, .05], color: WOOD_LIGHT });
  for (let i = 0; i < 9; i++) parts.push({ at: [-.58 + i * .055, .56, -.2], size: [.012, .38, .008], color: CLOTH });
  parts.push({ at: [-.36, .56, -.19], size: [.47, .16, .016], color: CLOTH_DARK });
  // Spools and a dye pot.
  parts.push({ shape: "prism", at: [.52, .48, -.14], size: [.06, .15, .06], color: "#8fb05a" }, { shape: "prism", at: [.37, .48, -.18], size: [.055, .12, .055], color: CLOTH },
    { shape: "prism", at: [.58, .48, .12], size: [.07, .1, .085], open: true, color: "#8d99a6" }, { shape: "prism", at: [.58, .54, .12], size: [.076, .01, .076], color: "#c9622b" });
  // A striped cloth roof: seen from the walk, it says that something can be done here.
  for (let i = 0; i < 8; i++) parts.push({ at: [-.735 + i * .21, 1.32, .06], size: [.21, .035, .86], pitch: 12, color: i % 2 ? BLUE : WHITE });
  parts.push(post(-.68, .42, 1.24, .045), post(.68, .42, 1.24, .045));
  return parts;
}
const GREEN = "#3f8f5f", COIN = "#f0c04a";
/** The counter where made things are bought: a scale on it, goods below, a coin on the sign above. Its front is +z. */
export function buyersStall() {
  const parts = [post(-.7, .24, .46), post(.7, .24, .46), post(-.7, -.24, 1.5, .05), post(.7, -.24, 1.5, .05),
    { at: [0, .46, 0], size: [1.56, .05, .62], color: WOOD }, { at: [0, .1, .27], size: [1.42, .34, .03], color: WOOD_LIGHT }, { at: [0, .38, .29], size: [1.46, .07, .03], color: GREEN }];
  for (let i = 0; i < 8; i++) parts.push({ at: [-.735 + i * .21, 1.44, .02], size: [.21, .035, .74], pitch: 12, color: i % 2 ? GREEN : WHITE });
  parts.push(post(-.7, .33, 1.36, .045), post(.7, .33, 1.36, .045));
  // The sign: no letters, only a coin, so that it says the same in every look and language.
  parts.push({ at: [0, 1.16, .34], size: [.46, .2, .03], color: "#f5efdf" }, { at: [-.06, 1.2, .358], size: [.1, .12, .01], color: COIN }, { at: [-.045, 1.225, .366], size: [.04, .07, .008], color: "#fff0b8" }, { at: [.09, 1.235, .358], size: [.11, .02, .01], color: GREEN }, { at: [.09, 1.265, .358], size: [.11, .02, .01], color: GREEN });
  // A scale, a folded cloth and a small frame that somebody sold already.
  parts.push({ at: [-.46, .51, .02], size: [.2, .03, .14], color: "#8d99a6" }, post(-.46, .02, .16, .02, "#8d99a6", .54), { at: [-.46, .69, .02], size: [.26, .015, .02], color: "#8d99a6" },
    { shape: "prism", sides: 10, at: [-.57, .62, .02], size: [.055, .02, .065], open: true, color: COIN }, { shape: "prism", sides: 10, at: [-.35, .62, .02], size: [.055, .02, .065], open: true, color: COIN },
    { at: [.4, .51, -.04], size: [.22, .03, .17], color: CLOTH }, { at: [.4, .54, -.04], size: [.215, .03, .165], color: CLOTH_DARK }, { at: [.4, .57, -.04], size: [.21, .025, .16], color: "#86a45b" });
  return parts;
}
/** A notice board and, before it, the table that carries the model of the build. */
export function projectBoard() {
  return [post(-.76, -.46, 1.24), post(.76, -.46, 1.24), { at: [0, .62, -.46], size: [1.5, .58, .05], color: "#e9e2cf" }, { at: [0, 1.2, -.44], size: [1.62, .07, .14], color: BLUE },
    { at: [-.42, .76, -.43], size: [.46, .3, .012], color: WHITE }, { at: [.42, .76, -.43], size: [.46, .3, .012], color: WHITE }, { at: [-.42, .98, -.425], size: [.36, .04, .012], color: BLUE }, { at: [.42, .98, -.425], size: [.36, .04, .012], color: "#d8892a" },
    { at: [-.42, .84, -.425], size: [.36, .02, .012], color: "#9aa7b4" }, { at: [-.42, .9, -.425], size: [.36, .02, .012], color: "#9aa7b4" }, { at: [.42, .84, -.425], size: [.36, .02, .012], color: "#9aa7b4" }, { at: [.42, .9, -.425], size: [.36, .02, .012], color: "#9aa7b4" },
    post(-.6, .4, .3), post(.6, .4, .3), post(-.6, -.1, .3), post(.6, -.1, .3), { at: [0, .3, .15], size: [1.36, .05, .72], color: WOOD }, { at: [0, .35, .15], size: [1.22, .02, .6], color: "#9dbb79" }];
}
export const MODEL_FOOT = Object.freeze([0, .37, .1]);
const MODEL = Object.freeze({ width: .92, depth: .3, floor: .1, floors: 5 });
/** Stage 1, the frame. Always a whole model: how much of a stage is there shows in how far it has risen. */
export function dormFrame() {
  const parts = [{ at: [0, 0, 0], size: [1, .02, .4], color: "#b8b2a4" }], { width, depth, floor, floors } = MODEL;
  for (let level = 1; level <= floors; level++) parts.push({ at: [0, .02 + level * floor - .012, 0], size: [width, .012, depth], color: "#a7b0ba" });
  for (let i = 0; i < 6; i++) for (const z of [-1, 1]) parts.push({ at: [-width / 2 + .01 + i * (width - .02) / 5, .02, z * (depth / 2 - .035)], size: [.02, floors * floor, .02], color: "#c08a4d" });
  return parts;
}
/** Stage 2, walls and roof. The lounge on the ground floor stays open at the front until stage 3. */
export function dormShell() {
  const { width, depth, floor, floors } = MODEL, parts = [], top = .02 + floors * floor;
  parts.push({ at: [0, .02, -.05], size: [width + .01, floor, depth - .1], color: "#dcd6c8" }, { at: [0, .02 + floor, 0], size: [width + .01, (floors - 1) * floor, depth + .01], color: "#efe9dc" },
    { at: [0, top, 0], size: [width + .05, .03, depth + .05], color: "#566779" }, { at: [-.3, top + .03, 0], size: [.18, .06, .16], color: "#dcd6c8" }, { at: [0, .02 + floor, depth / 2 + .006], size: [width + .02, .016, .012], color: BLUE });
  for (let level = 1; level < floors; level++) for (let i = 0; i < 8; i++) parts.push({ at: [-.39 + i * .111, .045 + level * floor, depth / 2 + .006], size: [.06, .05, .006], color: "#50708f" });
  return parts;
}
export const LOUNGE_PANELS = 6;
/** Stage 3: one lit window of the lounge. */
export const loungePanel = index => [{ at: [-.38 + index * .152, .03, .13], size: [.13, .075, .012], color: "#ffd98a" }];
/** Only when the whole build is there: every window is lit and the flag is up. */
export function dormFinished() {
  const { depth, floor, floors } = MODEL, parts = [{ at: [.3, .02 + floors * floor + .03, 0], size: [.012, .22, .012], color: "#d7dee6" }, { at: [.365, .02 + floors * floor + .17, 0], size: [.13, .075, .006], color: BLUE }];
  for (let level = 1; level < floors; level++) for (let i = 0; i < 8; i++) parts.push({ at: [-.39 + i * .111, .045 + level * floor, depth / 2 + .009], size: [.06, .05, .006], color: "#ffe2a0" });
  return parts;
}
export const yardSign = () => [post(0, 0, .78, .05), { at: [0, .46, .035], size: [.5, .26, .03], color: "#f5efdf" }, { at: [0, .7, .04], size: [.54, .05, .05], color: BLUE },
  { at: [-.12, .53, .052], size: [.03, .13, .01], taper: .2, roll: 14, color: "#7f9f4c" }, { at: [-.1, .53, .053], size: [.03, .15, .01], taper: .2, roll: -10, color: "#94b25a" }, { at: [.11, .57, .053], size: [.13, .07, .01], roll: 14, taper: .7, color: "#d8892a" }];

/** The basket in the right hand while gathering; free, never worn out. */
export function basket(leaf) {
  const parts = [{ shape: "prism", sides: 10, at: [0, 0, 0], size: [.085, .12, .125], open: true, color: "#b98a4f" }, { shape: "prism", sides: 10, at: [0, .105, 0], size: [.13, .022, .134], open: true, color: "#8a6233" },
    { at: [-.122, .11, 0], size: [.016, .13, .02], roll: -18, color: "#8a6233" }, { at: [.122, .11, 0], size: [.016, .13, .02], roll: 18, color: "#8a6233" }, { at: [0, .225, 0], size: [.175, .018, .02], color: "#8a6233" }];
  for (let i = 0; i < 5; i++) parts.push(leaf ? { shape: "leaf", at: [Math.sin(i * 2.4) * .05, .09 + i * .006, Math.cos(i * 2.4) * .05], size: [.09, .014, .13], yaw: i * 70, pitch: 14, color: LEAVES[i] }
    : { at: [Math.sin(i * 2.4) * .045, .05, Math.cos(i * 2.4) * .045], size: [.02, .13 + i * .008, .02], pitch: 12, yaw: i * 72, taper: .4, color: BLADES[i % 4] });
  return parts;
}

/** Same size as the cushion it borrows its footprint from (.45 x .14 x .4), but plainly another piece: undyed cloth with woven green bands and a button. */
export const cushion = () => [{ shape: "pillow", at: [0, 0, 0], size: [.45, .14, .4], color: "#e6d5a9" }, { shape: "pillow", at: [-.11, -.0015, 0], size: [.05, .143, .385], sides: 20, color: "#86a45b" }, { shape: "pillow", at: [.11, -.0015, 0], size: [.05, .143, .385], sides: 20, color: "#86a45b" },
  { shape: "prism", sides: 10, at: [0, .132, 0], size: [.022, .014, .018], color: "#8a6233" }];
const cloth = () => [{ at: [0, 0, 0], size: [.24, .035, .18], color: CLOTH }, { at: [0, .035, 0], size: [.235, .035, .175], color: CLOTH_DARK }, { at: [0, .07, 0], size: [.23, .03, .17], color: CLOTH }];
const dyeJar = () => [{ shape: "prism", sides: 10, at: [0, 0, 0], size: [.07, .12, .06], color: "#c9622b" }, { shape: "prism", sides: 10, at: [0, .12, 0], size: [.05, .03, .05], color: "#8a6233" }];
const MADE = Object.freeze({ [LIFE_ITEM.FRAME]: deskFrame, [LIFE_ITEM.CUSHION]: cushion, [LIFE_ITEM.FABRIC]: cloth, [LIFE_ITEM.DYE]: dyeJar });
/** What a recipe makes, for the bench, the preview and the room. */
export const madeItem = itemId => MADE[itemId]?.() ?? null;
