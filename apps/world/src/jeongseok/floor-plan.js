// JSL-F · shared B2–6F floor skeleton of 정석학술정보관 (engine-free).
//
// Every new floor is laid out on one coordinate system read from the published floor plans:
//   plan metres X (west → east, 0–80) and Y (south → north, 0–48), 8 m column grid
//   game units  x = (X − 40) / 2, z = (Y − 24) / 2        (1 unit ≈ 2 m)
// The basement plan is 96 m wide and starts 8 m further west, which lands on the same x. Stairs
// and lifts therefore keep the same game position on every floor, so an arrival anchor is valid in
// both the floor you leave and the floor you reach.
//
// Outline, core, atrium and room partitions come from the plans (확인). Furniture counts, clear
// heights, door widths and every transfer are game values (모식) unless an item says otherwise.

import { GAME_ADAPTATION, SOURCE_CLASS, traced } from "./interior-evidence.js";
import { anchor, freezeLayout, item, itemObstacle, shellBounds, shellObstacles } from "./interior-kit.js";

export const PLAN = Object.freeze({ width: 80, basementWidth: 96, depth: 48, grid: 8, metresPerUnit: 2 });
export const planX = X => (X - 40) / 2;
export const planZ = Y => (Y - 24) / 2;

/** Read directly from a drawing or photo by this work. */
export const seen = (ids, note) => traced(SOURCE_CLASS.OBSERVED_WORK, [].concat(ids), note);
/** Reasoned from plan geometry plus media; not labelled in any source. */
export const guess = (ids, note) => traced(SOURCE_CLASS.INFERRED, [].concat(ids), note);
/** Schematic: stands in for something no source shows. */
export const mock = note => GAME_ADAPTATION(note);

export const RF = "JSL-PLAN-RF-2026";
export const G2B = "JSL-PLAN-G2B-B1-2026";

const F = (key, label, name, subject, place) => Object.freeze({ key, label, name, subject, place, roomId: `ROOM_JEONGSEOK_${key}` });
/** Bottom to top; `place` is the short form for the location line, which a phone cuts at about 22 letters. `lift` lists the floors the temporary lift pads serve; B2 is stairs only. */
export const JEONGSEOK_FLOORS = Object.freeze([
  F("B2", "B2", "지하 2층", "보존서고 · 사물함", "B2 보존서고"),
  F("B1", "B1", "지하 1층", "열람실 · Creative Space", "B1 복도 · 열람실"),
  F("1F", "1F", "1층", "정석라운지 · I-META", "1층 라운지"),
  F("2F", "2F", "2층", "자연과학정보실", "2층 자연과학정보실"),
  F("3F", "3F", "3층", "인문과학정보실", "3층 인문과학정보실"),
  F("4F", "4F", "4층", "사회과학정보실", "4층 사회과학정보실"),
  F("5F", "5F", "5층", "리서치 스페이스 · 의학", "5층 리서치 · 의학"),
  F("6F", "6F", "6층", "국제회의장", "6층 국제회의장")
]);
export const floorOf = key => JEONGSEOK_FLOORS.find(floor => floor.key === key);
export const LIFT_FLOORS = Object.freeze(["B1", "1F", "2F", "3F", "4F", "5F", "6F"]);

// ------------------------------------------------------------------ core (same on every floor)
export const CORE = Object.freeze({
  minX: -7.8, maxX: 7.8, minZ: 4.2, maxZ: 12,
  liftHall: Object.freeze({ minX: -2.9, maxX: -1.05, minZ: 6.35, maxZ: 9.2 }),
  shafts: Object.freeze([[-4.5, -2.9, 6.35, 9.2], [-1.05, 0.5, 6.35, 9.2]]),
  singleLift: Object.freeze([-7.8, -6.15, 5.85, 7.75]),
  stair1: Object.freeze({ up: [-7.7, -6.5], down: [-6.3, -5.1], minZ: 9.2, maxZ: 11.9 }),
  stair2: Object.freeze({ up: [5.0, 6.2], down: [6.5, 7.7], minZ: 9.4, maxZ: 11.9 })
});
const transferTrace = mock("temporary floor transfer; no real stair or lift operation is claimed");
export const LIFT_ARRIVAL = anchor(-2, 5.35, 180, transferTrace);
export const STAIR_ARRIVAL = anchor(-5.35, 6.95, 180, transferTrace);
const LIFT_PADS = Object.freeze(Object.fromEntries(LIFT_FLOORS.map((key, i) =>
  [key, Object.freeze({ x: i < 4 ? -2.45 : -1.5, z: 6.72 + (i % 4) * 0.66 })])));
const STAIR_FOOT = Object.freeze({ up: Object.freeze({ x: -7.1, z: 8.72 }), down: Object.freeze({ x: -5.7, z: 8.72 }) });

/** Stair and lift links of one floor. Every link is a protected sibling-room switch. */
export function floorLinks(key) {
  const index = JEONGSEOK_FLOORS.findIndex(floor => floor.key === key);
  const link = (id, target, icon, label, position, radius, arrival) => Object.freeze({
    id: `JEONGSEOK_${key}_${id}`, target: target.roomId, kind: "switch", icon, label, position, radius, arrival, trace: transferTrace });
  const links = [];
  const above = JEONGSEOK_FLOORS[index + 1], below = JEONGSEOK_FLOORS[index - 1];
  if (above) links.push(link("STAIR_UP", above, "⬆️", `계단으로 ${above.name} 올라가기 (임시 층간 이동)`, STAIR_FOOT.up, 0.6, STAIR_ARRIVAL));
  if (below) links.push(link("STAIR_DOWN", below, "⬇️", `계단으로 ${below.name} 내려가기 (임시 층간 이동)`, STAIR_FOOT.down, 0.6, STAIR_ARRIVAL));
  if (LIFT_FLOORS.includes(key)) for (const target of LIFT_FLOORS) if (target !== key) {
    const floor = floorOf(target);
    links.push(link(`LIFT_${target}`, floor, "🛗", `승강기로 ${floor.name} 이동 (임시 층간 이동)`, LIFT_PADS[target], 0.5, LIFT_ARRIVAL));
  }
  return links;
}

// ------------------------------------------------------------------ builder
/** Collects one floor's items and signs; every helper takes rectangles as [minX, maxX, minZ, maxZ]. */
export function floorBuilder(shell) {
  const items = [], signs = [], H = shell.ceiling;
  const put = (id, module, at, size, trace, extra) => { items.push(item(id, module, at, size, trace, extra)); };
  const rect = (id, module, [x0, x1, z0, z1], height, trace, extra) =>
    put(id, module, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [x1 - x0, height, z1 - z0], trace, extra);
  const api = {
    items, signs, H, put, rect,
    /** Closed volume: a room, shaft or exterior the player cannot enter. */
    mass: (id, box, trace, extra) => rect(id, "mass", box, H, trace, extra),
    /** Straight wall along `axis` at `line`, from a to b; `gaps` are open doorways [centre, width]. */
    wall(id, axis, line, a, b, trace, { gaps = [], module = "partition", thickness = 0.14, doorHeight = 1.3, ...extra } = {}) {
      const piece = (suffix, from, to, y, height, mod, more) => {
        if (to - from < 0.02) return;
        const mid = (from + to) / 2, len = to - from;
        put(`${id}${suffix}`, mod, axis === "x" ? [mid, y, line] : [line, y, mid],
          axis === "x" ? [len, height, thickness] : [thickness, height, len], trace, { ...extra, ...more });
      };
      let from = a;
      gaps.map(([c, w]) => [c - w / 2, c + w / 2]).sort((p, q) => p[0] - q[0]).forEach(([g0, g1], i) => {
        piece(`_${i}`, from, g0, 0, H, module);
        piece(`_head_${i}`, g0, g1, doorHeight, H - doorHeight, "door_head", { collide: false });
        from = g1;
      });
      piece(`_${gaps.length}`, from, b, 0, H, module);
    },
    /** Shut door leaf drawn on a wall face; never an entrance. */
    shut(id, x, z, face, width, trace, extra = {}) {
      const alongX = face.endsWith("z");
      put(id, "door_leaf", [x, 0, z], alongX ? [width, 1.25, 0.05] : [0.05, 1.25, width], trace, { collide: false, face, ...extra });
    },
    windows(id, axis, line, a, b, face, trace, extra = {}) {
      const mid = (a + b) / 2, len = b - a, y = extra.sill ?? 0.42;
      put(id, "window_band", axis === "x" ? [mid, y, line] : [line, y, mid],
        axis === "x" ? [len, H - y - 0.22, 0.05] : [0.05, H - y - 0.22, len], trace, { collide: false, face });
    },
    /** Polyline of thin wall pieces; long spans are split so each collider hugs the slanted face. */
    polyline(id, module, points, trace, { pad = 0.1, step = 0.8, ...extra } = {}) {
      let n = 0;
      for (let i = 1; i < points.length; i += 1) {
        const [xa, za] = points[i - 1], [xb, zb] = points[i];
        const parts = Math.min(Math.abs(xb - xa), Math.abs(zb - za)) < 0.12 ? 1 : Math.max(1, Math.ceil(Math.hypot(xb - xa, zb - za) / step));
        for (let k = 0; k < parts; k += 1) {
          const at = t => [xa + (xb - xa) * t / parts, za + (zb - za) * t / parts];
          const [x0, z0] = at(k), [x1, z1] = at(k + 1), dx = x1 - x0, dz = z1 - z0;
          put(`${id}_${n}`, module, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [Math.abs(dx) + pad, H, Math.abs(dz) + pad], trace,
            { ...extra, segment: Object.freeze({ length: Math.hypot(dx, dz), yaw: Math.atan2(dx, dz) * 180 / Math.PI }) });
          n += 1;
        }
      }
    },
    /** Table with one merged chair row per side (one collider per row keeps collision small). */
    study(id, { x, z, width, depth = 0.8, chairs, alongZ = false, trace, module = "long_desk", tone = "light", chair = "black", sides = [-1, 1], detail = "core", ...extra }) {
      const table = alongZ ? [depth, 0.38, width] : [width, 0.38, depth];
      put(id, module, [x, 0, z], table, trace, { tone, detail, ...extra });
      for (const side of chairs ? sides : []) {
        const off = side * (depth / 2 + 0.2);
        put(`${id}_seats_${side < 0 ? "a" : "b"}`, "chair_row", alongZ ? [x + off, 0, z] : [x, 0, z + off],
          alongZ ? [0.32, 0.46, width - 0.1] : [width - 0.1, 0.46, 0.32], trace,
          { seats: chairs, tone: chair, detail, facing: alongZ ? (side < 0 ? 90 : -90) : (side < 0 ? 0 : 180) });
      }
    },
    /** Text plate. `face` is the side it is read from; text is drawn by floor-signs.js. */
    sign(id, lines, at, size, face, extra = {}) {
      signs.push(Object.freeze({ id, lines: Object.freeze([].concat(lines)), at: Object.freeze([...at]), size: Object.freeze([...size]), face,
        style: extra.style ?? "plate", trace: extra.trace ?? mock("game wayfinding; wording is ours, no real sign artwork") }));
    }
  };
  return api;
}

/** Stairs, lifts and toilets shared by every floor. Interiors of shafts and toilets are closed. */
export function addCore(b, key, { evidence = RF } = {}) {
  const plan = note => seen(evidence, note);
  const index = JEONGSEOK_FLOORS.findIndex(floor => floor.key === key);
  const above = JEONGSEOK_FLOORS[index + 1], below = JEONGSEOK_FLOORS[index - 1];
  const lifts = LIFT_FLOORS.includes(key);
  CORE.shafts.forEach((box, i) => b.mass(`lift_shaft_${i ? "e" : "w"}`, box, plan("facing pair of lifts"), { finish: "stone" }));
  b.mass("single_lift", CORE.singleLift, plan("fifth lift beside stair 1; served floors UNKNOWN"), { finish: "stone" });
  b.mass("core_north", [-4.5, 0.5, 9.2, 12], plan("toilets behind the lift hall"), { finish: "stone" });
  b.mass("core_toilets", [0.5, 4.9, 7.5, 12], plan("toilets and shaft"), { finish: "wall" });
  b.mass("stair1_side", [-5.0, -4.5, 8.5, 12], plan("stair 1 side wall"));
  for (const [i, x, face] of [[0, -2.9, "+x"], [1, -1.05, "-x"]]) for (const [j, z] of [[0, 7.1], [1, 8.35]])
    b.put(`lift_door_${i}${j}`, "lift_door", [x, 0, z], [0.05, 1.2, 0.72], plan("2 + 2 facing lift doors"), { collide: false, face });
  b.put("lift_door_single", "lift_door", [-7.8, 0, 6.8], [0.05, 1.2, 0.72], guess(evidence, "single lift opens west, away from the public hall; read as a goods or staff lift and kept shut"), { collide: false, face: "-x" });
  if (lifts) for (const target of LIFT_FLOORS) {
    const p = LIFT_PADS[target];
    b.put(`lift_pad_${target}`, "lift_pad", [p.x, 0, p.z], [0.72, 0.02, 0.56], mock("floor pad that stands in for the lift buttons"),
      { collide: false, current: target === key });
    b.sign(`lift_pad_text_${target}`, target, [p.x, 0.024, p.z], [0.5, 0.4], "+y", { style: target === key ? "pad-here" : "pad" });
  }
  const flight = (id, [x0, x1], minZ, maxZ, dir) => b.rect(id, "stair_flight", [x0, x1, minZ, maxZ], dir === "up" ? b.H : 0.55,
    plan("double-flight core stair; step count is a game value"), { dir });
  const closed = (id, [x0, x1], minZ) => b.rect(id, "stair_closed", [x0, x1, minZ, minZ + 0.12], 0.6, mock("flight closed on this floor"));
  const s1 = CORE.stair1, s2 = CORE.stair2;
  if (above) flight("stair1_up", s1.up, s1.minZ, s1.maxZ, "up"); else closed("stair1_up", s1.up, s1.minZ);
  if (below) flight("stair1_down", s1.down, s1.minZ, s1.maxZ, "down"); else closed("stair1_down", s1.down, s1.minZ);
  // Stair 2 is drawn but roped off: one working stair keeps the route unambiguous.
  if (above) flight("stair2_up", s2.up, s2.minZ, s2.maxZ, "up");
  if (below) flight("stair2_down", s2.down, s2.minZ, s2.maxZ, "down");
  b.rect("stair2_rope", "stair_closed", [4.95, 7.75, 9.2, 9.32], 0.6, mock("second core stair is shown but closed in the game"));
  if (above) b.sign("stair_up_text", `↑ ${above.label}`, [-7.1, 1.55, 9.1], [0.95, 0.24], "-z");
  if (below) b.sign("stair_down_text", `↓ ${below.label}`, [-5.7, 1.55, 9.1], [0.95, 0.24], "-z");
  b.put("tactile_stair", "tactile", [-6.4, 0, 8.3], [2.4, 0.01, 0.16], mock("tactile strip before the flights"), { collide: false, detail: "decor" });
}

/** Directory board on the wall opposite the lift hall: all floors, the current one highlighted. */
export function addDirectory(b, key, at = [2.4, 0.95, 7.38], face = "-z") {
  b.put("directory_board", "sign_board", [at[0], at[1] - 0.63, 7.43], [1.8, 1.26, 0.06], mock("floor directory"), { collide: false });
  b.sign("directory", [...JEONGSEOK_FLOORS].reverse().map(floor => `${floor.key === key ? "▶" : " "}${floor.label}|${floor.subject}`), at, [1.7, 1.15], face, { style: "directory" });
}

export function finishFloor(b, { key, shell, spawn, exit, links = [], aisles, zones = [], holes = [] }) {
  const floor = floorOf(key), prefix = `jsl_${key.toLowerCase()}`;
  return freezeLayout({
    roomId: floor.roomId, floor: key, shell, items: b.items, signs: Object.freeze(b.signs), holes: Object.freeze(holes),
    obstacles: [...shellObstacles(prefix, shell), ...b.items.filter(entry => entry.collide).map(entry => itemObstacle(prefix, entry))],
    bounds: shellBounds(shell), spawn, exit, portals: [...links, ...floorLinks(key)], aisles, zones
  });
}

/** Shared exit to the public lobby: every floor leaves through the same policy as the B1 rooms. */
export const lobbyExit = (key, x, z, radius = 0.85) => Object.freeze({
  id: `JEONGSEOK_${key}_TO_LOBBY`, position: Object.freeze({ x, z }), radius, trace: mock("temporary return to the public lobby") });
