import { BIRYONG_CENTER } from '../biryong/biryong-layout.js';
import { wallFrom } from './building-shapes.js';
import { between, ease, facetted, mix } from './library-frame.js';
import { within } from './real-map.js';

// The square of 비룡탑 as it really lies, read from three aerial photographs and two
// that were taken on its steps. A landing of small stones lies level with the road
// along 인경호. Five low steps lead down from it, all across the square, each with a
// blunt nose in the middle, to a floor of large slabs. The pillar with the dragon
// stands above the noses; four lower blocks around it grow in turn, and seven small
// stone cubes stand about. To both sides a chain of white planters closes the square.
//
// `u` runs to the right of one who looks at the tower from the lower floor, `v` out
// towards that one, south by west. Heights count from the lawns beside the canal.
// One unit is about two metres.
//
// The game has a round platform here, four units farther south and level with the
// lawn, and its ring of 울림돌 where trees hide the real ground. The ring, the walk
// that leads to it and the one who waits there keep their places: the lower floor is
// drawn two units longer than it is, and its two lowest steps are drawn in by as
// much. The road under the plane trees lies one unit nearer than it does, because
// the houses beyond it do so in the game. This module gives the hills under the square (towerLift, baked by
// scripts/bake-anime-lift.mjs) and how high people walk above them (towerWalk).

const [OX, OZ] = [107.7, -12.4];
/** The frame in the form of a wall that is seen from the lower floor. */
export const TOWER_LINE = wallFrom({ x: OX, z: OZ }, { x: OX + .8553, z: OZ - .5182 });
export const towerAt = (u, v) => TOWER_LINE.at(u, v);
export function towerOf(x, z) {
  const { along, out } = TOWER_LINE, dx = x - OX, dz = z - OZ;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}
/** Points of this frame as [x, z] pairs. */
export const towerRing = points => points.map(([u, v]) => { const { x, z } = towerAt(u, v); return [x, z]; });

/** The landing, the lower floor, and how much of the way one step takes. */
export const LANDING = 2.96, LOWER = 2.5, RISE = (LANDING - LOWER) / 5;
/** The edges of the five steps from the top down, from the left to the right. */
export const RIMS = Object.freeze([
  [[-5.6, 1.5], [-1.03, 1.5], [-.34, 2.86], [-.1, 3.1], [.03, 3.2], [.44, 3.2], [.56, 3.1], [.66, 2.91], [1.21, 1.28], [5.72, 1.28]],
  [[-5.6, 2.07], [-1.28, 2.07], [-.57, 3.71], [-.4, 3.8], [0, 3.82], [.6, 3.8], [.83, 3.67], [1.44, 2.01], [5.72, 1.98]],
  [[-5.6, 2.75], [-1.98, 2.75], [-1.4, 3.61], [-.99, 4.33], [-.8, 4.5], [-.6, 4.55], [.8, 4.55], [1, 4.45], [1.66, 2.78], [5.72, 2.71]],
  [[-5.6, 3.5], [-2.17, 3.5], [-1.53, 5.04], [-1.4, 5.17], [-1.2, 5.2], [1.2, 5.2], [1.38, 5.1], [2.02, 3.42], [5.72, 3.35]],
  [[-5.6, 4.2], [-2.65, 4.2], [-1.98, 5.7], [-1.85, 5.82], [-1.65, 5.85], [1.6, 5.85], [1.78, 5.75], [2.45, 4.17], [5.72, 4.1]]
].map(rim => Object.freeze(rim.map(Object.freeze))));
/** Where the landing ends in the north, slightly aslant. */
export const north = u => -6.55 - (u + 4.35) * .0745;
/** All of the square: under the planters to the right, along the road, under those along the lane, and around the lower floor, whose open edge lets the walk of the game in. */
export const RIGHT_EDGE = Object.freeze([[5.72, 2.75], [5.66, .9], [5.57, -.9], [5.44, -2.8], [5.27, -4.6], [5.12, -5.4]].map(Object.freeze)), LEFT_EDGE = Object.freeze([[-5.95, -5.4], [-5.98, -4], [-5.8, -1]].map(Object.freeze));
export const OPEN_EDGE = Object.freeze([[-5.6, 7.5], [-5, 8.4], [-4.35, 9.6], [-4.1, 11.2], [-3.4, 12], [2.2, 12], [2.9, 11.3], [3.2, 9.8], [4, 8.1], [4.9, 6.4], [5.5, 5.5], [5.72, 4.9]].map(Object.freeze));
/** Red brick between pale edges fills the strip to the road. */
export const BAND = Object.freeze({ us: Object.freeze([-4.42, 3.36]), out: -7.8 });
export const SQUARE = Object.freeze([...RIGHT_EDGE, [4.6, -6.65], [3.36, -6.75], ...[...BAND.us].reverse().map(u => [u, north(u)]), [-4.42, -6.2], [-5.85, -5.95], ...LEFT_EDGE, [-5.6, 1.5], ...OPEN_EDGE].map(Object.freeze));

/** Two plane trees stand in round holes in the paving, before the road. */
export const TREES = Object.freeze([{ u: -2.82, v: -6.01, radius: .55 }, { u: 1.25, v: -6.9, radius: .5 }].map(Object.freeze));
/** A straight walk of red brick leads from the road past the square to the lane by 우남호. */
export const BRICK_WALK = Object.freeze([[6.35, -7.45], [8.96, 21.6]].map(Object.freeze)), BRICK_WIDTH = 1.55;
/** The middle of that walk at a place along it. */
export const walkAt = v => mix(BRICK_WALK[0][0], BRICK_WALK[1][0], (v - BRICK_WALK[0][1]) / (BRICK_WALK[1][1] - BRICK_WALK[0][1]));
/** The road between the two rows of plane trees, which the game lacks: how far its kerbs lie from the middle of the walk. South of `cars` it widens for a row of them. */
export const PLANE_LANE = Object.freeze({ near: 1.25, far: 4.05, cars: 12.9 });
/** Its middle line, from the road along 인경호 to where the lane from 본관 meets it, for the maps and the guide. */
export const PLANE_ROAD = Object.freeze([...[-9.6, 20].map(v => [walkAt(v) + (PLANE_LANE.near + PLANE_LANE.far) / 2, v]), [8.92, 23.6]].map(Object.freeze)), PLANE_ROAD_WIDTH = PLANE_LANE.far - PLANE_LANE.near;
/** The path from the lower floor on to the south, and the game's own walk from the brick walk to the ring and on to the lane. */
export const SOUTH_PATH = Object.freeze([[.65, 11.9], [.65, 17.4]].map(Object.freeze));
export const RING_WALK = Object.freeze([[[8.06, 2.01], [5.55, 5.06]], [[-2.4, 11.3], [-3.31, 12.65], [-5.95, 12.86]]].map(Object.freeze));

/** Planters with white walls, each about four metres long. Those along the lane go down with the steps, those along the walk of brick stand a little farther out one after the other. */
const LANE_SIDE = [[-4, -6.3, -5.8], [-2.4, -6.25, -5.66], [-.8, -6.15, -5.55], [1.5, -6.03, -5.48], [7.4, -5.95, -5.48]], WALK_SIDE = [[-4.6, 5.07, 5.73], [-1.1, 5.4, 6.06], [.75, 5.5, 6.16], [2.6, 5.65, 6.31]];
const planter = (id, side, v0, v1, top, deep) => {
  const edge = (v, k) => [between(side.map(place => [place[0], place[k]]), v), v];
  return { id, ring: [edge(v0, 1), edge(v0, 2), edge(v1, 2), edge(v1, 1)], top, deep };
};
const HIGH = LANDING + .24;
/** `deep`: how far the soil lies below the rim. The first of either side goes around the corner to the road. */
export const BEDS = Object.freeze([
  { id: 'lane_0', ring: [[-5.6, -5.72], [-5.88, -5.3], [-5.8, -4], [-6.3, -4], [-6.42, -5.4], [-6.25, -6.1], [-5.7, -6.45], [-4.45, -6.65], [-4.35, -5.97]], top: HIGH, deep: .2 },
  ...[[-3.9, -2.1, HIGH], [-2, -.2, HIGH], [-.1, 1.7, HIGH], [1.8, 3.6, LANDING], [3.7, 5.5, LOWER + .3], [5.6, 7.4, LOWER + .24]].map(([v0, v1, top], k) => planter(`lane_${k + 1}`, LANE_SIDE, v0, v1, top, .2)),
  { id: 'walk_0', ring: [[3.2, -7.1], [4.75, -7.08], [5.38, -6.55], [5.62, -4.98], [4.99, -4.78], [4.85, -5.9], [4.5, -6.33], [3.25, -6.5]], top: HIGH, deep: .07 },
  ...[[-4.6, -2.95, HIGH], [-2.7, -1.1, HIGH], [-.85, .75, HIGH], [1, 2.6, LANDING + .05]].map(([v0, v1, top], k) => planter(`walk_${k + 1}`, WALK_SIDE, v0, v1, top, .07))
].map(Object.freeze));
/** White posts keep cars off the band of brick, and a small sign stands where the planters end. */
export const BOLLARDS = Object.freeze([[-4.63, -7.44], [-3.12, -7.59], [-1.61, -7.69], [-.09, -7.82], [1.46, -7.96], [2.97, -7.94], [4.3, -8.01]].map(Object.freeze)), SIGN = Object.freeze([-5.7, 7.66]);

/** The pillar and the four blocks around it, from the lowest to the highest: the body, how far its foot reaches out, and how high it stands above the landing. */
export const PILLAR = Object.freeze({ us: Object.freeze([-.27, .25]), vs: Object.freeze([-.84, -.2]), high: 9.3 });
export const BLOCKS = Object.freeze([
  { us: [-.27, .2], vs: [-1.3, -.86], foot: { us: [-.33, .26], vs: [-1.38, -.86] }, high: .6 },
  { us: [-1.04, -.48], vs: [-.34, .12], foot: { us: [-1.13, -.44], vs: [-.36, .23] }, high: .93 },
  { us: [-.31, .28], vs: [.1, .68], foot: { us: [-.38, .4], vs: [-.2, .8] }, high: 1.32 },
  { us: [.38, .92], vs: [-.78, 0], foot: { us: [.34, 1.11], vs: [-.84, .13] }, high: 2.4 }
].map(Object.freeze));
/** Seven cubes for the seven colleges of the year the tower was built. */
export const CUBE = .32;
export const CUBES = Object.freeze([[-2.88, -1.5], [-.155, -2.96], [-.31, -2.36], [-1.7, .62], [-1.165, 1.08], [1.855, -.37], [1.405, .68]].map(Object.freeze));
/** Where the dragon stands: the middle of the top of the pillar. */
export const DRAGON = Object.freeze({ u: -.01, v: -.52, y: LANDING + PILLAR.high });
/** The same for the game's camera, which counts heights from the lower floor there. */
export const SHOWN_TOWER = Object.freeze({ ...towerAt(DRAGON.u, DRAGON.v), foot: LANDING - LOWER + 1.2, dragon: DRAGON.y - LOWER, heart: DRAGON.y - LOWER + .8 });

// ----------------------------------------------------------------- the hills --

/** How high the road lies at the northern edge. */
const roadside = u => between([[-7, 2.755], [-6, 2.78], [4, 3.005], [6, 3.045], [9, 3.05]], u);
/** The ground around the square: it falls from the road to the south, and from the wood to the lane. */
const around = (u, v) => mix(mix(2.593 - .0204 * v, 2.84 - .0272 * v, Math.min(1, Math.max(0, (u + 6) / 13))), roadside(u), ease((-5.2 - v) / 1.6));
/** The floor of the square; at its northern edge it meets the road. */
export const squareLevel = (u, v) => v < -5.4 ? mix(LANDING, roadside(u), ease((v + 5.4) / (north(u) + 5.4))) : LANDING - RISE * RIMS.filter(rim => v > between(rim, u)).length;
const inSquare = (u, v) => within([u, v], SQUARE);
/** Places around a point, as far as the drawn hills carry its height. */
const NEAR = [.75, 1.45].flatMap(far => Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6) * far, Math.sin(k * Math.PI / 6) * far]));
/** Under the lower floor the hills are as level as the floor; elsewhere they stay below whatever is paved near by. */
function hills(u, v) {
  if (inSquare(u, v) && v > between(RIMS[4], u)) return LOWER;
  let low = around(u, v);
  for (const [du, dv] of [[0, 0], ...NEAR]) if (inSquare(u + du, v + dv)) low = Math.min(low, squareLevel(u + du, v + dv));
  return low;
}
const LAID = Object.freeze({ us: Object.freeze([-7.1, 8.6]), vs: Object.freeze([-8.5, 13.6]) });
const isLaid = (u, v) => u > LAID.us[0] && u < LAID.us[1] && v > LAID.vs[0] && v < LAID.vs[1];
const farOff = (x, z) => x < 94 || x > 120 || z < -29 || z > -1;
export const atTower = (x, z) => !farOff(x, z) && isLaid(...towerOf(x, z));
/** The height of the hills at a place of the campus, or null where other things decide. */
export const towerLift = (x, z) => atTower(x, z) ? hills(...towerOf(x, z)) : null;
/** The hills as they are drawn. */
export const towerGround = facetted((x, z) => hills(...towerOf(x, z)));
const over = (u, v, level) => { const { x, z } = towerAt(u, v); return level - towerGround(x, z); };

// ------------------------------------------------------- where people walk --

/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export function towerWalk(x, z) {
  if (farOff(x, z)) return null;
  const [u, v] = towerOf(x, z);
  if (inSquare(u, v)) return Math.max(0, squareLevel(u, v) - towerGround(x, z));
  return Math.hypot(x - BIRYONG_CENTER.x, z - BIRYONG_CENTER.z) < 3.4 ? 0 : null;       // the game's round platform
}
/** The same for plants, which grow in the beds. */
export function towerSoil(x, z) {
  if (farOff(x, z)) return null;
  const place = towerOf(x, z), bed = BEDS.find(({ ring }) => within(place, ring));
  return bed ? bed.top - bed.deep - towerGround(x, z) : towerWalk(x, z);
}

// ------------------------------------------------------ what nobody walks through --

const outline = points => points.map(([u, v]) => towerAt(u, v)), box = ([u0, u1], [v0, v1]) => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
export const cubeRing = ([u, v]) => box([u - CUBE / 2, u + CUBE / 2], [v - CUBE, v]);
/** Planters, pillar, blocks and cubes as the obstacles the game knows. The stones of the ring are its own. */
export function towerSolids() {
  const solid = (id, ring, top) => ({ id: `tower_square_${id}`, polygon: outline(ring), minY: 0, maxY: Math.max(...ring.map(([u, v]) => over(u, v, top))) });
  return [
    ...BEDS.map(({ id, ring, top }) => solid(id, ring, top + .05)),
    solid('pillar', box(PILLAR.us, PILLAR.vs), DRAGON.y + 1.6),
    ...BLOCKS.map(({ foot, high }, k) => solid(`block_${k}`, box(foot.us, foot.vs), LANDING + high)),
    ...CUBES.map((place, k) => solid(`cube_${k}`, cubeRing(place), LANDING + CUBE))
  ];
}
/** Today's pillars and benches; they stand elsewhere, or on no photograph. */
export const isOldTower = ({ id }) => /^biryong_(main_pillar|lower_pillar_\d|bench_\d)$/.test(id);
