import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Light helicopter, about 5.5 m of body and boom under a rotor 9.8 m across. The sides are open, so
// one sees who flies. The middle seat is where character-model.js puts Induck.
const FLOOR_Y = 0.27;
const SEAT = Object.freeze({ y: 0.4, z: 0.18 });
export const HELICOPTER_GRIP = Object.freeze({ x: 0.135, y: 0.72, z: 0.465 });
export const HELICOPTER_MAIN_ROTOR = Object.freeze({ x: 0, y: 1.66, z: 0, radius: 2.45 });
export const HELICOPTER_TAIL_ROTOR = Object.freeze({ x: -0.14, y: 0.98, z: -2.46, radius: 0.39 });
/** Body and rider lean together round Induck's middle, so the hands stay on the stick. */
export const HELICOPTER_PIVOT = Object.freeze({ y: 0.765, z: SEAT.z });
export const HELICOPTER_RIDER = Object.freeze({
  leans: true,
  wings: Object.freeze([[-25, 10, -6], [-25, -10, 6]]),
  wingShift: Object.freeze([0.13, 0.06, 0.42]),
  feet: () => [[-0.075, FLOOR_Y + 0.012, 0.43], [0.075, FLOOR_Y + 0.012, 0.43]]
});

// The cabin from nose to boom: [z, half width, height of the widest line, up from it, down from it].
const CABIN = [[1.1, .05, .5, .04, .04], [1.03, .24, .52, .2, .15], [.86, .43, .56, .43, .28], [.6, .57, .6, .68, .37], [.3, .63, .63, .8, .41], [0, .64, .65, .83, .42], [-.32, .6, .68, .79, .42], [-.62, .46, .76, .6, .4], [-.88, .27, .85, .33, .28], [-1.08, .16, .88, .17, .16]];
const OPEN = Object.freeze({ front: .5, rear: -.32 }), SILL = 108, ROOF = 34;
function station(z) {
  const i = Math.max(1, CABIN.findIndex(row => row[0] <= z)), [a, b] = [CABIN[i - 1], CABIN[i]], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => v + (b[k] - v) * t);
}
/** Points on the cabin at `z` between two angles; 0 is the top, 180 the bottom. */
function arc(z, from, to, steps, grow = 0) {
  const [, w, y, up, down] = station(z);
  return Array.from({ length: steps + 1 }, (_, k) => {
    const a = (from + (to - from) * k / steps) * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), soft = v => Math.sign(v) * Math.abs(v) ** .85;
    return [soft(s) * (w + grow), y + soft(c) * ((c > 0 ? up : down) + grow), z];
  });
}
const FRONT = [1.1, 1.03, .95, .86, .73, .6, .5], MIDDLE = [.5, .3, .1, -.1, -.32], REAR = [-.32, -.47, -.62, -.75, -.88, -1.08];

export function helicopterShape() {
  const shape = new VehicleShape(), lower = [...FRONT, ...MIDDLE.slice(1)], skin = (zs, from, to, steps, color, grow = 0) => shape.skin(zs.map(z => arc(z, from, to, steps, grow)), color, { ring: false, caps: false });
  // Cream belly, navy sides, an amber line between them, and a closed rear.
  skin(lower, SILL, 360 - SILL, 12, PAINT.cream);
  both(side => {
    const at = angle => side > 0 ? angle : 360 - angle;
    skin(lower, at(SILL), at(SILL + 20), 2, PAINT.navy, .008);
    skin([...lower, ...REAR.slice(1)], at(SILL + 20), at(SILL + 25), 1, PAINT.amber, .012);
  });
  skin(REAR, -128, 128, 20, PAINT.navy); skin(REAR, 128, 232, 8, PAINT.cream);
  skin(MIDDLE.concat(), -ROOF, ROOF, 6, PAINT.navy);
  skin([.5, .6, .68], -ROOF * .8, ROOF * .8, 5, PAINT.navy, .006);

  // Inside: floor, side walls, the wall behind, a headliner.
  const inside = (from, to, steps, color, zs = lower.slice(2)) => shape.skin(zs.map(z => arc(z, from, to, steps, -.025)), color, { ring: false, caps: false, inward: true });
  both(side => inside(side > 0 ? SILL : 360 - SILL, side > 0 ? 150 : 210, 3, PAINT.iron));
  inside(-ROOF, ROOF, 4, PAINT.cream, MIDDLE);
  shape.flat([[-.42, FLOOR_Y, -.32], [.42, FLOOR_Y, -.32], [.42, FLOOR_Y, .5], [.28, FLOOR_Y, .8], [-.28, FLOOR_Y, .8], [-.42, FLOOR_Y, .5]], [0, 1, 0], PAINT.rubber);
  shape.flat(arc(OPEN.rear, 0, 345, 23, -.01).map(([x, y, z]) => [x, y, z + .004]), [0, 0, 1], PAINT.cream);

  // Frames of the pane and of the doorways, and the sills.
  const frame = (z, from, to, steps, thick, color) => shape.tube(arc(z, from, to, steps, .004), thick, color, 5);
  frame(OPEN.front, -SILL, SILL, 16, .02, PAINT.navy);
  both(side => {
    frame(OPEN.rear + .01, side * ROOF, side * SILL, 6, .02, PAINT.navy);
    for (const angle of [SILL, ROOF]) shape.tube(MIDDLE.map(z => arc(z, side * angle, side * angle, 1, .004)[0]), .02, PAINT.navy, 5);
    shape.tube(FRONT.map(z => arc(z, side * SILL, side * SILL, 1, .004)[0]), .014, PAINT.navy, 5);
  });
  shape.tube(FRONT.map(z => arc(z, 0, 0, 1, .004)[0]), .013, PAINT.navy, 5);

  // Seat, panel, and the stick: one bar for both hands on a post between the feet.
  shape.block([0, .395, SEAT.z], [.52, .1, .42], PAINT.cushion, .035);
  shape.block([0, .305, SEAT.z - .01], [.44, .08, .34], PAINT.iron, .015);
  shape.inside({ at: [0, .68, SEAT.z - .235], pitch: -9 }, () => { shape.block([0, 0, 0], [.48, .46, .085], PAINT.cushion, .035); shape.block([0, -.01, -.048], [.42, .36, .012], PAINT.tan, .004); });
  shape.block([0, .38, .8], [.2, .24, .14], PAINT.rubber, .02);
  shape.inside({ at: [0, .56, .78], pitch: -20 }, () => { shape.block([0, 0, 0], [.4, .17, .07], PAINT.rubber, .02); both(side => shape.block([side * .095, 0, -.036], [.15, .11, .006], PAINT.screen, .002)); shape.block([0, .066, -.037], [.34, .012, .005], PAINT.mint, .001); });
  const { x: gx, y: gy, z: gz } = HELICOPTER_GRIP;
  shape.tube(bend([[0, FLOOR_Y, .56], [0, .5, .55], [0, gy, gz + .02]], 3), .013, PAINT.steel, 6);
  shape.tube([[-gx, gy, gz + .01], [gx, gy, gz + .01]], .011, PAINT.steel, 6);
  both(side => { shape.tube([[side * gx, gy - .05, gz + .005], [side * gx, gy + .045, gz - .005]], .019, PAINT.tyre, 7); shape.block([side * .075, FLOOR_Y + .02, .5], [.07, .05, .014], PAINT.steel, .004); });

  // Skids turned up in front, on two bent legs, with a step.
  both(side => {
    shape.tube(bend([[side * .6, .045, -.75], [side * .6, .04, 0], [side * .6, .04, .75], [side * .6, .09, .95], [side * .6, .19, 1.06]], 2), .032, PAINT.iron, 7);
    for (const z of [-.36, .42]) shape.tube(bend([[side * .2, .27, z], [side * .42, .22, z], [side * .6, .05, z]], 3), .024, PAINT.steel, 6);
    shape.block([side * .62, .165, .16], [.1, .018, .26], PAINT.rubber, .005);
  });

  // Engine cover, exhaust, mast and hub base.
  // It starts just under the roof and must not hang into the cabin, where the head is.
  const hump = (z, w, top) => { const base = arc(z, 0, 0, 1)[0][1] - .06; return Array.from({ length: 9 }, (_, k) => { const a = k / 8 * Math.PI; return [Math.cos(a) * w, base + (top - base) * Math.sin(a) ** .7, z]; }); };
  shape.skin([hump(.2, .1, 1.46), hump(.08, .19, 1.54), hump(-.2, .24, 1.57), hump(-.5, .22, 1.52), hump(-.76, .1, 1.29)], PAINT.cream, { ring: false });
  both(side => shape.block([side * .218, 1.39, -.24], [.02, .09, .26], PAINT.tyre, .008));
  shape.tube([[0, 1.36, -.58], [0, 1.42, -.78]], .05, PAINT.iron, 8);
  shape.tube([[0, 1.5, 0], [0, 1.64, 0]], .035, PAINT.steel, 8);

  // Boom with an amber band, fin, tailplane with lamps, and a guard under the tail rotor.
  shape.tube([[0, .88, -1.04], [0, .91, -1.6], [0, .95, -2.2], [0, .98, -2.62]], [.155, .125, .092, .06], PAINT.navy, 10);
  shape.tube([[0, .917, -1.72], [0, .927, -1.86]], [.126, .119], PAINT.amber, 10);
  const fin = (points, thick, color) => { const edge = side => points.map(([y, z]) => [side * thick, y, z]); both(side => shape.flat(edge(side), [side, 0, 0], color)); points.forEach((p, i) => { const q = points[(i + 1) % points.length], n = [0, p[1] - q[1], q[0] - p[0]], mid = points.reduce((s, v) => [s[0] + v[0] / points.length, s[1] + v[1] / points.length], [0, 0]), out = ((p[0] + q[0]) / 2 - mid[0]) * n[1] + ((p[1] + q[1]) / 2 - mid[1]) * n[2] < 0 ? n.map(v => -v) : n; shape.flat([[-thick, ...p], [thick, ...p], [thick, ...q], [-thick, ...q]], out, color); }); };
  fin([[.98, -2.2], [1.5, -2.6], [1.5, -2.8], [.96, -2.68]], .022, PAINT.navy);
  fin([[1.36, -2.492], [1.51, -2.607], [1.51, -2.81], [1.36, -2.768]], .026, PAINT.amber);
  fin([[.92, -2.3], [.94, -2.66], [.6, -2.76], [.58, -2.62]], .02, PAINT.navy);
  shape.block([0, .94, -2.02], [.98, .022, .24], PAINT.cream, .009);
  both(side => { shape.block([side * .5, .95, -2.02], [.022, .2, .27], PAINT.navy, .008); shape.ball([side * .5, 1.06, -1.93], [.022, .022, .03], side < 0 ? PAINT.tail : PAINT.mint, { sides: 6, rows: 4 }); });
  shape.turned([-.09, .98, -2.46], [[-.05, 0], [-.05, .03], [.06, .04], [.06, 0]], PAINT.steel, 8);
  shape.ball([0, .3, .93], [.05, .045, .045], PAINT.lamp, { sides: 8, rows: 5 });
  return shape;
}

/** The bubble in front of the pilot. */
export function helicopterPane() {
  const shape = new VehicleShape();
  shape.skin(FRONT.map(z => arc(z, -SILL, SILL, 14)), "#cfe9f2", { ring: false, caps: false });
  return shape;
}

/**
 * Two opposite blades round the origin, in the plane y = 0; the rotor is two of these, crossed.
 * Photo mode measures the box round each mesh: one mesh of four blades has a box so much larger
 * than itself while it turns that a phone held upright has no room to frame it, and with an odd
 * number of blades the middle of the box moves, which photo mode takes for a moving mount.
 */
export function rotorBladesShape(shape = new VehicleShape(), { y = 0, turn = 0 } = {}) {
  const { radius } = HELICOPTER_MAIN_ROTOR;
  shape.tube([[0, y - .05, 0], [0, y + .045, 0]], [.075, .06], PAINT.steel, 9);
  for (let i = 0; i < 2; i++) {
    const a = (turn + i * 180) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), put = (r, side, up) => [c * r - s * side, y + up, s * r + c * side];
    const cut = (r, wide) => [[-.45, .003], [-.2, .014], [.55, .002], [-.2, -.01]].map(([side, up]) => put(r, side * wide, up - Math.max(0, r - .4) * .012));
    shape.tube([put(.03, 0, 0), put(.36, 0, 0)], .026, PAINT.iron, 6);
    shape.skin([cut(.3, .1), cut(.5, .15), cut(radius - .28, .13)], PAINT.rubber);
    shape.skin([cut(radius - .28, .13), cut(radius - .03, .12), cut(radius, .06)], PAINT.amber);
  }
  return shape;
}

/** Two blades round the x axis. */
export function tailRotorShape(shape = new VehicleShape(), { x = 0, y = 0, z = 0 } = {}) {
  const { radius } = HELICOPTER_TAIL_ROTOR;
  shape.turned([x, y, z], [[-.025, 0], [-.025, .04], [.025, .04], [.025, 0]], PAINT.iron, 8);
  both(way => {
    shape.block([x, y + way * radius * .42, z], [.014, radius * .84, .062], PAINT.rubber, .005);
    shape.block([x, y + way * radius * .9, z], [.015, radius * .2, .062], PAINT.amber, .005);
  });
  return shape;
}
