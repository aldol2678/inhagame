import { bend, both, PAINT, VehicleShape } from "./vehicle-shape.js";

// Hot-air balloon for one, about 14 m across. It stays inside the space the summon rule asks for:
// a radius of 3.6 and a height of 10.3.
export const BASKET_FLOOR_Y = 0.65;
export const BALLOON_GRIP = Object.freeze({ x: 0.215, y: 0.99, z: 0.185 });
export const BALLOON_RIDER = Object.freeze({
  seat: Object.freeze([0, BASKET_FLOOR_Y, 0]),
  wings: Object.freeze([[-35, -12, -14], [-35, 12, 14]]),
  wingShift: Object.freeze([0.06, 0.14, 0.34])
});
const WICKER = ["#c3935c", "#b07f4b"], LEATHER = "#7d5238", ROPE = "#8a7a63", INSIDE = "#a4573f";
const RIM_Y = 1.08;
const HALF = 0.71;
const FRAME = Object.freeze({ half: 0.4, y: 2.02 });

/** A square with round corners, going round. */
const square = (half, y, corner = .16) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], turn) => [0, .5, 1].map(t => {
  const a = (turn + t) * Math.PI / 2;
  return [sx * (half - corner) + Math.cos(a) * corner, y, sz * (half - corner) + Math.sin(a) * corner];
}));

// The envelope from its mouth to its crown: [height, radius].
const BAG = bend([[3.05, .62], [3.7, 1.22], [4.6, 2.12], [5.6, 2.98], [6.7, 3.47], [7.7, 3.36], [8.7, 2.72], [9.5, 1.62], [9.92, .6], [10, .02]], 2);
const GORES = 16;

function envelope(shape) {
  const slope = i => { const [a, b] = [BAG[Math.max(0, i - 1)], BAG[Math.min(BAG.length - 1, i + 1)]], n = [b[0] - a[0], a[1] - b[1]], l = Math.hypot(...n); return n.map(v => v / l); };
  const belt = i => BAG[i][0] > 6 && BAG[i][0] < 7.5, crown = i => BAG[i][0] > 9.2, skirt = i => BAG[i][0] < 3.6;
  for (let gore = 0; gore < GORES; gore++) {
    // Each panel swells a little between its seams.
    const across = [0, .5, 1].map(t => ({ a: (gore + t) / GORES * Math.PI * 2, swell: t === .5 ? 1.012 : .985, lean: (t - .5) * .22 }));
    const plain = gore % 2 ? PAINT.cream : PAINT.coral;
    shape.weave(BAG.map(([y, r], i) => { const [out, up] = slope(i); return across.map(({ a, swell, lean }) => [[Math.cos(a) * r * swell, y, Math.sin(a) * r * swell], [Math.cos(a + lean) * out, up, Math.sin(a + lean) * out]]); }), plain, { ring: false });
    // A belt of flags laid just over the panels.
    const low = BAG.findIndex((_, i) => belt(i)), rows = BAG.slice(low, BAG.findLastIndex((_, i) => belt(i)) + 1);
    const flag = gore % 2 ? PAINT.navy : PAINT.amber;
    shape.weave(rows.map(([y, r], k) => { const [out, up] = slope(low + k), half = .5 * (1 - k / rows.length * .85); return [.5 - half, .5, .5 + half].map(t => { const a = (gore + t) / GORES * Math.PI * 2, s = t === .5 ? 1.018 : .985 + .027 * (1 - Math.abs(t - .5) * 2) + .006; return [[Math.cos(a) * r * s, y, Math.sin(a) * r * s], [Math.cos(a) * out, up, Math.sin(a) * out]]; }); }), flag, { ring: false });
  }
  const round = (rows, color, inward) => shape.skin(rows.map(([y, r]) => Array.from({ length: GORES * (inward ? 1 : 2) }, (_, k, many = GORES * (inward ? 1 : 2)) => { const a = k / many * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; })), color, { caps: false, inward });
  // The inside, seen from the basket, and a dark cloth round the mouth.
  round(BAG.filter((_, i) => i % 3 === 0 || i === BAG.length - 1).map(([y, r]) => [y, r * .96]), INSIDE, true);
  round(BAG.filter((_, i) => skirt(i)).map(([y, r]) => [y, r * 1.02 + .012]), PAINT.navy, false);
  round(BAG.filter((_, i) => crown(i)).map(([y, r]) => [y + .012, r * 1.02 + .012]), PAINT.navy, false);
}

export function balloonShape() {
  const shape = new VehicleShape();
  // Basket: woven bands outside, a plain wall inside, a leather rim and foot, and two runners under it.
  const bands = 6, from = .53, at = i => from + (RIM_Y - .02 - from) * i / bands;
  for (let i = 0; i < bands; i++) shape.skin([square(HALF - .012, at(i)), square(HALF + .004, (at(i) + at(i + 1)) / 2), square(HALF - .012, at(i + 1))], WICKER[i % 2], { caps: false });
  shape.skin([square(HALF - .07, BASKET_FLOOR_Y), square(HALF - .06, RIM_Y)], WICKER[1], { caps: false, inward: true });
  shape.flat(square(HALF - .07, BASKET_FLOOR_Y), [0, 1, 0], WICKER[0]);
  shape.flat(square(HALF - .012, from), [0, -1, 0], LEATHER);
  const hoop = (half, y, thick, color) => { const ring = square(half, y); shape.tube([...ring, ring[0]], thick, color, 6); };
  hoop(HALF - .03, RIM_Y, .045, LEATHER); hoop(HALF - .005, .545, .024, LEATHER);
  both(side => {
    shape.block([side * .4, .27, 0], [.09, .5, .09], LEATHER, .02);
    shape.block([side * .4, .03, 0], [.12, .06, 1.3], LEATHER, .02);
    both(end => shape.tube([[side * .4, .05, end * .55], [side * .4, .53, end * .4]], .028, LEATHER, 6));
    // Hand holds on the outside.
    shape.tube(bend([[side * (HALF + .004), .9, -.16], [side * (HALF + .05), .84, 0], [side * (HALF + .004), .9, .16]], 3), .012, LEATHER, 5);
  });

  // Four padded posts carry the burner; ropes go on from its frame to the mouth.
  const { half, y } = FRAME, corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const [sx, sz] of corners) {
    shape.tube([[sx * (HALF - .09), RIM_Y - .02, sz * (HALF - .09)], [sx * half, y, sz * half]], .026, PAINT.cream, 6);
    const a = Math.atan2(sz, sx);
    for (const lean of [-.3, .3]) shape.tube([[sx * half, y, sz * half], [Math.cos(a + lean) * .66, 3.12, Math.sin(a + lean) * .66]], .009, ROPE, 4);
  }
  corners.forEach(([sx, sz], i) => { const [ex, ez] = corners[(i + 1) % 4]; shape.tube([[sx * half, y, sz * half], [ex * half, y, ez * half]], .022, PAINT.iron, 6); });
  both(side => {
    shape.tube([[side * .17, y, -half], [side * .17, y, half]], .014, PAINT.iron, 5);
    // A burner with its coil, and the line that opens it.
    const burner = (y0, r0, y1, r1, color) => shape.tube([[side * .17, y0, 0], [side * .17, y1, 0]], [r0, r1], color, 10);
    burner(y - .05, .06, y + .06, .06, PAINT.iron); burner(y + .06, .095, y + .2, .115, PAINT.steel); burner(y + .2, .085, y + .21, .02, PAINT.amber);
    const { x, y: gy, z } = BALLOON_GRIP;
    shape.tube([[side * .19, y - .03, 0], [side * x, gy + .05, z]], .006, PAINT.tyre, 4);
    shape.tube([[side * x, gy + .06, z], [side * x, gy - .05, z]], .02, PAINT.tail, 7);
  });
  // Two gas bottles strapped in the back corners.
  both(side => {
    const [bx, bz] = [side * .47, -.47];
    shape.tube([[bx, .65, bz], [bx, .69, bz], [bx, .96, bz], [bx, 1.02, bz]], [.1, .115, .115, .06], PAINT.steel, 10);
    shape.tube([[bx, 1.02, bz], [bx, 1.06, bz]], .025, PAINT.iron, 6);
  });
  envelope(shape);
  return shape;
}
