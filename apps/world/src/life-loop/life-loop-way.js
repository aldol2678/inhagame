// Which way the next step lies: the place it happens at, how far that is, and where to turn from here.
import { DORM_1_ENTRANCE } from "../dorm1-layout.js";
import { formatGuidanceDistance } from "../navigation/navigation-state.js";
import { DORM_1_LOBBY_MY_ROOM } from "../rooms/dorm1-lobby-layout.js";
import { wayLength, wayPast } from "./life-loop-detour.js";
import { LIFE_NODE_KIND, LIFE_NODES, LIFE_PROJECT_BOARD, LIFE_WORKBENCH } from "./life-loop-places.js";
import { LIFE_STEP } from "./life-loop-progress.js";

const HERE = 5; // nearer than this the thing itself carries its name
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The nearest plant that can be harvested, or else the one that is back first. */
function nextPlant(store, position) {
  const plants = LIFE_NODES.filter(node => node.enabled && node.kind === LIFE_NODE_KIND.FIBER), ready = plants.filter(node => store.nodeReady(node.nodeId));
  return ready.length ? ready.reduce((best, node) => flat(position, node.position) < flat(position, best.position) ? node : best)
    : plants.reduce((best, node) => store.nodeReadyAt(node.nodeId) < store.nodeReadyAt(best.nodeId) ? node : best);
}
/** Where in the space the player is in now a step goes on: { name, position, way }, or null when nothing has to be found there. */
export function placeOfStep(stepId, { store, position, space }) {
  if (space !== "campus") return space === "ROOM_DORM1_LOBBY" && stepId === LIFE_STEP.PLACE ? { name: "내 방 문", position: DORM_1_LOBBY_MY_ROOM.position } : null;
  const place = campusPlace(stepId, store, position);
  return place && { ...place, way: wayPast(position, place.position) };
}
function campusPlace(stepId, store, position) {
  if (stepId === LIFE_STEP.GATHER) { const node = nextPlant(store, position); return { name: node.name, position: node.position }; }
  if (stepId === LIFE_STEP.WEAVE || stepId === LIFE_STEP.CRAFT) return { name: "작업대", position: LIFE_WORKBENCH.position };
  if (stepId === LIFE_STEP.BUILD) return { name: "건설 게시판", position: LIFE_PROJECT_BOARD.position };
  return stepId === LIFE_STEP.PLACE ? { name: "제1생활관", position: DORM_1_ENTRANCE.position } : null;
}
/** `turn` is in degrees, clockwise from where the camera looks, to the first point of the way. Null when the place is right here. */
export function wayTo(place, position, cameraYaw) {
  if (!place || flat(place.position, position) < HERE) return null;
  const { way = [place.position] } = place, dx = way[0].x - position.x, dz = way[0].z - position.z;
  const right = dx * Math.cos(cameraYaw) + dz * Math.sin(cameraYaw), ahead = dz * Math.cos(cameraYaw) - dx * Math.sin(cameraYaw);
  return { name: place.name, distance: formatGuidanceDistance(wayLength(position, way)), turn: Math.atan2(right, ahead) * 180 / Math.PI };
}
