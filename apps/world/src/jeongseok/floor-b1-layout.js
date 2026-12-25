// JSL-F · B1 corridor, north strip and 제1열람실 (engine-free layout).
//
// Plan: 2026-11 tender drawing (96 x 48 m) checked against the RF map. Finishes: the tender's site
// photos, i.e. the end-of-2026 state. The refit drawn as 변경후 is 2027 work and is not used.
// 제2열람실 and Creative Space keep their own scenes; here they are closed volumes with a door link.

import { ROOM_CONTEXT_LABELS } from "./floor-labels.js";
import { anchor } from "./interior-kit.js";
import { G2B, RF, addCore, addDirectory, finishFloor, floorBuilder, guess, lobbyExit, mock, seen } from "./floor-plan.js";

const PLANS = [G2B, RF], PHOTO = "JSL-PHOTO-G2B-B1-2026", CARD = "JSL-MEDIA-CARD-20261106";
const plan = note => seen(PLANS, note);
const photo = note => seen(PHOTO, note);

export const JEONGSEOK_B1_HALL = Object.freeze({
  halfWidth: 24, halfDepth: 12, ceiling: 1.9, wall: 0.35,
  camera: Object.freeze({ initial: 2.4, min: 1.1, max: 3.4 }),
  trace: Object.freeze({
    shell: plan("96 x 48 m basement outline"),
    ceiling: mock("clear height raised for the chase camera; the plan tag reads 3,000"),
    floor: photo("polished light tile")
  })
});

const b = floorBuilder(JEONGSEOK_B1_HALL), H = b.H;
addCore(b, "B1", { evidence: PLANS });

// Corridor walls and closed rooms.
b.mass("south_earth", [-24, 24, -12, -7.8], plan("retaining wall south of the reading rooms"));
b.mass("creative_block", [-24, -8.1, -7.8, 4.2], plan("B103 Creative Space; own scene"));
b.mass("reading2_block", [-8.1, 8.2, -7.8, 4.2], plan("B102A/B 제2열람실; own scene"));
b.mass("west_exit", [-24, -18.9, 4.2, 12], plan("west terrace exit and B125 surroundings"));
b.mass("control_room", [-18.9, -15.8, 6.2, 12], photo("B125 방재실"));
b.mass("staff_rooms", [-15.8, -7.8, 6.2, 12], plan("B126, B105, B104"));
b.mass("air_handling", [7.9, 14, 9.25, 12], plan("B115 공조실"));
b.mass("dry_area", [16.25, 19.75, 9.4, 12], plan("louvred light well"));
b.mass("stair2_side", [7.75, 7.9, 6.4, 12], plan("stair 2 east wall"));
b.wall("shop_corridor", "x", 6.45, 7.9, 20.3, plan("B119 corridor wall with one double door"), { gaps: [[15, 1.4]] });
b.wall("rest_corridor", "x", 6.45, 20.3, 24, plan("B129 south windows"), { module: "glass_screen" });
b.wall("shop_rest", "z", 19.75, 6.45, 9.4, plan("B119 / B129 partition"), { gaps: [[8.0, 1.5]] });
b.shut("control_door", -16.9, 6.19, "-z", 0.9, photo("방재실 door; closed to visitors"));
b.shut("staff_door", -9.2, 6.19, "-z", 1.3, plan("staff room door"));
b.shut("reading2_door_w", -4.8, 4.21, "+z", 1.4, plan("B102 west door; the link uses the east door"));
b.shut("toilet_door", 1.6, 7.49, "-z", 0.8, plan("toilet entrance; closed"));

// Gate lines. The session already passed the 1F gate, so the open lanes here are only furniture.
b.wall("gate_west", "z", -18.4, 4.2, 6.2, plan("west gate line; the terrace exit behind it is shut"), { module: "glass_screen" });
for (const [i, z] of [4.5, 5.35, 6.2].entries())
  b.put(`gate_east_${i}`, "flap_gate", [13.15, 0, z], [0.75, 0.5, 0.16], photo("flap gate with blue light; lanes stay open in the game"), { alongX: true });
b.wall("vestibule_in", "z", 18.55, 4.2, 6.45, plan("windbreak vestibule"), { module: "teal_door_screen" });
b.mass("vestibule", [18.62, 24, 4.2, 6.38], plan("vestibule and east exterior; shut"), { finish: "glass" });
b.put("guard_booth", "counter", [16.9, 0, 4.62], [1.0, 0.55, 0.7], plan("small booth beside the gate line"), { tone: "white" });

// Corridor finishes from the photos.
b.put("yellow_floor", "floor_patch", [11, 0, 5.3], [3.4, 0.01, 1.7], photo("yellow floor patch"), { collide: false, tone: "yellow" });
b.put("lockers_corridor", "locker_bank", [10.3, 0, 6.2], [3.8, 0.9, 0.3], photo("cream lockers beside the gates"), { face: "-z", columns: 10 });
b.put("wall_display", "panel_screen", [4.0, 0.95, 4.24], [1.3, 0.6, 0.06], photo("wall display"), { collide: false, face: "+z", tone: "blue" });
b.put("notice_a", "poster_board", [6.4, 0.62, 4.24], [0.8, 0.7, 0.05], photo("notice board"), { collide: false, face: "+z" });
b.put("notice_b", "poster_board", [-9.8, 0.62, 4.24], [0.8, 0.7, 0.05], photo("notice board"), { collide: false, face: "+z" });
b.put("seat_kiosks", "kiosk_row", [-0.6, 0, 4.5], [1.5, 0.75, 0.36], guess("JSL-MEDIA-TOUR-2022-2023", "three seat-assignment kiosks; exact spot not shown"), { count: 3, face: "+z" });

// 매점 · 복사실 · 휴게실 (B119 / B114 / B129).
b.put("shop_counter", "counter", [9.4, 0, 8.55], [0.7, 0.55, 1.1], guess(PHOTO, "shop end of the shared room"), { tone: "white" });
b.put("shop_shelf_a", "shop_shelf", [10.6, 0, 9.0], [1.7, 0.85, 0.36], mock("plain product blocks, no brands"));
b.put("shop_fridge", "fridge", [8.25, 0, 7.4], [0.45, 1.05, 1.3], mock("drink cooler, no brands"), { face: "+x" });
b.put("copier_a", "copier", [12.4, 0, 8.95], [0.6, 0.6, 0.45], guess(PHOTO, "copy room shares the shop door"), {});
b.put("copier_b", "copier", [13.3, 0, 8.95], [0.6, 0.6, 0.45], guess(PHOTO, "copy room shares the shop door"), {});
b.put("copy_table", "long_desk", [11.6, 0, 7.25], [1.7, 0.4, 0.6], mock("binding and trimming table"), { tone: "white" });
const stool = { module: "long_desk", tone: "light", chair: "green_stool", trace: photo("light wood table, green fixed stools") };
b.study("rest_table_a", { x: 17.7, z: 6.86, width: 1.7, depth: 0.5, chairs: 3, ...stool, sides: [1] });
b.study("rest_table_b", { x: 17.9, z: 9.12, width: 2.4, depth: 0.5, chairs: 4, ...stool, sides: [-1] });
b.study("rest_table_c", { x: 22.6, z: 8.0, width: 1.7, depth: 0.6, chairs: 3, ...stool });
b.study("rest_table_d", { x: 21.6, z: 10.6, width: 2.4, depth: 0.6, chairs: 4, ...stool });
b.put("vending_a", "fridge", [14.4, 0, 11.65], [0.8, 1.05, 0.5], mock("vending machine, no brands"), { face: "-z" });
b.put("vending_b", "fridge", [15.4, 0, 11.65], [0.8, 1.05, 0.5], mock("vending machine, no brands"), { face: "-z" });
b.windows("clerestory", "x", 9.36, 16.3, 19.7, "-z", photo("high clerestory windows to the light well"), { sill: 1.05 });

// 제1열람실 (B101): real position and outline, representative seating.
b.wall("reading1_front", "x", 4.2, 8.2, 21.4, plan("B101 corridor wall"), { gaps: [[8.95, 1.3]] });
b.mass("reading1_east", [22.6, 24, -7.8, 4.2], plan("sunken terrace beyond the curved glass"), { finish: "glass" });
b.mass("reading1_stair", [14.45, 15.85, -7.8, -4.8], plan("escape stair inside B101; shut"));
b.shut("reading1_stair_door", 15.15, -4.79, "+z", 0.8, plan("escape stair door"));
// Curved glass on the east side, bulging one metre towards the terrace.
const bulge = z => 21.45 + 1.0 * (1 - ((z + 1.45) / 4.65) ** 2);
b.polyline("reading1_glass", "curved_glass", [-6.1, -4.55, -3, -1.45, 0.1, 1.65, 3.2].map(z => [bulge(z), z]), plan("curved glass wall"), { step: 1.6 });
b.mass("reading1_corner_n", [21.4, 22.6, 3.2, 4.2], plan("north-east corner"));
b.mass("reading1_corner_s", [21.4, 22.6, -7.8, -6.1], plan("south-east corner"));
for (const x of [12, 16, 20]) for (const z of [-4, 0]) if (!(x === 16 && z === -4))
  b.put(`reading1_column_${x}_${z < 0 ? "s" : "n"}`, "column_wood", [x, 0, z], [0.45, H, 0.45], seen(CARD, "wood-panel square column; grid from the plan"));
const desk = seen(CARD, "long light-wood table with a low black divider and black mesh chairs; rows are a game layout");
for (const [i, x] of [10.0, 14.0, 18.0].entries()) for (const [j, z] of [-6.6, -2.0, 2.05].entries())
  if (!(i === 1 && j === 0)) b.study(`reading1_table_${i}${j}`, { x, z, width: 3.0, depth: 0.85, chairs: 5, trace: desk, module: "reading_desk" });
for (const [j, z] of [-4.3, -0.35].entries()) b.study(`reading1_window_${j}`, { x: 20.95, z, width: 2.4, depth: 0.5, chairs: 4, alongZ: true, sides: [-1], trace: desk, module: "long_desk" });
b.windows("reading1_window", "x", -7.78, 8.4, 14.2, "+z", seen(CARD, "daylight side; which wall has it is read from the plan"));

addDirectory(b, "B1");
b.sign("s_reading1", "제1열람실", [8.95, 1.5, 4.29], [1.4, 0.28], "+z");
b.sign("s_reading2", "제2열람실", [2.0, 1.5, 4.22], [1.4, 0.28], "+z");
b.sign("s_creative", "Creative Space", [-11.75, 1.5, 4.22], [1.7, 0.28], "+z");
b.sign("s_shop", "매점 · 복사실 · 휴게실", [15, 1.5, 6.36], [1.9, 0.28], "-z");
b.sign("s_control", "방재실 · 관계자 외 출입 금지", [-16.9, 1.45, 6.18], [1.6, 0.2], "-z", { style: "small" });
b.sign("s_east", "동쪽 출입구 · 이용할 수 없음", [18.46, 1.5, 5.3], [1.7, 0.22], "-x", { style: "small" });
b.sign("s_west", "서쪽 출입구 · 이용할 수 없음", [-18.31, 1.5, 5.2], [1.6, 0.22], "+x", { style: "small" });
b.sign("s_exit", "1층 로비", [6.35, 1.5, 9.1], [1.1, 0.24], "-z");

const link = mock("door link between B1 scenes; both sides are inside the gate");
const back = (x, z, yaw) => anchor(x, z, yaw, link);
const LINKS = Object.freeze([
  Object.freeze({ id: "JEONGSEOK_B1_HALL_TO_READING", target: "ROOM_JEONGSEOK_B1_READING", kind: "switch", icon: "📖",
    label: ROOM_CONTEXT_LABELS.reading2, position: Object.freeze({ x: 2, z: 4.75 }), radius: 0.8, doorWall: 4.26, returnAnchor: back(0.8, 5.7, 0), trace: link }),
  Object.freeze({ id: "JEONGSEOK_B1_HALL_TO_CREATIVE", target: "ROOM_JEONGSEOK_B1_CREATIVE", kind: "switch", icon: "💡",
    label: ROOM_CONTEXT_LABELS.creative, position: Object.freeze({ x: -11.75, z: 4.75 }), radius: 0.9, doorWall: 4.26, returnAnchor: back(-10.2, 5.3, 0), trace: link })
]);

export const JEONGSEOK_B1_HALL_LAYOUT = finishFloor(b, {
  key: "B1", shell: JEONGSEOK_B1_HALL, links: LINKS,
  spawn: anchor(-4.2, 5.3, 90, mock("default arrival in the corridor")),
  exit: lobbyExit("B1", 6.35, 8.6),
  zones: [{ id: "reading1", minX: 8.2, maxX: 22.6, trace: plan("B101") }, { id: "corridor", minX: -18.4, maxX: 18.55, trace: plan("corridor") }],
  aisles: [
    { id: "b1_corridor", width: 1.0, points: [{ x: -17.2, z: 5.25 }, { x: 8.4, z: 5.25 }] },
    { id: "b1_reading1_entry", width: 0.9, points: [{ x: 8.95, z: 5.2 }, { x: 8.95, z: 3.45 }, { x: 12.1, z: 3.45 }] },
    { id: "b1_shop_entry", width: 0.9, points: [{ x: 15, z: 5.6 }, { x: 15, z: 7.98 }, { x: 19.2, z: 7.98 }, { x: 20.9, z: 7.98 }] }
  ]
});
