// Where the life loop happens: the practice yard at the southern edge of the central lawn, across the road
// from the main gate.
//
// The gathering nodes, the workbench and the notice board are additions of ours. Nothing of the campus is cut,
// dug up or moved for them. Every place was chosen in the anime look, which is what people see: on open,
// flat ground, off the roads and walks, off the ways and stops of the campus characters, clear of
// buildings, fences and tree crowns, and where the camera behind the player has room on every side. The
// same holds in the older look. tests/life-loop-places.test.mjs asks for all of it again whenever the
// campus changes.
import { GATHERING_SOURCE_REF_PATTERN } from "../activity/gathering-source-registry.js";
import { getPlaceZoneAt } from "../place-zone-registry.js";
import { LIFE_ITEM, LIFE_ITEM_BY_ID } from "./life-loop-catalog.js";

export const LIFE_NODE_KIND = Object.freeze({ FIBER: "FIBER_TUFT", LEAF: "LEAF_PILE", LOG: "PRACTICE_LOG", ORE: "IRON_ORE" });
// Yield and times are a balance draft. Holding stays within 1 to 3 s and growing back within 45 to 90 s.
export const LIFE_NODE_RULES = Object.freeze({
  [LIFE_NODE_KIND.FIBER]: Object.freeze({ name: "섬유풀", verb: "섬유 채집", toolIcon: "🧺", itemId: LIFE_ITEM.FIBER, quantity: 1, holdMs: 1800, regrowMs: 60_000 }),
  [LIFE_NODE_KIND.LEAF]: Object.freeze({ name: "낙엽 더미", verb: "낙엽 줍기", toolIcon: "🧺", itemId: LIFE_ITEM.LEAF, quantity: 1, holdMs: 1300, regrowMs: 45_000 }),
  [LIFE_NODE_KIND.LOG]: Object.freeze({ name: "실습용 통나무", verb: "목재 벌목", toolIcon: "🪓", itemId: LIFE_ITEM.TIMBER, quantity: 1, holdMs: 1800, regrowMs: 60_000 }),
  [LIFE_NODE_KIND.ORE]: Object.freeze({ name: "철광석", verb: "철물 채광", toolIcon: "⛏️", itemId: LIFE_ITEM.HARDWARE, quantity: 1, holdMs: 1800, regrowMs: 60_000 })
});
export const LIFE_NODE_REACH = 1.25;

const at = (x, z) => Object.freeze({ x, z });
const node = (name, kind, x, z) => {
  const nodeId = `gathering.practice_yard.${name}`;
  if (!GATHERING_SOURCE_REF_PATTERN.test(nodeId) || !LIFE_ITEM_BY_ID.has(LIFE_NODE_RULES[kind].itemId)) throw new TypeError(`Invalid life loop node: ${nodeId}`);
  return Object.freeze({ nodeId, kind, version: 1, enabled: true, position: at(x, z), reach: LIFE_NODE_REACH,
    zoneId: getPlaceZoneAt({ x, z })?.id ?? null, ...LIFE_NODE_RULES[kind] });
};
export const LIFE_NODES = Object.freeze([
  node("fiber_tuft_01", LIFE_NODE_KIND.FIBER, 31.2, -80.7),
  node("fiber_tuft_02", LIFE_NODE_KIND.FIBER, 30.2, -73.4),
  node("fiber_tuft_03", LIFE_NODE_KIND.FIBER, 37, -76.9),
  node("fiber_tuft_04", LIFE_NODE_KIND.FIBER, 42.6, -82),
  node("fiber_tuft_05", LIFE_NODE_KIND.FIBER, 47.4, -80.2),
  // Leaves lie where leaves would: beside the maples and the red clump.
  node("leaf_pile_01", LIFE_NODE_KIND.LEAF, 36.6, -79.6),
  node("leaf_pile_02", LIFE_NODE_KIND.LEAF, 34.6, -73.2),
  node("leaf_pile_03", LIFE_NODE_KIND.LEAF, 49.6, -81.9),
  node("leaf_pile_04", LIFE_NODE_KIND.LEAF, 50.3, -74.3),
  node("practice_log_01", LIFE_NODE_KIND.LOG, 34.5, -83.5),
  node("iron_ore_01", LIFE_NODE_KIND.ORE, 26.5, -73.5)
]);
export const LIFE_NODE_BY_ID = new Map(LIFE_NODES.map(entry => [entry.nodeId, entry]));

const prop = (id, x, z, width, depth, reach) => Object.freeze({ id, position: at(x, z), width, depth, reach,
  // Solid for feet. The campus keeps no list that others may add to, so the yard pushes the player out itself.
  box: Object.freeze({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 }) });
/** All of them face south, to the road people come from. */
export const LIFE_PROP_YAW = 180;
export const LIFE_WORKBENCH = prop("life-workbench", 34.2, -77.7, 1.5, .7, 1.7);
export const LIFE_PROJECT_BOARD = prop("life-project-board", 38.5, -82.4, 1.7, 1.1, 1.9);
export const LIFE_YARD_SIGN = prop("life-yard-sign", 28.6, -81.5, .5, .12, 0);
/** Where made things are bought: the corner one passes first on the way from the main gate. Solid as far back as the
 * buyer stands, so that nobody gets between the two. */
const stall = prop("life-stall", 31.5, -83.5, 1.5, .6, 1.9);
export const LIFE_STALL = Object.freeze({ ...stall, box: Object.freeze({ ...stall.box, maxZ: -82.5 }) });
export const LIFE_SOLID_PROPS = Object.freeze([LIFE_WORKBENCH, LIFE_PROJECT_BOARD, LIFE_YARD_SIGN, LIFE_STALL]);
/** Who hands out the errands: on the open square west of the main gate, off its walk and roads, in sight of whoever
 * arrives. Nobody can stand within `room`: whoever talks to somebody wants to see them. */
export const LIFE_SENIOR = Object.freeze({ id: "life-senior", name: "생활동아리 선배", position: at(-10.75, -90.5), yaw: 125, room: .5, reach: 2.2, release: 3.6 });
/** Who buys, behind the counter of the stall. One talks across it, so its reach is the one of the stall. */
export const LIFE_BUYER = Object.freeze({ id: "life-buyer", name: "공방지기", position: at(31.5, -82.85), yaw: LIFE_PROP_YAW, reach: LIFE_STALL.reach, release: 3.4 });
/** Middle of the yard and how far from it anything of the yard is worth drawing. */
export const LIFE_YARD = Object.freeze({ center: at(40, -78), radius: 60 });

/** Moves a point that lies within `radius` of a solid prop to its nearest free edge; null when it is free already. */
export function pushedOutOfProps({ x, z }, radius, props = LIFE_SOLID_PROPS) {
  let moved = false;
  for (const { box } of props) {
    const west = x - (box.minX - radius), east = box.maxX + radius - x, south = z - (box.minZ - radius), north = box.maxZ + radius - z;
    const least = Math.min(west, east, south, north);
    if (least <= 0) continue;
    if (least === west) x = box.minX - radius;
    else if (least === east) x = box.maxX + radius;
    else if (least === south) z = box.minZ - radius;
    else z = box.maxZ + radius;
    moved = true;
  }
  return moved ? { x, z } : null;
}
/** The same for the senior, a circle: straight back the way one came, null when there is room between the two. */
export function pushedOffSenior({ x, z }, radius, { position, room, yaw } = LIFE_SENIOR) {
  const dx = x - position.x, dz = z - position.z, distance = Math.hypot(dx, dz), least = room + radius;
  if (distance >= least) return null;
  const [ux, uz] = distance > 1e-3 ? [dx / distance, dz / distance] : [Math.sin(yaw * Math.PI / 180), Math.cos(yaw * Math.PI / 180)];
  return { x: position.x + ux * least, z: position.z + uz * least };
}
