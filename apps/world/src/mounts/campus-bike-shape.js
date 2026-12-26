import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Step-through campus bicycle. The saddle is where Induck sits (character-model.js), the bar
// comes back to the arms, and the cranks turn under the feet.
const AXLE_Y = 0.22;
const REAR_Z = -0.35;
const FRONT_Z = 0.35;
const WHEEL_RADIUS = 0.193;
const WHEEL_SEGMENTS = 18;
const TIRE = 0.017;
const SPOKES = 10;
const HEAD = [0, 0.47, 0.268];
const CROWN = [0, 0.435, 0.282];
const SEAT = [0, 0.335, -0.135];
export const BIKE_SADDLE = Object.freeze({ y: 0.372, z: -0.125 });
export const BIKE_CRANK = Object.freeze({ y: 0.2, z: -0.005, reach: 0.062, x: 0.075 });
export const BIKE_GRIP = Object.freeze({ x: 0.205, y: 0.607, z: 0.02 });

/** Middle of the pedals under the left and the right foot; `turn` in degrees, 0 is the left one ahead. */
export function bikePedals(turn = 0) {
  const a = turn * Math.PI / 180, { x, y, z, reach } = BIKE_CRANK;
  return [-1, 1].map(side => [side * x, y + side * Math.sin(a) * reach, z - side * Math.cos(a) * reach]);
}
export const BIKE_RIDER = Object.freeze({
  wingShift: Object.freeze([0.05, 0.02, 0.27]),
  // The soles rest on the pedals, 0.012 above their middle.
  feet: turn => bikePedals(turn).map(([x, y, z]) => [x, y + 0.012, z])
});

function wheel(shape, name, z) {
  shape.ring([0, AXLE_Y, z], WHEEL_RADIUS, TIRE, PAINT.tyre, { segments: WHEEL_SEGMENTS });
  shape.ring([0, AXLE_Y, z], WHEEL_RADIUS - TIRE * 1.1, 0.0075, PAINT.steel, { segments: WHEEL_SEGMENTS, sides: 4 });
  // Open spokes, leaning to either side of the hub in turn.
  for (let i = 0; i < SPOKES; i++) {
    const a = (i + (name === "rear_wheel" ? 0.5 : 0)) / SPOKES * Math.PI * 2, spoke = r => [AXLE_Y + Math.sin(a) * r, z + Math.cos(a) * r];
    shape.tube([[i % 2 ? .018 : -.018, ...spoke(.012)], [0, ...spoke(WHEEL_RADIUS - .02)]], .0028, PAINT.steel, 3);
  }
  shape.turned([0, AXLE_Y, z], [[-.034, 0], [-.034, .012], [-.02, .02], [.02, .02], [.034, .012], [.034, 0]], PAINT.iron, 8);
}

function mudguard(shape, z, from, to) {
  shape.ring([0, AXLE_Y, z], WHEEL_RADIUS + .034, .0055, PAINT.cream, { segments: 10, sides: 6, wide: 4.6, from, to });
}

/** An open basket of wire, wider at the top. */
function wireBasket(shape) {
  const [z, y0, y1] = [.435, .475, .6], corner = (y, grow) => [[-.1 - grow, y, z - .062 - grow * .4], [.1 + grow, y, z - .062 - grow * .4], [.1 + grow, y, z + .062 + grow], [-.1 - grow, y, z + .062 + grow]];
  const low = corner(y0, 0), mid = corner((y0 + y1) / 2, .013), high = corner(y1, .026), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const around = (row, thick) => row.forEach((p, i) => shape.tube([p, row[(i + 1) % 4]], thick, PAINT.white, 4));
  around(low, .0045); around(mid, .003); around(high, .0065);
  for (let i = 0; i < 4; i++) for (const t of i % 2 ? [0, .5] : [0, .25, .5, .75])
    shape.tube([mix(low[i], low[(i + 1) % 4], t), mix(high[i], high[(i + 1) % 4], t)], .003, PAINT.white, 3);
  for (const t of [.25, .5, .75]) shape.tube([mix(low[0], low[1], t), mix(low[3], low[2], t)], .003, PAINT.white, 3);
}

export function bikeShape({ parked = false } = {}) {
  const shape = new VehicleShape(), { y: by, z: bz } = BIKE_CRANK, crank = [0, by, bz];
  wheel(shape, "rear_wheel", REAR_Z);
  wheel(shape, "front_wheel", FRONT_Z);
  mudguard(shape, REAR_Z, 40, 162); mudguard(shape, FRONT_Z, 48, 178);

  // Frame: two swept tubes from the head down to the cranks, so a short rider can step through.
  shape.tube(bend([[0, .45, .272], [0, .335, .17], [0, .235, .07], crank], 3), .0165, PAINT.sky, 7);
  shape.tube(bend([[0, .485, .258], [0, .385, .13], [0, .305, .02], [0, .275, -.11]], 3), .0135, PAINT.sky, 7);
  shape.tube([crank, SEAT], .015, PAINT.sky, 7);
  both(side => {
    shape.tube([[side * .012, by, bz], [side * .03, AXLE_Y, REAR_Z]], .0085, PAINT.sky, 5);
    shape.tube([[side * .012, .305, -.12], [side * .03, AXLE_Y, REAR_Z]], .0075, PAINT.sky, 5);
    shape.tube([[side * .012, ...CROWN.slice(1)], [side * .031, .4, .295], [side * .031, AXLE_Y, FRONT_Z]], .01, PAINT.sky, 5);
  });
  shape.tube([CROWN, [0, .505, .25]], .021, PAINT.navy, 8);

  // Saddle with two springs, and its post.
  shape.tube([SEAT, [0, .352, -.139]], .0095, PAINT.steel, 6);
  const { y: sy, z: sz } = BIKE_SADDLE, saddle = (z, w, h, top) => [[w, top - h], [w * .92, top - h * .3], [w * .5, top], [-w * .5, top], [-w * .92, top - h * .3], [-w, top - h]].map(([x, y]) => [x, y, z]);
  shape.skin([saddle(sz - .1, .045, .024, sy + .004), saddle(sz - .075, .07, .032, sy + .008), saddle(sz - .02, .058, .03, sy), saddle(sz + .05, .026, .024, sy), saddle(sz + .1, .016, .018, sy - .004)], PAINT.tan);

  // Bar swept back to the arms, with grips, a bell and a lamp.
  shape.tube([HEAD, [0, .565, .236]], .0105, PAINT.steel, 6);
  const { x: gx, y: gy, z: gz } = BIKE_GRIP;
  both(side => {
    shape.tube(bend([[0, .57, .235], [side * .09, .6, .235], [side * .178, .617, .165], [side * (gx - .006), gy + .004, gz + .06]], 3), .0095, PAINT.steel, 6);
    shape.tube([[side * (gx - .008), gy + .005, gz + .065], [side * (gx + .004), gy - .004, gz - .045]], .0155, PAINT.tan, 7);
  });
  shape.turned([.085, .618, .23], [[-.012, 0], [-.012, .014], [.004, .014], [.012, 0]], PAINT.amber, 8);
  shape.block([0, .44, .325], [.036, .036, .028], PAINT.steel, .008);
  shape.block([0, .44, .341], [.026, .026, .007], PAINT.lamp, .003);
  shape.block([0, .345, -.545], [.032, .022, .012], PAINT.tail, .004);
  wireBasket(shape);
  both(side => shape.tube([[side * .05, .475, .38], [side * .02, .49, .262]], .005, PAINT.steel, 4));

  // Chain guard over the drive side.
  shape.skin([[.026, .034], [.034, .034]].map(([x]) => [[by + .042, bz + .02], [by + .02, bz + .046], [by - .02, bz + .046], [by - .042, bz + .02], [AXLE_Y - .022, REAR_Z - .01], [AXLE_Y - .008, REAR_Z - .03], [AXLE_Y + .014, REAR_Z - .03], [AXLE_Y + .026, REAR_Z - .01]].map(([y, z]) => [x, y, z])), PAINT.cream);
  if (parked) {
    shape.tube([[-.02, .185, -.05], [-.105, .006, -.085]], .007, PAINT.steel, 5);
    addCranks(shape, 25);
  }
  return shape;
}

/** Cranks with round pedals; around their own axle when `turn` is left out, so they can be turned as one. */
export function addCranks(shape, turn = null) {
  const own = turn === null, { x, y, z } = BIKE_CRANK, [cy, cz] = own ? [0, 0] : [y, z];
  shape.turned([0, cy, cz], [[-.046, 0], [-.046, .014], [.046, .014], [.046, 0]], PAINT.iron, 8);
  bikePedals(turn ?? 0).forEach(([, py, pz], i) => {
    const side = i ? 1 : -1, foot = [py - (own ? y : 0), pz - (own ? z : 0)];
    shape.tube([[side * .044, cy, cz], [side * .046, ...foot]], .0075, PAINT.steel, 5);
    shape.tube([[side * (x - .024), ...foot], [side * (x + .038), ...foot]], .0125, PAINT.tyre, 7);
  });
  return shape;
}
