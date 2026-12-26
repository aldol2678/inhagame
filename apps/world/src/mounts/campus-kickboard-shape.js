import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Electric kick scooter, about 1.2 m long. The bar is swept back to where Induck's short arms end.
const AXLE_Y = 0.082;
const FRONT_Z = 0.36;
const REAR_Z = -0.33;
export const KICKBOARD_DECK_Y = 0.128;
export const KICKBOARD_GRIP = Object.freeze({ x: 0.215, y: 0.47, z: 0.135 });
/** Where Induck stands and how the arms go, for character-model.js. */
export const KICKBOARD_RIDER = Object.freeze({
  seat: Object.freeze([0, KICKBOARD_DECK_Y, -0.05]),
  wings: Object.freeze([[-35, -12, -14], [-35, 12, 14]]),
  wingShift: Object.freeze([0.06, 0.14, 0.34])
});

function wheel(shape, z) {
  shape.ring([0, AXLE_Y, z], 0.056, 0.026, PAINT.tyre, { segments: 16 });
  shape.turned([0, AXLE_Y, z], [[-0.02, 0], [-0.02, 0.02], [-0.014, 0.042], [0.014, 0.042], [0.02, 0.02], [0.02, 0]],
    [PAINT.steel, PAINT.cream, PAINT.cream, PAINT.cream, PAINT.steel], 12);
}
/** A mudguard close over a wheel, between two angles from straight ahead. */
function guard(shape, z, from, to, color) {
  shape.ring([0, AXLE_Y, z], 0.099, 0.0065, color, { segments: 7, sides: 6, wide: 4.6, from, to });
}

export function kickboardShape({ parked = false } = {}) {
  const shape = new VehicleShape(), { x: gx, y: gy, z: gz } = KICKBOARD_GRIP;
  wheel(shape, FRONT_Z); wheel(shape, REAR_Z);
  guard(shape, FRONT_Z, 40, 165, PAINT.mint); guard(shape, REAR_Z, 20, 140, PAINT.mintDeep);

  // The board: a battery tray with rounded ends, a cream rim and a dark mat to stand on.
  const plan = (half, front, rear) => [[half * .55, front], [half, front - .05], [half, rear + .05], [half * .55, rear], [-half * .55, rear], [-half, rear + .05], [-half, front - .05], [-half * .55, front]];
  const slab = (color, half, front, rear, y0, y1) => {
    const rows = [y0, y1].map(y => plan(half, front, rear).map(([x, z]) => [x, y, z]));
    shape.skin(rows, color, { caps: false });
    shape.flat(rows[0], [0, -1, 0], color); shape.flat(rows[1], [0, 1, 0], color);
  };
  slab(PAINT.mintDeep, .098, .205, -.235, .064, .098);
  slab(PAINT.cream, .114, .222, -.25, .098, .118);
  slab(PAINT.rubber, .1, .2, -.232, .118, KICKBOARD_DECK_Y);
  both(side => shape.block([side * .099, .081, -.015], [.006, .012, .3], PAINT.coral, .002));

  // Rear stays and brake light, then the neck that lifts from the board to the steering head.
  both(side => shape.tube([[side * .04, .092, -.215], [side * .036, AXLE_Y, REAR_Z]], .012, PAINT.mintDeep, 5));
  shape.block([0, .15, REAR_Z - .082], [.05, .022, .014], PAINT.tail, .005);
  shape.tube(bend([[0, .092, .18], [0, .112, .262], [0, .19, .318], [0, .245, .325]], 3), [.034, .034, .032, .03, .029, .028, .028, .027, .027, .027], PAINT.mint, 8);

  // Fork, stem and display. The stem leans back towards the rider.
  both(side => shape.tube([[side * .037, AXLE_Y, FRONT_Z], [side * .037, .182, .342], [side * .012, .212, .336]], .0115, PAINT.steel, 5));
  shape.tube([[0, .2, .338], [0, .275, .32]], .03, PAINT.cream, 8);
  shape.tube([[0, .26, .324], [0, .5, .268]], .0185, PAINT.mint, 8);
  shape.block([0, .425, .306], [.042, .042, .03], PAINT.cream, .01);
  shape.block([0, .425, .322], [.03, .03, .008], PAINT.lamp, .004);
  both(side => {
    shape.tube(bend([[0, .497, .268], [side * .075, .502, .262], [side * .145, .488, .205], [side * gx * .86, gy + .004, gz + .04]], 2), .0125, PAINT.steel, 6);
    shape.tube([[side * gx * .84, gy + .005, gz + .045], [side * (gx + .018), gy - .003, gz - .045]], .0175, PAINT.tyre, 7);
    shape.tube([[side * .125, .494, .238], [side * .2, .474, .2]], .0055, PAINT.iron, 4);
  });
  shape.inside({ at: [0, .515, .262], pitch: -28 }, () => {
    shape.block([0, 0, 0], [.07, .018, .05], PAINT.tyre, .006);
    shape.block([0, .01, 0], [.05, .004, .034], PAINT.screen, .001);
  });
  // A stand on the left for when nobody rides it.
  if (parked) shape.tube([[-.095, .085, -.04], [-.15, .006, -.07]], .0075, PAINT.steel, 5);
  return shape;
}
