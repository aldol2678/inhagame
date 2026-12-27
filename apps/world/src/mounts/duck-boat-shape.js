import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Pedal boat in the shape of a duck, for two, about 4 m long. y = 0 is the water. The seats are those of
// the mobility registry: x ±0.3, with the driver on the left as Induck sits.
const SEAT = Object.freeze({ x: 0.3, y: 0.3, z: -0.15 });
const FLOOR_Y = 0.09;
const FOOT_X = 0.064;
export const BOAT_CRANK = Object.freeze({ y: 0.19, z: 0.13, reach: 0.045 });
export const BOAT_STEERING = Object.freeze({ x: -SEAT.x, y: 0.62, z: 0.135, radius: 0.13, pitch: -32 });

/** Middle of the pedals under the driver's left and right foot; `turn` in degrees. */
export function boatPedals(turn = 0) {
  const a = turn * Math.PI / 180, { y, z, reach } = BOAT_CRANK;
  return [-1, 1].map(side => [side * FOOT_X - SEAT.x, y + side * Math.sin(a) * reach, z - side * Math.cos(a) * reach]);
}
export const BOAT_RIDER = Object.freeze({
  seat: Object.freeze([-SEAT.x, SEAT.y, SEAT.z]),
  wings: Object.freeze([[-25, 10, -6], [-25, -10, 6]]),
  wingShift: Object.freeze([0.13, 0.06, 0.42]),
  feet: turn => boatPedals(turn).map(([x, y, z]) => [x, y + 0.012, z])
});

// The wings are a warm shade, so that they are seen against the white hull; paint like the cream of the deck is not.
export const BOAT_WING = '#e2c084';
const FEATHERS = '#efdcb6';

// Along the hull from tail to breast: [z, half width, height of the rim, lowest point].
const HULL = [[-1.06, .05, .66, .5], [-.98, .22, .6, .2], [-.82, .44, .53, -.02], [-.6, .61, .46, -.1], [-.42, .67, .43, -.13], [-.1, .7, .41, -.14], [.2, .69, .41, -.14], [.42, .66, .43, -.13], [.62, .58, .46, -.1], [.8, .43, .49, -.02], [.92, .24, .5, .1], [.98, .06, .47, .26]];
const COCKPIT = [4, 7]; // the open part, in stations
/** A station of the hull from rim to rim, below the rim; `inset` makes the wall inside it. */
const under = ([z, w, rim, low], inset = 0, floor = -1) => Array.from({ length: 11 }, (_, k) => {
  const a = k / 10 * Math.PI, c = Math.cos(a), s = Math.sin(a);
  return [-Math.sign(c) * Math.abs(c) ** .6 * (w - inset), Math.max(floor, rim - (rim - low - inset) * s ** .7), z];
});
/** The deck over a closed station, `high` above the rim in the middle. */
const over = ([z, w, rim], high) => Array.from({ length: 9 }, (_, k) => { const t = k / 4 - 1; return [t * w, rim + high * (1 - t * t), z]; });

/** How far out the hull is at a height and a depth. */
function hullSide(y, z) {
  const i = Math.max(1, HULL.findIndex(station => station[0] >= z)), [a, b] = [HULL[i - 1], HULL[i]], t = (z - a[0]) / (b[0] - a[0]);
  const [, w, rim, low] = a.map((v, k) => v + (b[k] - v) * t), s = Math.min(1, Math.max(0, (rim - y) / (rim - low)) ** (1 / .7));
  return w * Math.sqrt(1 - s * s) ** .6;
}
/** A wing that lies on the outside of the hull: a low dome whose edge follows it, so nothing comes through the wall. */
function feathers(shape, side, { y, z, high, long, thick }, color) {
  const rows = [0, .4, .7, .9, 1].map(r => Array.from({ length: 14 }, (_, k) => {
    const a = k / 14 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), py = y + s * r * high, pz = z + c * r * long;
    return [[side * (hullSide(py, pz) + thick * Math.sqrt(1 - r * r) - .003), py, pz], [side, s * r * r * 1.1 - .15, c * r * r * .5]];
  }));
  shape.weave(rows, color);
}

export function duckBoatShape() {
  const shape = new VehicleShape(), [aft, fore] = COCKPIT, open = HULL.slice(aft, fore + 1);
  shape.skin(HULL.map(station => under(station)), PAINT.white, { ring: false, caps: false });
  shape.skin(open.map(station => under(station, .05, FLOOR_Y)), PAINT.cream, { ring: false, caps: false, inward: true });

  // The back rises to a pointed tail, the breast to the neck. Both end in a wall towards the seats.
  const back = HULL.slice(0, aft + 1), breast = HULL.slice(fore), backHigh = [.02, .06, .1, .1, .07], breastHigh = [.08, .12, .12, .07, .01];
  shape.skin(back.map((station, i) => over(station, backHigh[i])), PAINT.white, { ring: false, caps: false });
  shape.skin(breast.map((station, i) => over(station, breastHigh[i])), PAINT.white, { ring: false, caps: false });
  for (const [station, high, way] of [[HULL[aft], backHigh[aft], 1], [HULL[fore], breastHigh[0], -1]])
    shape.flat([...over(station, high), ...under(station, .05, FLOOR_Y).toReversed()], [0, 0, way], PAINT.cream);

  // The outermost stations are small but open: close them.
  for (const [i, high] of [[0, backHigh[0]], [HULL.length - 1, breastHigh.at(-1)]]) shape.flat([...over(HULL[i], high), ...under(HULL[i]).toReversed().slice(1, -1)], [0, 0, i ? 1 : -1], PAINT.white);

  // A golden rim round the cockpit and a line along the water.
  const rim = side => open.map(([z, w, y]) => [side * (w - .02), y + .006, z]);
  shape.tube([...rim(-1), ...over(HULL[fore], breastHigh[0]).map(([x, y, z]) => [x * .96, y + .004, z]).slice(1, -1), ...rim(1).toReversed(), ...over(HULL[aft], backHigh[aft]).map(([x, y, z]) => [x * .96, y + .004, z]).slice(1, -1).toReversed(), rim(-1)[0]], .024, PAINT.amber, 6);

  // Wings folded along the sides, and tail feathers.
  both(side => {
    feathers(shape, side, { y: .25, z: -.16, high: .145, long: .43, thick: .055 }, BOAT_WING);
    feathers(shape, side, { y: .225, z: -.28, high: .095, long: .3, thick: .085 }, FEATHERS);
    shape.tube([[side * .1, .61, -.9], [side * .15, .7, -1.04]], [.075, .02], BOAT_WING, 6);
  });
  shape.tube([[0, .62, -.9], [0, .78, -1.09]], [.085, .02], PAINT.white, 6);

  // Neck, head and beak.
  shape.tube(bend([[0, .42, .66], [0, .66, .74], [0, .9, .72], [0, 1.12, .7]], 3), [.27, .235, .205, .185, .17, .16, .152, .148, .146, .15], PAINT.white, 12);
  shape.tube(bend([[0, .86, .722], [0, .9, .718]], 1), .163, PAINT.navy, 12);
  shape.ball([0, 1.22, .74], [.215, .215, .24], PAINT.white, { sides: 14, rows: 8 });
  const bill = (z, w, y0, y1) => Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2; return [Math.cos(a) * w, (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2, z]; });
  shape.skin([bill(.92, .115, 1.125, 1.235), bill(1.0, .125, 1.125, 1.2), bill(1.1, .125, 1.125, 1.165), bill(1.155, .08, 1.132, 1.155)], PAINT.amber);
  shape.skin([bill(.92, .1, 1.085, 1.13), bill(1.02, .1, 1.09, 1.12), bill(1.1, .07, 1.1, 1.115)], '#dc8431');
  both(side => {
    shape.ball([side * .148, 1.275, .885], [.034, .044, .034], PAINT.tyre, { sides: 8, rows: 6 });
    shape.ball([side * .158, 1.292, .912], [.01, .012, .01], PAINT.white, { sides: 6, rows: 4 });
    shape.ball([side * .17, 1.185, .866], [.032, .024, .03], PAINT.coral, { sides: 8, rows: 4 });
  });

  // Bench for two with one back, the driver's wheel, and the box the pedals turn in.
  shape.block([0, .295, SEAT.z], [1.14, .1, .4], PAINT.sky, .035);
  shape.block([0, .17, SEAT.z - .02], [1.06, .17, .3], PAINT.cream, .02);
  shape.inside({ at: [0, .5, SEAT.z - .225], pitch: -9 }, () => both(side => shape.block([side * .285, 0, 0], [.55, .34, .075], PAINT.sky, .032)));
  const { x, y, z } = BOAT_STEERING;
  shape.tube([[x, .4, .43], [x, y, z]], .016, PAINT.iron, 6);
  shape.steering(BOAT_STEERING);
  both(side => both(end => shape.block([side * SEAT.x + end * .135, .15, BOAT_CRANK.z], [.018, .13, .06], PAINT.iron, .006)));
  return shape;
}

/** The pedals of both seats, round their own axle. */
export function boatPedalShape() {
  const shape = new VehicleShape(), { y, z } = BOAT_CRANK;
  both(seat => {
    const x = seat * SEAT.x;
    shape.turned([x, 0, 0], [[-.14, 0], [-.14, .009], [.14, .009], [.14, 0]], PAINT.steel, 6);
    boatPedals().forEach(([, py, pz], i) => {
      const side = i ? 1 : -1, at = [py - y, pz - z];
      shape.tube([[x + side * .02, 0, 0], [x + side * .022, ...at]], .007, PAINT.steel, 4);
      shape.tube([[x + side * .024, ...at], [x + side * .108, ...at]], .0125, PAINT.tyre, 6);
    });
  });
  return shape;
}
