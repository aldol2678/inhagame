import { BACK_ALLEY_BLOCKS } from '../back-alley-layout.js';
import { MARKET_BUILDINGS, MARKET_SIGNS } from '../back-market-layout.js';
import { BACK_STREET_BLOCKS } from '../back-street-layout.js';
import { BACK_WEST_BUILDINGS } from '../back-west-layout.js';
import { CULTURE_BUILDINGS, CULTURE_GATE, CULTURE_POSTS } from '../culture-street-layout.js';
import { INTERIOR_BUILDINGS, INTERIOR_FURNITURE } from '../market-interior-layout.js';
import { INTERIOR_GRID } from '../market-interior-plan.js';
import { Shell, wallFrom, wallsOf } from './building-shapes.js';
import { drawNeighbour } from './neighbour-houses.js';
import { realMap } from './real-map.js';

// Which houses stand around the campus, in a few large meshes. The streets behind
// the campus keep the houses the game has there: people walk between them, shops
// open in them, signs hang on them. They only get the look of the others.

const TILE = 128, STEP = 64;                     // houses of one mesh stand up to 255 steps of 1/64 above its lowest one ... and more
const BOARDS = ['#40505a', '#8f4139', '#2f6485', '#47714f', '#6b4a73', '#6a4d36', '#35474f', '#a5622f'];
const pairs = ring => ring.map(([x, z]) => ({ x, z }));
const middle = ring => ring.reduce((sum, p) => ({ x: sum.x + p.x / ring.length, z: sum.z + p.z / ring.length }), { x: 0, z: 0 });

/** The boards the game writes on: how high, and how far in front of the wall. */
function boardOf(sign, front) {
  const ys = sign.corners.map(([, y]) => y), p = middle(sign.corners.map(([x, , z]) => ({ x, z }))), from = front.at(0);
  return [Math.min(...ys) - .07, Math.max(...ys) + .07, Math.max(.05, (p.x - from.x) * front.out.x + (p.z - from.z) * front.out.z - .03)];
}

/** Today's houses behind the campus as rows for drawNeighbour(). The game lets nobody into them, so none stands on pillars. */
function oldHouses() {
  const signs = new Map(MARKET_SIGNS.map(sign => [sign.id, sign])), rows = [];
  const add = (id, ring, front, height, more = {}) => {
    const wall = wallsOf(ring).find(({ index }) => index === front), sign = wall && signs.get(id), n = rows.length;
    rows.push({ id, ring, front, height, solid: true, look: 'villa', floors: Math.max(1, Math.round(height / 1.5)), busy: !!sign, sign: sign ? [...boardOf(sign, wall), BOARDS[(n * 5 + 3) % BOARDS.length]] : undefined, letters: sign?.corners, ...more });
  };
  for (const { id, polygon, h } of [...MARKET_BUILDINGS, ...CULTURE_BUILDINGS, ...BACK_ALLEY_BLOCKS]) add(id, polygon, 0, h + .18);
  for (const { id, frame, front, w, d, h } of BACK_STREET_BLOCKS) add(id, [[-w / 2, front], [w / 2, front], [w / 2, front + d], [-w / 2, front + d]].map(([u, v]) => { const { x, z } = frame.at(u, v); return { x, z }; }), 0, h + .18);
  for (const { id, polygon, h } of INTERIOR_BUILDINGS) add(id, polygon, 0, h + .18, { busy: false });
  for (const { id, polygon, height, levels, style, edges, front } of BACK_WEST_BUILDINGS) add(id, polygon, Math.max(0, edges.indexOf(front)), height + .18, { floors: levels, look: style === 'residential' || levels < 4 ? 'villa' : 'block', busy: style !== 'residential' });
  return rows;
}

/** Every house around the campus: the game's own, and the real ones of the open map. */
export const neighbourHouses = () => [...oldHouses(), ...realMap().houses.map(({ high, ring, ...house }, i) => ({ ...house, id: `real_${i}`, ring: pairs(ring), height: high / 2 }))];

/** The floor of a house: where its front meets the street. */
const floorOf = ({ ring, front }, heightAt) => { const a = ring[front], b = ring[(front + 1) % ring.length]; return heightAt((a.x + b.x) / 2, (a.z + b.z) / 2); };

/** The game's shop lettering hangs level, as its house stands, however the street climbs. */
export const LETTERING = 'back_market_signs';
export function letteringLevel(heightAt) {
  const signs = oldHouses().filter(({ letters }) => letters).map(house => ({ a: house.letters[0], b: house.letters[1], level: floorOf(house, heightAt) }));
  return (x, z) => {
    let nearest = Infinity, level = 0;
    for (const { a, b, level: own } of signs) {
      const dx = b[0] - a[0], dz = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz))), away = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
      if (away < nearest) { nearest = away; level = own; }
    }
    return level;
  };
}

/** The roof over the street of the students, and what stands in the yards behind the shops. */
function smallThings(put) {
  const g = CULTURE_GATE.frame, wall = wallFrom(g.at(0), g.at(1)), half = wall.out.x * (g.at(0, 1).x - g.at(0).x) + wall.out.z * (g.at(0, 1).z - g.at(0).z);
  put(g.at(0), s => {
    for (const { u, v } of CULTURE_POSTS) s.box(wall, [u - .13, u + .13], [v * half - .13, v * half + .13], [-.3, CULTURE_GATE.roofBottom], { color: '#e6eceb' });
    s.box(wall, [-CULTURE_GATE.halfLength - .2, CULTURE_GATE.halfLength + .2], [-CULTURE_GATE.halfWidth - .2, CULTURE_GATE.halfWidth + .2], [CULTURE_GATE.roofBottom, CULTURE_GATE.roofTop], { color: '#3f8f8a', lid: { color: '#58a8a0' }, under: true });
  });
  const grid = wallFrom(INTERIOR_GRID.at(0, 0), INTERIOR_GRID.at(1, 0)), side = Math.sign(grid.out.x * (INTERIOR_GRID.at(0, 1).x - INTERIOR_GRID.at(0, 0).x) + grid.out.z * (INTERIOR_GRID.at(0, 1).z - INTERIOR_GRID.at(0, 0).z)) || 1;
  for (const { kind, u, v } of INTERIOR_FURNITURE) put(INTERIOR_GRID.at(u, v), s => {
    const box = (from, to, deep, ys, look) => s.box(grid, [u + from, u + to], [v * side - deep, v * side + deep], ys, look);
    if (kind === 'bins') { box(-.41, -.03, .32, [0, .7], { color: '#5d9a86' }); box(.03, .41, .32, [0, .7], { color: '#d3a64c' }); }
    else if (kind === 'planter') { box(-.65, .65, .37, [0, .5], { color: '#b49b80' }); box(-.56, .56, .3, [.5, .82], { color: '#6fa05a' }); }
    else for (const k of [-.42, .42]) box(k - .22, k + .22, .02, [.06, .5], { color: '#4b5a60' });
  });
}

/**
 * The meshes of the quarter: a Shell each, with the level its lowest house stands
 * at. A house stands where its door meets the street; where the ground falls away
 * its walls go on down.
 */
export function* neighbourSteps(heightAt = null) {
  const at = heightAt ?? (() => 0), tiles = new Map(), put = (p, level, draw) => {
    const key = `${Math.floor(p.x / TILE)}_${Math.floor(p.z / TILE)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push({ level, draw });
  };
  for (const house of neighbourHouses()) {
    const { ring } = house, level = floorOf(house, at);
    const least = ring.reduce((low, p, i) => { const q = ring[(i + 1) % ring.length]; return Math.min(low, at(p.x, p.z), at((p.x + q.x) / 2, (p.z + q.z) / 2)); }, level);
    put(middle(ring), level, shell => drawNeighbour(shell, { ...house, low: least - level - .25 }));
  }
  smallThings((p, draw) => put(p, at(p.x, p.z), draw));
  const out = [];
  for (const [key, houses] of tiles) {
    const level = houses.reduce((low, house) => Math.min(low, house.level), Infinity), shell = new Shell();
    let done = 0;
    for (const house of houses) {
      shell.raise = Math.round((house.level - level) * STEP);
      house.draw(shell);
      if (++done % 6 === 0) yield;
    }
    out.push({ id: `quarter_${key}`, shell, level });
    yield;
  }
  return out;
}

/** The parts of today's campus these houses stand for. The lettering on them stays. */
export const OLD_QUARTER = /^(back_market|culture_street|market_interior|back_alley|back_west|back_street)_(base|near|detail)_[0-9a-f]{6}/;
