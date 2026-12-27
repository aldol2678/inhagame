import { REAL_MAP } from './real-map-data.js';
import { SOSUNG_RO, GATE_DORM_PATHS } from '../main-gate-road-layout.js';

// The real streets, houses and greens around the campus, unpacked once. Places are
// [x, z] pairs in campus units (x east, z north), rings are open.

/**
 * The middle of the campus. In here the lawns are the ones the map and the photos
 * show, drawn by the game; outside of it the ground is paved, and what is green in
 * satellite pictures lies on top.
 */
export const CORE = Object.freeze([
  [-10, -92], [-16.3, -63], [-25.8, -54.9], [-34.8, -49.3], [-86, -19], [-98, -12], [-113, -4], [-129, 14], [-131, 34], [-150, 50], [-172, 76], [-160, 100], [-132, 106], [-130, 115], [-82, 92], [-68, 86], [-61, 97],
  [-8.3, 68.9], [11.8, 59.2], [28, 60], [43.5, 52.4], [76.9, 111], [77.4, 114.3], [140.9, 95.4], [146, 94], [144.5, 44.8], [133, 10], [134, -14.4], [119.7, -8.1], [103.1, -37.2], [81.9, -76.7], [64.5, -112.5], [54, -105], [20, -96]
]);

export function within([x, z], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

const linesOf = (row, from) => {
  const out = [];
  let x = 0, z = 0;
  for (let i = from; i < row.length; i += 2) { x += row[i]; z += row[i + 1]; out.push([x / 10, z / 10]); }
  return out;
};

/** The number a letter of a packed text stands for. */
export const LETTERS = Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].map((letter, bits) => [letter, bits]));
/** Rows of whole numbers from their text: five bits a letter, the lowest first; the sixth tells that the number goes on, its last bit is the sign. The place in column `at` counts from the one in the row before. */
function rowsFrom(text, at = -1) {
  let x = 0, z = 0;
  return text.split(' ').map(word => {
    const row = [];
    let value = 0, shift = 0;
    for (const letter of word) {
      const bits = LETTERS[letter];
      value |= (bits & 31) << shift; shift += 5;
      if (bits < 32) { row.push(value & 1 ? -(value >> 1) : value >> 1); value = shift = 0; }
    }
    if (at >= 0) { x = row[at] += x; z = row[at + 1] += z; }
    return row;
  });
}

let unpacked = null;
/** Streets (with the stretches the look has to draw itself), houses, boxes of the far town, greens and grounds. */
export function realMap() {
  if (unpacked) return unpacked;
  const { names, kinds, looks, uses, streets, houses, town, greens, treeKinds, trees, grounds, green } = REAL_MAP;
  return unpacked = Object.freeze({
    streets: rowsFrom(streets).map(([name, kind, wide, walk, own, count, ...rest]) => ({
      name: names[name], kind: kinds[kind], wide: wide / 10, walk: walk / 10, own: !!own,
      open: Array.from({ length: count }, (_, k) => [rest[k * 2] / 10, rest[k * 2 + 1] / 10]), points: linesOf(rest, count * 2)
    })),
    houses: rowsFrom(houses, 6).map(([look, floors, high, made, front, busy, ...rest]) => ({ look: looks[look], floors, high, made: !!made, front, busy: !!busy, ring: linesOf(rest, 0) })),
    town: rowsFrom(town, 4).map(([look, floors, high, made, x, z, wide, deep, turn]) => ({ look: looks[look], floors, high, made: !!made, x: x / 10, z: z / 10, wide: wide / 10, deep: deep / 10, turn: turn * Math.PI / 180 })),
    greens: rowsFrom(greens, 1).map(([dense, ...rest]) => ({ dense: dense / 100, ring: linesOf(rest, 0) })),
    trees: rowsFrom(trees, 1).map(([kind, x, z]) => ({ kind: treeKinds[kind], x: x / 10, z: z / 10 })),
    grounds: rowsFrom(grounds, 1).map(([use, ...rest]) => ({ use: uses[use], ring: linesOf(rest, 0) })),
    green
  });
}

/** The part of a line between two stations. */
export function stretch(points, from, to) {
  const out = [];
  let s = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az), at = d => [ax + (bx - ax) * d / long, az + (bz - az) * d / long];
    if (s + long > from && s < to) {
      if (!out.length) out.push(at(Math.max(0, from - s)));
      out.push(at(Math.min(long, to - s)));
    }
    s += long;
  }
  return out;
}


// The west end of the authored gate road and the OSM centre line disagree by
// about half a carriageway. Keep the map source and gameplay authority unchanged;
// blend only the generated paint, on the last straight approach before the seam.
const laneLength = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
const pairOf = ({x,z}) => [x,z];
const unit = (a,b) => { const d=laneLength(a,b); return [(b[0]-a[0])/d,(b[1]-a[1])/d]; };
const blend = (a,b,t) => a+(b-a)*t;
const ease = t => t*t*(3-2*t);
export function sosungWestTransition(street) {
  if(street.name!=='소성로'||street.kind!=='main'||street.wide!==SOSUNG_RO.width||street.open.length!==2||street.open[0][0]!==0) return null;
  const end=street.open[0][1],start=end-32,old=SOSUNG_RO.vertices.map(pairOf),past=stretch(street.points,start,end);
  if(past.length!==2 || !(start>0) || laneLength(past[1],old[0])>6) return null;
  const a=past[0],b=old[0],u=unit(past[0],past[1]),v=unit(old[0],old[1]),distance=laneLength(a,b),handle=distance/3;
  const c=a.map((x,i)=>x+u[i]*handle),d=b.map((x,i)=>x-v[i]*handle);
  // Evaluate the Hermite/Bezier centre and tangent together, so every offset
  // strip uses the very same cross-section and exactly matches the authored end.
  const at=t=>{
    const r=1-t,point=a.map((x,i)=>r*r*r*x+3*r*r*t*c[i]+3*r*t*t*d[i]+t*t*t*b[i]);
    const tangent=a.map((x,i)=>3*r*r*(c[i]-x)+6*r*t*(d[i]-c[i])+3*t*t*(b[i]-d[i]));
    const length=Math.hypot(...tangent),normal=[tangent[1]/length,-tangent[0]/length],soft=ease(t);
    const walkNorth=GATE_DORM_PATHS.find(p=>p.id==='sosung_north_sidewalk_west').width;
    const walkSouth=GATE_DORM_PATHS.find(p=>p.id==='sosung_south_sidewalk').width;
    return {point,normal,walkNorth:blend(street.walk,walkNorth,soft),walkSouth:blend(street.walk,walkSouth,soft),soft};
  };
  const knots=Array.from({length:65},(_,i)=>at(i/64));
  const prefix=stretch(street.points,0,start);
  return {start,end,old,knots,prefix};
}
