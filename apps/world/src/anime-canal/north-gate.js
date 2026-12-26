import { BACK_GATE_FRAME, BACK_ROADS } from '../back-gate-layout.js';
import { BACK_SIGNAL_CROSSINGS } from '../back-roadside-layout.js';
import { BACK_STREET_RAILS } from '../back-street-layout.js';

// The back gate, the crossing before it and the lane behind 2호관, as four aerial
// photographs show them; two of them look at the gate from the campus, two along the
// street. The game has the gate twice as wide and its crossing twenty metres farther
// west. Where the photographs differ the newest one, of November 2026, counts. Places
// are read to about a metre and a half, heights to half a metre. What stands on the
// box over the middle post, and whether the gate bears a name, is on none of them.

const freeze = Object.freeze, O = BACK_GATE_FRAME.at(0, 0), U = BACK_GATE_FRAME.at(1, 0), V = BACK_GATE_FRAME.at(0, 1);
const range = (...pair) => freeze(pair), box = (us, vs, more = {}) => freeze({ us: range(...us), vs: range(...vs), ...more });

/** [along the gate from the middle of the old one to the east, out towards the street], and back. */
export const northAt = (u, v) => { const { x, z } = BACK_GATE_FRAME.at(u, v); return [x, z]; };
export const northOf = (x, z) => [(x - O.x) * (U.x - O.x) + (z - O.z) * (U.z - O.z), (x - O.x) * (V.x - O.x) + (z - O.z) * (V.z - O.z)];

/** A thick wall at the end of the trees and two posts carry one long beam; a box lies on it over the middle post. */
export const POSTS = freeze([box([-2, -1.25], [-1.95, -.1]), box([1.95, 2.65], [-1.75, -.7]), box([5.85, 6.55], [-1.75, -.7])]);
export const BEAM = box([-2.1, 7], [-1.8, -.65], { low: 2.12, high: 2.65 }), CROWN = box([1.45, 2.5], [-1.45, -.2], { high: 3.15 });
/** The guard's booth beside the eastern post, under a flat roof with a rim. */
export const GUARD = box([7.35, 9.25], [-2.2, 0], { high: 1.3, roof: box([7, 9.6], [-2.55, .35], { high: 1.62 }) });

/** The crossing: two fields of bars side by side, half a bar apart; where cars stop before it. */
export const CROSSING = freeze({ us: range(-1.5, 6.45), fields: range(.45, 4.5), deep: 3.9, stop: -2.3, middle: range(2.45, 6.85) });
/** The road before the gate from the west to the east, and its half width. */
const way = BACK_ROADS.find(({ osmWayId }) => osmWayId === 1223158575);
export const STREET = freeze({ line: freeze(way.vertices.map(({ x, z }) => range(x, z))), half: way.width / 2 });

/** Behind 2호관: a broad pale coping between the lane and the yard below it, and a planter with a round bush at its end. */
export const COPING = freeze([range(-19.2, -8.65), range(-7.5, -10.95), range(-7.25, -12.1), range(-18.2, -9.95)]);
export const PLANTER = freeze([range(-7.45, -10.8), range(-5.9, -9.75), range(-5, -10.85), range(-6.2, -12.15), range(-7.35, -12.1)]), COPING_HIGH = .34, PLANTER_HIGH = .6;
/** The flat roof between the lane and the walk, and the rack for bicycles at the corner of the house. */
export const COVER = box([-.45, 1.95], [-21.6, -19], { high: 1.32 });

/** Where trees stand along both kerbs of the street besides the game's: small squares of earth in the pavement. */
export const STREET_PITS = freeze([[-41.2, 2.2], [-34.9, 2.25], [-30.7, 2.3], [-27, 2.3], [-19.8, 2.3], [-58.2, 11.2], [-50.6, 11.3], [-44.3, 11.3], [-35.4, 11.5], [-27.7, 11.6], [-20.2, 11.6], [-12.4, 11.6], [-8.6, 11.6], [-4.9, 11.5]].map(place => range(...place)));

const middleOf = ({ frame }) => { const { x, z } = frame.at(0, 0); return northOf(x, z); };
/** The rail in the middle of the road: the game's, without those that would stand on the crossing. Where the game has its own crossing only the painted line goes on, as people walk there. */
const crossed = rail => { const [u] = middleOf(rail); return u > -2.45 && u < 7.3; };
export const RAILS = freeze(BACK_STREET_RAILS.filter(rail => !crossed(rail)).map(({ frame, w }) => freeze([-w / 2, w / 2].map(u => { const { x, z } = frame.at(u, 0); return range(x, z); }))));

/** The lights: [frame of a crossing, along the road and across it from its middle]. Those of the back gate go with their crossing. */
const across = { at: (u, v) => { const [x, z] = northAt(CROSSING.middle[0] + u, CROSSING.middle[1] + v); return { x, z }; } };
export const LIGHTS = freeze(BACK_SIGNAL_CROSSINGS.flatMap(({ id, frame }) => [-1, 1].map(side => freeze({ side, frame: id === 'main' ? across : frame, u: side * (id === 'main' ? 4.35 : 3.3), v: side * 4.15 }))));

const ring = ({ us: [a, b], vs: [c, d] }) => [[a, c], [b, c], [b, d], [a, d]].map(place => northAt(...place)), plain = places => places.map(([x, z]) => ({ x, z }));
const square = (frame, u, v, r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => frame.at(u + a, v + b));
const slim = ({ us: [a, b], vs }, by) => ({ us: [a + by, b - by], vs });
/**
 * What of it nobody walks through. The posts leave a hand's breadth more room than they
 * show and the beam lies a little higher, so that the kart of the campus still gets through.
 */
export const northSolids = () => [
  ...POSTS.map((post, k) => ({ id: `north_gate_post_${k}`, polygon: plain(ring(slim(post, k ? .13 : .1))), minY: 0, maxY: BEAM.low })),
  { id: 'north_gate_beam', polygon: plain(ring(BEAM)), minY: 2.5, maxY: BEAM.high }, { id: 'north_gate_crown', polygon: plain(ring(CROWN)), minY: 2.5, maxY: CROWN.high },
  { id: 'north_gate_guard', polygon: plain(ring(GUARD)), minY: 0, maxY: GUARD.roof.high },
  { id: 'north_gate_coping', polygon: plain(COPING.map(place => northAt(...place))), minY: 0, maxY: COPING_HIGH }, { id: 'north_gate_planter', polygon: plain(PLANTER.map(place => northAt(...place))), minY: 0, maxY: PLANTER_HIGH },
  ...LIGHTS.filter(({ frame }) => frame === across).map(({ side, frame, u, v }) => ({ id: `north_gate_light_${side}`, polygon: square(frame, u, v, .08), minY: 0, maxY: 3.55 }))
];
const gone = new Set(BACK_STREET_RAILS.filter(crossed).map(({ id }) => id));
/** The game's own gate, the lights of its crossing, and its rails where people cross now. */
export const isOldNorthGate = ({ id }) => /^back_(gate_(pillar_\d|lintel|booth)|signal_main_-?1)$/.test(id ?? '') || gone.has(id);
