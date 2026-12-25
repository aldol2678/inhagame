// JSL-F · 5F 리서치 스페이스 and 의학정보실 (engine-free layout).
//
// The plan shows one large west room (529), a curved wall dividing 520 from 522 on the east, and
// the atrium still open in the south centre. Room names are not printed: the west room is read as
// the research space and the curved zone as the medical library (추정, see the ledger).

import { anchor } from "./interior-kit.js";
import { RF, addCore, addDirectory, finishFloor, floorBuilder, guess, lobbyExit, mock, seen } from "./floor-plan.js";
import { ATRIUM_CUT, addAtrium } from "./floor-subject-layout.js";

const CARD = "JSL-MEDIA-CARD-20261106", TOUR23 = "JSL-MEDIA-TOUR-2022-2023";
const plan = note => seen(RF, note);
const card = note => seen(CARD, note);

export const JEONGSEOK_5F = Object.freeze({
  halfWidth: 20, halfDepth: 12, ceiling: 1.9, wall: 0.35,
  camera: Object.freeze({ initial: 2.5, min: 1.1, max: 3.6 }),
  accent: "#d9722e",
  trace: Object.freeze({ shell: plan("80 x 48 m outline"), ceiling: mock("room tag reads 3,000; raised for the chase camera"), floor: card("pale floor; grey carpet in the medical library") })
});
const b = floorBuilder(JEONGSEOK_5F), H = b.H;
addCore(b, "5F");
addAtrium(b, 5);

b.mass("sw_rooms", [-20, -11.65, -12, -6.5], plan("rooms 531–534"));
b.mass("front_w", [-11.65, -7.7, -12, -6.85], plan("narrow room and front recess"));
b.mass("front_e", [7.7, 11.65, -12, -6.85], plan("narrow room and front recess"));
b.mass("counsel", [11.65, 14.5, -12, -8], guess(TOUR23, "room 521, counselling centre"));
b.mass("east_rooms", [14.5, 20, -12, 12], plan("rooms 517–519, 521 and the east stair"));
b.mass("nw_notch", [-20, -16.2, 8.25, 12], plan("north-west notch"));
b.mass("nw_rooms", [-16.2, -7.8, 9.2, 12], plan("rooms 505 and 515"));
b.mass("nw_closet", [-11.75, -7.8, 7.75, 9.2], plan("room 536"));
b.mass("ne_rooms", [7.8, 14.5, 6.5, 12], plan("rooms 514 and 516"));
b.mass("centre_rooms", [-7.7, 7.7, -0.25, 4.1], plan("rooms 537, 525 and 523; use UNKNOWN"));
b.mass("west_stair", [-15.85, -14.5, -6.5, -3], plan("side stair; shut"));
b.wall("research_wall", "z", -7.87, -0.25, 5.85, plan("room 529 east wall, door by the lift hall"), { gaps: [[5.0, 1.1]] });
b.wall("east_door_wall", "z", 7.87, 4.1, 6.5, plan("double door towards 520"), { gaps: [[5.2, 1.3]] });
b.shut("centre_door_a", -4.8, 4.11, "+z", 0.9, plan("room 537 door"));
b.shut("centre_door_b", 1.2, 4.11, "+z", 0.9, plan("room 525 door"));
b.shut("sw_door", -17.2, -6.49, "+z", 0.9, plan("rooms 531–534"));
b.shut("counsel_door", 14.49, -5.6, "-x", 1.0, guess(TOUR23, "counselling and human-rights centres ahead"));

// ---- 리서치 스페이스
b.rect("lab_n", "study_box", [-10.5, -7.94, 1.55, 3.35], H, plan("room 527"), { open: "-x" });
b.rect("lab_s", "study_box", [-10.5, -7.94, -0.25, 1.55], H, plan("room 528"), { open: "-x" });
for (const [x, z] of [[-16, 0], [-16, 4], [-12, 0], [-12, 4], [-12, -4]]) b.put(`research_column_${-x}_${z + 4}`, "column_round_white", [x, 0, z], [0.45, H, 0.45], card("white column; grid from the plan"));
const table = card("light wood table with black chairs; position is a game value");
for (const [i, [x, z]] of [[-18, -4.6], [-18, -1.9], [-18, 1.9], [-14, 1.95], [-14, -1.7], [-14, 5.9]].entries()) b.study(`research_table_${i}`, { x, z, width: 2.4, depth: 0.85, chairs: 3, trace: table });
b.put("research_booth", "sofa_block", [-19.45, 0, 5.2], [0.8, 0.5, 3.2], card("grey booth sofa"), { face: "+x", tone: "grey" });
for (const [i, z] of [4.3, 6.1].entries()) b.put(`research_booth_table_${i}`, "round_table", [-18.4, 0, z], [0.6, 0.36, 0.6], card("small table"));
for (const [i, [x, z, tone]] of [[-17.5, 3.75, "orange"], [-17.4, 5.2, "blue"], [-17.5, 6.8, "orange"], [-10.6, 5.9, "orange"], [-9.6, 6.6, "blue"]].entries())
  b.put(`research_stool_${i}`, "stool", [x, 0, z], [0.36, 0.26, 0.36], card("orange and blue stools"), { tone });
for (const [i, [x, z, tone]] of [[-10.3, -1.5, "orange"], [-9.1, -1.7, "navy"], [-9.9, -2.9, "teal"], [-8.8, -4.3, "orange"]].entries())
  b.put(`research_bean_${i}`, "beanbag", [x, 0, z], [0.62, 0.34, 0.62], card("bean bags"), { tone });
b.put("research_board", "whiteboard", [-12.6, 0, 7.4], [1.8, 1.1, 0.12], mock("mobile whiteboard"), { face: "-z" });
b.put("research_bench", "bench_block", [-13.2, 0, -5.9], [2.2, 0.3, 0.7], card("light wood bench"), {});
b.windows("research_window", "z", -19.96, -6.2, 8.0, "+x", plan("west facade window bays"));

// ---- 의학정보실 (520 → 522)
b.polyline("curve", "curved_wall", [[9.45, 6.5], [9.75, 4.4], [10.2, 2.2], [10.75, 0], [11.3, -2.1], [11.8, -3.8]],
  plan("curved wall between 520 and 522"));
b.wall("medical_front", "x", -3.8, 11.8, 14.5, plan("room 522 south wall"), { gaps: [[13.1, 1.4]] });
for (const x of [12.36, 13.84]) b.put(`medical_gate_${x < 13 ? "w" : "e"}`, "security_frame", [x, 0, -4.15], [0.12, 0.85, 0.5], card("white security frames at the entrance"), {});
b.put("medical_counter", "counter", [10.0, 0, -6.2], [2.6, 0.55, 0.7], card("wood and cream counter"), { tone: "cream" });
b.put("medical_column_n", "column_plain", [12, 0, 4], [0.4, H, 0.4], plan("8 m column grid"));
b.put("medical_column_s", "column_plain", [12, 0, 0], [0.4, H, 0.4], plan("8 m column grid"));
for (const [i, z] of [5.6, 4.6, 3.4, 2.4].entries()) b.put(`medical_stack_${i}`, "stack_row", [13.6, 0, z], [1.5, 0.98, 0.45], mock("medical shelves; row layout UNKNOWN"), { accent: "#c9d8e6" });
b.study("medical_table_a", { x: 13.6, z: 0.75, width: 1.4, depth: 0.75, chairs: 2, trace: card("library table; position is a game value") });
b.study("medical_table_b", { x: 13.6, z: -1.4, width: 1.4, depth: 0.75, chairs: 2, trace: card("library table; position is a game value") });
b.put("medical_carpet", "floor_patch", [11.95, 0, 1.35], [5.0, 0.01, 10.2], card("grey carpet"), { collide: false, tone: "carpet" });
b.put("medical_bench", "sofa_block", [8.4, 0, -1.6], [0.75, 0.42, 1.8], mock("waiting sofa"), { face: "+x", tone: "grey" });

addDirectory(b, "5F");
b.sign("s_research", "리서치 스페이스", [-7.78, 1.5, 5.0], [1.6, 0.28], "+x", { style: "dark" });
b.sign("s_medical_way", "의학정보실 →", [7.78, 1.5, 5.2], [1.5, 0.28], "-x", { style: "dark" });
b.sign("s_medical", "의학정보실", [13.1, 1.5, -3.89], [1.3, 0.28], "-z", { style: "dark" });
b.sign("s_counsel", "상담센터 · 인권센터 · 닫힘", [14.45, 1.45, -5.6], [1.6, 0.2], "-x", { style: "small" });
b.sign("s_lab", "스터디룸 · 예약제, 닫힘", [-10.56, 1.55, 1.55], [1.5, 0.2], "-x", { style: "small" });
b.sign("s_floor", "5F", [-1.9, 1.05, 4.13], [0.75, 0.62], "+z", { style: "number" });
b.sign("s_exit", "1층 로비", [6.35, 1.5, 9.1], [1.1, 0.24], "-z");

export const JEONGSEOK_5F_LAYOUT = finishFloor(b, {
  key: "5F", shell: JEONGSEOK_5F,
  spawn: anchor(-3.6, 5.3, 180, mock("default arrival in the lift hall")), exit: lobbyExit("5F", 6.35, 8.6), holes: [ATRIUM_CUT],
  zones: [{ id: "research", minX: -20, maxX: -7.9, trace: guess(CARD, "리서치 스페이스") }, { id: "medical", minX: 7.9, maxX: 14.5, trace: guess(CARD, "의학정보실") }],
  aisles: [
    { id: "5f_to_research", width: 0.9, points: [{ x: -3.6, z: 5.3 }, { x: -7.0, z: 5.0 }, { x: -9.6, z: 5.0 }] },
    { id: "5f_to_medical", width: 0.8, points: [{ x: 2, z: 5.3 }, { x: 8.55, z: 5.2 }, { x: 9.0, z: 1.0 }, { x: 10.0, z: -2.4 }, { x: 10.4, z: -4.95 }, { x: 13.1, z: -4.95 }, { x: 13.1, z: -2.9 }] }
  ]
});
