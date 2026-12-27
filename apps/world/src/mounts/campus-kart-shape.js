import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Open campus kart for four, about 4 m long. The seats are those of the mobility registry:
// x ±0.42, the front row at z 0.35 and the back row at z -0.45.
const WHEEL = Object.freeze({ radius: 0.2, x: 0.6, front: 0.72, rear: -0.7 });
const FLOOR_Y = 0.27;
export const KART_STEERING = Object.freeze({ x: -0.42, y: 0.72, z: 0.635, radius: 0.135, pitch: -32 });
export const KART_RIDER = Object.freeze({
  seat: Object.freeze([-0.42, 0.4, 0.35]),
  wings: Object.freeze([[-25, 10, -6], [-25, -10, 6]]),
  wingShift: Object.freeze([0.13, 0.06, 0.42]),
  feet: () => [[-0.484, FLOOR_Y + 0.012, 0.6], [-0.356, FLOOR_Y + 0.012, 0.6]]
});

/** A cross-section of the body from sill to sill: half width, sill, shoulder, height of the middle. */
function hoop(z, w, low, shoulder, top) {
  const half = [[w * .9, low], [w, low + .05], [w, shoulder - .03], [w * .93, shoulder + .02], [w * .6, top - .012], [w * .2, top]];
  return [...half.map(([x, y]) => [x, y, z]), ...half.toReversed().map(([x, y]) => [-x, y, z])];
}

function wheel(shape, side, z) {
  const { radius, x } = WHEEL, thick = .052;
  shape.ring([side * x, radius, z], radius - thick, thick, PAINT.tyre, { segments: 18, sides: 7, wide: 1.25 });
  shape.turned([side * x, radius, z], (side > 0 ? [[-.05, 0], [-.05, .15], [.045, .15], [.03, .11], [.03, .05], [.055, .038], [.055, 0]] : [[-.055, 0], [-.055, .038], [-.03, .05], [-.03, .11], [-.045, .15], [.05, .15], [.05, 0]]),
    side > 0 ? [PAINT.iron, PAINT.iron, PAINT.steel, PAINT.cream, PAINT.steel, PAINT.steel] : [PAINT.steel, PAINT.steel, PAINT.cream, PAINT.steel, PAINT.iron, PAINT.iron], 16);
}

function fender(shape, side, z, from, to) {
  shape.ring([side * (WHEEL.x + .005), WHEEL.radius, z], WHEEL.radius + .032, .014, PAINT.mintDeep, { segments: 9, sides: 6, wide: 6.6, from, to });
}

function seatRow(shape, z) {
  both(side => {
    const x = side * .42;
    shape.block([x, .395, z], [.5, .1, .42], PAINT.cushion, .035);
    shape.inside({ at: [x, .66, z - .235], pitch: -9 }, () => {
      shape.block([0, 0, 0], [.5, .4, .085], PAINT.cushion, .035);
      shape.block([0, -.01, -.048], [.44, .32, .012], PAINT.tan, .004);
    });
  });
  shape.block([0, .32, z - .01], [1.0, .1, .36], PAINT.mintDeep, .02);
  // An arm rest at either end of the bench.
  both(side => shape.tube(bend([[side * .69, .37, z - .2], [side * .7, .58, z - .19], [side * .7, .6, z + .02], [side * .69, .44, z + .1]], 3), .013, PAINT.steel, 6));
}

export function kartShape() {
  const shape = new VehicleShape();
  for (const z of [WHEEL.front, WHEEL.rear]) both(side => wheel(shape, side, z));

  // Tray, floor with a dark mat, and a coral line along the sill.
  shape.block([0, .2, 0], [1.02, .09, 1.7], PAINT.tyre, .02);
  shape.block([0, .235, -.02], [1.26, .06, .93], PAINT.mint, .02);
  both(side => shape.block([side * .632, .236, -.02], [.01, .02, .86], PAINT.coral, .003));
  shape.block([0, .262, .57], [1.2, .02, .26], PAINT.rubber, .004);
  shape.block([0, .262, -.13], [1.2, .02, .26], PAINT.rubber, .004);

  // Nose: a rounded cowl over the front axle with a cream bumper, lamps and a grille.
  shape.skin([hoop(.66, .53, .22, .57, .62), hoop(.76, .53, .2, .56, .61), hoop(.87, .51, .2, .52, .565), hoop(.95, .47, .21, .45, .485), hoop(.985, .4, .23, .38, .405)], PAINT.mint);
  shape.tube(bend([[-.6, .245, .9], [-.5, .245, .985], [0, .245, 1.01], [.5, .245, .985], [.6, .245, .9]], 2), .036, PAINT.cream, 7);
  both(side => shape.inside({ at: [side * .33, .425, .962], pitch: -28 }, () => {
    shape.block([0, 0, 0], [.15, .1, .04], PAINT.cream, .03);
    shape.block([0, 0, .018], [.11, .066, .018], PAINT.lamp, .02);
  }));
  for (const y of [.315, .345, .375]) shape.block([0, y, .988], [.34, .012, .012], PAINT.tyre, .003);
  both(side => fender(shape, side, WHEEL.front, 5, 165));

  // Dash, steering column and wheel, two pedals.
  shape.block([0, .635, .655], [1.1, .12, .09], PAINT.cream, .03);
  shape.block([.05, .65, .606], [.2, .07, .012], PAINT.screen, .004);
  const { x, y, z, radius, pitch } = KART_STEERING;
  shape.tube([[x, .6, .67], [x, y, z]], .017, PAINT.iron, 6);
  shape.inside({ at: [x, y, z], pitch }, () => {
    // The ring stands across z: its own axis is x, so it is laid by hand.
    const around = Array.from({ length: 16 }, (_, k) => { const a = k / 16 * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
    shape.weave(around.map(([c, s]) => Array.from({ length: 6 }, (_, k) => { const b = k / 6 * Math.PI * 2, r = radius + Math.cos(b) * .013; return [[c * r, s * r, Math.sin(b) * .013], [c * Math.cos(b), s * Math.cos(b), Math.sin(b)]]; })), PAINT.tyre, { loop: true });
    both(side => shape.block([side * radius / 2, 0, 0], [radius, .02, .01], PAINT.iron, .003));
    shape.block([0, -radius / 2, 0], [.02, radius, .01], PAINT.iron, .003);
    shape.block([0, 0, -.004], [.06, .05, .024], PAINT.cream, .01);
  });

  seatRow(shape, .35); seatRow(shape, -.45);

  // Tail: a boot behind the back seats with lamps and a bumper.
  shape.skin([hoop(-.66, .53, .22, .5, .53), hoop(-.8, .53, .2, .5, .53), hoop(-.93, .5, .21, .46, .49), hoop(-.985, .44, .24, .4, .42)], PAINT.mint);
  shape.tube(bend([[-.6, .245, -.9], [-.5, .245, -.98], [0, .245, -1], [.5, .245, -.98], [.6, .245, -.9]], 2), .034, PAINT.cream, 7);
  both(side => shape.block([side * .36, .36, -.978], [.09, .06, .02], PAINT.tail, .008));
  shape.block([0, .345, -.99], [.2, .07, .008], PAINT.white, .003);
  both(side => fender(shape, side, WHEEL.rear, 15, 175));

  // Four posts and a roof with a cream rim. The feet of the posts stand in the cowl and the boot.
  both(side => {
    shape.tube([[side * .49, .52, .73], [side * .565, .64, .708], [side * .6, 1.25, .6], [side * .6, 1.93, .5]], .021, PAINT.white, 7);
    shape.tube([[side * .49, .44, -.8], [side * .565, .56, -.8], [side * .6, 1.2, -.8], [side * .6, 1.93, -.74]], .021, PAINT.white, 7);
    shape.tube([[side * .6, .94, -.8], [side * .3, .94, -.82], [0, .94, -.82]], .012, PAINT.white, 5);
  });
  const roof = (y, inset) => { const [w, f, r, c] = [.72 - inset, .8 - inset, -.98 + inset, .16]; return [[w - c, f], [w - c * .3, f - c * .3], [w, f - c], [w, r + c], [w - c * .3, r + c * .3], [w - c, r], [c - w, r], [c * .3 - w, r + c * .3], [-w, r + c], [-w, f - c], [c * .3 - w, f - c * .3], [c - w, f]].map(([px, pz]) => [px, y, pz]); };
  shape.skin([roof(1.915, .03), roof(1.92, 0), roof(1.965, 0)], PAINT.cream);
  shape.skin([roof(1.965, .012), roof(1.995, .05), roof(2.015, .16), roof(2.024, .34)], PAINT.mint);
  return shape;
}

/** The pane between the front posts. It is drawn on its own, because one sees through it. */
export function kartPane() {
  const shape = new VehicleShape(), at = (side, t) => [side * (.545 + t * .035), .7 + t * .93, .695 - t * .155];
  const corners = [at(-1, 0), at(1, 0), at(1, 1), at(-1, 1)];
  shape.flat(corners, [0, .16, 1], "#cfe9f2");
  return shape;
}
