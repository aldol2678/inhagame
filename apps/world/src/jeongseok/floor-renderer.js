// JSL-F · module meshes, shell dressing and lighting for the B2–6F floor scenes.
//
// Same rules as interior-renderer.js: static geometry merged per material, two non-shadowing omni
// lights per room, emissive panels instead of fixture lights, plain colours and shapes of our own.
// Engine-free apart from the cached materials, so Node tests can count every floor.

import { surface } from "../campus-render-kit.js";
import { M, glass, glow, polished } from "./interior-materials.js";

// One small shared palette: a floor is one draw call per material, so near-identical colours are
// deliberately the same material.
const C = {
  white: () => M.white(), wall: () => M.wallLight(), putty: () => surface("#bbb8ad", "paint"), cream: () => surface("#e8dec6", "paint"),
  grey: () => surface("#8a9096", "neutral"), beige: () => surface("#cdb997", "neutral"),
  red: () => surface("#b8493c", "paint"), orange: () => surface("#cf7d3a", "neutral"), yellow: () => surface("#e5bd48", "paint"),
  green: () => surface("#6fae4a", "paint"), teal: () => surface("#3f8f8a", "neutral"), blue: () => surface("#4a7fb0", "paint")
};
const LAMP = () => glow("#fffaf0", 0.8), WARM = () => glow("#ffd9a0", 0.95), SCREEN = () => glow("#4a86c8", 0.65), DAY = () => glow("#cfe4ee", 0.7);
const AMBER = () => glow("#ffbf47", 0.7), PAD = () => glow("#ffcf6a", 0.35);
const CLEAR = () => glass("#cfe8f5", 0.3), TEAL_GLASS = () => glass("#7fbdb8", 0.4);
const TONES = {
  light: () => M.lightWood(), dark: () => M.darkWood(), white: C.white, wood: () => M.wood(), cream: C.cream, grey: C.grey, black: () => M.mesh(),
  orange: C.orange, blue: C.blue, navy: C.blue, teal: C.teal, yellow: C.yellow, carpet: C.grey, patch_a: C.red, patch_b: C.teal,
  green_stool: C.green, colour: C.orange, black_high: () => M.mesh()
};
const tone = (name, fallback = "light") => (TONES[name] ?? TONES[fallback])();
const isX = face => face?.endsWith("x");
const signOf = face => face?.startsWith("-") ? -1 : 1;

/** Box on the front (`face`) of an item: `along` runs across the face, `out` away from it. */
function facePlate(b, material, e, along, y, out, [w, h, t]) {
  const [x, , z] = e.at, [ew, , ed] = e.size, s = signOf(e.face);
  if (isX(e.face)) b.box(material, [x + s * (ew / 2 + out), y, z + along], [t, h, w]);
  else b.box(material, [x + along, y, z + s * (ed / 2 + out)], [w, h, t]);
}
const block = (b, material, e) => b.box(material, [e.at[0], e.at[1] + e.size[1] / 2, e.at[2]], e.size);
const legsUnder = (b, material, x, z, w, h, d) => {
  const alongZ = d > w;
  for (const s of [-1, 1]) b.box(material, alongZ ? [x, h / 2, z + s * (d / 2 - 0.12)] : [x + s * (w / 2 - 0.12), h / 2, z], alongZ ? [w - 0.12, h, 0.05] : [0.05, h, d - 0.12]);
};
const framed = (b, e, pane, { band = null } = {}) => {
  const [x, , z] = e.at, [w, h, d] = e.size, alongZ = d > w, len = Math.max(w, d);
  b.box(pane, [x, h / 2, z], alongZ ? [0.03, h, d] : [w, h, 0.03]);
  for (const y of [0.03, h - 0.03]) b.box(M.darkMetal(), [x, y, z], alongZ ? [0.06, 0.06, d] : [w, 0.06, 0.06]);
  if (band) b.box(band, [x, h * 0.45, z], alongZ ? [0.036, 0.14, d] : [w, 0.14, 0.036]);
  const posts = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i <= posts; i += 1) {
    const t = -len / 2 + i * len / posts;
    b.box(M.darkMetal(), alongZ ? [x, h / 2, z + t] : [x + t, h / 2, z], [0.05, h, 0.05]);
  }
};
const slanted = (b, e, material, H, skirting = M.darkMetal()) => {
  const { length, yaw } = e.segment;
  b.box(material, [e.at[0], H / 2, e.at[2]], [0.1, H, length + 0.04], yaw);
  b.box(skirting, [e.at[0], 0.04, e.at[2]], [0.12, 0.08, length + 0.04], yaw);
};
const wallPiece = (b, e, material) => {
  block(b, material, e);
  if (e.at[1] === 0) b.box(M.darkMetal(), [e.at[0], 0.04, e.at[2]], [e.size[0] + 0.02, 0.08, e.size[2] + 0.02]);
};

export const FLOOR_MODULES = {
  mass(b, e) {
    if (e.finish === "glass" || e.finish === "frosted") {
      // Shut outside or service zones read as a lit glass front, never as an open way out.
      block(b, DAY(), e);
      const [x, , z] = e.at, [w, h, d] = e.size;
      for (const y of [0.04, h * 0.5, h - 0.04]) b.box(M.darkMetal(), [x, y, z], [w + 0.04, 0.06, d + 0.04]);
      return;
    }
    wallPiece(b, e, e.finish === "stone" ? C.white() : C.wall());
    // Grey dado on the core, as in the 2026 lift hall photo.
    if (e.finish === "stone") b.box(C.putty(), [e.at[0], 0.3, e.at[2]], [e.size[0] + 0.012, 0.6, e.size[2] + 0.012]);
  },
  partition(b, e) { wallPiece(b, e, M.wallLight()); },
  stone_wall(b, e) { wallPiece(b, e, C.grey()); },
  beige_wall(b, e) { wallPiece(b, e, C.beige()); },
  door_head(b, e) { block(b, M.wallLight(), e); },
  curved_wall(b, e, _detail, H) { slanted(b, e, e.tone === "beige" ? C.beige() : M.white(), H); },
  glass_screen(b, e) { framed(b, e, CLEAR(), { band: C.white() }); },
  frosted_screen(b, e) { framed(b, e, DAY()); },
  teal_screen(b, e) { framed(b, e, TEAL_GLASS()); },
  teal_door_screen(b, e) { framed(b, e, TEAL_GLASS()); },
  grille(b, e) {
    const [x, , z] = e.at, [w, h] = e.size;
    for (let i = 0; i <= Math.round(w / 0.22); i += 1) b.box(M.steel(), [x - w / 2 + i * w / Math.round(w / 0.22), h / 2, z], [0.03, h, 0.03]);
    for (const y of [0.05, h * 0.5, h - 0.05]) b.box(M.darkMetal(), [x, y, z], [w, 0.05, 0.06]);
  },
  door_leaf(b, e) {
    const [w, h] = isX(e.face) ? [e.size[2], e.size[1]] : [e.size[0], e.size[1]];
    facePlate(b, M.darkMetal(), e, 0, h / 2, 0.0, [w + 0.12, h + 0.06, 0.03]);
    facePlate(b, e.tone === "glass" ? DAY() : C.putty(), e, 0, h / 2, 0.012, [w, h, 0.03]);
    facePlate(b, M.steel(), e, w * 0.34, h * 0.45, 0.035, [0.04, 0.16, 0.03]);
    if (w > 1.1) facePlate(b, M.darkMetal(), e, 0, h / 2, 0.022, [0.025, h, 0.03]);
  },
  window_band(b, e, detail) {
    const len = isX(e.face) ? e.size[2] : e.size[0], y = e.at[1] + e.size[1] / 2;
    facePlate(b, DAY(), e, 0, y, -0.02, [len, e.size[1], 0.03]);
    const step = detail === "low" ? 2.4 : 1.2, n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i += 1) facePlate(b, M.darkMetal(), e, -len / 2 + i * len / n, y, 0.0, [0.05, e.size[1], 0.05]);
    for (const dy of [-0.5, 0.5]) facePlate(b, M.darkMetal(), e, 0, y + dy * e.size[1], 0.0, [len, 0.05, 0.06]);
  },
  // ---- seats and tables
  chair_row(b, e, detail) {
    const [x, , z] = e.at, alongZ = e.size[2] > e.size[0], len = Math.max(e.size[0], e.size[2]);
    const r = e.facing * Math.PI / 180, bx = -Math.sin(r) * 0.14, bz = -Math.cos(r) * 0.14;
    const stool = e.tone === "green_stool", tall = e.tone === "black_high", mat = e.tone === "white" ? M.white() : tone(e.tone, "black");
    for (let i = 0; i < e.seats; i += 1) {
      const t = -len / 2 + (i + 0.5) * len / e.seats, cx = alongZ ? x : x + t, cz = alongZ ? z + t : z;
      if (stool) b.cylinder(mat, [cx, 0.235, cz], 0.13, 0.05, 8);
      else {
        b.box(mat, [cx, 0.23, cz], [0.3, 0.05, 0.3], e.facing);
        b.box(mat, [cx + bx, tall ? 0.46 : 0.38, cz + bz], [0.3, tall ? 0.44 : 0.26, 0.04], e.facing);
      }
      if (detail !== "low" || stool) b.box(M.steel(), [cx, 0.105, cz], [0.05, 0.21, 0.05], e.facing);
    }
  },
  long_desk(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size;
    b.box(tone(e.tone), [x, h - 0.02, z], [w, 0.04, d]);
    legsUnder(b, e.tone === "white" ? M.steel() : M.mesh(), x, z, w, h - 0.04, d);
  },
  reading_desk(b, e, detail) {
    FLOOR_MODULES.long_desk(b, e);
    const [x, , z] = e.at, [w, h] = e.size;
    b.box(M.mesh(), [x, h + 0.05, z], [w - 0.1, 0.1, 0.03]); // low black divider rail
    if (detail !== "low") for (let i = 0; i < 5; i += 1) b.box(LAMP(), [x - w / 2 + (i + 0.5) * w / 5, h + 0.004, z + 0.1], [0.05, 0.008, 0.05]);
  },
  lamp_table(b, e) {
    FLOOR_MODULES.long_desk(b, e);
    const [x, , z] = e.at, [w, h] = e.size;
    for (const s of [-0.5, 0.5]) {
      b.cylinder(M.steel(), [x + s * w * 0.5, h + 0.11, z], 0.015, 0.22, 5);
      b.cylinder(WARM(), [x + s * w * 0.5, h + 0.26, z], 0.09, 0.09, 8);
    }
  },
  conference_desk(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size;
    b.box(M.wood(), [x, h - 0.02, z], [w, 0.04, d]);
    b.box(M.lightWood(), [x, h / 2, z + d / 2 - 0.015], [w, h - 0.02, 0.03]);
  },
  desk_bank(b, e, detail) {
    const [x, , z] = e.at, [w, h, d] = e.size, back = z - signOf(e.face) * (d / 2 - 0.02);
    b.box(M.lightWood(), [x, 0.36, z], [w, 0.04, d]);
    b.box(M.lightWood(), [x, 0.5, back], [w, 0.24, 0.03]);
    for (let i = 0; i <= e.count; i += 1) b.box(M.wood(), [x - w / 2 + i * w / e.count, h / 2, z], [0.03, h, d]);
    if (detail !== "low") for (let i = 0; i < e.count; i += 1) b.box(LAMP(), [x - w / 2 + (i + 0.5) * w / e.count, h - 0.05, back + signOf(e.face) * 0.03], [0.36, 0.02, 0.04]);
  },
  pc_bank(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, s = signOf(e.face);
    b.box(M.white(), [x, 0.36, z], [w, 0.04, d]);
    b.box(e.tone === "grey" ? C.grey() : C.red(), [x, 0.46, z - s * (d / 2 - 0.02)], [w, 0.28, 0.03]);
    for (let i = 0; i <= e.count; i += 1) b.box(e.tone === "grey" ? C.grey() : C.red(), [x - w / 2 + i * w / e.count, h / 2, z], [0.03, h, d]);
    for (let i = 0; i < e.count; i += 1) {
      const px = x - w / 2 + (i + 0.5) * w / e.count;
      b.box(M.mesh(), [px, 0.53, z - s * 0.08], [0.44, 0.27, 0.03]);
      b.box(SCREEN(), [px, 0.53, z - s * 0.062], [0.4, 0.23, 0.005]);
    }
  },
  sofa_block(b, e) {
    const mat = tone(e.tone, "grey"), [x, , z] = e.at, [w, h, d] = e.size, s = signOf(e.face);
    b.box(mat, [x, h / 2 - 0.05, z], [w, h - 0.1, d]);
    if (isX(e.face)) b.box(mat, [x - s * (w / 2 - 0.1), h, z], [0.2, 0.4, d]);
    else b.box(mat, [x, h, z - s * (d / 2 - 0.1)], [w, 0.4, 0.2]);
  },
  easy_chair(b, e) {
    const mat = tone(e.tone), [x, , z] = e.at, [w, , d] = e.size, s = signOf(e.face);
    b.box(mat, [x, 0.2, z], [w * 0.86, 0.14, d * 0.86]);
    b.box(mat, [x, 0.4, z - s * (d / 2 - 0.08)], [w * 0.86, 0.34, 0.1]);
    for (const k of [-1, 1]) b.box(M.darkWood(), [x + k * (w / 2 - 0.05), 0.16, z], [0.05, 0.32, d * 0.8]);
  },
  recliner_row(b, e) {
    const [x, , z] = e.at, [w, , d] = e.size, s = signOf(e.face);
    for (let i = 0; i < e.count; i += 1) {
      const cz = z - d / 2 + (i + 0.5) * d / e.count;
      b.box(C.blue(), [x, 0.2, cz], [w * 0.9, 0.18, d / e.count - 0.16]);
      b.box(C.blue(), [x - s * (w / 2 - 0.1), 0.42, cz], [0.16, 0.42, d / e.count - 0.16]);
      b.box(C.grey(), [x + s * (w / 2 - 0.08), 0.26, cz], [0.2, 0.06, d / e.count - 0.2]);
    }
  },
  beanbag(b, e) { b.sphere(tone(e.tone), [e.at[0], 0.13, e.at[2]], e.size[0] * 0.5, 5, 8); },
  stool(b, e) { b.cylinder(tone(e.tone), [e.at[0], e.size[1] / 2, e.at[2]], Math.min(e.size[0], e.size[2]) / 2, e.size[1], 10); },
  bench_block(b, e) { block(b, M.lightWood(), e); },
  counter(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size;
    b.box(tone(e.tone), [x, h / 2, z], [w, h, d]);
    b.box(e.tone === "white" ? M.lightWood() : M.white(), [x, h + 0.02, z], [w + 0.06, 0.04, d + 0.06]);
    b.box(M.mesh(), [x + Math.min(0.5, w * 0.2), h + 0.17, z], [0.36, 0.24, 0.04]);
  },
  // ---- shelving and stores
  stack_row(b, e, detail) {
    const [x, , z] = e.at, [w, h, d] = e.size, alongZ = d > w, len = Math.max(w, d), deep = Math.min(w, d);
    const put = (mat, t, y, o, size) => b.box(mat, alongZ ? [x + o, y, z + t] : [x + t, y, z + o], alongZ ? [size[2], size[1], size[0]] : size);
    put(C.grey(), 0, h / 2, 0, [len - 0.08, h, deep * 0.2]);
    for (const y of [0.05, 0.34, 0.63, h - 0.02]) put(C.grey(), 0, y, 0, [len - 0.08, 0.03, deep]);
    for (const s of [-1, 1]) {
      put(C.orange(), s * (len / 2 - 0.03), h / 2, 0, [0.05, h + 0.03, deep + 0.03]);
      put((e.accent ? surface(e.accent, "paint") : C.white()), s * (len / 2 + 0.002), h - 0.2, 0, [0.01, 0.16, deep * 0.7]);
    }
    const books = ["#8a4f45", "#4f6480", "#6d7a5b", "#b59a63", "#7c7288"];
    const bays = detail === "low" ? 2 : Math.max(2, Math.round(len / 1.4));
    for (const s of [-1, 1]) for (let shelf = 0; shelf < 3; shelf += 1) for (let i = 0; i < bays; i += 1) {
      const span = (len - 0.2) / bays, fill = 0.72 + ((i * 7 + shelf * 5 + (s > 0 ? 3 : 0)) % 4) * 0.07;
      put(surface(books[(i + shelf * 2 + (s > 0 ? 1 : 0)) % books.length], "paint"), -len / 2 + 0.1 + span * (i + fill / 2), 0.17 + shelf * 0.29, s * deep * 0.27, [span * fill, 0.2, deep * 0.3]);
    }
  },
  low_shelf(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, s = signOf(e.face);
    block(b, M.lightWood(), e);
    const colors = [C.red(), C.yellow(), C.blue(), C.green(), C.orange()];
    for (let shelf = 0; shelf < 3; shelf += 1) for (let i = 0; i < 8; i += 1)
      b.box(colors[(i + shelf) % 5], [x - w / 2 + (i + 0.5) * w / 8, 0.17 + shelf * h / 3.3, z + s * (d / 2)], [w / 8 - 0.06, 0.18, 0.03]);
  },
  mobile_rack(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, s = signOf(e.handle);
    b.box(C.putty(), [x, h / 2 + 0.04, z], [w * 0.84, h - 0.08, d]);
    b.box(C.teal(), [x, h / 2, z + s * (d / 2 + 0.015)], [w * 0.88, h, 0.04]);
    for (const a of [0, 60, 120]) { // three-arm wheel handle, seen from the glass
      const r = a * Math.PI / 180;
      b.box(M.steel(), [x, h * 0.52, z + s * (d / 2 + 0.06)], [Math.max(0.04, Math.abs(Math.cos(r)) * 0.36), Math.max(0.04, Math.abs(Math.sin(r)) * 0.36), 0.03]);
    }
    b.box(M.darkMetal(), [x, 0.02, z], [w, 0.04, d]);
  },
  locker_bank(b, e, detail) {
    const len = isX(e.face) ? e.size[2] : e.size[0], h = e.size[1], columns = detail === "low" ? Math.ceil(e.columns / 2) : e.columns;
    block(b, C.cream(), e);
    for (let i = 0; i <= columns; i += 1) facePlate(b, C.putty(), e, -len / 2 + i * len / columns, h / 2, 0.004, [0.02, h, 0.012]);
    for (let r = 1; r < 4; r += 1) facePlate(b, C.putty(), e, 0, r * h / 4, 0.004, [len, 0.02, 0.012]);
  },
  shop_shelf(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, colors = [C.red(), C.yellow(), C.blue(), C.green()];
    b.box(M.white(), [x, h / 2, z], [w, h, d * 0.3]);
    for (let r = 0; r < 3; r += 1) {
      b.box(M.white(), [x, 0.05 + r * h / 3, z], [w, 0.03, d]);
      for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) b.box(colors[(i + r) % 4], [x - w / 2 + (i + 0.5) * w / 6, 0.15 + r * h / 3, z + s * d * 0.3], [w / 6 - 0.05, 0.16, d * 0.3]);
    }
  },
  fridge(b, e) {
    const len = isX(e.face) ? e.size[2] : e.size[0], h = e.size[1];
    block(b, C.white(), e);
    facePlate(b, DAY(), e, 0, h * 0.52, 0.004, [len - 0.12, h * 0.8, 0.01]);
    for (let r = 0; r < 3; r += 1) facePlate(b, [C.red(), C.blue(), C.green()][r], e, 0, h * (0.26 + r * 0.24), 0.012, [len - 0.2, 0.12, 0.01]);
  },
  copier(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size;
    b.box(C.putty(), [x, h / 2, z], [w, h, d]);
    b.box(M.mesh(), [x, h + 0.04, z], [w, 0.08, d]);
    b.box(SCREEN(), [x + w * 0.25, h + 0.085, z - d * 0.3], [0.16, 0.01, 0.1]);
  },
  // ---- fixtures
  column_plain(b, e) { wallPiece(b, e, M.white()); },
  column_round_white(b, e, detail) {
    const [x, , z] = e.at, [w, h] = e.size;
    b.cylinder(M.white(), [x, h / 2, z], w / 2, h, detail === "low" ? 10 : 16);
    b.cylinder(M.darkMetal(), [x, 0.05, z], w / 2 + 0.02, 0.1, detail === "low" ? 10 : 16);
  },
  floor_patch(b, e) {
    const mat = tone(e.tone);
    b.box(mat, [e.at[0], 0.004, e.at[2]], [e.size[0], 0.008, e.size[2]]);
  },
  tactile(b, e) { b.box(C.yellow(), [e.at[0], 0.008, e.at[2]], [e.size[0], 0.012, e.size[2]]); },
  flap_gate(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size;
    b.box(M.metal(), [x, h / 2, z], [w, h, d]);
    b.box(M.mesh(), [x, h + 0.01, z], [w, 0.03, d + 0.02]);
    for (const s of [-1, 1]) b.box(SCREEN(), [x, h * 0.55, z + s * (d / 2 + 0.004)], [0.05, h * 0.7, 0.008]);
  },
  security_frame(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size;
    for (const s of [-1, 1]) b.box(M.white(), [x, h / 2, z + s * (d / 2 - 0.04)], [w, h, 0.08]);
    b.box(M.white(), [x, h - 0.04, z], [w, 0.08, d]);
    b.box(CLEAR(), [x, h / 2, z], [0.03, h - 0.1, d - 0.1]);
  },
  glass_door_open(b, e) {
    const [x, , z] = e.at, [w, h] = e.size;
    for (const s of [-1, 1]) {
      b.box(M.darkMetal(), [x + s * (w / 2), h / 2, z], [0.08, h, 0.18]);
      b.box(CLEAR(), [x + s * (w / 2 - 0.06), h / 2, z - 0.42], [0.03, h - 0.06, 0.74]); // leaves held open
    }
  },
  panel_screen(b, e) {
    const len = isX(e.face) ? e.size[2] : e.size[0], y = e.at[1] + e.size[1] / 2;
    block(b, M.mesh(), e);
    facePlate(b, e.tone === "white" ? DAY() : SCREEN(), e, 0, y, 0.003, [len - 0.08, e.size[1] - 0.08, 0.006]);
  },
  poster_board(b, e) {
    block(b, M.mesh(), e);
    facePlate(b, C.white(), e, -0.17, e.at[1] + e.size[1] / 2, 0.004, [0.3, e.size[1] - 0.14, 0.008]);
    facePlate(b, C.blue(), e, 0.18, e.at[1] + e.size[1] / 2, 0.004, [0.3, e.size[1] - 0.14, 0.008]);
  },
  kiosk_row(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, s = signOf(e.face);
    for (let i = 0; i < e.count; i += 1) {
      const px = x - w / 2 + (i + 0.5) * w / e.count;
      b.box(M.white(), [px, h * 0.36, z - s * d * 0.15], [0.22, h * 0.72, d * 0.5]);
      b.box(M.mesh(), [px, h * 0.86, z], [0.38, 0.3, 0.05]);
      b.box(SCREEN(), [px, h * 0.86, z + s * 0.03], [0.33, 0.25, 0.006]);
    }
  },
  sign_board(b, e) { block(b, M.steel(), e); },
  whiteboard(b, e) {
    const [x, , z] = e.at, [w, h] = e.size;
    b.box(M.white(), [x, h * 0.62, z], [w, h * 0.68, 0.04]);
    for (const s of [-1, 1]) { b.box(M.steel(), [x + s * w / 2, h / 2, z], [0.04, h, 0.04]); b.box(M.steel(), [x + s * w / 2, 0.02, z], [0.04, 0.04, 0.4]); }
  },
  low_screen(b, e) { block(b, C.grey(), e); },
  piano(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, black = M.mesh();
    b.box(black, [x, h / 2 + 0.05, z + d * 0.2], [w, h + 0.1, d * 0.6]);
    b.box(black, [x, 0.33, z - d * 0.25], [w, 0.06, d * 0.5]);
    b.box(M.white(), [x, 0.365, z - d * 0.3], [w - 0.12, 0.015, d * 0.28]);
  },
  studio_set(b, e, _detail, H) {
    const [x, , z] = e.at, [w, , d] = e.size;
    b.box(C.green(), [x, H * 0.42, z + d / 2 - 0.03], [w, H * 0.7, 0.04]);
    b.box(M.white(), [x, 0.36, z - 0.05], [w * 0.6, 0.04, 0.4]);
    legsUnder(b, M.steel(), x, z - 0.05, w * 0.6, 0.34, 0.4);
    for (const s of [-1, 1]) { b.box(M.steel(), [x + s * w * 0.42, 0.6, z - d * 0.35], [0.03, 1.2, 0.03]); b.box(LAMP(), [x + s * w * 0.42, 1.2, z - d * 0.32], [0.26, 0.2, 0.04]); }
  },
  media_wall(b, e) {
    const len = isX(e.face) ? e.size[2] : e.size[0], [, h] = e.size, y = e.at[1] + h / 2;
    block(b, M.mesh(), e);
    // Abstract colour fields only: no real exhibition image.
    const colors = ["#22406f", "#3a7f9f", "#22406f", "#6fb0b5", "#3a7f9f"], n = Math.max(3, Math.round(len / 0.8));
    for (let i = 0; i < n; i += 1) facePlate(b, glow(colors[(i * 2) % 5], 0.85), e, -len / 2 + (i + 0.5) * len / n, y, 0.004, [len / n, h - 0.06, 0.008]);
    for (let i = 0; i < n; i += 1) facePlate(b, WARM(), e, -len / 2 + (i + 0.5) * len / n, y - h * 0.3 + (i % 3) * h * 0.2, 0.01, [len / n * 0.7, 0.04, 0.008]);
  },
  dark_ceiling(b, e) {
    block(b, M.mesh(), e);
    const [x, y, z] = e.at, [w, , d] = e.size;
    for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) b.cylinder(WARM(), [x - w / 2 + (i + 0.5) * w / 6, y - 0.012, z + s * d * 0.3], 0.07, 0.02, 8);
  },
  stage(b, e) {
    block(b, M.wood(), e);
    b.box(M.darkWood(), [e.at[0], e.size[1] - 0.02, e.at[2] - e.size[2] / 2 - 0.01], [e.size[0], 0.05, 0.03]);
  },
  lectern_plain(b, e) {
    const [x, y, z] = e.at, [w, h, d] = e.size;
    b.box(M.wood(), [x, y + h / 2, z], [w, h, d]);
    b.box(M.lightWood(), [x, y + h + 0.02, z], [w + 0.06, 0.04, d + 0.04]);
  },
  study_box(b, e) {
    // A shut glass room: glass on the side people see, a round table and a whiteboard inside.
    const [x, , z] = e.at, [w, h, d] = e.size, s = signOf(e.open), alongX = isX(e.open);
    const pane = CLEAR(), wall = M.wallLight();
    for (const k of [-1, 1]) b.box(wall, alongX ? [x, h / 2, z + k * (d / 2 - 0.03)] : [x + k * (w / 2 - 0.03), h / 2, z], alongX ? [w, h, 0.06] : [0.06, h, d]);
    const fx = x + (alongX ? s * (w / 2 - 0.02) : 0);
    b.box(pane, [fx, h / 2, z], [0.03, h, d - 0.1]);
    b.box(C.white(), [fx, h * 0.45, z], [0.036, 0.12, d - 0.1]);
    for (const y of [0.03, h - 0.03]) b.box(M.darkMetal(), [fx, y, z], [0.06, 0.06, d]);
    b.box(M.darkMetal(), [fx, h / 2, z + d * 0.18], [0.05, h, 0.04]);
    b.cylinder(M.white(), [x, 0.36, z], 0.3, 0.04, 10);
    b.cylinder(M.steel(), [x, 0.17, z], 0.03, 0.34, 5);
    for (const [dx, dz] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) b.cylinder(C.teal(), [x + dx, 0.12, z + dz], 0.12, 0.24, 7);
    b.box(M.white(), [x - s * (w / 2 - 0.06), h * 0.42, z], [0.03, 0.5, d * 0.6]);
  },
  // ---- core
  lift_door(b, e) {
    const w = e.size[2], h = e.size[1];
    facePlate(b, M.darkMetal(), e, 0, h / 2, 0, [w + 0.14, h + 0.08, 0.03]);
    for (const s of [-1, 1]) facePlate(b, M.metal(), e, s * w / 4, h / 2, 0.012, [w / 2 - 0.015, h, 0.03]);
    facePlate(b, M.mesh(), e, 0, h + 0.13, 0.0, [0.34, 0.1, 0.03]);
    facePlate(b, AMBER(), e, 0, h + 0.13, 0.018, [0.1, 0.05, 0.006]);
    facePlate(b, M.steel(), e, w / 2 + 0.16, 0.6, 0, [0.08, 0.16, 0.03]);
  },
  lift_pad(b, e) {
    b.box(e.current ? C.grey() : PAD(), [e.at[0], 0.008, e.at[2]], [e.size[0], 0.012, e.size[2]]);
  },
  stair_flight(b, e, detail) {
    const [x, , z] = e.at, [w, h, d] = e.size, steps = detail === "low" ? 6 : 10, up = e.dir === "up";
    const z0 = z - d / 2, tread = d / steps, stone = C.putty();
    for (let i = 0; i < steps; i += 1) {
      const top = up ? (i + 1) * (h - 0.1) / steps : 0.02;
      if (up) b.box(stone, [x, top / 2, z0 + (i + 0.5) * tread], [w, top, tread]);
      if (detail !== "low" || i % 2 === 0) b.box(M.darkMetal(), [x, (up ? top : 0.02) + 0.005, z0 + i * tread + 0.03], [w, 0.012, 0.05]);
    }
    if (!up) { // the well going down is closed off by a dark ramp-shaped recess behind a rail
      b.box(M.mesh(), [x, 0.012, z + 0.1], [w, 0.02, d - 0.2]);
      b.box(M.wallLight(), [x, h / 2, z0 + d - 0.05], [w, h, 0.08]);
    }
    for (const s of [-1, 1]) {
      const rail = up ? 0.62 : 0.5;
      b.box(M.steel(), [x + s * (w / 2 - 0.02), rail, z0 + 0.03], [0.04, up ? 1.2 : 1, 0.04]);
      b.box(M.wood(), [x + s * (w / 2 - 0.02), up ? 1.2 : 1, z0 + (up ? 0.35 : d / 2)], [0.05, 0.05, up ? 0.7 : d]);
    }
  },
  stair_closed(b, e) {
    const [x, , z] = e.at, [w, h, d] = e.size, alongZ = d > w, len = Math.max(w, d);
    for (const s of [-1, 1]) b.box(M.steel(), alongZ ? [x, h / 2, z + s * (len / 2 - 0.04)] : [x + s * (len / 2 - 0.04), h / 2, z], [0.06, h, 0.06]);
    for (const y of [h * 0.55, h * 0.9]) b.box(C.red(), [x, y, z], alongZ ? [0.03, 0.04, len] : [len, 0.04, 0.03]);
  },
  atrium(b, e, detail) {
    const [x, , z] = e.at, [w, , d] = e.size, W = w / 2 + 0.1, north = z + d / 2 + 0.1, south = -8.25, H = 1.9, floors = 5;
    const teal = TEAL_GLASS(), slab = M.white(), sky = DAY(), mull = M.darkMetal();
    const bottom = -(e.level - 1) * H, top = (floors - e.level + 1) * H;
    for (let f = 1; f <= floors; f += 1) {
      const y = (f - e.level) * H;
      for (const s of [-1, 1]) {
        b.box(slab, [x + s * (W + 0.02), y - 0.08, (south + north) / 2], [0.16, 0.3, north - south]);
        if (f !== e.level) b.box(teal, [x + s * (W + 0.02), y + H / 2, (south + north) / 2], [0.03, H, north - south]);
      }
      b.box(slab, [x, y - 0.08, north + 0.02], [2 * W, 0.3, 0.16]);
      if (f !== e.level) b.box(teal, [x, y + H / 2, north + 0.02], [2 * W, H, 0.03]);
    }
    // Curved glass front over the full height, brighter than the room behind it.
    const n = detail === "low" ? 6 : 12, front = t => south - 2.4 * (1 - t * t), mid = (bottom + top) / 2, tall = top - bottom;
    for (let i = 0; i < n; i += 1) {
      const t0 = -1 + 2 * i / n, t1 = -1 + 2 * (i + 1) / n, x0 = x + t0 * W, x1 = x + t1 * W, z0 = front(t0), z1 = front(t1);
      const yaw = Math.atan2(x1 - x0, z1 - z0) * 180 / Math.PI, length = Math.hypot(x1 - x0, z1 - z0);
      b.box(sky, [(x0 + x1) / 2, mid, (z0 + z1) / 2], [0.04, tall, length], yaw);
      b.box(mull, [x0, mid, z0 + 0.05], [0.07, tall, 0.07]);
      for (let y = bottom + 0.95; y < top; y += detail === "low" ? 1.9 : 0.95) b.box(mull, [(x0 + x1) / 2, y, (z0 + z1) / 2 + 0.04], [0.05, 0.05, length], yaw);
    }
    b.box(polished(), [x, bottom - 0.05, (south - 2.4 + north) / 2], [2 * W, 0.1, north - south + 2.4]);
    b.box(M.ceiling(), [x, top + 0.05, (south - 2.4 + north) / 2], [2 * W, 0.1, north - south + 2.4]);
    for (const dx of [-4, 0, 4]) b.box(LAMP(), [x + dx, top - 0.01, -4.5], [0.25, 0.02, 6]);
    for (const [dx, dz] of [[-5, -3], [5, -3], [-5, -7], [5, -7]]) { // lobby planters far below
      b.box(M.planter(), [x + dx, bottom + 0.2, dz], [1.6, 0.4, 1.2]);
      for (const k of [-0.35, 0.35]) b.sphere(k < 0 ? M.foliage() : M.foliageLight(), [x + dx + k, bottom + 0.75, dz], 0.45, 4, 6);
    }
  }
};

// ------------------------------------------------------------------ shell and ceiling lights
const FLOORS = {
  B2: C.putty, B1: C.cream, "1F": polished, "5F": C.cream,
  "2F": () => surface("#9a9c9b", "neutral"), "3F": () => surface("#8f979a", "neutral"), "4F": () => surface("#9b9893", "neutral"), "6F": () => surface("#8d8579", "neutral")
};

function rectsAround([W, D], hole) {
  if (!hole) return [[-W, W, -D, D]];
  const [x0, x1, z0, z1] = hole;
  return [[-W, x0, -D, D], [x1, W, -D, D], [x0, x1, z1, D], [x0, x1, -D, z0]].filter(([a, b, c, d]) => b - a > 0.01 && d - c > 0.01);
}

export function floorDressing(b, layout, detail) {
  const { halfWidth: W, halfDepth: D, ceiling: H, wall: T } = layout.shell;
  const [hole] = layout.holes ?? [];
  const floor = FLOORS[layout.floor]();
  for (const [x0, x1, z0, z1] of rectsAround([W + T, D + T], hole)) {
    b.box(floor, [(x0 + x1) / 2, -0.05, (z0 + z1) / 2], [x1 - x0, 0.1, z1 - z0]);
    b.box(M.ceiling(), [(x0 + x1) / 2, H + 0.1, (z0 + z1) / 2], [x1 - x0, 0.2, z1 - z0]);
  }
  const wall = M.wallLight();
  b.box(wall, [0, H / 2, D + T / 2], [2 * W + 2 * T, H, T]);
  b.box(wall, [0, H / 2, -D - T / 2], [2 * W + 2 * T, H, T]);
  for (const s of [-1, 1]) b.box(wall, [s * (W + T / 2), H / 2, 0], [T, H, 2 * D]);
  // Linear ceiling lights, skipped above closed volumes and the atrium.
  const solid = layout.items.filter(entry => ["mass", "study_box", "atrium", "dark_ceiling", "stair_flight"].includes(entry.module));
  const covered = (x, z) => solid.some(({ at, size }) => Math.abs(x - at[0]) < size[0] / 2 + 0.1 && Math.abs(z - at[2]) < size[2] / 2 + 0.2);
  const lamp = LAMP(), stepX = 3.2, stepZ = detail === "low" ? 2.8 : 1.8;
  for (let x = -W + 1.6; x < W; x += stepX) for (let z = -D + 0.7; z < D; z += stepZ) {
    if (covered(x, z)) continue;
    // Shorten the fitting where one end would run into a wall.
    const x0 = covered(x - 1.2, z) ? x : x - 1.2, x1 = covered(x + 1.2, z) ? x : x + 1.2;
    if (x1 > x0) b.box(lamp, [(x0 + x1) / 2, H - 0.012, z], [x1 - x0, 0.02, 0.13]);
  }
  // Recessed light coffer of the lift hall.
  b.box(LAMP(), [-1.97, H - 0.008, 7.8], [1.1, 0.03, 1.9]);
  // Amber pads and frames: every transfer keeps the same "temporary" marking as the lobby.
  const pad = PAD(), amber = AMBER();
  for (const { position: { x, z }, id } of [layout.exit, ...layout.portals]) {
    if (id.includes("_LIFT_")) continue;
    b.box(pad, [x, 0.008, z], [1.0, 0.012, 0.62]);
    for (const [dx, dz, w, d] of [[0, 0.36, 1.12, 0.05], [0, -0.36, 1.12, 0.05], [0.56, 0, 0.05, 0.76], [-0.56, 0, 0.05, 0.76]]) b.box(amber, [x + dx, 0.011, z + dz], [w, 0.014, d]);
  }
  for (const link of layout.portals.filter(portal => portal.doorWall !== undefined)) {
    const { x } = link.position, z = link.doorWall;
    b.box(M.darkMetal(), [x, 1.34, z], [1.6, 0.08, 0.08]);
    for (const s of [-1, 1]) {
      b.box(M.darkMetal(), [x + s * 0.76, 0.65, z], [0.08, 1.3, 0.08]);
      b.box(CLEAR(), [x + s * 0.36, 0.65, z + 0.01], [0.7, 1.28, 0.03]);
    }
    b.box(DAY(), [x, 0.65, z - 0.01], [1.44, 1.3, 0.02]);
  }
}

const warm = [1, 0.96, 0.9], cool = [0.95, 0.98, 1];
const floorLight = (ambient, clear, lights) => ({ ambient, clear, lights });
export const FLOOR_LIGHTING = {
  B2: floorLight([0.56, 0.58, 0.6], [0.12, 0.13, 0.14], [[-5, 1.4, 2.5, cool, 0.6, 14], [5, 1.4, 5, cool, 0.7, 14]]),
  B1: floorLight([0.74, 0.74, 0.72], [0.2, 0.2, 0.2], [[-4, 1.55, 5.2, cool, 0.7, 20], [15, 1.55, 1, warm, 0.8, 18]]),
  "1F": floorLight([0.74, 0.74, 0.73], [0.2, 0.2, 0.2], [[-13, 1.7, 1.5, warm, 0.75, 18], [12.5, 1.7, 2.5, cool, 0.8, 18]]),
  "2F": floorLight([0.74, 0.74, 0.73], [0.62, 0.72, 0.78], [[-12, 1.55, 0.8, warm, 0.75, 20], [12, 1.55, 0.8, warm, 0.75, 20]]),
  "3F": floorLight([0.74, 0.74, 0.73], [0.62, 0.72, 0.78], [[-12, 1.55, 0.8, warm, 0.75, 20], [12, 1.55, 0.8, warm, 0.75, 20]]),
  "4F": floorLight([0.74, 0.74, 0.73], [0.62, 0.72, 0.78], [[-12, 1.55, 0.8, warm, 0.75, 20], [12, 1.55, 0.8, warm, 0.75, 20]]),
  "5F": floorLight([0.74, 0.74, 0.72], [0.62, 0.72, 0.78], [[-13, 1.55, 0.5, warm, 0.8, 18], [10.5, 1.55, 0.5, cool, 0.8, 16]]),
  "6F": floorLight([0.66, 0.65, 0.62], [0.2, 0.2, 0.2], [[0, 2.0, -1.5, warm, 0.85, 18], [0, 1.9, 5.3, cool, 0.6, 16]])
};
