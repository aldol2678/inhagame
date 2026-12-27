import { nullApp } from './anime-canal-app.mjs';

// The ground and the houses of the look as the shaders draw them, and an eye that looks for places where one sees through between them.
const load = name => import(`../../src/anime-canal/${name}.js`);
/** Half a millimetre between two pieces is closed. */
const CLOSED = 2.5e-4, RAD = Math.PI / 180;

let campus = null;
/** The ground of the whole campus, laid once for every test file. */
async function wholeCampus() {
  const { pc, app } = await nullApp();
  const [{ collectGround }, { layRoads }, { loadLiftField }, { cutTriangles }, { LAYERS, SPREAD }, { CampusChunkRenderer }, { RenderChunkRegistry }] = await Promise.all([
    load('ground-tiles'), load('road-plan'), load('lift'), load('lift-cut'), load('lift-shader'), import('../../src/campus-chunk-renderer.js'), import('../../src/render-chunk-registry.js')]);
  const root = new pc.Entity('CampusCoordinateFrame'); root.setLocalScale(1, 1, -1); app.root.addChild(root);
  const { base } = new CampusChunkRenderer(app, root, new RenderChunkRegistry()), field = loadLiftField();
  return { field, faces: layRoads(collectGround(base)).faces, cutTriangles, LAYERS, SPREAD };
}

/** Every shell of a house that somebody asks for: [shell, how high its heights begin above the lawns of the canal]. */
async function shells({ houses, sports }, field) {
  const [{ drawHouse, houseOf, ON_HILLS }, { LIFT_HOUSES }, { sportsSteps }, { finish }] = await Promise.all([load('building-plans'), load('lift-data'), load('houses-sports'), load('steps')]);
  // What lies on the hills counts its heights from the lawns already.
  return [...houses.map(id => [drawHouse(id), ON_HILLS.includes(id) ? 0 : LIFT_HOUSES[houseOf(id)] ?? 0]), ...sports ? finish(sportsSteps(field.heightAt)).map(({ shell, level }) => [shell, level]) : []];
}

/**
 * Everything that is drawn around a place of the world, within `reach`: the ground, the `houses` with these numbers and,
 * with `sports`, the stadium. Every
 * row is one triangle: three corners, each with x, height, z and how fast it rises with the distance (thin layers part a
 * little far away, see lift-shader.js), then the side that the face shows.
 */
export async function facesAround([x0, z0], reach, { houses = [], sports = false } = {}) {
  const { field, faces, cutTriangles, LAYERS, SPREAD } = await (campus ??= wholeCampus()), rows = [];
  const near = corners => [0, 1, 2].every(k => k === 1 || (Math.min(corners[k], corners[k + 3], corners[k + 6]) < [x0, 0, z0][k] + reach && Math.max(corners[k], corners[k + 3], corners[k + 6]) > [x0, 0, z0][k] - reach));
  const add = (corners, normal) => { if (near(corners)) rows.push([0, 3, 6].flatMap(k => {
    const [x, y, z] = corners.slice(k, k + 3); return [x, y, z, Math.min(LAYERS, Math.max(0, y - field.heightAt(x, z))) * SPREAD];
  }).concat(normal)); };
  // The ground is laid flat, cut along the creases of the hills and raised, as ground-tiles.js does it.
  for (let t = 0; t < faces.count; t++) {
    const flat = faces.corners.slice(t * 9, t * 9 + 9), whole = { streams: [{ data: flat, size: 3 }], indices: [0, 1, 2], places: [0, 3, 6].flatMap(k => [flat[k], flat[k + 2]]) };
    if (!near(flat)) continue;
    const { streams: [{ data }], indices } = cutTriangles(whole, field, { loose: true }) ?? whole;
    for (let k = 0; k < indices.length; k += 3) add([0, 1, 2].flatMap(n => { const [x, y, z] = data.slice(indices[k + n] * 3, indices[k + n] * 3 + 3); return [x, y + field.heightAt(x, z), z]; }), Array.from(faces.normals.subarray(t * 3, t * 3 + 3)));
  }
  for (const [{ position: p, normal, span, index }, level] of await shells({ houses, sports }, field)) for (let t = 0; t < index.length; t += 3) {
    // Things that share a mesh may stand at levels of their own, in 64ths beside the number that lights their windows (building-shader.js).
    const own = Math.floor((span[index[t] * 4 + 2] + .5) / 64) / 64;
    add([0, 1, 2].flatMap(n => { const k = index[t + n] * 3; return [p[k], p[k + 1] + level + own, p[k + 2]]; }), Array.from(normal.slice(index[t] * 3, index[t] * 3 + 3)));
  }
  return rows;
}

/** From, to and step as a list. */
const every = ([from, to, step]) => Array.from({ length: Math.floor((to - from) / step + 1e-9) + 1 }, (_, k) => from + k * step);

/** Everything along one direction, as lines on the upright plane through it: how far away and how high above the eye they begin and end, and how much their face looks up and away. */
export function linesAlong(rows, { x, z, eye, turn }) {
  const dx = Math.sin(turn * RAD), dz = Math.cos(turn * RAD), lines = [];
  for (const row of rows) {
    const a = (row[0] - x) * dz - (row[2] - z) * dx, b = (row[4] - x) * dz - (row[6] - z) * dx, c = (row[8] - x) * dz - (row[10] - z) * dx;
    if (a < 0 === b < 0 && b < 0 === c < 0) continue;
    const off = [a, b, c], ends = [];
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3; if (off[k] < 0 === off[n] < 0) continue;
      const t = off[k] / (off[k] - off[n]), [p, q] = [k, n].map(i => { const far = (row[i * 4] - x) * dx + (row[i * 4 + 2] - z) * dz; return [far, row[i * 4 + 1] + row[i * 4 + 3] * far - eye]; });
      ends.push(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t);
    }
    if (ends.length === 4 && Math.max(ends[0], ends[2]) > 0) lines.push([...ends, row[13], row[12] * dx + row[14] * dz]);
  }
  return lines;
}

/**
 * Looks from a place at the height `eye` into the directions `turns` (degrees from north to east) and down by `downs` degrees,
 * and tells the directions in which nothing is drawn: a face counts only from the side it shows.
 */
export function gapsFrom(rows, { x, z, eye, turns, downs }) {
  const gaps = [], falls = every(downs).map(down => [down, Math.tan(down * RAD)]);
  for (const turn of every(turns)) {
    const lines = linesAlong(rows, { x, z, eye, turn });
    for (const [down, fall] of falls) {
      const seen = lines.some(([a, p, b, q, level, facing]) => {
        const above = p + a * fall, below = q + b * fall;
        if (facing >= level * fall || Math.min(above, below) > CLOSED || Math.max(above, below) < -CLOSED) return false;
        return Math.abs(above - below) < CLOSED ? Math.max(a, b) > 0 : a + (b - a) * Math.min(1, Math.max(0, above / (above - below))) > 0;
      });
      if (!seen) gaps.push({ turn, down });
    }
  }
  return gaps;
}
