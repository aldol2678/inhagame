import { GAZEBO } from '../landmark-detail-layout.js';
import { INKYUNG_WATER_Y } from '../mounts/duck-boat-motion.js';
import { edgeFrame, POND_RING } from '../roadview-layout.js';

// 인경호. Its water mirrors four upright walls that stand behind the banks, the
// pavilion and the floating duck houses. The walls follow the outline of the
// game's own pond, pushed outwards to where the trees stand.

export const POND_ID = 'lmk_inkyung_pond';
export const POND_WATER_Y = INKYUNG_WATER_Y;
/**
 * How high the water lies above the lawns beside the canal, as scripts/bake-anime-lift.mjs counts; an estimate, for no
 * photograph shows how deep the pond lies. The road and the walks around it lie higher. Between them and the water is
 * a bank (pond-bank.js): it begins POND_BANK.dry outside the outline of the game's pond, and the ground is level again
 * POND_BANK.wet inside it. Hills need a slope one and a half cells wide to come out smooth.
 */
export const POND_LEVEL = 2, POND_BANK = Object.freeze({ dry: .95, wet: .46 });

const SHORE = POND_RING.map((_, i) => edgeFrame(POND_RING, i));

/** Does the place lie on dry land within a step of the water? */
export const besidePond = (x, z, step = .8) => SHORE.some(edge => { const { u, out } = edge.local({ x, z }); return out > -.05 && out < step && u > -step && u < edge.length + step; });

const lines = [[2, 1, 3], [1, 0, 3], [0, 5, 2.4], [4, 3, 2.4]].map(([from, to, out]) => {
  const a = POND_RING[from], b = POND_RING[to], long = Math.hypot(b.x - a.x, b.z - a.z), along = { x: (b.x - a.x) / long, z: (b.z - a.z) / long };
  const away = { x: along.z, z: -along.x };                               // the ring is walked with the water on the left
  return { along, away, reach: a.x * away.x + a.z * away.z + out };
});
const meet = (p, q) => {
  const det = p.away.x * q.away.z - p.away.z * q.away.x;
  return { x: (p.reach * q.away.z - q.reach * p.away.z) / det, z: (p.away.x * q.reach - q.away.x * p.reach) / det };
};

/**
 * The walls, walked with the water on the left: 학생회관's side, the end with
 * the pavilion, 2호관's side, the road. `reach` is the distance of the wall from
 * the origin along `away`, `from` where it starts along itself; `row` and
 * `start` tell its place in the mirrored picture.
 */
export const POND_WALLS = Object.freeze(lines.map((line, i) => {
  const a = meet(lines[(i + 3) % 4], line), b = meet(line, lines[(i + 1) % 4]), at = p => p.x * line.along.x + p.z * line.along.z;
  return { ...line, from: at(a), long: at(b) - at(a), row: i >> 1 };
}).map((wall, i, all) => Object.freeze({ ...wall, start: i % 2 ? all[i - 1].long : 0 })));

/**
 * What stands in the water itself: the pavilion, where the game has its own. `floor`, `eave` and `top` count from the
 * water, `posts`, `ledge` and `eaves` are the distances of its six corners from the middle, read from an aerial
 * photograph; the roof lies .2 higher than there, so that the player's camera sees in under it. `half` and `high` are the size of its picture in the mirror.
 */
export const PAVILION = Object.freeze({ x: GAZEBO.center.x, z: GAZEBO.center.z, half: 2.75, high: 3.7, floor: GAZEBO.height, posts: 1.62, ledge: 1.92, eaves: 2.57, eave: 2.36, top: 3.3 });

/**
 * The floating duck houses near the road, read from aerial photographs and laid
 * out along the axis of the game's pond. They have no collision: a boat or a
 * duck that comes near pushes them aside (duck-houses.js).
 */
export const DUCK_HOUSES = Object.freeze([
  { x: 110.0, z: 8.4, yaw: .62, roofed: true }, { x: 115.6, z: 12.8, yaw: .36, roofed: true }, { x: 121.9, z: 15.1, yaw: -.5, roofed: false }
].map(Object.freeze));
export const DUCK_HOUSE = Object.freeze({ half: .66, high: .74 });
