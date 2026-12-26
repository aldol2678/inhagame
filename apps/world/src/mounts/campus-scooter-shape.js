import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Electric scooter with a floor to put the feet on, about 2 m long. The bar comes back to Induck's arms.
const FRONT_Z = 0.4;
const REAR_Z = -0.345;
const AXLE_Y = 0.108;
export const SCOOTER_FLOOR_Y = 0.142;
export const SCOOTER_SADDLE = Object.freeze({ y: 0.362, z: -0.13 });
const SEAT = Object.freeze([0, SCOOTER_SADDLE.y - 0.045, -0.15]);
export const SCOOTER_GRIP = Object.freeze({ x: 0.215, y: SEAT[1] + 0.342, z: SEAT[2] + 0.185 });
const SOLES = Object.freeze([-1, 1].map(side => Object.freeze([side * 0.066, SCOOTER_FLOOR_Y, 0.115])));
/** Where Induck sits, what the hands hold and where the soles rest, for character-model.js. */
export const SCOOTER_RIDER = Object.freeze({
  seat: SEAT,
  wings: Object.freeze([[-35, -12, -14], [-35, 12, 14]]),
  wingShift: Object.freeze([0.06, 0.14, 0.34]),
  feet: () => SOLES
});

function wheel(shape, z) {
  shape.ring([0, AXLE_Y, z], .076, .032, PAINT.tyre, { segments: 18, sides: 7 });
  shape.turned([0, AXLE_Y, z], [[-.026, 0], [-.026, .018], [-.017, .03], [-.017, .056], [.017, .056], [.017, .03], [.026, .018], [.026, 0]],
    [PAINT.steel, PAINT.iron, PAINT.cream, PAINT.cream, PAINT.cream, PAINT.iron, PAINT.steel], 14);
}
/** A closed soft outline across the scooter at one height or depth. */
const oval = (half, low, high, z, square = 2.6) => Array.from({ length: 14 }, (_, k) => {
  const a = (k + .5) / 14 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), soft = v => Math.sign(v) * Math.abs(v) ** (2 / square);
  return [soft(c) * half, (low + high) / 2 + soft(s) * (high - low) / 2, z];
});

export function scooterShape({ parked = false } = {}) {
  const shape = new VehicleShape(), { x: gx, y: gy, z: gz } = SCOOTER_GRIP;
  wheel(shape, FRONT_Z); wheel(shape, REAR_Z);

  // Rear body: round cheeks over the wheel, open below for it.
  shape.skin([[-.505, .03, .235, .285], [-.485, .066, .205, .312], [-.42, .098, .172, .328], [-.33, .112, .155, .333], [-.22, .108, .14, .333], [-.12, .094, .118, .33], [-.06, .078, .11, .322], [-.035, .055, .115, .31]]
    .map(([z, half, low, high]) => oval(half, low, high, z)), PAINT.cream);
  both(side => shape.tube(bend([[side * .098, .262, -.44], [side * .114, .25, -.33], [side * .11, .238, -.2], [side * .09, .225, -.1]], 2), .0075, PAINT.mint, 5));
  shape.skin([[-.445, .05, .33, .347], [-.425, .072, .322, .366], [-.33, .083, .322, .372], [-.23, .084, .322, .363], [-.13, .078, .32, SCOOTER_SADDLE.y], [-.05, .058, .316, .355], [-.028, .036, .316, .34]]
    .map(([z, half, low, high]) => oval(half, low, high, z, 3)), PAINT.tan);
  shape.block([0, .262, -.507], [.07, .032, .016], PAINT.tail, .007);
  both(side => shape.block([side * .062, .258, -.495], [.03, .022, .02], PAINT.amber, .006));
  // Rear guard, swing arm and stand.
  shape.ring([0, AXLE_Y, REAR_Z], .122, .007, PAINT.rubber, { segments: 6, sides: 6, wide: 5, from: 128, to: 196 });
  both(side => shape.tube([[side * .044, .13, -.17], [side * .042, AXLE_Y, REAR_Z]], .0125, PAINT.iron, 5));

  // Floor with a mat, running up into the front shield.
  const plan = (half, front, rear) => [[half * .6, front], [half, front - .05], [half, rear + .03], [half * .7, rear], [-half * .7, rear], [-half, rear + .03], [-half, front - .05], [-half * .6, front]];
  const slab = (color, half, front, rear, y0, y1) => {
    const rows = [y0, y1].map(y => plan(half, front, rear).map(([x, z]) => [x, y, z]));
    shape.skin(rows, color, { caps: false }); shape.flat(rows[0], [0, -1, 0], color); shape.flat(rows[1], [0, 1, 0], color);
  };
  slab(PAINT.mint, .118, .285, -.1, .088, .134);
  slab(PAINT.rubber, .1, .225, -.05, .134, SCOOTER_FLOOR_Y);
  // The shield is a bowed sheet: wide at the knees, narrow at the neck. [y, z of its middle, half width]
  const sheet = [[.1, .272, .1], [.17, .288, .122], [.27, .284, .134], [.38, .262, .13], [.47, .238, .112], [.53, .222, .076], [.555, .216, .045]];
  const bow = [-1, -.8, -.4, 0, .4, .8, 1];
  shape.skin(sheet.map(([y, z, half]) => [...bow.map(u => [u * half, y, z + .03 * (1 - u * u)]), ...[...bow].reverse().map(u => [u * half, y, z + .03 * (1 - u * u) - .017])]), PAINT.mint);
  shape.tube(bend(sheet.map(([y, z, half]) => [-half, y, z - .008]), 1).concat(bend([...sheet].reverse().map(([y, z, half]) => [half, y, z - .008]), 1)), .0085, PAINT.cream, 5);
  shape.block([0, .33, .305], [.05, .085, .012], PAINT.cream, .005);
  shape.block([0, .43, .232], [.12, .06, .022], PAINT.mintDeep, .009); // glove box

  // Front guard and fork.
  shape.ring([0, AXLE_Y, FRONT_Z], .128, .009, PAINT.mint, { segments: 11, sides: 8, wide: 5.4, from: 22, to: 172 });
  both(side => shape.tube([[side * .046, AXLE_Y, FRONT_Z], [side * .046, .24, .345], [side * .02, .29, .32]], .0125, PAINT.steel, 5));

  // Head with a round lamp, the bar with its grips, levers and mirrors.
  shape.tube([[0, .5, .236], [0, .61, .206]], .024, PAINT.cream, 8);
  shape.ball([0, .632, .212], [.072, .044, .05], PAINT.mint, { sides: 12, rows: 6 });
  shape.tube([[0, .632, .238], [0, .632, .27]], [.036, .034], PAINT.steel, 12);
  shape.tube([[0, .632, .262], [0, .632, .276]], [.029, .021], PAINT.lamp, 12);
  shape.inside({ at: [0, .672, .182], pitch: -38 }, () => { shape.block([0, 0, 0], [.074, .014, .044], PAINT.tyre, .005); shape.block([0, .0075, 0], [.058, .003, .03], PAINT.screen, .001); });
  both(side => {
    shape.tube(bend([[side * .05, .64, .205], [side * .13, .668, .19], [side * .19, .674, .125], [side * (gx - .006), gy + .005, gz + .055]], 2), .0125, PAINT.steel, 6);
    shape.tube([[side * (gx - .008), gy + .005, gz + .062], [side * (gx + .006), gy - .004, gz - .046]], .018, PAINT.tyre, 7);
    shape.tube([[side * .178, .662, .17], [side * .238, .652, .1]], .0052, PAINT.steel, 4);
    shape.tube(bend([[side * .135, .672, .188], [side * .16, .725, .19], [side * .2, .757, .186]], 2), .005, PAINT.steel, 4);
    shape.ball([side * .212, .774, .186], [.036, .026, .009], PAINT.cream, { sides: 10, rows: 4 });
    shape.block([side * .108, .5, .262], [.022, .018, .022], PAINT.amber, .006);
  });
  if (parked) shape.tube([[-.07, .1, -.1], [-.128, .006, -.13]], .0085, PAINT.steel, 5);
  return shape;
}
