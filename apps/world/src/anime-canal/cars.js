import * as pc from 'playcanvas';
import { kindOf, parkedCars } from './car-list.js';
import { ANIME_CANAL_CARS } from './palette.js';
import { PART, PlantMesh } from './plant-mesh.js';
import { createCulledDraw } from './trees.js';
import { createSight, pickLevels } from './view-cull.js';

// Parked cars: a few round bodies of our own, drawn many times. The paint comes
// with each car; glass, tyres and lamps are the same for all. They share the leaf
// material, so they bring no program of their own. Along x a car looks ahead.

const TINT = Object.freeze({
  glass: '#5d83a3', tyre: '#353b46', hub: '#c3cad0', sill: '#3f4652', lamp: '#fff8e2', tail: '#d2463a', plate: '#f7f6f0', shade: '#5f667c', bed: '#777f89', seam: '#5b6371', roof: '#f3f1ea'
});
const less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0), unit = n => { const l = Math.hypot(...n) || 1; return n.map(c => c / l); };
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const both = draw => { draw(1); draw(-1); };

/** A soft skin over rows of points in the paint of the car; `ring` joins the last point of a row with its first. */
function skin(mesh, rows, { ring = false, shine = .55 } = {}) {
  const many = rows[0].length, sum = rows.map(row => row.map(() => [0, 0, 0])), all = rows.flat(), middle = [0, 1, 2].map(c => (Math.min(...all.map(p => p[c])) + Math.max(...all.map(p => p[c]))) / 2), faces = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < (ring ? many : many - 1); k++) {
    const at = [[i, k], [i + 1, k], [i + 1, (k + 1) % many], [i, (k + 1) % many]], [a, b, c, d] = at.map(([r, p]) => rows[r][p]), n = cross(less(c, a), less(d, b));
    if (Math.hypot(...n) < 1e-7) continue;
    const side = dot(n, less(mix(a, c, .5), middle)) < 0 ? -1 : 1;
    for (const [r, p] of at) for (let j = 0; j < 3; j++) sum[r][p][j] += n[j] * side;
    faces.push(at);
  }
  const ids = rows.map((row, r) => row.map((point, p) => mesh.vertex(point, unit(sum[r][p]), [0, 0, 0, 0], [PART.gloss, 1, shine, 0])));
  for (const at of faces) { const [a, b, c, d] = at.map(([r, p]) => ids[r][p]); mesh.indices.push(a, b, c, a, c, d); }
}

/** A hull lofted along the car. Each row: x, share of the width, sill and top; `half` turns it into points of one side, from the sill up. */
function hull(mesh, wide, rows, half) {
  const rings = rows.map(([x, share, low, high]) => { const side = half(wide / 2 * share, low, high); return [...side.map(([w, y]) => [x, y, w]), ...side.slice().reverse().map(([w, y]) => [x, y, -w])]; });
  skin(mesh, rings);
  for (const [ring, way] of [[rings[0], 1], [rings.at(-1), -1]]) mesh.plane(ring, [way, 0, 0], { part: PART.gloss, shine: .3 });
}
const SOFT = (w, low, high) => [[w * .92, low], [w, low + .09], [w, high - .12], [w * .95, high - .035], [w * .76, high]], PLAIN = (w, low, high) => [[w, low], [w, high - .07], [w * .80, high]];

/** A pane a little proud of a flat face with the corners b0, b1 (below) and t1, t0 (above), dark at its foot. */
function pane(mesh, [b0, b1, t1, t0], outward, [u0, u1] = [.05, .95], [v0, v1] = [.10, .92], slant = 0) {
  const at = (u, v) => mix(mix(b0, b1, u), mix(t0, t1, u), v), n = unit(cross(less(b1, b0), less(t0, b0))), out = dot(n, outward) < 0 ? -.006 : .006;
  mesh.plane([at(u0, v0), at(u1, v0), at(u1, v1), at(u0 + slant, v1)].map(p => p.map((c, i) => c + n[i] * out)), outward, { color: TINT.glass, light: [.25, .25, 1, 1], part: PART.gloss, shine: .5 });
}

/** The part people sit in: `xs` = front and rear at the belt, front and rear at the roof. `doors` cut the glass of the sides. */
function cabin(mesh, { xs: [f0, r0, f1, r1], half: [w0, w1], ys: [y0, y1], doors, near, crown = .024, back = true }) {
  const outline = (f, r, w, cut) => near
    ? [[f, w - cut * 1.7], [f - cut * 1.2, w], [r + cut * 1.2, w], [r, w - cut * 1.7], [r, cut * 1.7 - w], [r + cut * 1.2, -w], [f - cut * 1.2, -w], [f, cut * 1.7 - w]] : [[f, w], [r, w], [r, -w], [f, -w]];
  const at = (list, y) => list.map(([x, z]) => [x, y, z]), foot = at(outline(f0, r0, w0, .07), y0), top = at(outline(f1, r1, w1, .055), y1), roof = at(outline(f1 - .07, r1 + .07, w1 - .07, .055), y1 + crown);
  skin(mesh, [foot, top, roof], { ring: true });
  mesh.plane(roof, [0, 1, 0], { part: PART.gloss, shine: .55 });
  const face = (i, j) => [foot[i], foot[j], top[j], top[i]], n = foot.length;
  pane(mesh, face(n - 1, 0), [1, .3, 0], [.03, .97], [.08, .93]);
  if (back) pane(mesh, near ? face(3, 4) : face(1, 2), [-1, .3, 0], [.05, .95], [.12, .92]);
  for (const [a, b, slant = 0] of near ? doors : [[doors[0][0], doors.at(-1)[1]]]) { pane(mesh, near ? face(1, 2) : face(0, 1), [0, .2, 1], [a, b], [.10, .90], slant); pane(mesh, near ? face(6, 5) : face(3, 2), [0, .2, -1], [a, b], [.10, .90], slant); }
}

/** Tyres, dark sills, lamps, plates, and the shade on the ground. */
function fittings(mesh, { long, wide, axles, wheel, front, rear, near, seams = [], mirror = null }) {
  const half = wide / 2, end = long / 2;
  mesh.plane([[-1, .72], [-.80, 1], [.80, 1], [1, .72], [1, -.72], [.80, -1], [-.80, -1], [-1, -.72]].map(([x, z]) => [x * (end + .06), .010, z * (half + .08)]), [0, 1, 0], { color: TINT.shade });
  mesh.slab([.17 - end, end - .17], [.05, .19], [.05 - half, half - .05], TINT.sill);
  const disc = (x, z, r, many, color, side, from = 0, to = 2) => mesh.plane(Array.from({ length: many }, (_, k) => { const a = (from + (to - from) * k / (to - from > 1.99 ? many : many - 1)) * Math.PI; return [x + Math.cos(a) * r, wheel + Math.sin(a) * r, z]; }), [0, 0, side], { color });
  for (const x of axles) both(side => {
    if (near) disc(x, side * (half + .003), wheel * 1.20, 9, TINT.sill, side, -.12, 1.12);
    disc(x, side * (half + .008), wheel, near ? 14 : 6, TINT.tyre, side);
    if (near) { disc(x, side * (half + .014), wheel * .62, 10, TINT.hub, side); disc(x, side * (half + .018), wheel * .22, 6, TINT.seam, side); }
  });
  // Lamps reach around the corners of the car: `face` and `next` are the widths of its first two rows, `bow` lies between them.
  for (const [way, [y0, y1, inner, face, next, bow], color] of [[1, front, TINT.lamp], [-1, rear, TINT.tail]]) both(side => {
    const at = (back, y, z) => [way * (end + .006 - back), y, side * z], [a, b] = [half * face * .985, half * next + .006];
    mesh.plane([at(0, y0, inner), at(0, y0 + .008, a), at(0, y1, a), at(0, y1 - .012, inner)], [way, 0, 0], { color });
    if (bow) mesh.plane([at(0, y0 + .008, a), at(bow, y0 + .02, b), at(bow, y1 - .004, b), at(0, y1, a)], [way, 0, side], { color });
  });
  if (!near) return;
  for (const way of [1, -1]) mesh.plane([[way * (end + .006), .235, -.13], [way * (end + .006), .30, -.13], [way * (end + .006), .30, .13], [way * (end + .006), .235, .13]], [way, 0, 0], { color: TINT.plate });
  for (const [x, y0, y1] of seams) both(side => mesh.plane([[x - .006, y0, side * (half + .002)], [x + .006, y0, side * (half + .002)], [x + .006, y1, side * (half + .002)], [x - .006, y1, side * (half + .002)]], [0, 0, side], { color: TINT.seam }));
  if (mirror) both(side => { const [x, y, z] = mirror; mesh.slab([x - .035, x + .02], [y, y + .055], side > 0 ? [z, z + .085] : [-z - .085, -z]); });
}

function sedan(near) {
  const mesh = new PlantMesh(), wide = .92;
  hull(mesh, wide, near
    ? [[1.17, .78, .18, .35], [1.135, .90, .14, .39], [1.03, .98, .115, .42], [.78, 1, .105, .45], [.46, 1, .105, .475], [-.80, 1, .105, .49], [-1.02, .985, .115, .48], [-1.13, .92, .14, .45], [-1.17, .82, .18, .41]]
    : [[1.17, .84, .14, .38], [.80, 1, .105, .45], [-.90, 1, .105, .49], [-1.17, .86, .14, .43]], near ? SOFT : PLAIN);
  cabin(mesh, { xs: [.56, -.90, .10, -.48], half: [.43, .325], ys: [.465, .69], doors: [[.09, .47, .02], [.52, .90]], near });
  fittings(mesh, { long: 2.34, wide, axles: [.72, -.70], wheel: .165, front: [.255, .315, .19, .78, .90, .035], rear: [.295, .365, .17, .82, .92, .04], near, seams: [[.42, .20, .46], [-.17, .20, .47], [-.66, .28, .47]], mirror: [.38, .49, .43] });
  return mesh;
}

function suv(near) {
  const mesh = new PlantMesh(), wide = .95;
  hull(mesh, wide, near
    ? [[1.15, .82, .21, .43], [1.115, .92, .17, .475], [1.02, .985, .145, .505], [.78, 1, .135, .53], [.50, 1, .135, .545], [-.95, 1, .135, .555], [-1.09, .985, .15, .55], [-1.15, .90, .19, .52]]
    : [[1.15, .87, .17, .47], [.80, 1, .135, .53], [-.98, 1, .135, .555], [-1.15, .92, .17, .53]], near ? SOFT : PLAIN);
  cabin(mesh, { xs: [.62, -1.11, .24, -.95], half: [.44, .365], ys: [.535, .80], doors: [[.08, .38, .02], [.42, .72], [.76, .93]], near });
  fittings(mesh, { long: 2.3, wide, axles: [.71, -.70], wheel: .19, front: [.32, .39, .19, .82, .92, .035], rear: [.36, .455, .24, .90, .985, .06], near, seams: [[.46, .24, .53], [-.12, .24, .54], [-.66, .30, .54]], mirror: [.44, .56, .44] });
  return mesh;
}

/** The small truck of every Korean street: a cab over the front wheels and an open bed. */
function truck(near) {
  const mesh = new PlantMesh(), wide = .87, w = wide / 2;
  hull(mesh, wide, near ? [[1.25, .86, .19, .49], [1.225, .95, .15, .525], [1.12, 1, .135, .545], [.47, 1, .135, .545], [.43, .97, .15, .54]] : [[1.25, .93, .15, .52], [1.10, 1, .135, .545], [.43, 1, .135, .545]], near ? SOFT : PLAIN);
  cabin(mesh, { xs: [1.21, .45, 1.03, .48], half: [.415, .37], ys: [.535, .93], doors: [[.12, .84, .03]], near, back: near });
  mesh.slab([-1.24, .39], [.33, .40], [.02 - w, w - .02], TINT.bed);
  for (const [xs, zs] of [[[-1.25, .39], [-w, .035 - w]], [[-1.25, .39], [w - .035, w]], [[-1.25, -1.215], [-w, w]], [[.355, .39], [-w, w]]]) mesh.slab(xs, [.36, .56], zs);
  fittings(mesh, { long: 2.5, wide, axles: [.80, -.72], wheel: .16, front: [.31, .39, .20, .86, .95, .025], rear: [.25, .31, .29, .97, 1, 0], near, seams: [[.52, .22, .53]], mirror: [1.08, .62, .42] });
  return mesh;
}

function coach(near) {
  const mesh = new PlantMesh(), wide = 1.25, w = wide / 2, shape = (half, low, high) => near ? [[half * .96, low], [half, low + .10], [half, high - .28], [half * .94, high - .08], [half * .72, high]] : [[half, low], [half, high - .16], [half * .80, high]];
  hull(mesh, wide, near ? [[2.9, .88, .24, 1.50], [2.86, .96, .19, 1.57], [2.72, 1, .17, 1.61], [-2.78, 1, .17, 1.62], [-2.87, .97, .20, 1.58], [-2.9, .92, .24, 1.54]] : [[2.9, .92, .20, 1.54], [2.70, 1, .17, 1.61], [-2.80, 1, .17, 1.62], [-2.9, .94, .20, 1.56]], shape);
  both(side => {
    const z = side * w, wall = (x0, x1, y0, y1, extra) => mesh.plane([[x0, y0, z + side * .005], [x1, y0, z + side * .005], [x1, y1, z + side * .005], [x0, y1, z + side * .005]], [0, 0, side], extra);
    wall(-2.62, 2.60, .62, .72, { color: TINT.roof });
    const many = near ? 7 : 1;
    for (let k = 0; k < many; k++) { const step = 5.1 / many; wall(-2.56 + k * step + .02, -2.56 + (k + 1) * step - .02, .80, 1.32, { color: TINT.glass, light: [.25, .25, 1, 1], part: PART.gloss, shine: .5 }); }
  });
  mesh.plane([[2.908, .62, -w * .84], [2.908, .62, w * .84], [2.908, 1.42, w * .80], [2.908, 1.42, -w * .80]], [1, 0, 0], { color: TINT.glass, light: [.25, .25, 1, 1], part: PART.gloss, shine: .5 });
  fittings(mesh, { long: 5.8, wide, axles: [1.95, -1.55], wheel: .25, front: [.38, .48, .30, .88, .96, .04], rear: [.46, .66, .38, .92, .97, .03], near, mirror: null });
  return mesh;
}
const SHAPES = Object.freeze({ sedan, suv, truck, coach });
const SIZES = Object.freeze({ sedan: [2.34, .92, .714], suv: [2.3, .95, .824], truck: [2.5, .87, .954], coach: [5.8, 1.25, 1.62] });
export const carMesh = (shape, near = true) => SHAPES[shape](near);

/** Instance rows: every car lies on the slope it stands on. */
export function carRows(cars, groundAt = () => 0) {
  const rows = new Float32Array(cars.length * 16);
  cars.forEach((car, i) => {
    const { shape, long, wide, high } = kindOf(car), [l, w, h] = SIZES[shape], c = Math.cos(car.yaw), s = Math.sin(car.yaw), { x, z } = car;
    const slope = (dx, dz, reach) => (groundAt(x + dx * reach, z + dz * reach) - groundAt(x - dx * reach, z - dz * reach)) / (2 * reach);
    const a = slope(c, s, long * .3), b = slope(s, -c, wide * .4), front = Math.hypot(1, a), side = Math.hypot(1, b);
    const f = [c / front, a / front, -s / front], r = [s / side, b / side, c / side], up = unit(cross(r, f));
    rows.set([...f.map(v => v * long / l), 1, ...up.map(v => v * high / h), parseInt(ANIME_CANAL_CARS[car.colour].slice(1), 16), ...r.map(v => v * wide / w), 0, x, .02, -z, groundAt(x, z)], i * 16);
  });
  return rows;
}

export function createParkedCars({ app, material, groundAt = () => 0, cars = parkedCars() }) {
  const device = app.graphicsDevice, root = new pc.Entity('AnimeCampusCars'), sight = createSight();
  root.enabled = false;
  app.root.addChild(root);
  const built = Object.keys(SHAPES).map(shape => {
    const own = cars.filter(car => kindOf(car).shape === shape), rows = carRows(own, groundAt), meshes = [carMesh(shape), carMesh(shape, false)].map(mesh => mesh.build(device));
    return {
      meshes, draws: meshes.map((mesh, i) => createCulledDraw({ device, root, name: `anime_car_${shape}_${i ? 'far' : 'near'}`, mesh, material, rows, castShadows: true })),
      spheres: own.map(car => { const { long, high } = kindOf(car); return { x: car.x, y: high / 2, z: -car.z, radius: long / 2 + .1 }; })
    };
  });
  let near = 20, least = 1 / 130;
  return {
    count: cars.length,
    setPolicy({ treeFar, lite }) {
      const [n, l] = [treeFar * .6 + 4, lite ? 1 / 110 : 1 / 260];
      if (n === near && l === least) return;
      near = n; least = l; sight.forget();
    },
    follow(view) {
      const wide = sight.look(view);
      if (wide) for (const { draws, spheres } of built) pickLevels(spheres, wide, [near], least).forEach((list, i) => draws[i].show(list));
    },
    setActive(active) { root.enabled = active; if (active) sight.forget(); },
    destroy() { for (const { draws, meshes } of built) { for (const draw of draws) draw.destroy(); for (const mesh of meshes) mesh.destroy(); } root.destroy(); }
  };
}
