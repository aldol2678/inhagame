// Which way the next step lies: the place it happens at, how far that is, and where to turn from here.
import { DORM_1_ENTRANCE } from "../dorm1-layout.js";
import { formatGuidanceDistance } from "../navigation/navigation-state.js";
import { DORM_1_LOBBY_EXIT, DORM_1_LOBBY_MY_ROOM } from "../rooms/dorm1-lobby-layout.js";
import { PERSONAL_ROOM_BASIC_EXIT } from "../rooms/personal-room-layout.js";
import { FURNITURE_SURFACE_BOUNDS } from "../rooms/furniture-layout.js";
import { withinDeskReach } from "./frame-slots.js";
import { LIFE_GOAL } from "./life-loop-catalog.js";
import { wayLength, wayThroughYard } from "./life-loop-detour.js";
import { LIFE_NODE_KIND, LIFE_NODES, LIFE_PROJECT_BOARD, LIFE_BUYER, LIFE_SENIOR, LIFE_STALL, LIFE_WORKBENCH } from "./life-loop-places.js";
import { LIFE_STEP } from "./life-loop-progress.js";
import { LIFE_QUEST, TRACK_DAILY } from "./life-rpg-quests.js";

// Aim just in front of the desk's left edge. Stopping .4 short can still leave
// the player outside their real interaction distance when approaching from the door.
const DESK = Object.freeze({ name: "내 방 책상", position: Object.freeze({ x: FURNITURE_SURFACE_BOUNDS.desk.minX, z: .5 }), reach: .4, canAct: withinDeskReach });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inRoom = id => id === LIFE_STEP.PLACE || id === LIFE_STEP.DISPLAY || id === LIFE_STEP.TAKE;
const destination = (name, place) => ({ name, position: place.position, reach: place.reach ?? place.radius });

/** Among the missing materials, or the kinds an errand names: nearest ready node, or else the first to return. */
function nextNode(store, position, supplies, kinds) {
  const wanted = LIFE_NODES.filter(({ enabled, kind, itemId }) => enabled && (kinds ? kinds.includes(kind) : supplies
    ? (kind === LIFE_NODE_KIND.LOG || kind === LIFE_NODE_KIND.ORE) && !store.held(itemId)
    : kind === LIFE_NODE_KIND.FIBER));
  if (!wanted.length) return null;
  const ready = wanted.filter(node => store.nodeReady(node.nodeId));
  return ready.length ? ready.reduce((best, node) => flat(position, node.position) < flat(position, best.position) ? node : best)
    : wanted.reduce((best, node) => store.nodeReadyAt(node.nodeId) < store.nodeReadyAt(best.nodeId) ? node : best);
}
/** Is it the desk where this goes on? An errand's frame belongs there whatever goal is chosen in the bag. */
function atDesk({ milestones, goal }, { id, quest }) {
  if (!milestones.firstPlacedAt) return false;
  return quest && quest !== TRACK_DAILY ? id !== LIFE_STEP.TAKE || quest === LIFE_QUEST.CLUB : goal === LIFE_GOAL.FRAME;
}
/** Follow the same objective through each doorway in either direction. `step` is a step or just its id. */
export function placeOfStep(step, { store, position, space }) {
  const next = typeof step === "string" ? { id: step } : step, stepId = next.id;
  if (stepId === LIFE_STEP.CHOOSE || stepId === LIFE_STEP.DONE || stepId === LIFE_STEP.WAIT) return null;
  if (space === "ROOM_DORM1_LOBBY") return inRoom(stepId) ? destination("내 방 문", DORM_1_LOBBY_MY_ROOM) : destination("캠퍼스 출구", DORM_1_LOBBY_EXIT);
  if (space === "ROOM_PERSONAL_BASIC") {
    if (!inRoom(stepId)) return destination("로비 출구", PERSONAL_ROOM_BASIC_EXIT);
    return atDesk(store.state, next) ? DESK : null;
  }
  if (space !== "campus") return null;
  const place = campusPlace(next, store, position);
  return place && { ...place, way: wayThroughYard(position, place.position) };
}
function campusPlace({ id: stepId, kinds }, store, position) {
  if (stepId === LIFE_STEP.GATHER || stepId === LIFE_STEP.SUPPLIES) {
    const node = nextNode(store, position, stepId === LIFE_STEP.SUPPLIES, kinds);
    return node && { ...destination(node.name, node), nodeId: node.nodeId };
  }
  if (stepId === LIFE_STEP.WEAVE || stepId === LIFE_STEP.CRAFT) {
    // A ready tuft beside the bench takes the shared F action until we step past it.
    const canAct = at => !LIFE_NODES.some(node => node.enabled && flat(at, node.position) <= node.reach && store.nodeReady(node.nodeId));
    return { ...destination("작업대", LIFE_WORKBENCH), canAct };
  }
  if (stepId === LIFE_STEP.REPORT) return destination(LIFE_SENIOR.name, LIFE_SENIOR);
  if (stepId === LIFE_STEP.SELL) return destination(LIFE_BUYER.name, LIFE_STALL);
  if (stepId === LIFE_STEP.BUILD) return destination("건설 게시판", LIFE_PROJECT_BOARD);
  return inRoom(stepId) ? destination("제1생활관", DORM_1_ENTRANCE) : null;
}
/** Keep pointing even when the name is visible, until the target is in F range. */
export function wayTo(place, position, cameraYaw) {
  if (!place || flat(place.position, position) <= (place.reach ?? 5) && (!place.canAct || place.canAct(position))) return null;
  const { way = [place.position] } = place, dx = way[0].x - position.x, dz = way[0].z - position.z;
  const right = dx * Math.cos(cameraYaw) + dz * Math.sin(cameraYaw), ahead = dz * Math.cos(cameraYaw) - dx * Math.sin(cameraYaw);
  return { name: place.name, distance: formatGuidanceDistance(wayLength(position, way)), turn: Math.atan2(right, ahead) * 180 / Math.PI };
}
