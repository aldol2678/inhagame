import { both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Cruiser skateboard, about 1.1 m long: a maple deck with a dark mat, its nose and tail turned up.
export const SKATEBOARD_DECK_Y = 0.092;
const HALF = 0.275;
const WIDE = 0.076;
const AXLE_Z = 0.168;
const WHEEL = 0.031;
/** Induck stands across the board, looking over the shoulder, arms out for balance. */
export const SKATEBOARD_RIDER = Object.freeze({
  seat: Object.freeze([0, SKATEBOARD_DECK_Y, 0]),
  turn: 58,
  wings: Object.freeze([[0, 0, -38], [0, 0, 38]])
});

/** Slices of the deck from tail to nose: [z, half width, height of the top]. */
const slices = Array.from({ length: 15 }, (_, i) => {
  const t = i / 7 - 1, far = Math.abs(t), end = Math.max(0, (far - .66) / .34);
  return [t * HALF, WIDE * Math.sqrt(Math.max(.05, 1 - Math.max(0, (far - .6) / .4) ** 2.4)), SKATEBOARD_DECK_Y + end ** 1.5 * .038];
});

export function skateboardShape() {
  const shape = new VehicleShape(), thick = .015;
  shape.skin(slices.map(([z, w, y]) => [[-w, y - .003, z], [-w * .9, y, z], [w * .9, y, z], [w, y - .003, z], [w, y - thick + .003, z], [w * .88, y - thick, z], [-w * .88, y - thick, z], [-w, y - thick + .003, z]]), PAINT.tan);
  // The mat on top leaves a wooden rim; below runs a painted band.
  const facing = side => slices.map((_, i) => { const [a, b] = [slices[Math.max(0, i - 1)], slices[Math.min(14, i + 1)]]; return [0, side, -side * (b[2] - a[2]) / (b[0] - a[0])]; });
  const above = facing(1), below = facing(-1);
  shape.weave(slices.map(([z, w, y], i) => [-1, 1].map(s => [[s * w * .87, y + .0012, z * .985], above[i]])), PAINT.tyre, { ring: false });
  shape.weave(slices.map(([z, w, y], i) => [-1, 1].map(s => [[s * w * .4, y - thick - .001, z], below[i]])), PAINT.coral, { ring: false });
  shape.weave([-.052, -.03].map(z => [-1, 1].map(s => [[s * WIDE * .86, SKATEBOARD_DECK_Y + .0022, z], [0, 1, 0]])), PAINT.mint, { ring: false });
  shape.weave([-.02, -.011].map(z => [-1, 1].map(s => [[s * WIDE * .86, SKATEBOARD_DECK_Y + .0022, z], [0, 1, 0]])), PAINT.cream, { ring: false });

  both(end => {
    const z = end * AXLE_Z;
    shape.block([0, SKATEBOARD_DECK_Y - thick - .004, z], [.052, .008, .075], PAINT.rubber, .002);
    shape.tube([[0, SKATEBOARD_DECK_Y - thick - .006, z - end * .014], [0, WHEEL + .004, z]], [.02, .013], PAINT.steel, 7);
    shape.tube([[-.046, WHEEL, z], [.046, WHEEL, z]], .0095, PAINT.steel, 6);
    both(side => shape.turned([side * .06, WHEEL, z], [[-.018, 0], [-.018, .012], [-.017, .024], [-.012, WHEEL], [.012, WHEEL], [.017, .024], [.018, .012], [.018, 0]], [PAINT.steel, PAINT.cream, PAINT.mint, PAINT.mint, PAINT.mint, PAINT.cream, PAINT.steel], 14));
    both(side => shape.block([side * .016, SKATEBOARD_DECK_Y + .0015, z], [.006, .002, .006], PAINT.steel, .001));
  });
  return shape;
}
