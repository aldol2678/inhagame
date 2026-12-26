// JSL-F · 2F–4F 주제정보실 (engine-free layouts).
//
// The three floors share one skeleton on the plan: enclosed lift hall, glazed atrium, four small
// rooms around each side stair, two south wings. subjectFloor() builds that once; each floor then
// brings its own stack direction, seating and colour so they are told apart.

import { anchor } from "./interior-kit.js";
import { RF, addCore, addDirectory, finishFloor, floorBuilder, floorOf, guess, lobbyExit, mock, seen } from "./floor-plan.js";

const CARD = "JSL-MEDIA-CARD-20261106", TOUR23 = "JSL-MEDIA-TOUR-2022-2023";
const plan = note => seen(RF, note);
const card = note => seen(CARD, note);
export const ATRIUM_VOID = Object.freeze([-7.7, 7.7, -8.25, -0.25]);
/** Floor and ceiling cut: the void plus the strip behind the curved glass front. */
export const ATRIUM_CUT = Object.freeze([-7.7, 7.7, -12, -0.25]);

/** Atrium edge shared by 2F–5F: glass on three sides, the void itself is never walkable. */
export function addAtrium(b, level) {
  const [x0, x1, , z1] = ATRIUM_VOID, glass = seen([RF, TOUR23], "teal glass wall around the atrium");
  b.rect("atrium_void", "atrium", [x0 + 0.1, x1 - 0.1, -12, z1 - 0.1], b.H, plan("OPEN on the plan"), { level });
  b.wall("atrium_north", "x", z1, x0, x1, glass, { module: "teal_screen", thickness: 0.08 });
  b.wall("atrium_west", "z", x0, -6.85, z1, glass, { module: "teal_screen", thickness: 0.08 });
  b.wall("atrium_east", "z", x1, -6.85, z1, glass, { module: "teal_screen", thickness: 0.08 });
}

function subjectFloor(key, { accent, label, stacks, west, east, centre }) {
  const floor = floorOf(key), level = Number(key[0]);
  const shell = Object.freeze({
    halfWidth: 20, halfDepth: 12, ceiling: 1.9, wall: 0.35,
    camera: Object.freeze({ initial: 2.5, min: 1.1, max: 3.6 }),
    accent,
    trace: Object.freeze({
      shell: plan("80 x 48 m outline"),
      ceiling: mock("room tag reads 3,000; raised for the chase camera"),
      floor: card("grey carpet"),
      accent: label
    })
  });
  const b = floorBuilder(shell), H = b.H;
  addCore(b, key);
  addAtrium(b, level);

  // ---- closed volumes: notches, service rooms, front recess
  b.mass("nw_notch", [-20, -16.2, 8.25, 12], plan("north-west notch"));
  b.mass("ne_notch", [16.3, 20, 8.25, 12], plan("north-east notch"));
  b.mass("nw_rooms", [-16.2, -7.8, 9.2, 12], plan(`rooms ${level}04 and ${level}05`));
  b.mass("nw_closet", [-11.75, -7.8, 7.75, 9.2], plan(`room ${level}29`));
  b.mass("ne_rooms", [7.8, 16.3, 9.2, 12], plan(`room ${level}14`));
  b.mass("front_w", [-11.65, -7.7, -12, -6.85], plan("narrow room and front recess"));
  b.mass("front_e", [7.7, 11.65, -12, -6.85], plan("narrow room and front recess"));

  // ---- lift hall enclosure
  b.wall("lift_hall_south", "x", 4.2, -6.15, 4.2, plan("lift hall wall with a double door"), { gaps: [[-2, 1.7]] });
  b.wall("lift_hall_west", "z", -6.15, 4.2, 5.85, plan("side door of the lift hall"), { gaps: [[5.0, 0.95]] });
  b.wall("lift_hall_east", "z", 4.2, 4.2, 6.3, plan("lift hall east wall"));
  b.wall("stair2_south", "x", 6.3, 4.2, 7.87, plan("stair 2 lobby wall"));
  b.wall("stair2_east", "z", 7.8, 6.3, 9.2, plan("stair 2 lobby door"), { gaps: [[7.6, 1.0]] });
  b.put("subject_door", "glass_door_open", [-2, 0, 4.2], [1.7, 1.3, 0.1], seen(TOUR23, "glass doors under a dark sign"), { collide: false });

  // ---- four small rooms around each side stair
  for (const [side, x0, x1, s0, s1] of [["w", -17.5, -12.95, -15.8, -14.5], ["e", 13, 17.5, 14.5, 15.85]]) {
    b.mass(`side_stair_${side}`, [s0, s1, -6.6, -3.4], plan("side stair; an escape stair, shut"));
    for (const [i, [a0, a1, z0, z1]] of [[x0, s0, -6.6, -5], [x0, s0, -5, -3.4], [s1, x1, -6.6, -5], [s1, x1, -5, -3.4]].entries())
      b.rect(`study_room_${side}${i}`, "study_box", [a0, a1, z0, z1], H, plan("one of eight group study rooms"), { open: i < 2 ? "-x" : "+x" });
    b.shut(`side_stair_door_${side}`, (s0 + s1) / 2, -3.39, "+z", 0.8, plan("escape stair door"));
    b.sign(`s_study_${side}`, "그룹스터디룸 · 예약제, 닫힘", [(s0 + s1) / 2, 1.55, -3.33], [1.9, 0.2], "+z", { style: "small" });
  }

  // ---- columns on the 8 m grid that stand in open floor
  for (const [x, z] of [[-16, 0], [-16, 4], [-16, -8], [-12, 0], [-12, 4], [16, 0], [16, 4], [16, -8], [12, 0], [12, 4], [-4, 0], [0, 0], [4, 0], [-16, 8], [-12, 8], [12, 8]])
    if (!(x === -12 && z === 8)) b.put(`column_${x}_${z}`.replaceAll("-", "m"), "column_plain", [x, 0, z], [0.4, H, 0.4], plan("8 m column grid"));

  // ---- shelving
  const rack = card("orange-wood end panel, grey shelving; rows are a game layout");
  stacks.forEach(({ x, z, length, alongZ = false }, i) =>
    b.put(`stack_${i}`, "stack_row", [x, 0, z], alongZ ? [0.45, 0.98, length] : [length, 0.98, 0.45], rack, { accent }));

  // ---- desk, search terminals and atrium-side seats
  b.put("info_desk", "counter", [centre.desk[0], 0, centre.desk[1]], [2.2, 0.55, 0.75], mock("floor desk; no source shows its place"), { tone: "wood" });
  b.put("search_kiosks", "kiosk_row", [centre.kiosk[0], 0, centre.kiosk[1]], [1.1, 0.75, 0.36], mock("search terminals without a real catalogue screen"), { count: 2, face: "-z" });
  for (const [i, [x, w, n]] of [[-5.9, 3.0, 4], [-2, 3.0, 4], [2, 3.0, 4], [5.9, 3.0, 4]].entries()) {
    b.put(`atrium_desk_${i}`, "long_desk", [x, 0, 0.18], [w, 0.38, 0.5], seen(TOUR23, "desks behind the atrium glass"), { tone: "light" });
    b.put(`atrium_desk_${i}_seats`, "chair_row", [x, 0, 0.62], [w - 0.1, 0.46, 0.32], seen(TOUR23, "desks behind the atrium glass"), { seats: n, facing: 180, tone: "black" });
  }

  // ---- south wings: single desks facing the windows, larger tables behind
  const single = card("single desks with wood dividers facing large windows");
  for (const [side, s] of [["w", -1], ["e", 1]]) {
    for (const [i, x] of [13.6, 17.9].entries()) {
      b.put(`wing_desks_${side}${i}`, "desk_bank", [s * x, 0, -11.55], [3.4, 0.62, 0.55], single, { count: 4, face: "+z" });
      b.put(`wing_desks_${side}${i}_seats`, "chair_row", [s * x, 0, -11.0], [3.3, 0.46, 0.32], single, { seats: 4, facing: 180, tone: "black" });
    }
    b.windows(`wing_window_${side}`, "x", -11.96, s < 0 ? -19.8 : 11.9, s < 0 ? -11.9 : 19.8, "+z", card("large windows"));
    b.windows(`side_window_${side}`, "z", s * 19.96, -11.5, 8, s < 0 ? "+x" : "-x", plan("window bays on the side facade"));
    const table = card("four-seat table by the windows");
    (side === "w" ? west : east).forEach((t, i) => b.study(`table_${side}${i}`, { depth: 0.8, trace: table, ...t }));
  }

  addDirectory(b, key);
  b.sign("s_subject_in", `${floor.label} ${floor.subject}`, [-2, 1.55, 4.3], [2.3, 0.3], "+z", { style: "dark" });
  b.sign("s_subject_out", "승강기 · 계단", [-2, 1.55, 4.1], [1.5, 0.28], "-z", { style: "dark" });
  b.sign("s_floor", floor.label, [0.2, 0.62, 4.29], [0.75, 0.62], "+z", { style: "number" });
  b.sign("s_exit", "1층 로비", [6.35, 1.5, 9.1], [1.1, 0.24], "-z");
  centre.signs?.forEach(([text, x, z, face], i) => b.sign(`s_header_${i}`, text, [x, 1.42, z], [1.5, 0.26], face, { style: "header" }));

  return finishFloor(b, {
    key, shell,
    spawn: anchor(-3.6, 5.3, 180, mock("default arrival in the lift hall")),
    exit: lobbyExit(key, 6.35, 8.6),
    holes: [ATRIUM_CUT],
    zones: [{ id: "stacks", minX: -20, maxX: 20, trace: mock("stack and reading zones") }],
    aisles: [
      { id: `${key}_door_to_centre`, width: 0.9, points: [{ x: -2, z: 5.2 }, { x: -2, z: 1.5 }, { x: -7.0, z: 1.5 }] },
      { id: `${key}_centre_to_east`, width: 0.9, points: [{ x: -2, z: 1.5 }, { x: 8.4, z: 1.5 }] }
    ]
  });
}

const rows = (zs, x, length) => zs.map(z => ({ x, z, length }));
const columns = (xs, z, length) => xs.map(x => ({ x, z, length, alongZ: true }));
const windowTables = (sign, zs, extra = {}) => zs.map(z => ({ x: sign * 18.3, z, width: 1.3, chairs: 2, ...extra }));
const ROW_Z = [-1.95, -0.85, 0.85, 2.0, 3.15, 4.85, 6.0];

// 2F: densest stacks, rows along the building, yellow labels.
export const JEONGSEOK_2F_LAYOUT = subjectFloor("2F", {
  accent: "#e5bd48", label: guess("JSL-OFFICIAL-FLOORS-2026", "yellow shelf labels are second-hand information"),
  stacks: [...rows(ROW_Z, -12.3, 5.6), ...rows(ROW_Z, 12.3, 5.6)],
  west: [...windowTables(-1, [-1.5, 0.6, 2.7, 4.8, 6.9]), { x: -16, z: -9.4, width: 2.6, chairs: 4 }],
  east: [...windowTables(1, [-1.5, 0.6, 2.7, 4.8, 6.9]), { x: 16, z: -9.4, width: 2.6, chairs: 4 }],
  centre: { desk: [2.7, 3.35], kiosk: [-5.6, 3.8], signs: [["자연과학", -9.3, 1.42, "+x"], ["자연과학", 9.3, 1.42, "-x"]] }
});

// 3F: rows across the building with a reading strip between them, teal labels.
export const JEONGSEOK_3F_LAYOUT = subjectFloor("3F", {
  accent: "#2f8f8a", label: mock("no source for the humanities label colour"),
  stacks: [...columns([-14.9, -13.75, -10.4, -9.3], 2.0, 5.2), ...columns([14.9, 13.75, 10.4, 9.3], 2.0, 5.2)],
  west: [...windowTables(-1, [-2.2, 0.1, 2.4, 4.7, 7.0]), { x: -13.4, z: 6.3, width: 3.0, chairs: 4 }, { x: -16, z: -9.4, width: 2.6, chairs: 4 }],
  east: [...windowTables(1, [-2.2, 0.1, 2.4, 4.7, 7.0]), { x: 11.4, z: 6.4, width: 3.0, chairs: 4 }, { x: 16, z: -9.4, width: 2.6, chairs: 4 }],
  centre: { desk: [2.7, 3.35], kiosk: [-5.6, 3.8], signs: [["인문과학", -8.1, 2.4, "+x"], ["인문과학", 8.1, 2.4, "-x"]] }
});

// 4F: stacks on the west, big shared tables on the east, white labels and blue subject headers.
export const JEONGSEOK_4F_LAYOUT = subjectFloor("4F", {
  accent: "#f1f1ec", label: guess("JSL-OFFICIAL-FLOORS-2026", "white shelf labels are second-hand information"),
  stacks: [...rows(ROW_Z, -12.3, 5.6), ...rows([-1.95, -0.85], 12.3, 5.6)],
  west: [...windowTables(-1, [-1.5, 0.6, 2.7, 4.8, 6.9]), { x: -16, z: -9.4, width: 2.6, chairs: 4 }],
  east: [...windowTables(1, [-1.5, 0.6, 2.7, 4.8, 6.9]), { x: 10.3, z: 2.0, width: 2.6, chairs: 4 }, { x: 14.0, z: 2.0, width: 2.6, chairs: 4 },
    { x: 10.3, z: 4.6, width: 2.6, chairs: 4 }, { x: 14.0, z: 5.3, width: 2.6, chairs: 4 }, { x: 16, z: -9.4, width: 2.6, chairs: 4 }],
  centre: { desk: [2.7, 3.35], kiosk: [-5.6, 3.8], signs: [["사회과학", -9.3, 1.42, "+x"], ["경제 · 경영", -9.3, 4.0, "+x"], ["법 · 행정", 9.3, -1.4, "-x"]] }
});
