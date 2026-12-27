import { block, partOf } from './building-shapes.js';
import { WHITE } from './house-kit.js';
import { RIM } from './north-stand.js';
import { inStadium, side } from './sports-ground.js';
import { STONE } from './sports-kit.js';
import { COVER, COVER_POSTS, COVERED, FLIGHTS, seatHeight, slopeFoot, STEPS_END, WEST_CAGE, WEST_STEPS, WEST_WALL, westFrame } from './stadium-west.js';

// The covered stand on the western side of the stadium with the stone steps beside it,
// and the walls around the caged pitch: their upright parts, whose treads and floors are
// ground (stadium-west-plan.js). Heights count from the floor of the stadium. Read from
// one aerial photograph of November 2026 that looks at the front; the rear is plain here,
// because no photograph shows it.

const GREY = '#c6c2b8', RISER = '#8f8474', EDGE = '#b0ab9e', NAVY = '#34507a', RIB = '#bfe0e0', PLAIN = '#eef0ef', CREAM = '#fff4ee', DEEP = .3;     // so far walls go on below the floor before them
/** Walls in the frame of the stadium: seen from the pitch, from the car park, from the south, from the north. */
const front = (u0, u1, v) => partOf(westFrame, u0, u1, -v), back = (u0, u1, v) => side(inStadium(u1, v), inStadium(u0, v)), south = (u, v0, v1) => side(inStadium(u, v1), inStadium(u, v0)), north = (u, v0, v1) => side(inStadium(u, v0), inStadium(u, v1));

/** What holds the ground back: the wall south of the pitch, and those on three sides of it behind the fences. */
function walls(s) {
  const { us: [a, b], vs: [c, d] } = WEST_CAGE, look = { color: STONE, style: 'slabs', bay: 2.4 }, off = .07, thick = .25, high = [-DEEP, RIM + .06], wall = side(...WEST_WALL.map(([u, v]) => inStadium(u, v)));
  s.body(block(wall, [0, wall.length], [-.1, 0]), -DEEP, 1, look);
  s.box(westFrame, [a - thick, b + thick], [-d - thick, -d - off], high, look);
  s.box(westFrame, [a - thick, a - off], [-d - off, -c], high, look); s.box(westFrame, [b + off, b + thick], [-d - off, -STEPS_END], high, look);
}

/** The risers of the six steps, and their ends beside the pitch and at the slope in the north. */
function steps(s) {
  const { foot, run, many, parts } = WEST_STEPS, last = parts.length - 1, at = k => foot + run * k, high = k => RIM * k / many, end = side(inStadium(slopeFoot(foot), foot), inStadium(slopeFoot(46.94), 46.94)), reach = v => Math.min(end.length, end.length * (v - foot) / (46.94 - foot));
  parts.forEach(([from, to], n) => { for (let k = 0; k < many; k++) s.wall(front(from, n < last ? to : slopeFoot(at(k)) + (k > 4 ? .3 : 0), at(k)), high(k) - DEEP, high(k + 1) + (k === many - 1 ? .035 : 0), { color: RISER }); });
  for (let k = 0; k < many - 1; k++) {
    s.wall(south(parts[0][0] + .07, at(k), at(k + 1)), -DEEP, high(k + 1), { color: STONE });
    s.wall(partOf(end, reach(at(k)), reach(at(k + 1))), -DEEP, high(k + 1), { color: STONE });
  }
}

/** A post that widens towards its foot. */
function footed(s, u, v, y0, y1) {
  const c = westFrame.at(u, -v), sides = 8, round = (k, r, y) => { const a = k / sides * 2 * Math.PI; return [c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r]; }, lean = k => { const a = k / sides * 2 * Math.PI; return [Math.cos(a) * .94, .34, Math.sin(a) * .94]; };
  for (let k = 0; k < sides; k++) s.face([round(k, .25, y0), round(k + 1, .25, y0), round(k + 1, .08, y0 + .5), round(k, .08, y0 + .5)], [lean(k), lean(k + 1), lean(k + 1), lean(k)], { color: WHITE });
  s.post(westFrame, u, -v, [y0 + .45, y1], .08, { color: WHITE, lid: false });
}

/** The stand itself: podium with doors at both ends and stairs in the middle, rows of seats, white walls, and a roof of ten shallow vaults side by side. */
function stand(s) {
  const { us: [a, b], front: f, seats, rear, wall: [w0, w1], podium, rows, top } = COVERED, step = (rear - seats) / rows;
  s.wall(front(a, b, f), -DEEP, podium, { color: GREY });
  for (const [from, to, posts] of [[41.7, 43.3, []], [51.8, 53.8, [52.3, 53.1]]]) {
    s.box(westFrame, [from, to], [-f, .02 - f], [0, 1.06], { color: NAVY });
    for (const u of posts) s.box(westFrame, [u - .06, u + .06], [.02 - f, .14 - f], [0, 1.12], { color: WHITE });
  }
  for (let k = 1; k <= rows; k++) s.wall(front(a, b, seats + step * (k - 1)), seatHeight(k - 1) - DEEP, seatHeight(k), { color: EDGE });

  // One flight to each side of the landing, with a pale border along both.
  const { feet: [p, q], landing: [r, t], out, treads } = FLIGHTS, high = k => podium * k / (treads + 1);
  s.wall(front(r, t, out), -DEEP, podium, { color: GREY });
  for (let k = 1; k <= treads + 1; k++) {
    const u = p + (r - p) * (k - 1) / treads, w = q + (t - q) * (k - 1) / treads;
    s.wall(south(u, out, f), high(k - 1) - DEEP, high(k), { color: EDGE }); s.wall(north(w, out, f), high(k - 1) - DEEP, high(k), { color: EDGE });
    if (k <= treads) { s.wall(front(u, u + (r - p) / treads, out), 0, high(k), { color: GREY }); s.wall(front(w + (t - q) / treads, w, out), 0, high(k), { color: GREY }); }
  }
  s.band(front(p, q, out), [[0, .16], [r - p, podium + .1], [t - p, podium + .1], [q - p, .16]], .07, [-.03, .05], { color: WHITE });

  // White walls at both ends above the rows; what is under the seats is open in the south.
  const panel = [[48.3, 4.75], [48.3, 1.9], [48.7, 1.45], [w1, 2.82], [w1, 4.6]], flank = [[seats, 0], [w1, 0], [w1, top], [rear - step, top], [seats, seatHeight(1)]];
  const fromRear = v => w1 - v, fromFront = v => v - f, on = (place, points) => points.map(([v, y]) => [place(v), y]);
  for (const [outer, inner, u] of [[[south(a, f, w1), fromRear], [north(a + .14, f, w1), fromFront], a], [[north(b, f, w1), fromFront], [south(b - .14, f, w1), fromRear], b - .14]]) {
    const draw = ([wall, place], points, look) => s.shape(wall, on(place, points), look);
    draw(outer, panel, { color: PLAIN, out: .02 }); draw(inner, panel, { color: PLAIN }); draw(outer, [[w0, 4.55], [w1, 4.55], [w1, COVER.high], [w0, COVER.high]], { color: PLAIN });
    draw(outer, [[f, 0], [seats, 0], [seats, podium], [f, podium]], { color: GREY }); draw(outer, flank, { color: GREY });
    s.wall(front(u, u + .14, 48.3), 1.9, 4.75, { color: PLAIN });
    if (u === a) { draw(outer, [[48.8, 1], [50.7, 1], [50.7, 2.3]], { color: '#46535f', out: .012 }); s.box(westFrame, [a - .1, a + .1], [-51.1, -50.8], [RIM, 2.9], { color: WHITE }); }
  }
  for (const [wall, low] of [[front(a, b, w0), top], [back(a, b, w1), RIM]]) {
    const [from, to] = low === top ? [44.6 - a, 53.8 - a] : [b - 53.8, b - 44.6];
    s.wall(wall, low, 3.1, { color: PLAIN }); s.wall(wall, 3.62, COVER.high, { color: PLAIN });
    s.wall(partOf(wall, 0, from), 3.1, 3.62, { color: PLAIN }); s.wall(partOf(wall, from, to), 3.1, 3.62, { color: NAVY, style: 'slabs', bay: .92 }); s.wall(partOf(wall, to, b - a), 3.1, 3.62, { color: PLAIN });
  }

  for (const [u, v] of COVER_POSTS) footed(s, u, v, seatHeight(Math.floor((v - seats) / step) + 1), COVER.high);
  const { us: [c0, c1], vs: [d0, d1], high: eaves, rise } = COVER, many = 10, wide = (c1 - c0) / many, along = side(inStadium(0, d0), inStadium(0, d1)), ring = block(westFrame, [c0, c1], [-d1, -d0]);
  s.body(ring, eaves - .14, eaves, { color: RIB, lid: false, under: { color: CREAM } });
  for (let k = 0; k < many; k++) s.vault(along, [0, d1 - d0], [c0 + k * wide, c0 + (k + 1) * wide], eaves, rise, { color: '#f4f6f5', end: RIB, style: 'plain', segments: 4 });
  s.shades([ring], eaves);
}

export function westSide(s) { walls(s); steps(s); stand(s); }
