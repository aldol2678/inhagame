import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Small open electric car, a little over 5 m long. It has no roof, so Induck is seen and has room for a long neck.
const WHEEL = Object.freeze({ radius: 0.2, x: 0.6, front: 0.82, rear: -0.8 });
const HALF = 0.62, SILL = 0.13, SHOULDER = 0.55;
const COCKPIT = Object.freeze({ front: 0.3, rear: -0.5 });
export const CAR_FLOOR_Y = 0.19;
const SEAT = Object.freeze([-0.29, 0.32, -0.1]);
export const CAR_STEERING = Object.freeze({ x: SEAT[0], y: SEAT[1] + 0.32, z: SEAT[2] + 0.285, radius: 0.135, pitch: -32 });
const SOLES = Object.freeze([-1, 1].map(side => Object.freeze([SEAT[0] + side * 0.064, CAR_FLOOR_Y + 0.012, SEAT[2] + 0.25])));
/** Where Induck sits, what the hands hold and where the soles rest, for character-model.js. */
export const CAR_RIDER = Object.freeze({
  seat: SEAT,
  wings: Object.freeze([[-25, 10, -6], [-25, -10, 6]]),
  wingShift: Object.freeze([0.13, 0.06, 0.42]),
  feet: () => SOLES
});

/** The outside of the body from sill to shoulder at one depth. */
const flank = (w, low, shoulder) => [[w * .93, low], [w, low + .07], [w, shoulder - .09], [w * .965, shoulder - .025], [w * .9, shoulder]];
/** A closed cross-section of the bonnet or the boot. */
function hoop(z, w, low, shoulder, top) {
  const half = [...flank(w, low, shoulder), [w * .55, top - .008], [w * .18, top]];
  return [...half.map(([x, y]) => [x, y, z]), ...half.toReversed().map(([x, y]) => [-x, y, z])];
}

function wheel(shape, side, z) {
  const { radius, x } = WHEEL, at = [side * x, radius, z], turn = profile => side > 0 ? profile : profile.map(([px, r]) => [-px, r]).toReversed();
  const paint = colors => side > 0 ? colors : colors.toReversed();
  // The dark arch lies on the flank, the wheel stands a little out of it, under a lip in the colour of the body.
  const arch = Array.from({ length: 13 }, (_, k) => { const a = (k * 200 / 12 - 10) * Math.PI / 180; return [side * (HALF + .004), radius + .012 + Math.sin(a) * .236, z + Math.cos(a) * .236]; });
  shape.flat(arch, [side, 0, 0], PAINT.tyre);
  shape.ring([side * (HALF + .004), radius + .012, z], .24, .016, PAINT.cherryDeep, { segments: 10, sides: 5, from: -8, to: 188 });
  shape.ring(at, radius - .05, .05, PAINT.tyre, { segments: 18, sides: 7, wide: 1.2 });
  shape.turned(at, turn([[-.03, .15], [.05, .15], [.036, .118], [.036, .05], [.056, .036], [.056, 0]]), paint([PAINT.steel, PAINT.steel, PAINT.cream, PAINT.steel, PAINT.steel]), 16);
}

function seat(shape, x) {
  shape.block([x, .315, SEAT[2] + .01], [.46, .1, .42], PAINT.cushion, .035);
  shape.block([x, .23, SEAT[2]], [.4, .1, .36], PAINT.tyre, .015);
  shape.inside({ at: [x, .55, SEAT[2] - .235], pitch: -9 }, () => {
    shape.block([0, 0, 0], [.46, .42, .09], PAINT.cushion, .035);
    shape.block([0, .245, 0], [.22, .1, .07], PAINT.cushion, .03);
    shape.block([0, 0, -.05], [.4, .34, .012], PAINT.tan, .004);
  });
}

export function carShape() {
  const shape = new VehicleShape(), { front, rear } = COCKPIT, red = PAINT.cherry;
  // Bonnet and nose, boot and tail: soft skins that end in the two bulkheads of the cockpit.
  shape.skin([hoop(front, HALF, SILL, SHOULDER, .605), hoop(.55, HALF, SILL, .54, .59), hoop(.85, HALF, SILL, .515, .555), hoop(1.05, .605, SILL, .48, .515),
    hoop(1.2, .56, .14, .43, .455), hoop(1.275, .48, .16, .375, .39)], red);
  shape.skin([hoop(rear, HALF, SILL, SHOULDER, .585), hoop(-.8, HALF, SILL, .545, .58), hoop(-1.05, .605, SILL, .52, .55), hoop(-1.2, .56, .15, .475, .5), hoop(-1.265, .49, .18, .42, .44)], red);
  // Doors with a cream lining, a line where they open, a handle and a mirror.
  both(side => {
    const skin = z => [...flank(HALF, SILL, SHOULDER), [HALF * .84, SHOULDER - .005], [HALF * .84, SILL]].map(([x, y]) => [side * x, y, z]);
    shape.skin([skin(rear), skin((front + rear) / 2), skin(front)], red, { caps: false });
    shape.block([side * HALF * .835, .4, (front + rear) / 2], [.016, .24, front - rear - .06], PAINT.cream, .006);
    for (const z of [rear + .045, front - .035]) shape.block([side * HALF, .34, z], [.006, .26, .01], PAINT.cherryDeep, .002);
    shape.block([side * (HALF + .008), .43, rear + .14], [.02, .022, .1], PAINT.steel, .008);
    shape.tube([[side * .575, .55, .31], [side * .645, .625, .325]], .011, PAINT.steel, 5);
    shape.ball([side * .665, .645, .325], [.05, .037, .028], red, { sides: 8, rows: 4 });
    shape.block([side * .665, .645, .3], [.07, .046, .01], PAINT.screen, .004);
    shape.block([side * (HALF - .012), .15, (front + rear) / 2 - .01], [.045, .035, 1.0], PAINT.cream, .012);
  });
  shape.block([0, .145, 0], [1.08, .07, 1.7], PAINT.tyre, .02);
  shape.block([0, CAR_FLOOR_Y - .02, (front + rear) / 2], [1.06, .04, front - rear], PAINT.rubber, .004);
  for (const z of [WHEEL.front, WHEEL.rear]) both(side => wheel(shape, side, z));

  // Seats, the box between them, and the folded top behind.
  both(side => seat(shape, side * SEAT[0]));
  shape.block([0, .28, -.06], [.09, .16, .56], PAINT.cream, .02);
  shape.tube([[0, .36, .08], [0, .43, .1]], .01, PAINT.steel, 5);
  shape.ball([0, .44, .1], [.022, .022, .022], PAINT.tyre, { sides: 6, rows: 4 });
  shape.block([0, .605, -.565], [1.02, .085, .17], PAINT.cream, .035);
  shape.block([0, .65, -.565], [.96, .02, .11], PAINT.cane, .008);

  // Dash with a screen, steering column and wheel.
  shape.block([0, .57, .275], [1.04, .13, .1], PAINT.cream, .035);
  shape.block([0, .625, .235], [.22, .1, .018], PAINT.screen, .006);
  const { x, y, z } = CAR_STEERING;
  shape.tube([[x, .56, .28], [x, y, z]], .017, PAINT.iron, 6);
  shape.steering(CAR_STEERING);
  // The frame of the windscreen.
  shape.tube(bend([[-.545, .56, .4], [-.52, .75, .3], [-.47, .925, .205], [0, .95, .19], [.47, .925, .205], [.52, .75, .3], [.545, .56, .4]], 2), .016, PAINT.steel, 6);

  // Face: two round lamps, a narrow opening, a cream bumper and an empty plate.
  both(side => {
    shape.ball([side * .4, .39, 1.225], [.09, .09, .05], PAINT.steel, { sides: 10, rows: 5 });
    shape.ball([side * .4, .39, 1.25], [.072, .072, .046], PAINT.lamp, { sides: 10, rows: 5 });
    shape.block([side * .4, .262, 1.262], [.1, .03, .05], PAINT.amber, .01);
  });
  shape.block([0, .31, 1.268], [.42, .035, .03], PAINT.tyre, .012);
  shape.tube(bend([[-.62, .2, 1.05], [-.55, .2, 1.24], [-.3, .2, 1.315], [.3, .2, 1.315], [.55, .2, 1.24], [.62, .2, 1.05]], 2), .036, PAINT.cream, 7);
  shape.block([0, .215, 1.352], [.2, .06, .01], PAINT.white, .003);
  // Back: lamps, bumper, plate and the line of the boot.
  both(side => {
    shape.block([side * .4, .365, -1.262], [.14, .075, .05], PAINT.tail, .02);
    shape.block([side * .27, .365, -1.262], [.07, .075, .046], PAINT.amber, .018);
  });
  shape.tube(bend([[-.62, .22, -1.03], [-.55, .22, -1.22], [-.3, .22, -1.295], [.3, .22, -1.295], [.55, .22, -1.22], [.62, .22, -1.03]], 2), .036, PAINT.cream, 7);
  shape.block([0, .33, -1.27], [.24, .075, .016], PAINT.white, .004);
  shape.block([0, .47, -1.235], [.2, .018, .03], PAINT.steel, .006);
  return shape;
}

/** The windscreen, drawn on its own because one sees through it. */
export function carPane() {
  const shape = new VehicleShape();
  const rows = [[.53, .565, .395], [.515, .75, .3], [.46, .925, .205]];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[w0, y0, z0], [w1, y1, z1]] = [rows[i], rows[i + 1]];
    shape.flat([[-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1]], [0, .45, 1], "#cfe9f2");
  }
  return shape;
}
