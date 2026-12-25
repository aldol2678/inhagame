// JSL-F · B2 보존서고 and 사물함, schematic only (engine-free layout).
//
// No B2 plan was found, so everything past the stair landing is 모식: closed stacks and lockers are
// seen through glass and can never be entered. The core keeps its position from the floors above.

import { anchor } from "./interior-kit.js";
import { addCore, addDirectory, finishFloor, floorBuilder, lobbyExit, mock } from "./floor-plan.js";

export const JEONGSEOK_B2 = Object.freeze({
  halfWidth: 14, halfDepth: 12, ceiling: 1.8, wall: 0.35,
  camera: Object.freeze({ initial: 2.2, min: 1.1, max: 3.0 }),
  accent: "#8b9296", schematic: true, publicEntry: false,
  trace: Object.freeze({ shell: mock("B2 plan UNKNOWN; size chosen for the view"), ceiling: mock("UNKNOWN"), floor: mock("UNKNOWN") })
});
const b = floorBuilder(JEONGSEOK_B2), H = b.H;
addCore(b, "B2");

b.mass("closed_w", [-14, -7.8, 4.2, 12], mock("closed service area"));
b.mass("closed_e", [7.8, 14, 4.2, 12], mock("closed service area"));
b.wall("stack_glass", "x", 4.2, -7.8, 2.4, mock("viewing glass; the stacks stay closed to visitors"), { module: "glass_screen" });
b.wall("locker_shutter", "x", 4.2, 2.6, 7.8, mock("grille; the locker area stays shut in the game"), { module: "grille" });
b.wall("zone_wall", "z", 2.5, -12, 4.2, mock("divider between stacks and lockers"));
for (const [j, z] of [-7.4, 0.2].entries()) for (let i = 0; i < 12; i += 1) {
  const gap = i > 7 ? 0.7 : 0; // one opened aisle shows that the racks move
  b.put(`mobile_rack_${j}_${i}`, "mobile_rack", [-13.2 + i * 1.14 + gap, 0, z], [0.92, 0.98, 6.0], mock("the official floor guide names closed stacks with mobile racks; count and layout UNKNOWN"), { handle: "+z" });
}
for (const [i, z] of [2.6, -0.2, -3.0, -5.8].entries()) b.put(`locker_${i}`, "locker_bank", [8.6, 0, z], [9.4, 0.95, 0.5], mock("the official floor guide names 724 lockers; bank layout UNKNOWN"), { face: "+z", columns: i ? 12 : 22 });
b.put("lift_rope", "stair_closed", [-1.97, 0, 6.5], [1.85, 0.6, 0.12], mock("whether a lift reaches B2 is UNKNOWN, so it is shut"));

addDirectory(b, "B2");
b.sign("s_stack", "보존서고 · 폐가제, 들어갈 수 없음", [-2.6, 1.5, 4.3], [2.6, 0.28], "+z", { style: "dark" });
b.sign("s_locker", "사물함 구역 · 모식, 닫힘", [5.2, 1.5, 4.3], [2.2, 0.28], "+z", { style: "dark" });
b.sign("s_lift", "승강기 이용 불가", [-1.97, 0.72, 6.42], [1.3, 0.2], "-z", { style: "small" });
b.sign("s_exit", "1층 로비", [6.35, 1.5, 9.1], [1.1, 0.24], "-z");

export const JEONGSEOK_B2_LAYOUT = finishFloor(b, {
  key: "B2", shell: JEONGSEOK_B2,
  spawn: anchor(-3.6, 5.3, 180, mock("arrival on the closed landing")), exit: lobbyExit("B2", 6.35, 8.6),
  zones: [{ id: "landing", minX: -7.8, maxX: 7.8, trace: mock("the only walkable part of B2") }],
  aisles: [
    { id: "b2_landing", width: 1.2, points: [{ x: -5.4, z: 5.25 }, { x: 6.8, z: 5.25 }] },
    { id: "b2_exit", width: 1.0, points: [{ x: 6.3, z: 5.25 }, { x: 6.35, z: 8.3 }] }
  ]
});
