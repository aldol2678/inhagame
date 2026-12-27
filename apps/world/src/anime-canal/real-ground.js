import { INTERIOR_GROUNDS } from '../market-interior-plan.js';
import { triangulatePolygon } from '../reality-adapter.js';
import { CAMPUS_FRAME } from './campus-map.js';
import { CORE, realMap, sosungWestTransition, stretch, within } from './real-map.js';
import { FLAT_GROUND_Y as G } from '../flat-ground-surface.js';
import { groundPaint } from './ground-kinds.js';
import { along, PAINT, parted } from './road-tools.js';
import { wingGround } from './student-front-plan.js';
import { hallAt } from './student-hall.js';
import { DECK, techRing } from './tech-square.js';

// The ground around the middle of the campus as the open map has it: paved
// quarters, greens as satellites see them, and every street in its real place and
// joined to the others. It lies below the roads the game draws itself, so those
// keep their paint. How wide a street is and how its lanes are marked is estimated.

const FRAME = [CAMPUS_FRAME.minX, CAMPUS_FRAME.minZ, CAMPUS_FRAME.minX + CAMPUS_FRAME.width, CAMPUS_FRAME.minZ + CAMPUS_FRAME.depth];
const BOX = [[FRAME[0], FRAME[1]], [FRAME[2], FRAME[1]], [FRAME[2], FRAME[3]], [FRAME[0], FRAME[3]]];
// Two millimetres of height keep two sheets apart; the lift spreads them with the distance.
const LOW = Object.freeze({ ground: .004, green: .007, walk: .010, lane: .012, road: .014, main: .016, fill: .0175, line: .0185 });
const ABOVE_LAWN = .02;            // the few new ways inside the campus cross its lawns
const LOOK = Object.freeze({
  main: { paint: PAINT.road, y: LOW.main }, express: { paint: PAINT.lot, y: LOW.main }, road: { paint: PAINT.road, y: LOW.road }, half: { paint: PAINT.road, y: LOW.road },
  lane: { paint: PAINT.lane, y: LOW.lane }, walk: { paint: PAINT.cobble, y: LOW.walk }, track: { paint: PAINT.sand, y: LOW.walk }
});
const BIG = new Set(['main', 'road', 'half']);

const trianglesOf = ring => { const list = triangulatePolygon(ring.map(([x, z]) => ({ x, z }))).map(k => ring[k]); return Array.from({ length: list.length / 3 }, (_, k) => list.slice(k * 3, k * 3 + 3)); };
const flat = ([x, z]) => [x, 0, z], fan = piece => piece.slice(2).flatMap((p, k) => [piece[0], piece[k + 1], p]).map(([x, , z]) => [x, z]);

/** Lays any simple ring, as far as it lies in the frame and, if asked, outside the middle of the campus. */
function layIn(s, paint, ring, y, spare = null) {
  for (const triangle of trianglesOf(ring)) {
    const inner = parted(triangle.map(flat), BOX)?.inner;
    if (!inner) continue;
    let pieces = [inner];
    for (const hole of spare ?? []) pieces = pieces.flatMap(piece => parted(piece, hole)?.around ?? [piece]);
    for (const piece of pieces) s.lay(paint, y, fan(piece));
  }
}

/** Outside the middle of the campus the ground is paved. */
function* quarters(s) {
  const lowest = CORE.reduce((k, [, z], i) => z < CORE[k][1] ? i : k, 0), highest = CORE.reduce((k, [, z], i) => z > CORE[k][1] ? i : k, 0), [x0, z0, x1, z1] = FRAME;
  const chain = (from, to) => { const out = []; for (let i = from; ; i = (i + 1) % CORE.length) { out.push(CORE[i]); if (i === to) return out; } };
  s.repaint([[x0, z0], [CORE[lowest][0], z0], ...chain(lowest, highest), [CORE[highest][0], z1], [x0, z1]], PAINT.wild, PAINT.quarter);
  s.repaint([[x1, z1], [CORE[highest][0], z1], ...chain(highest, lowest), [CORE[lowest][0], z0], [x1, z0]], PAINT.wild, PAINT.quarter);
}

/** The game's own alleys behind the shops are guesses that join no street: they turn into the yards they cross. */
function* yards(s) { for (const { polygon } of INTERIOR_GROUNDS) s.repaint(polygon.map(({ x, z }) => [x, z]), PAINT.road, PAINT.tiles); }

const GROUNDS = Object.freeze({ pitch: PAINT.sand, parking: PAINT.lot, construction: PAINT.soil, playground: PAINT.rose });
/** The rooms of 학생회관 and what lies behind them up to the lane, and the leaves under the planes beside its brick walk: the wood of the open map reaches in there. */
const [HALL_BACK, HALL_WALK] = [[[8, -15], [31, -15], [31, -33.6], [8, -33.6]], [[13, 35.7], [37.4, 35.7], [37.4, 39.3], [42.5, 41.7], [36, 41.4], [13, 37]]].map(ring => ring.map(place => { const { x, z } = hallAt(...place); return [x, z]; }));
/** Greens, sports grounds, car parks and building sites; with the hills there are none below the slabs before 하이테크센터 and round the wing of 학생회관. */
function* greens(s, { hills = true } = {}) {
  const { greens: list, grounds } = realMap(), core = [CORE, HALL_BACK, HALL_WALK, ...hills ? [techRing(DECK), ...wingGround()] : []].flatMap(trianglesOf);
  for (const { use, ring } of grounds) if (GROUNDS[use]) layIn(s, GROUNDS[use], ring, LOW.ground);
  for (const { dense, ring } of list) { yield; layIn(s, dense > .58 ? PAINT.wild : PAINT.lawn, ring, LOW.green, core); }
}

/** Every place where streets meet, with their arms in turn around it. */
function crossings() {
  const places = new Map();
  for (const street of realMap().streets) {
    if (street.kind === 'walk' || street.kind === 'track') continue;
    const { points } = street;
    points.forEach((p, i) => {
      const key = p.join();
      if (!places.has(key)) places.set(key, { at: p, arms: [] });
      for (const q of [points[i - 1], points[i + 1]]) if (q) places.get(key).arms.push({ street, half: street.wide / 2, length: Math.hypot(q[0] - p[0], q[1] - p[1]), turn: Math.atan2(q[1] - p[1], q[0] - p[0]) });
    });
  }
  return [...places.values()].filter(({ arms }) => arms.length > 2 || new Set(arms.map(({ street }) => street)).size > 1).map(place => ({ ...place, arms: place.arms.sort((a, b) => a.turn - b.turn) }));
}

const stationsOf = points => points.reduce((out, p, i) => { out.push(i ? out[i - 1] + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0); return out; }, []);
/** What is left of a stretch without some others. */
const besides = ([from, to], breaks) => breaks.reduce((parts, [a, b]) => parts.flatMap(([p, q]) => b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([u, v]) => v - u > .8)), [[from, to]]);

/** Lays something and cuts off what sticks out of the frame. */
function* inFrame(s, lay) {
  const from = s.tags.length;
  yield* lay(s);
  yield;
  const corners = s.corners.splice(from * 9), tags = s.tags.splice(from), [x0, z0, x1, z1] = FRAME;
  tags.forEach((tag, t) => {
    const c = corners.slice(t * 9, t * 9 + 9), points = [0, 3, 6].map(k => c.slice(k, k + 3)), out = points.some(([x, , z]) => x < x0 || x > x1 || z < z0 || z > z1), inner = out ? parted(points, BOX)?.inner : points;
    for (let k = 2; k < (inner?.length ?? 0); k++) { s.corners.push(...inner[0], ...inner[k - 1], ...inner[k]); s.tags.push(tag); }
  });
}

/** Asphalt, pavement and lane markings of all streets the game does not have. */
const streets = (s, {westSosung=true}={}) => inFrame(s, target=>layStreets(target,westSosung));
function* layStreets(s,westSosung) {
  const meeting = crossings(), at = new Map(meeting.map(place => [place.at.join(), place]));
  for (const [n, street] of realMap().streets.entries()) {
    if (n % 32 === 31) yield;
    const { kind, wide, walk, points, open } = street, { paint, y } = LOOK[kind], half = wide / 2;
    if (!open.length) continue;
    const stations = stationsOf(points), others = points.flatMap((p, i) => (at.get(p.join())?.arms ?? []).filter(arm => arm.street !== street).map(arm => ({ s: stations[i], half: arm.half, big: BIG.has(arm.street.kind) })));
    const near = (reach, big) => others.filter(other => !big || other.big).map(other => [other.s - other.half - reach, other.s + other.half + reach]);
    const transition = westSosung ? sosungWestTransition(street) : null;
    for (const [from, last] of open) {
      const joined = transition && from === 0 && last === transition.end;
      const to = joined ? transition.start : last;
      const part = stretch(points, from, to), up = within(stretch(points, (from + to) / 2, to)[0], CORE) ? ABOVE_LAWN : 0;
      s.strip(paint, part, -half, half, y + up);
      if (kind === 'walk' || kind === 'track') continue;
      const rim = walk || .26;
      for (const side of [-1, 1]) s.strip(walk ? PAINT.cobble : PAINT.kerb, part, half * side, (half + rim) * side, LOW.walk + up);
      if (kind === 'lane') continue;
      const mark = (reach, big, line) => { for (const [a, b] of besides([from, to], near(reach, big))) line(stretch(points, a, b)); }, look = { y: LOW.line + up };
      const dashes = (line, out) => { const p = beside(line, out); for (let i = 1; i < p.length; i++) s.dashes(p[i - 1], p[i], { dash: 1.5, gap: 2.5, ...look }); };
      const edge = half - .4;
      mark(.9, false, line => { for (const side of [-1, 1]) s.strip(kind === 'express' && side < 0 ? PAINT.yellow : PAINT.white, line, (edge - .06) * side, (edge + .06) * side, look.y); });
      if (kind === 'main') mark(1.2, true, line => { s.strip(PAINT.yellow, line, -.17, -.05, look.y); s.strip(PAINT.yellow, line, .05, .17, look.y); for (const side of [-1, 1]) dashes(line, half * .5 * side); });
      else if (kind === 'road') mark(1.2, true, line => s.strip(PAINT.yellow, line, -.07, .07, look.y));
      else mark(1.2, true, line => dashes(line, 0));
      if (joined) laySosungWest(s, transition, half, up);
    }
  }
  yield;
  corners(s, meeting);
}
// One continuous strip per layer; height and edge width change gradually.
// The old .08 cap remains authoritative in the tiny intentional overlap.
// Keep generated layers below the old corresponding paint to avoid z-fighting.
export function laySosungWest(s, {knots}, half, up=0) {
  const mix=(a,b,t)=>a+(b-a)*t;
  const ramp=(k,low,high)=>mix(low+up,high-.0004,k.soft);
  const at=(k,out)=>k.point.map((x,i)=>x+k.normal[i]*out);
  const strip=(paint,span,height,filter=()=>true)=>{
    for(let i=1;i<knots.length;i++) {
      const a=knots[i-1],b=knots[i];
      if(!filter(i,a,b)) continue;
      const [u,v]=span(a),[w,x]=span(b),points=[at(a,u),at(b,w),at(b,x),at(a,u),at(b,x),at(a,v)];
      const first=s.corners.length;
      s.lay(typeof paint==='function'?paint(a,b):paint,0,points);
      [a,b,b,a,b,a].forEach((k,j)=>{s.corners[first+j*3+1]=height(k);});
    }
  };
  const oldRoad=groundPaint('campus-material-#666f70'), oldWalk=groundPaint('campus-material-#b9bdbb');
  const oldTint=(now,old)=>a=>{
    // Limited palette steps avoid a sudden grey rectangle without multiplying
    // material rows by every cross-section.
    const t=Math.round(a.soft*8)/8;
    if(t===0)return now;if(t===1)return old;
    const rgb=from=>[1,3,5].map(i=>parseInt(from.slice(i,i+2),16));
    const paint='#'+rgb(now.paint).map((x,i)=>Math.round(mix(x,rgb(old.paint)[i],t)).toString(16).padStart(2,'0')).join('');
    return {kind:t<.5?now.kind:old.kind,paint};
  };
  strip(oldTint(PAINT.road,oldRoad),()=>[-half,half],k=>ramp(k,LOW.main,G.SURFACE));
  for(const side of [-1,1]){
    strip(oldTint(PAINT.cobble,oldWalk),k=>[side*half,side*(half+(side===1?k.walkSouth:k.walkNorth))],k=>ramp(k,LOW.walk,G.EDGE));
    // Continue existing yellow centre stripes and match the authored line sizes.
    strip(PAINT.yellow,k=>{const mid=side*mix(.11,.12,k.soft),r=mix(.06,.027,k.soft);return [mid-r,mid+r];},k=>ramp(k,LOW.line,G.PAINT));
    strip((a)=>a.soft<.5?PAINT.white:PAINT.yellow,k=>{const mid=side*mix(half-.4,half-.15,k.soft),r=mix(.06,.025,k.soft);return [mid-r,mid+r];},k=>ramp(k,LOW.line,G.DETAIL));
    // Authored double yellow starts at roadFrame u=1 (see fillMainGateRoads).
    // Continue that line across its otherwise unpainted first metre-equivalent
    // unit; the original paint wins the tiny 0.01 overlap at the far end.
    const end=knots.at(-1),forward=[-end.normal[1],end.normal[0]],lo=side*.12-.027,hi=side*.12+.027;
    const p=at(end,lo),q=at(end,hi),next=w=>w.map((v,i)=>v+forward[i]*1.01);
    s.lay(PAINT.yellow,G.PAINT-.0004,[p,next(p),next(q),p,next(q),q]);
    // Longitudinal dashes restart on the transition only; length measured on
    // the actual curve rather than the uncorrected source segment.
    let distance=0;
    strip(PAINT.white,k=>{const mid=side*half*.5,r=mix(.06,.035,k.soft);return [mid-r,mid+r];},k=>ramp(k,LOW.line,G.PAINT),(i,a,b)=>{
      const delta=Math.hypot(b.point[0]-a.point[0],b.point[1]-a.point[1]),draw=(distance+delta/2)%4<1.5;
      distance+=delta;return draw;
    });
  }
}

const beside = (points, out) => points.map((p, i) => {
  const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[0] + (b[1] - a[1]) / long * out, p[1] - (b[0] - a[0]) / long * out];
});

/** Rounded kerbs where two streets meet, and zebra crossings where big ones do. */
function corners(s, meeting) {
  for (const { at: [x, z], arms } of meeting) {
    if (!(x > FRAME[0] + 4 && x < FRAME[2] - 4 && z > FRAME[1] + 4 && z < FRAME[3] - 4) || !arms.some(({ street }) => opensAt(street, [x, z]))) continue;
    const up = within([x, z], CORE) ? ABOVE_LAWN : 0;
    arms.forEach((a, i) => {
      const b = arms[(i + 1) % arms.length], bend = ((b.turn - a.turn) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      if (bend < .35 || bend > 2.7) return;
      // The left edge of a meets the right edge of b.
      const from = [Math.cos(a.turn), Math.sin(a.turn)], to = [Math.cos(b.turn), Math.sin(b.turn)], along1 = (b.half + a.half * Math.cos(bend)) / Math.sin(bend), along2 = (a.half + b.half * Math.cos(bend)) / Math.sin(bend);
      const corner = [x + from[0] * along1 - from[1] * a.half, z + from[1] * along1 + from[0] * a.half], small = Math.min(a.half, b.half), radius = small > 2.4 ? 2.6 : small > 1.6 ? 1.5 : .9;
      const reach = Math.min(radius / Math.tan(bend / 2), a.length - along1 - .3, b.length - along2 - .3);
      if (!(reach > .15)) return;
      const p = [corner[0] + from[0] * reach, corner[1] + from[1] * reach], q = [corner[0] + to[0] * reach, corner[1] + to[1] * reach], n = 5, arc = Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t; return [p[0] * u * u + corner[0] * 2 * u * t + q[0] * t * t, p[1] * u * u + corner[1] * 2 * u * t + q[1] * t * t]; });
      const { paint, y } = LOOK[(a.half < b.half ? a : b).street.kind];
      for (let k = 1; k <= n; k++) s.lay(paint, y + up, [corner, arc[k - 1], arc[k]]);
    });
    if (arms.filter(({ street }) => BIG.has(street.kind)).length < 3) continue;
    arms.forEach((arm, i) => {
      if (!BIG.has(arm.street.kind) || !arm.street.open.length) return;
      const across = Math.max(...arms.filter((_, k) => k !== i).map(other => { const sin = Math.abs(Math.sin(other.turn - arm.turn)); return sin > .4 ? (other.half + other.street.walk) / sin : 0; })), d = across + 1.7;
      if (arm.length < d + 3) return;
      const f = along([x, z], [x + Math.cos(arm.turn), z + Math.sin(arm.turn)]);
      if (!onOpen(arm.street, f.at(d))) return;
      s.zebra(f.at(d, -arm.half + .5), f.at(d, arm.half - .5), 2, { y: LOW.fill + up });
      s.line([f.at(d + 1.9, .2), f.at(d + 1.9, arm.half - .4)], { width: .24, y: LOW.line + up });
    });
  }
}
/** Whether the look lays a street up to one of its corners. */
const opensAt = ({ points, open }, [x, z]) => {
  const stations = open.length ? stationsOf(points) : [];
  return points.some((p, i) => p[0] === x && p[1] === z && open.some(([from, to]) => stations[i] > from - 2 && stations[i] < to + 2));
};
/** Whether the look lays a street at a place on it. */
function onOpen({ points, open }, [x, z]) {
  const stations = stationsOf(points);
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = stations[i] - stations[i - 1], t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long;
    if (t >= 0 && t <= long && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long < .5) return open.some(([from, to]) => stations[i - 1] + t > from + 1 && stations[i - 1] + t < to - 1);
  }
  return false;
}

/** Each of them lays its part in steps. */
export const REAL_ZONES = Object.freeze({ quarters, yards, greens, streets });
