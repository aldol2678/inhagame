// JSL-F · 6F 국제회의장 (engine-free layout).
//
// Plan: fan-shaped hall 600 with the stage on the north side and two seat blocks, lobby 601 with a
// curved glass front, meeting room 622, roof terraces on both sides. 208 seats are reduced to a
// representative count; the two-block fan arrangement is kept.

import { anchor } from "./interior-kit.js";
import { RF, addCore, addDirectory, finishFloor, floorBuilder, lobbyExit, mock, seen } from "./floor-plan.js";

const PHOTO = "JSL-PHOTO-6F-2016";
const plan = note => seen(RF, note);
const photo = note => seen(PHOTO, note);

export const JEONGSEOK_6F = Object.freeze({
  halfWidth: 20, halfDepth: 12, ceiling: 2.4, wall: 0.35,
  camera: Object.freeze({ initial: 2.6, min: 1.1, max: 3.8 }),
  accent: "#b08a4e",
  officialSeats: 208,
  trace: Object.freeze({ shell: plan("80 x 48 m outline with roof terraces on both sides"), ceiling: mock("hall height is not on the plan"), floor: mock("neutral carpet") })
});
const b = floorBuilder(JEONGSEOK_6F), H = b.H;
addCore(b, "6F");

b.mass("terrace_w", [-20, -12, -12, 6], plan("west roof terrace; shut"), { finish: "glass" });
b.mass("terrace_e", [12.15, 20, -12, 6], plan("east roof terrace; shut"), { finish: "glass" });
b.mass("north_w", [-20, -7.8, 6, 12], plan("rooms 607, 609, 610"));
b.mass("north_e", [7.8, 20, 6, 12], plan("rooms 619, 620, 621"));
b.mass("rooms_w", [-12, -8, -12, 4.3], plan("rooms 603–606"));
b.mass("rooms_e", [8, 12.15, -12, 0.3], plan("rooms 623–625"));
b.wall("room622_west", "z", 8.05, 0.3, 4.3, plan("room 622 west wall"), { gaps: [[3.3, 1.0]] });
b.wall("room622_north", "x", 4.3, 8, 12.15, plan("room 622 north wall"));
for (const [i, z, text] of [[0, 2.4, "귀빈실 구역"], [1, -1.0, "연구원 구역"], [2, -4.8, "연구원 구역"]]) b.shut(`rooms_w_door_${i}`, -7.99, z, "+x", 0.9, plan(`west room door; ${text}, closed`));
b.shut("room624_door", 7.99, -3.0, "-x", 0.9, plan("room 624 small conference room; closed"));
b.shut("terrace_w_door", -11.99, 5.15, "+x", 1.0, plan("terrace door; shut"), { tone: "glass" });
b.shut("terrace_e_door", 12.14, 5.15, "-x", 1.0, plan("terrace door; shut"), { tone: "glass" });

// ---- hall 600: fan-shaped side walls
const side = [[4.75, 4.3], [5.5, 2.9], [6.2, 0], [6.4, -3.4], [6.5, -6.85]];
for (const [name, s] of [["w", -1], ["e", 1]])
  b.polyline(`hall_side_${name}`, "curved_wall", side.map(([x, z]) => [s * x, z]), plan("fan-shaped hall wall"), { tone: "beige", step: 0.7 });
b.wall("hall_north", "x", 4.3, -4.8, 4.8, plan("hall north wall behind the stage"), { module: "beige_wall" });
b.wall("hall_south", "x", -6.85, -6.55, 6.55, plan("hall doors to lobby 601"), { module: "beige_wall", gaps: [[-2.1, 1.4], [2.1, 1.4]] });
b.put("stage", "stage", [0, 0, 3.5], [8.4, 0.26, 1.5], plan("stage on the north side"), {});
b.put("stage_screen", "panel_screen", [0, 0.7, 4.18], [3.8, 1.35, 0.08], photo("front screen"), { collide: false, face: "-z", tone: "white" });
b.put("stage_lectern", "lectern_plain", [-3.0, 0.26, 3.3], [0.5, 0.5, 0.4], mock("lectern"), {});
const seats = photo("long wood desk row with black chairs; row count reduced");
let rowCount = 0;
for (let i = 0; i < 9; i += 1) {
  const z = 1.75 - i * 0.74, outer = Math.min(5.35, 4.45 + i * 0.2);
  for (const s of [-1, 1]) {
    const mid = (0.55 + outer) / 2, half = outer - mid;
    for (const [part, x, dz] of [["in", 0.55 + half / 2, 0], ["out", mid + half / 2, 0.12]]) {
      b.put(`desk_${i}${s < 0 ? "w" : "e"}_${part}`, "conference_desk", [s * x, 0, z + dz], [half - 0.02, 0.38, 0.24], seats, {});
      b.put(`desk_${i}${s < 0 ? "w" : "e"}_${part}_seats`, "chair_row", [s * x, 0, z + dz - 0.3], [half - 0.06, 0.46, 0.3], seats, { seats: 3, facing: 0, tone: "black" });
      rowCount += 3;
    }
  }
}
export const JEONGSEOK_6F_PLACED_SEATS = rowCount;

// ---- lobby 601 with its curved glass front
const front = x => -8.0 - 2.2 * (1 - (x / 8) ** 2);
b.polyline("lobby_glass", "curved_glass", [-8, -6, -4, -2, 0, 2, 4, 6, 8].map(x => [x, front(x)]), plan("curved glass front of lobby 601"), { step: 1.1 });
b.put("lobby_column", "column_plain", [0, 0, -8], [0.4, H, 0.4], plan("column in lobby 601"));
b.put("lobby_desk", "counter", [-5.2, 0, -8.25], [1.6, 0.5, 0.55], mock("registration table"), { tone: "wood" });
b.put("lobby_sofa_a", "sofa_block", [4.4, 0, -8.5], [1.8, 0.42, 0.7], mock("lobby sofa"), { face: "+z", tone: "grey" });

// ---- 대회의실 622
b.put("room622_table", "long_desk", [10.3, 0, 1.75], [2.2, 0.38, 0.95], mock("conference table; no photo of this room"), { tone: "dark" });
b.put("room622_seats_a", "chair_row", [10.3, 0, 1.05], [2.1, 0.46, 0.32], mock("conference chairs"), { seats: 4, facing: 0, tone: "black" });
b.put("room622_seats_b", "chair_row", [10.3, 0, 2.45], [2.1, 0.46, 0.32], mock("conference chairs"), { seats: 4, facing: 180, tone: "black" });
b.put("room622_screen", "panel_screen", [12.1, 0.65, 1.75], [0.06, 0.85, 1.5], mock("wall display"), { collide: false, face: "-x", tone: "blue" });

addDirectory(b, "6F");
b.sign("s_hall", "국제회의장 600", [0, 1.62, -6.96], [2.2, 0.32], "-z", { style: "dark" });
b.sign("s_hall_way_w", "국제회의장 ↓", [-7.2, 1.7, 4.2], [1.3, 0.28], "+z", { style: "dark" });
b.sign("s_hall_way_e", "국제회의장 ↓", [7.2, 1.7, 4.2], [1.3, 0.28], "+z", { style: "dark" });
b.sign("s_622", "대회의실 622", [7.95, 1.5, 3.3], [1.2, 0.26], "-x");
b.sign("s_624", "소회의실 624 · 닫힘", [7.95, 1.45, -3.0], [1.3, 0.2], "-x", { style: "small" });
b.sign("s_terrace_w", "옥상 테라스 · 닫힘", [-11.95, 1.5, 5.15], [1.4, 0.2], "+x", { style: "small" });
b.sign("s_terrace_e", "옥상 테라스 · 닫힘", [12.1, 1.5, 5.15], [1.4, 0.2], "-x", { style: "small" });
b.sign("s_floor", "6F", [0, 1.05, 4.39], [0.75, 0.62], "+z", { style: "number" });
b.sign("s_exit", "1층 로비", [6.35, 1.5, 9.1], [1.1, 0.24], "-z");
b.put("way_header_w", "door_head", [-7.0, 1.55, 4.3], [2.0, H - 1.55, 0.1], plan("dashed opening towards the hall lobby"), { collide: false });
b.put("way_header_e", "door_head", [7.0, 1.55, 4.3], [2.0, H - 1.55, 0.1], plan("dashed opening towards the hall lobby"), { collide: false });

export const JEONGSEOK_6F_LAYOUT = finishFloor(b, {
  key: "6F", shell: JEONGSEOK_6F,
  spawn: anchor(-3.6, 5.3, 180, mock("default arrival in the lift hall")), exit: lobbyExit("6F", 6.35, 8.6),
  zones: [{ id: "hall", minX: -6.5, maxX: 6.5, trace: plan("hall 600") }, { id: "lobby601", minX: -8, maxX: 8, trace: plan("lobby 601") }],
  aisles: [
    { id: "6f_west_passage", width: 0.9, points: [{ x: -3.6, z: 5.3 }, { x: -7.35, z: 5.2 }, { x: -7.35, z: -7.4 }, { x: -3.4, z: -7.4 }] },
    { id: "6f_hall_entry", width: 0.8, points: [{ x: -2.1, z: -7.5 }, { x: -2.1, z: -5.75 }, { x: 0, z: -5.4 }, { x: 0, z: 2.2 }] }
  ]
});
