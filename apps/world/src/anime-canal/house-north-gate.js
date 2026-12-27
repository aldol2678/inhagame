import { wallFrom } from './building-shapes.js';
import { railing } from './house-kit.js';
import { BEAM, COPING, COPING_HIGH, COVER, CROWN, GUARD, LIGHTS, northAt, PLANTER, PLANTER_HIGH, POSTS, RAILS } from './north-gate.js';

// The back gate and what stands around it (north-gate.js): the gate of pale stone, the
// guard's booth, the coping and the planter behind 2호관; the lights and the yellow rail of
// the street, a low fence, three bollards and a flat roof beside the lane. A sheet with an
// advertisement hung under the beam in the photographs; it is left out.

const STONE = '#ebe5d6', LID = '#f2ede1', JOINTS = [.62, .53], SOFFIT = { color: '#fff4f0', open: 1 }, METAL = '#4b5559', DARK = '#33393c', YELLOW = '#e3b74a', EDGE = '#efece3';
const point = ([x, z]) => ({ x, z }), ring = places => places.map(place => point(northAt(...place)));
/** Along the gate from the east to the west, so that its right-hand side is the street's. */
const LINE = wallFrom(point(northAt(20, 0)), point(northAt(-60, 0))), us = ([a, b]) => [20 - b, 20 - a];

/** The gate and the booth beside it, the coping and the planter: they stand level. */
export function northGateHouse(s) {
  for (const post of POSTS) s.box(LINE, us(post.us), post.vs, [-.3, BEAM.low], { color: STONE, style: 'slabs', size: JOINTS, lid: false });
  s.box(LINE, us(BEAM.us), BEAM.vs, [BEAM.low, BEAM.high], { color: STONE, style: 'slabs', size: JOINTS, lid: { color: LID }, under: SOFFIT });
  s.box(LINE, us(CROWN.us), CROWN.vs, [BEAM.high - .12, CROWN.high], { color: STONE, lid: { color: LID }, under: SOFFIT });

  const { roof, high } = GUARD, wall = [[GUARD.us[0], GUARD.vs[0]], [GUARD.us[1], GUARD.vs[0]], [GUARD.us[1], GUARD.vs[1]], [GUARD.us[0], GUARD.vs[1]]], over = [[roof.us[0], roof.vs[0]], [roof.us[1], roof.vs[0]], [roof.us[1], roof.vs[1]], [roof.us[0], roof.vs[1]]];
  s.around(ring(wall), -.3, high, [[.5, { color: '#e6e2d7' }], [1.12, { color: '#e6e2d7', style: 'booth', bay: .95 }], [high, { color: '#e6e2d7' }]]);
  s.around(ring(over), high, roof.high, { color: '#f0ede4' }); s.level([ring(over)], high, { up: false, ...SOFFIT }); s.roof([ring(over)], roof.high - .14, { color: '#8d8f7f', rim: .14, wide: .24, shade: .3 });

  // The coping lies a little above the lane; its edges are paler. One round bush fills the planter at its end.
  const [a, b, c, d] = ring(COPING); s.body([a, b, c, d], -1.2, COPING_HIGH - .06, { color: '#d5d0c3', lid: { color: '#cdc8bb' } });
  for (const [p, q, side] of [[a, b, 1], [d, c, -1]]) { const f = wallFrom(p, q); s.box(f, [0, f.length], side > 0 ? [0, .16] : [-.16, 0], [-1.2, COPING_HIGH], { color: EDGE }); }
  const tub = ring(PLANTER); s.around(tub, -1.2, PLANTER_HIGH, { color: EDGE }); s.roof([tub], PLANTER_HIGH - .14, { color: '#7a6a50', rim: .14, wide: .13, shade: 0 });
}

/** Lights over the street, those for people below them. They stand still, as the game has no traffic. */
function light(s, { side, frame, u, v }) {
  const f = wallFrom(frame.at(u, 0), frame.at(u - 1, 0)), order = (a, b) => a < b ? [a, b] : [b, a], turned = Math.sign(f.out.x * (frame.at(u, 1).x - frame.at(u, 0).x) + f.out.z * (frame.at(u, 1).z - frame.at(u, 0).z)), out = value => value * turned;
  s.post(f, 0, out(v), [-.15, 3.55], .075, { color: METAL, sides: 6 });
  s.box(f, [-.045, .045], order(out(v), out(side * .4)), [3.44, 3.53], { color: METAL, under: true });
  s.box(f, [-.11, .11], order(out(side * .93), out(side * 2.17)), [3.09, 3.39], { color: DARK, under: true });
  [['#6fc3a0', 1.89], ['#a08147', 1.55], ['#96524a', 1.21]].forEach(([color, place]) => {
    const { along: d } = f, c = f.at(side * .118, out(side * place));
    s.face(Array.from({ length: 6 }, (_, k) => { const a = (k + .5) * Math.PI / 3; return [c.x + f.out.x * Math.cos(a) * .12, 3.24 + Math.sin(a) * .12, c.z + f.out.z * Math.cos(a) * .12]; }), [d.x * side, 0, d.z * side], { color });
  });
  s.box(f, [-.125, .125], order(out(v) - .1, out(v) + .1), [1.24, 1.78], { color: DARK, under: true });
  for (const [y, color] of [[1.55, '#b0574b'], [1.3, '#4c6a5e']]) s.box(f, [-.08, .08], order(out(v - side * .09), out(v - side * .115)), [y, y + .16], { color, lid: false });
}

/** What follows the ground: along the street and beside the lane behind 2호관. */
export function northGateThings(s) {
  for (const [p, q] of RAILS) {
    const f = wallFrom(point(p), point(q)), end = f.length - .07;
    for (const u of [.07, end]) { s.post(f, u, 0, [-.1, .65], .06, { color: METAL, sides: 4 }); s.post(f, u, 0, [.42, .55], .068, { color: YELLOW, sides: 4, lid: false }); }
    for (const y of [.25, .59]) s.box(f, [.07, end], [-.025, .025], [y - .025, y + .025], { color: YELLOW });
  }
  for (const one of LIGHTS) light(s, one);
  railing(s, ring([[-4.6, 2.75], [-1.2, 2.75]]), 0, { high: .5, step: .68, color: '#6d7476' });
  for (const u of [3.5, 4.6, 5.7]) s.post(LINE, 20 - u, 2.62, [-.1, .4], .06, { color: '#efeee8', sides: 6 });

  // The flat roof over the benches between the lane and the walk to 학생회관.
  const { us: [u0, u1], vs: [v0, v1], high } = COVER;
  for (const u of [u0 + .22, u1 - .22]) for (const v of [v0 + .22, v1 - .22]) s.post(LINE, 20 - u, v, [-.2, high], .05, { color: '#8d8a7e', sides: 5, lid: false });
  s.box(LINE, us(COVER.us), COVER.vs, [high, high + .12], { color: '#cfccbd', lid: { color: '#a9aa98' }, under: SOFFIT });
  for (const v of [v0 + .55, v1 - .85]) { s.box(LINE, us([u0 + .35, u1 - .35]), [v, v + .32], [.18, .23], { color: '#9a6a4c', under: true }); for (const u of [u0 + .5, u1 - .6]) s.box(LINE, us([u, u + .1]), [v + .04, v + .28], [-.1, .18], { color: '#6b6d68', lid: false }); }
}
