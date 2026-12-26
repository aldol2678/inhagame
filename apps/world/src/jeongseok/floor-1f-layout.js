// JSL-F · 1F beyond the lobby: lift hall, 정석라운지, 헤리티지라운지 and I-META (engine-free layout).
//
// The atrium hall and the gate row stay in the existing lobby scene, so this scene closes the hall
// off with frosted glass and leaves by a door back to the public lobby. Room outlines come from the
// plan, which prints numbers only: which lounge sits in which room is 추정 (see the ledger).

import { anchor } from "./interior-kit.js";
import { RF, addCore, addDirectory, finishFloor, floorBuilder, guess, lobbyExit, mock, seen } from "./floor-plan.js";

const CARD = "JSL-MEDIA-CARD-20261106", TOUR26 = "JSL-MEDIA-TOUR-2026", TOUR23 = "JSL-MEDIA-TOUR-2022-2023";
const plan = note => seen(RF, note);
const card = note => seen(CARD, note);

export const JEONGSEOK_1F = Object.freeze({
  halfWidth: 20, halfDepth: 12, ceiling: 2.1, wall: 0.35,
  camera: Object.freeze({ initial: 2.5, min: 1.1, max: 3.6 }),
  trace: Object.freeze({
    shell: plan("80 x 48 m outline"),
    ceiling: mock("room tag reads 3,600; raised for the chase camera"),
    floor: card("pale polished floor, grey carpet in the west lounge")
  })
});

const b = floorBuilder(JEONGSEOK_1F), H = b.H;
addCore(b, "1F");

// ---- closed volumes and the hall boundary
b.mass("hall_scene", [-7.9, 4, -12, 4.1], plan("atrium hall; built as the lobby scene"));
b.mass("room133", [4, 7.9, -12, 5.4], plan("room 133 and the hall beside it"));
b.wall("hall_glass", "x", 4.17, -7.9, 4, mock("frosted glass towards the lobby scene"), { module: "frosted_screen" });
b.mass("sw_recess", [-11.65, -7.9, -12, -8], plan("front recess"));
b.mass("room103", [-20, -16, -8, -4], plan("room 103"));
b.mass("room104_105", [-20, -12, -4, 0], plan("rooms 104 and 105"));
b.mass("room106", [-20, -17, 0, 4], plan("room 106"));
b.mass("nw_rooms", [-20, -7.8, 9, 12], plan("rooms 114 and north-west notch"));
b.mass("ne_rooms", [7.8, 20, 9, 12], plan("room 123 and north-east notch"));
b.mass("se_offices", [7.9, 20, -12, -4], plan("rooms 134–143; offices, closed"));
b.wall("heritage_wall", "z", -7.93, 4.1, 5.85, plan("room 108 east wall, north door"), { gaps: [[5.0, 1.2]] });
b.mass("heritage_wall_s", [-8, -7.9, -4, 4.1], plan("room 108 east wall"));
b.wall("lounge_wall", "z", 7.93, 5.4, 9, guess(TOUR26, "lounge entrance wall"), { gaps: [[7.2, 1.3]], module: "stone_wall", thickness: 0.2 });

// ---- lift hall side
b.put("lounge_gate_a", "flap_gate", [7.2, 0, 6.42], [0.75, 0.5, 0.16], seen(TOUR26, "two small gates inside the lounge doors; lanes stay open in the game"), { alongX: true });
b.put("lounge_gate_b", "flap_gate", [7.2, 0, 7.98], [0.75, 0.5, 0.16], seen(TOUR26, "two small gates inside the lounge doors"), { alongX: true });
addDirectory(b, "1F");
b.put("hall_plant", "planter", [-6.9, 0, 4.75], [1.0, 0.45, 0.7], mock("planter"));

// ---- 정석라운지 (east)
b.wall("lounge_rooms", "z", 17, -4, 8, plan("rooms 126–130 front"), { module: "glass_screen", gaps: [[-2.8, 0.9], [-0.4, 0.9], [2.0, 0.9], [4.4, 0.9], [6.8, 0.9]] });
for (const [i, z] of [-1.6, 0.8, 3.2, 5.6].entries()) b.wall(`lounge_room_wall_${i}`, "x", z, 17, 20, plan("partition between small rooms"));
b.wall("lounge_room_north", "x", 8, 17, 20, plan("room 130 north wall"));
const smallRoom = mock("order of the five small rooms is a game value; the lounge does have these room types");
b.study("study_room_a", { x: 18.75, z: -3.1, width: 1.3, depth: 0.6, chairs: 2, trace: smallRoom, chair: "colour" });
b.study("study_room_b", { x: 18.75, z: -0.5, width: 1.7, depth: 0.6, chairs: 3, trace: smallRoom, chair: "colour" });
b.study("study_room_c", { x: 18.75, z: 1.95, width: 1.9, depth: 0.6, chairs: 4, trace: smallRoom, chair: "colour" });
b.put("piano", "piano", [18.9, 0, 5.0], [1.3, 0.55, 0.55], card("black piano before tall windows"));
b.put("piano_stool", "stool", [18.9, 0, 4.4], [0.4, 0.24, 0.25], card("piano stool"), { tone: "black" });
b.put("studio_set", "studio_set", [18.9, 0, 7.3], [1.8, 1.3, 0.9], seen(TOUR23, "studio with a green screen"));
b.windows("lounge_window", "z", 19.96, -3.8, 7.8, "-x", card("tall windows behind the small rooms"));
for (const [x, z] of [[12, 0], [12, 4], [16, 0], [16, 4]]) b.put(`lounge_column_${x}_${z}`, "column_round_white", [x, 0, z], [0.5, H, 0.5], card("white column; grid from the plan"));
for (const [i, z] of [-2.9, -1.0, 1.9].entries()) b.study(`lounge_long_${i}`, { x: 13.9, z, width: 2.9, depth: 0.8, chairs: 5, trace: card("long table with dark chairs; position is a game value") });
b.put("lounge_pc_a", "pc_bank", [9.9, 0, -3.45], [3.2, 0.62, 0.6], seen(TOUR23, "PC seats with red dividers"), { count: 4, face: "+z" });
b.put("lounge_pc_a_seats", "chair_row", [9.9, 0, -2.85], [3.1, 0.46, 0.32], seen(TOUR23, "PC seats"), { seats: 4, facing: 180, tone: "black" });
b.put("lounge_pc_b", "pc_bank", [9.9, 0, -1.2], [3.2, 0.62, 0.6], seen(TOUR23, "PC seats with red dividers"), { count: 4, face: "+z" });
b.put("lounge_pc_b_seats", "chair_row", [9.9, 0, -0.6], [3.1, 0.46, 0.32], seen(TOUR23, "PC seats"), { seats: 4, facing: 180, tone: "black" });
for (const [i, z] of [1.35, 3.35].entries()) {
  b.put(`lounge_sofa_${i}`, "sofa_block", [8.5, 0, z], [0.75, 0.42, 1.6], card("grey sofa"), { face: "+x", tone: "grey" });
  b.put(`lounge_round_${i}`, "round_table", [9.5, 0, z], [0.55, 0.34, 0.55], card("small round white table"));
}
for (const [i, [x, z, tone]] of [[13.1, 3.6, "patch_a"], [14.2, 3.6, "patch_b"], [13.1, 5.2, "patch_b"], [14.2, 5.2, "patch_a"]].entries())
  b.put(`lounge_easy_${i}`, "easy_chair", [x, 0, z], [0.6, 0.5, 0.6], card("patchwork lounge chair"), { face: z < 4 ? "+z" : "-z", tone });
b.put("lounge_low_table", "round_table", [13.65, 0, 4.4], [0.6, 0.24, 0.6], card("low table"));
b.put("comic_shelf", "low_shelf", [12.6, 0, 8.72], [3.6, 0.85, 0.4], seen(TOUR23, "comic shelf; plain book blocks"), { face: "-z" });
for (const [i, [x, z, tone]] of [[15.6, 6.4, "orange"], [15.7, 7.6, "teal"], [14.5, 7.4, "navy"]].entries())
  b.put(`beanbag_${i}`, "beanbag", [x, 0, z], [0.6, 0.34, 0.6], seen("JSL-OFFICIAL-FLOORS-2026", "bean bags"), { tone });

// ---- 헤리티지라운지 (west)
for (const [x, z] of [[-12, 4], [-16, 4], [-12, 0.35]]) b.put(`heritage_column_${-x}_${z < 1 ? "s" : "n"}`, "column_round_white", [x, 0, z], [0.5, H, 0.5], card("white column; grid from the plan"));
const whiteSet = { module: "lamp_table", tone: "white", chair: "white", trace: card("white table and chairs with a warm table lamp") };
for (const [i, [x, z]] of [[-10, 1.0], [-14.4, 1.4], [-10, 3.1], [-14.4, 3.2]].entries()) b.study(`heritage_table_${i}`, { x, z, width: 2.2, depth: 0.7, chairs: 3, ...whiteSet });
for (const [i, x] of [-18.7, -16.9, -15.1].entries()) {
  b.put(`heritage_sofa_${i}`, "sofa_block", [x, 0, 8.45], [1.5, 0.42, 0.75], card("grey sofa"), { face: "-z", tone: "grey" });
  b.put(`heritage_coffee_${i}`, "round_table", [x, 0, 7.45], [0.6, 0.26, 0.6], card("low table"));
}
b.put("recliners", "recliner_row", [-18.9, 0, 5.4], [0.8, 0.6, 2.4], seen(TOUR26, "recliners in a row facing the window"), { face: "-x", count: 3 });
for (const [i, x] of [-12.6, -10.8, -9.2].entries()) b.put(`dvd_seat_${i}`, "pc_bank", [x, 0, 8.6], [1.2, 0.62, 0.55], card("DVD viewing seats; position is a game value"), { count: 1, face: "-z", tone: "grey" });
b.put("dvd_seats", "chair_row", [-10.9, 0, 7.95], [4.4, 0.46, 0.32], card("DVD viewing seats"), { seats: 3, facing: 0, tone: "black" });
b.put("grey_screen", "low_screen", [-12.4, 0, 5.6], [2.6, 0.62, 0.08], seen(TOUR26, "grey-blue screen"), {});
b.shut("media_studio_door", -14.2, 0.02, "+z", 0.9, guess(CARD, "media studio label; room 104 is the nearest small room"));
b.shut("grad_room_door", -16.99, 2.0, "+x", 0.9, guess("JSL-OFFICIAL-FLOORS-2026", "graduate reading room, 16 seats; room not labelled"));
b.windows("heritage_window", "z", -19.96, 4.2, 8.8, "+x", plan("west facade windows"));

// ---- west arm of the hall and I-META
b.wall("heritage_south", "x", -4, -12, -8, plan("room 108 south edge"), { gaps: [[-10, 1.4]] });
b.mass("arm_east", [-8.1, -7.9, -8, -4], plan("hall arm towards the gates"), { finish: "frosted" });
b.wall("imeta_front", "x", -8, -20, -11.65, guess(TOUR23, "glass wall between I-META and the hall"), { module: "glass_screen", gaps: [[-13.2, 1.3]] });
b.put("imeta_wall_s", "media_wall", [-15.8, 0.12, -11.9], [6.2, 1.55, 0.1], seen(TOUR23, "three-sided media wall, 22 m in total"), { face: "+z" });
b.put("imeta_wall_w", "media_wall", [-19.9, 0.12, -10.45], [0.1, 1.55, 2.5], seen(TOUR23, "three-sided media wall"), { face: "+x" });
b.put("imeta_wall_e", "media_wall", [-11.75, 0.12, -10.45], [0.1, 1.55, 2.5], seen(TOUR23, "three-sided media wall"), { face: "-x" });
for (const [i, z] of [-9.9, -9.0].entries()) b.put(`imeta_seats_${i}`, "chair_row", [-16.4, 0, z], [3.6, 0.6, 0.36], seen(TOUR23, "black high-back chairs"), { seats: 5, facing: 180, tone: "black_high" });
b.put("imeta_floor", "floor_patch", [-15.83, 0, -10], [8.3, 0.01, 3.9], card("dark wood floor"), { collide: false, tone: "dark" });
b.put("imeta_ceiling", "dark_ceiling", [-15.83, H - 0.1, -10], [8.3, 0.08, 3.9], card("black ceiling with projectors and warm spots"), { collide: false });
b.put("heritage_carpet_n", "floor_patch", [-13.9, 0, 6.5], [11.8, 0.01, 4.9], card("grey carpet tiles"), { collide: false, tone: "carpet" });
b.put("heritage_carpet_s", "floor_patch", [-12.45, 0, 2.02], [9.0, 0.01, 4.0], card("grey carpet tiles"), { collide: false, tone: "carpet" });
b.put("heritage_carpet_e", "floor_patch", [-10, 0, -2], [3.95, 0.01, 3.95], card("grey carpet tiles"), { collide: false, tone: "carpet" });
b.study("heritage_table_s", { x: -8.75, z: -2.1, width: 1.8, depth: 0.7, chairs: 3, alongZ: true, sides: [-1], ...whiteSet });

b.sign("s_lounge", "정석라운지", [7.8, 1.52, 7.2], [1.5, 0.3], "-x");
b.sign("s_heritage", "헤리티지라운지", [-7.84, 1.52, 5.0], [1.5, 0.28], "+x");
b.sign("s_imeta", "I-META SPACE", [-13.2, 1.55, -7.9], [1.6, 0.3], "+z");
b.sign("s_imeta_way", "← I-META SPACE", [-10, 1.5, -3.9], [1.5, 0.26], "+z");
b.sign("s_studio", "미디어 스튜디오 · 닫힘", [-14.2, 1.42, 0.05], [1.3, 0.2], "+z", { style: "small" });
b.sign("s_grad", "대학원생 열람실 · 닫힘", [-16.96, 1.42, 2.0], [1.3, 0.2], "+x", { style: "small" });
for (const [i, [z, text]] of [[-2.8, "스터디룸 4인"], [-0.4, "스터디룸 8인"], [2.0, "스터디룸 14인"], [4.4, "피아노룸"], [6.8, "스튜디오"]].entries())
  b.sign(`s_small_${i}`, text, [16.9, 1.5, z], [0.95, 0.22], "-x");
b.sign("s_exit", "1층 로비 · 출구", [2.6, 1.5, 4.27], [1.5, 0.26], "+z");

export const JEONGSEOK_1F_ARRIVALS = Object.freeze({
  heritage: anchor(-9.2, -0.5, 0, mock("arrival inside the west lounge door")),
  lounge: anchor(9.4, 0.3, 0, mock("arrival inside the east lounge door"))
});

const link = mock("door link back to the lobby scene");
export const JEONGSEOK_1F_LAYOUT = finishFloor(b, {
  key: "1F", shell: JEONGSEOK_1F, links: [],
  spawn: anchor(0.7, 5.3, 0, mock("arrival from the inner lobby, facing the lifts")),
  exit: { ...lobbyExit("1F", 2.6, 4.8, 0.8), trace: link },
  zones: [{ id: "lounge", minX: 8, maxX: 20, trace: guess(TOUR26, "정석라운지") }, { id: "heritage", minX: -20, maxX: -8, trace: guess(CARD, "헤리티지라운지 and I-META") }],
  aisles: [
    { id: "1f_to_lounge", width: 0.8, points: [{ x: 0.7, z: 5.3 }, { x: 3.4, z: 6.0 }, { x: 6.0, z: 7.2 }, { x: 11.2, z: 7.2 }] },
    { id: "1f_to_heritage", width: 0.8, points: [{ x: 0.7, z: 5.3 }, { x: -5.6, z: 5.3 }] },
    { id: "1f_to_imeta", width: 0.8, points: [{ x: -10, z: -3.2 }, { x: -10, z: -6 }, { x: -13.2, z: -6 }, { x: -13.2, z: -8.6 }] }
  ]
});
