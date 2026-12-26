import { STUDENT_CONNECTED } from '../student-center-connected-data.js';
import { partOf, wallFrom, wallsOf } from './building-shapes.js';
import { GATE, OLD_FRONT, TERRACE_ENDS } from './student-front.js';
import { ANNEXE, BACK, BANDS, BEHIND, COLUMNS, DOOR_PILLARS, EAST, END, FIFTH, FOURTH, LANDINGS, LINTEL, MIDDLE, PILLARS, PINK, SHAFT, THIRD, TIER, TOP, WALLS, WING, endRing, shaftEnd, spiralAt } from './student-hall.js';
import { PORCH } from './student-yard.js';
import { CREAM, DARK, INSIDE, PAINTED, PINK_WALL, ROOF, ROOFED, SOFFIT, STEP, STONE, WHITE, cream, hallKit, stone, white } from './student-kit.js';

// 학생회관. People walk through its two lower floors, so every wall, stair, bench and counter
// in there stays where it is and only gets the colours of the photographs. Nobody reaches
// what lies higher: the galleries that step back one above the other, the walls of glass
// behind them, the tall end, the stair around the pink wall and the wing stand where
// student-hall.js puts them. What lies before the house is drawn in house-student-front.js.
// Places are metres in the frame of the building, heights campus units above its floor.

const COLOR = Object.freeze({
  concrete: STONE, warm: CREAM, wall: CREAM, oldWall: CREAM, culture: CREAM, service: CREAM, dark: DARK, terrace: ROOFED, floor: '#d2c4a6', shop: '#c2b58f',
  metal: '#eef0ec', table: '#8a6a4c', yellow: '#f0c95c', glass: '#4b827e', plazaStair: STEP
});
/** Inside only a little light of the sky comes in: the same things in brighter and warmer tones. */
const WITHIN = Object.freeze({ dark: '#b39a7c', metal: '#f0e2c8', shop: '#cda67c', floor: '#eadfc8' });
/** Parts of today's upper floors, of today's wing and of today's skin of the front, all drawn anew. */
const ANEW = /^SC[3-6]_|^Terrace[3-5]Lip|^ShadowLine|^HorizontalBand|^Rail_[34]F|^Pilotis(Shadow|Column)|^PondLeftWing|^RoofService|^CandidateRedCore|^(QA|Wayfinding_|CoreGuide)/;
/** Its walls are seen from outside too. */
const OUTER = new Set(['CandidateCoreB', 'CoreBMass', 'SC1RightWall', 'SC1BackWall', 'SC1LeftRearWall']);
const FOOT = -.6, UNDER = Object.freeze({ ...SOFFIT, open: 1 });

/** The pieces of the game that people walk between, up to the ceiling under the third floor. `front` picks those before the rooms instead. */
export function studentRooms(s, { ringOf }, front = false) {
  const ceiling = TIER.third[0];
  for (const p of STUDENT_CONNECTED.prisms) {
    const name = p.sourceName, low = p.minY / 2, inside = p.section.startsWith('interior'), sunk = p.minY < .06, core = name === 'CandidateCoreB' || name === 'RoundedCoreTower' && !sunk;
    if (ANEW.test(name) || OLD_FRONT.test(name) !== front || low >= ceiling - .3 || name === 'RoundedCoreTower' && p.minY > 6) continue;
    const high = core ? ceiling : Math.min(ceiling, p.maxY / 2);
    let color = COLOR[p.material] ?? CREAM, lid = high === ceiling ? false : null;
    if (name === 'SC2_TERRACE') { color = STONE; lid = { color: COLOR.terrace }; }
    if (name.startsWith('ExtStep')) color = STEP;
    if (name.startsWith('StairCheek')) { color = STONE; lid = white; }
    if (name.startsWith('TerraceRail')) { color = CREAM; lid = white; }
    if (inside || p.maxY < .1) color = WITHIN[p.maxY < .1 ? 'floor' : p.material] ?? (color === CREAM && !OUTER.has(name) ? INSIDE : color);
    s.body(ringOf(p.polygon.map(({ x, z }) => [x, z])), low, high, { color, style: p.material === 'glass' ? 'pane' : 'plain', lid, under: !sunk && p.maxY - p.minY > .15 && UNDER });
  }
}

/** Three rows of one strip of a front: plain up to `y0`, the look up to `y1`, plain above. */
const between = (y0, y1, top) => look => [[y0, {}], [y1, { floors: 1, ...look }], [top, {}]];
/** Walls under a deck see less of the sky. */
const SHADE = Object.freeze({ color: CREAM, open: .76 });
// The glass of the photographs: a green ribbon with low lights that open, single windows of the same kind, grids of white bars with green or
// lilac panes, windows that are papered white from inside, dark doors.
const ribbon = { style: 'stu_band', bay: 4.2 }, one = { style: 'tech_strip', bays: 1 }, grid = { style: 'stu_ribbon', bay: 1.3 }, lilac = { style: 'stu_lilac', bay: 3.3 }, paper = { color: WHITE, style: 'slabs', bay: .52 }, door = { style: 'stu_lobby', bay: .55, least: .3 }, leaf = { style: 'stu_slit', bay: .4, least: .3 };
/** A pier stands a little before the glass. */
const pier = to => [to, {}, .12];

export function studentCenter(s) {
  const kit = hallKit(s);
  studentRooms(s, kit); galleries(s, kit); crown(s, kit); tallEnd(s, kit); spiral(s, kit); rear(s, kit); wing(s, kit);
}

/** The decks that step back one above the other, the walls of glass behind them, and what closes the floor of the terrace. */
function galleries(s, { ringOf, linesOf, line, box, deck }) {
  const { terrace, third, fourth, fifth, top } = TIER, front = [0, 5, 6, 7, 8, 9];
  deck(THIRD, third, { rails: front, bands: BANDS.third }); deck(FOURTH, fourth, { rails: front, bands: BANDS.fourth }); deck(FIFTH, fifth, { rails: [1, 2], color: PAINTED }); deck(BEHIND, BEHIND.heights, { color: ROOFED });
  // A green sign without a name hangs on the lowest parapet, around the bend towards the tall end.
  const edges = wallsOf(ringOf(THIRD.ring)), sign = { color: '#2dab84', lid: { color: '#cfe9dc' }, under: true };
  for (const [i, u0, u1] of [[8, 3.3, 0], [9, 0, 2.9]]) { const wall = edges.find(({ index }) => index === i); s.box(wall, [u0, u1 || wall.length], [0, .12], [4.6, 5.1], sign); }
  s.shades([ringOf(THIRD.ring)], third[1]); s.shades([ringOf(FOURTH.ring)], fourth[1]);
  const fronts = (walls, low, high, looks) => linesOf(walls).forEach((wall, i) => s.front(wall, [high, high, low], SHADE, looks[i]));
  const third_ = between(4.9, 6.3, fourth[0]), fourth_ = between(6.9, 8.05, fifth[0]);
  fronts(WALLS.third, third[1], fourth[0], [
    [[.4], [4.7, third_(door)], [0]], [[.3], [0, third_(grid)]],
    [[2.23, third_(grid)], pier(2.65), [7.53, third_(grid)], pier(7.94), [10.4, third_(grid)], [11.4, third_(door)], [12.4, third_(grid)], [0]],
    [[.13], pier(.6), [3.85, third_(grid)], pier(4.36), [7.64, third_(grid)], pier(8.12), [9.5, third_(grid)], [0]]
  ]);
  fronts(WALLS.fourth, fourth[1], fifth[0], [
    [[1.3, fourth_(door)], [3.5], [0, fourth_(lilac)]], [[8.4, fourth_(lilac)], [8.78], [10.35, fourth_(paper)], [11.3, fourth_(door)], [12.7, fourth_(paper)], [0]],
    [[.25], [3.5, fourth_(grid)], pier(3.9), [7.24, fourth_(grid)], pier(7.66), [11, fourth_(grid)], pier(11.3), [13.4, fourth_(grid)], [0]]
  ]);
  // The fifth lies back under the edge of the top floor; it begins above the roof of the wing, where a fence of pale glass keeps people off.
  const wall = [[33.7, 6], [15.5, 5.4], [5.2, -5.5], [-10.9, -5.1], [-12.5, -5.6]], high = between(9.05, 10.3, top[0]), [first, ...others] = linesOf(wall);
  s.front(first, [top[0], top[0], TIER.wing[1]], SHADE, [[-.9], [0, high(grid)]]);
  const looks = [[[.36, high(leaf)], [1.2, high(door)], [0, high(grid)]], [[.45], [1.15, between(9.5, 10.35, top[0])(leaf)], [1.35], [2.2, high({ ...leaf, color: WHITE })], [2.4], [0, between(9.5, 10.35, top[0])(ribbon)]], [[0]]];
  others.forEach((w, i) => s.front(w, [top[0], top[0], fifth[1]], SHADE, looks[i]));
  ringOf(TOP.slice(0, 5)).forEach((p, i, edge) => { if (!i) return; const [a, b] = ringOf(wall.slice(i - 1, i + 1)); s.level([[edge[i - 1], p, b, a]], top[0], { up: false, ...SOFFIT }); });
  s.level([ringOf([[-12.5, -5.6], [-38.4, -5.6], [-38.4, -8.6], [-11, -7.6]])], fifth[0], { up: false, ...SOFFIT });
  s.level([ringOf([[15.2, 6.2], [4.9, -4.7], [-10.8, -4.3], [-12.5, -5.6], [-10.9, -5.1], [5.2, -5.5], [15.5, 5.4]])], fifth[1], { color: PAINTED });
  for (const fence of [line([17.1, 14.8], [15.2, 6.2]), line([15.2, 6.2], [17.1, 14.8])]) s.wall(fence, TIER.wing[1], 10, { color: '#cfe3d6', style: 'stu_white', bay: 1.1 });
  // The floor of the cafeteria: its windows beside the doors, a planter, the parapet above the passage.
  s.wall(line([22.3, .84], [10.9, .84]), 2.68, 4.2, { ...cream, style: 'stu_strip', bay: 1.5 }); s.wall(line([-7.9, .84], [-14.4, .84]), 2.68, 4.2, { ...cream, style: 'stu_strip', bay: 1.5 });
  box(.9, 30.7, -.1, 2.3, terrace[1], 2.66, { ...stone, lid: white });
  for (const sides of TERRACE_ENDS) box(...sides, terrace[0], terrace[2], { ...cream, lid: white, under: SOFFIT });
  // Benches of orange wood along the rails, read from straight above.
  for (const [x, z, turn, y] of [[-4.5, 18.6, 0, third[1]], [-8, 16.6, .9, third[1]], [.7, 17.1, .72, fourth[1]]]) { const c = Math.cos(turn), n = Math.sin(turn); s.box(line([x + c, z + n], [x - c, z - n]), [0, 1], [-.12, .12], [y + .16, y + .24], { color: '#c9764a' }); }
}

/** The top floor with its long ribbon, single windows towards the stair, and the roof over it all. */
function crown(s, { ringOf, F, U, V, box }) {
  const [bottom, roof, edge] = TIER.top, third = TIER.third[1], back = TIER.fifth[0], ring = ringOf(TOP), row = between(11.3, 12.3, edge), two = [[9.55, {}], [10.45, { ...ribbon, floors: 1 }], [11.3, {}], [12.3, { ...ribbon, floors: 1 }], [edge, {}]];
  const wide = { ...one, bays: 2 }, panels = { color: WHITE, style: 'slabs', bays: 2, floors: 1 }, rear = look => [[8.9, {}], [9.9, look], [11, {}], [12, look], [edge, {}]];
  const looks = {
    0: [bottom, [[.1], [1.6, row(one)], [4.7], [7.3, row(wide)], [0]]], 1: [bottom, [[.3], [1.65, row(one)], [2.75], [4.1, row(one)], [5.15], [6.5, row(one)], [0]]], 2: [bottom, [[.25], [0, row(ribbon)]]], 3: [bottom, [[0, row({ ...one, color: '#efe2c6' })]]], 4: [back, [[.05], [12.7, two], [0]]],
    6: [third, [[.1], [2.9, between(11.2, 12, edge)(ribbon)], [0]]], 7: [third, [[0]]], 8: [third, [[0]]], 9: [third, [[.2], [11.8, rear({ ...ribbon, floors: 1 })], [-.1, rear(panels)], [0]]], 10: [third, [[0]]], 12: [third, [[0]]]
  };
  for (const wall of wallsOf(ring)) { const look = looks[wall.index]; if (look) s.front(wall, [edge, edge, look[0]], cream, look[1]); }
  // The slanted back is one flat wall with three rows of windows, no two alike.
  const slant = wallsOf(ring).find(({ index }) => index === 11), rows = [
    [5.95, 7.15, 8.2, [[.67, 3.43], [4.49, 5.84], [6.89, 8.24], [9.28, 10.59]]], [9.6, 10.45, 10.8, [[1.19, 2.23], [2.61, 5.78], [6.17, 7.16], [7.58, 10.65], [11.14, 12.1]]], [11.2, 12.2, edge, [[.1, 1.3], [2.36, 3.72], [4.88, 6.25], [7.33, 8.64], [9.84, 11.2]]]
  ];
  let from = third;
  for (const [y0, y1, to, cuts] of rows) {
    s.front(slant, [y1, y1, from], cream, [...cuts.flatMap(([a, b]) => [[a], [b, [[y0, {}], [y1, { style: 'tech_strip', bays: Math.max(1, Math.round((b - a) / 1.3)), floors: 1 }]]]]), [0]]);
    s.wall(slant, y1, to, cream); from = to;
  }
  s.roof([ring], roof, { color: ROOF, cap: WHITE, rim: edge - roof, wide: .24 });
  // Rows of coolers with their pipes along the south-western half of the roof.
  for (const [x0, x1, z0, z1] of [[-23.3, -5, -7.8, -6], [-28.4, -19.4, -10.5, -8.7], [-10.7, -6, -10.3, -8.5]]) s.coolers(F, [U(x1), U(x0)], [V(z0), V(z1)], roof, { step: 1.02 });
  box(-18.8, -10.8, -9.8, -9.2, roof, roof + .12, { color: '#b98d6c', lid: { color: '#c79a76' } }); box(-27, -19, -7.8, -7.3, roof, roof + .12, { color: '#b98d6c', lid: { color: '#c79a76' } });
}

/** The tall end: half round towards the pond with a slit and three bays, a pale board and a column of windows on the side of the road, a white roof that climbs to its back. */
function tallEnd(s, { ringOf, line, bent, longOf }) {
  const { low, high, slope: [z0, z1], back, west, east, center: [cx, cz], radius } = END, at = (degrees, by = 0) => { const a = degrees * Math.PI / 180; return [cx + Math.cos(a) * (radius + by), cz + Math.sin(a) * (radius + by)]; };
  const steps = Array.from({ length: 11 }, (_, k) => k * 18), bend = ringOf(steps.map(a => at(a))), proud = ringOf(steps.map(a => at(a, .25))), round = longOf(bend), out = longOf(proud), u = a => round * a / 180;
  const slit = { ...cream, style: 'stu_slit', bays: 1 }, bay = { color: '#c6d0cc', style: 'stu_slit', bays: 5 }, SIDES = [75, 135], SLOT = [88, 101];
  bent(bend, [0, u(SIDES[0])], FOOT, low, cream); bent(bend, [u(SIDES[1]), round], FOOT, low, cream);
  let from = FOOT;
  for (const [to, kind] of [[2.6], [4.4, 'bay'], [5.25, 'slit'], [6.3, 'bay'], [7.3, 'slit'], [8.5, 'bay'], [11.6, 'slit'], [low]]) {
    if (kind === 'bay') {
      bent(proud, SIDES.map(a => out * a / 180), from, to, bay);
      const rim = [75, 90, 108, 126, 135].map(a => [at(a), at(a, .25)]);
      for (const [y, up] of [[from, false], [to, true]]) rim.slice(1).forEach(([p, q], i) => s.level([ringOf([rim[i][0], rim[i][1], q, p])], y, { up, color: up ? WHITE : CREAM, open: up ? 1 : .6 }));
      s.wall(line(at(75), at(75, .25)), from, to, cream); s.wall(line(at(135, .25), at(135)), from, to, cream);
    } else if (kind === 'slit') { bent(bend, [u(SIDES[0]), u(SLOT[0])], from, to, cream); bent(bend, SLOT.map(u), from, to, { ...slit, floors: Math.max(1, Math.round((to - from) / 1.05)) }); bent(bend, [u(SLOT[1]), u(SIDES[1])], from, to, cream); }
    else bent(bend, SIDES.map(u), from, to, cream);
    from = to;
  }
  const side = line([west, cz], [west, back]), v = z => (cz - z) / 2, group = { color: '#c6d0cc', style: 'stu_slit', bays: 3, floors: 1 }, pale = { color: '#cfdcd2' };
  s.front(side, [low, low, FOOT], cream, [[2.5], [4, [[2.5, {}], [3.9, group], [4.2, pale], [5.6, group], [5.9, pale], [7.3, group], [7.6, pale], [9, group], [9.3, pale], [10.8, group], [11.1, pale], [12.4, group], [low, {}]]], [0]]);
  s.shape(side, [[v(z0), low], [side.length, low], [side.length, high], [v(z1), high]], cream);
  s.shape(side, [[.1, 9.4], [1.5, 9.4], [1.5, 12.5], [.1, 12.5]], { color: '#f3efe2', out: .05 });
  // Above the roofs beside it, before them and behind them.
  const inner = line([east, back], [east, cz]), w = z => (z - back) / 2, rear = line([west, back], [east, back]);
  for (const [a, b, y] of [[back, -10, TIER.third[1]], [-10, -5.6, TIER.top[1]], [-5.6, cz, TIER.terrace[1]]]) s.wall(partOf(inner, w(a), w(b)), y, low, cream);
  s.shape(inner, [[0, low], [w(z0), low], [w(z1), high], [0, high]], cream);
  s.wall(partOf(rear, 0, .25), FOOT, high, cream); s.wall(partOf(rear, .25), TIER.third[1], high, cream);
  s.sheet(side, [[v(z0), low], [v(z1), high]], [(west - east) / 2, 0], { color: ROOF });
  s.roof([ringOf([...endRing(8).slice(0, -2), [west, z0], [east, z0]])], low - .3, { color: ROOF, cap: WHITE, rim: .3, wide: .2, shade: 0 });
  s.roof([ringOf([[west, z1], [west, back], [east, back], [east, z1]])], high - .3, { color: ROOF, cap: WHITE, rim: .3, wide: .2, shade: 0 });
}

/** The pink wall, and the white landings and flights that wind around it. */
function spiral(s, { ringOf, landing, stairway }) {
  const { terrace, third, fourth, fifth } = TIER, { half, inner, high, tips } = PINK, at = (a, t) => { const [p] = ringOf([spiralAt(a, t)]); return p; }, pink = { color: PINK_WALL }, [g0, g1] = GATE, lintel = third[0] - .5;
  const sides = [[g1, tips[0][2], FOOT, tips[0][1]], [inner, g0, 1.4, lintel], [g1, tips[1][2], tips[0][1], lintel], [inner, tips[1][2], lintel, tips[1][1]], [inner, tips[2][2], tips[2][0], tips[2][1]], [inner, tips[3][2], tips[3][0], high]];
  for (const [a, b, y0, y1] of sides) for (const [p, q, t] of [[b, a, half], [a, b, -half]]) s.wall(wallFrom(at(p, t), at(q, t)), y0, y1, pink);
  tips.forEach(([y0, y1, tip], i) => { s.wall(wallFrom(at(tip, -half), at(tip, half)), y0, y1, pink); const next = tips[i + 1]?.[2] ?? inner; s.level([[at(tip, -half), at(tip, half), at(next, half), at(next, -half)]], y1, { color: '#f7ebe4' }); });
  s.wall(wallFrom(at(g1, half), at(g1, -half)), 1.4, lintel, pink); s.wall(wallFrom(at(g0, -half), at(g0, half)), 1.4, lintel, pink); s.level([[at(g1, -half), at(g1, half), at(g0, half), at(g0, -half)]], lintel, { up: false, color: PINK_WALL, open: .7 });
  const tiers = [third, fourth, fifth], below = [terrace, third, fourth];
  LANDINGS.forEach((place, i) => {
    const { under, floor, top, up, down } = place, mine = [under, floor, top];
    landing(place); stairway(1, up, mine, tiers[i], 11); stairway(-1, down, mine, below[i], i ? 12 : 18, i ? null : FOOT);
  });
  // The lowest flight stands on a pink body that ends under the lowest landing.
  const [{ down: [end], under }] = LANDINGS; s.wall(wallFrom(at(end, -3.1), at(end, -half)), FOOT, under, pink);
}

/** The closed blocks beside the tall end and behind the rooms, and the stair tower with a slit all the way up its round end. */
function rear(s, { ringOf, line, linesOf, box, bent, longOf, F, U, V }) {
  const { terrace, third } = TIER, walls = linesOf(BACK), ceiling = third[0], strip = { style: 'stu_strip', bay: 1.5, floors: 1 }, small = { style: 'stu_small', bay: 1.9, floors: 1 }, group = { style: 'tech_strip', bays: 1, floors: 1 };
  const upper = [[2.5, {}], [3.8, strip], [ceiling, {}]], both = [[.55, {}], [1.6, small], [2.5, {}], [3.8, strip], [ceiling, {}]];
  // At the head of the stair beside the tall end the way into the house lies in the dark: drawn as glass doors.
  s.rows(line([-29.6, -3.9], [-35.35, -3.9]), 1.4, [[terrace[1], { color: '#6f695d' }], [3.9, { color: '#59574f', style: 'stu_lobby', bay: 1.15, floors: 1 }], [ceiling, SHADE]]); s.wall(line([-35.35, -3.9], [-38.4, -3.9]), FOOT, ceiling, cream);
  s.front(walls[1], [ceiling, ceiling, FOOT], cream, [[0]]);
  s.front(walls[2], [ceiling, ceiling, FOOT], cream, [[3.5], [4.1, [[.55, {}], [1.6, group], [ceiling, {}]]], [4.5], [5.7, [[.3, {}], [1.75, { ...group, bays: 2 }], [2.5, {}], [3.8, group], [ceiling, {}]]], [0]]);
  s.front(walls[3], [ceiling, ceiling, FOOT], cream, [[0]]);
  // Where people walk out of the rooms the floor above stands on pillars.
  const open = 1.75; s.front(walls[4], [ceiling, ceiling, open], cream, [[.4], [-.4, upper], [0]]); s.wall(partOf(walls[5], 0, 2.3), open, ceiling, cream); s.wall(partOf(walls[5], 2.3), FOOT, ceiling, cream);
  s.front(walls[6], [ceiling, ceiling, FOOT], cream, [[.8], [6.6, both], [7.6], [13.4, both], [17.8], [20.6, both], [0]]);
  s.wall(walls[7], FOOT, ceiling, cream); s.wall(walls[8], open, ceiling, cream); s.front(walls[9], [ceiling, ceiling, open], cream, [[.3], [-.3, upper], [0]]);
  s.level([ringOf([[-29.6, -15], [-29.6, -20.6], [-19.9, -20.6], [-19.9, -29], [22.9, -29], [22.9, -26.8], [25.3, -26.8], [25.3, -15]])], open - .01, { up: false, ...SOFFIT });
  for (const [x, z] of DOOR_PILLARS) box(x - .28, x + .28, z - .28, z + .28, 0, open, { ...stone, lid: false });
  s.wall(line([26.75, 2.6], [26.75, -20.6]), .6, 1.5, { ...cream, ...small });
  // Coolers at the foot of the closed block, a small annexe beside them.
  s.coolers(F, [U(-33.2), U(-37.4)], [V(-20), V(-18.9)], 0, { step: 1.02 });
  [ANNEXE.tall, ANNEXE.low].forEach((places, k) => { const y = ANNEXE.heights[k]; for (const wall of wallsOf(ringOf(places))) if (wall.index) s.wall(wall, FOOT, y, cream); s.roof([ringOf(places)], y - .25, { color: ROOF, cap: WHITE, rim: .25, wide: .16, shade: .4 }); });
  const shaft = [...SHAFT.body, ...shaftEnd().reverse()], half = ringOf(shaftEnd().reverse()), turn = longOf(half), foot = ringOf(shaftEnd(30, 150, 6).reverse()), slit = { ...cream, style: 'stu_slit', bays: 1 };
  for (const wall of wallsOf(ringOf(shaft))) if (wall.index < 5 || wall.index === shaft.length - 1) s.wall(wall, third[1], SHAFT.high, cream);
  const slot = [turn / 2 - .24, turn / 2 + .24], lower = longOf(foot), gap = [lower / 2 - .24, lower / 2 + .24];
  bent(half, [0, slot[0]], third[1], SHAFT.high, cream); bent(half, [slot[1], turn], third[1], SHAFT.high, cream); bent(half, slot, third[1], 13, { ...slit, floors: 8 }); bent(half, slot, 13, SHAFT.high, cream);
  bent(foot, [0, gap[0]], FOOT, third[1], cream); bent(foot, [gap[1], lower], FOOT, third[1], cream); bent(foot, gap, FOOT, 1.2, cream); bent(foot, gap, 1.2, third[1], { ...slit, floors: 3 });
  s.roof([ringOf(shaft)], SHAFT.roof, { color: ROOF, cap: WHITE, rim: SHAFT.high - SHAFT.roof, shade: .5 });
}

/** The wing: one storey with a ribbon of green glass, over a closed block beside the stair, the passage, and glazed rooms behind an open gallery and a covered floor (house-student-yard.js). */
function wing(s, { ringOf, line, box, F, U, V }) {
  const [low, roof, edge] = TIER.wing, { terrace, third } = TIER, ring = ringOf(WING), glazed = [[7.05, {}], [8.05, { ...ribbon, floors: 1 }], [edge, {}]], single = { ...one, floors: 1 };
  const louvres = [[4.5, {}], [4.8, white], [5.9, {}], [6.2, white], [edge, {}]], pair = [[2.6, {}], [3.3, single], [5.3, {}], [6, single], [edge, {}]];
  const looks = { 1: [[.15], [2.9, glazed], [0]], 3: [[.05], [5.6, glazed], [0]], 4: [[.05], [8.95, glazed], [0]], 8: [[.2], [1.2, pair], [0]], 10: [[.2], [1.4, louvres], [2.4], [3.6, louvres], [6.9], [7.9, pair], [0]] };
  for (const wall of wallsOf(ring)) {
    const i = wall.index;
    if (i === 2) {
      // Before the shop its wall reaches lower, with five small windows, on three round columns.
      const small = [[6.1, {}], [6.6, { style: 'pane' }], [6.85, {}]]; s.front(wall, [6.85, 6.85, LINTEL], cream, [...[[.9, 1.7], [2.7, 3.35], [4.15, 5.05], [5.85, 6.6], [7.5, 8.15]].flatMap(([a, b]) => [[a], [b, small]]), [0]]);
      s.front(wall, [edge, edge, 6.85], cream, [[.05], [8.55, glazed], [0]]);
      s.wall(wallFrom(wall.at(wall.length, -.3), wall.at(0, -.3)), LINTEL, low, { color: CREAM, open: .7 }); s.level([[wall.at(0), wall.at(wall.length), wall.at(wall.length, -.3), wall.at(0, -.3)]], LINTEL, { up: false, ...SOFFIT });
    } else if (i !== 13) s.front(wall, [edge, edge, i > 5 && i < 11 ? FOOT : low], cream, looks[i] ?? [[0]]);       // its north-eastern end and its back stand on the ground
  }
  s.roof([ring], roof, { color: ROOF, cap: WHITE, rim: edge - roof, wide: .24 });
  s.level([ring], low, { up: false, ...SOFFIT });
  for (const [x, z] of COLUMNS) s.post(F, U(x), V(z), [FOOT, LINTEL], .24, { ...stone, sides: 10, lid: false });
  // The block beside the stair is blank with upright joints; its shop lies back between the columns, dark red.
  for (const wall of wallsOf(ringOf(MIDDLE))) {
    const i = wall.index, shop = [[.95, stone], [3.1, { color: '#7d4438', style: 'shop', bays: 3, floors: 1 }], [low, { color: '#6d5a4d' }]];
    if (i === 6) s.wall(wall, terrace[0], third[0], { color: INSIDE, style: 'slabs', bay: 1.6, tall: 1.2 }); else if (i === 4) s.front(wall, [low, low, FOOT], SHADE, [[0, shop]]); else s.wall(wall, FOOT, low, i === 1 ? { ...cream, style: 'slabs', bay: 1.1, floors: 1 } : cream);
  }
  for (const wall of wallsOf(ringOf(EAST))) {
    const i = wall.index, upper = [5.3, { color: '#6d675b', style: 'stu_lobby', bay: 1.8, floors: 1 }], facade = [...i === 7 ? [[PORCH.floor, {}]] : [[1, {}], [2.45, { style: 'stu_lobby', bay: 1.8, floors: 1 }], [2.85, {}]], upper, [low, {}]];
    if (i < 2 || i > 5) s.front(wall, [low, low, FOOT], i > 6 ? SHADE : cream, i === 7 || i === 8 ? [[.35], [-.35, facade], [0]] : [[0]]);
  }
  for (const [x, z] of PILLARS) box(x - .28, x + .28, z - .31, z + .31, FOOT, low, { ...stone, lid: false });
  // Its roof: a greenhouse with its pipes, a double row of coolers, vents. A pale glass roof leans against its back above the passage.
  const house = line([50.6, 19.7], [50.6, 7.3]), cooler = line([50.1, 36.6], [50.1, 22.8]);
  s.box(house, [-.05, house.length + .05], [-.95, .95], [roof, roof + .35], { color: '#cfc6b0' });
  s.gable(house, [0, house.length], [-.9, .9], roof + .35, .8, { color: '#c9cdb0', end: '#c9cfae', over: 0, style: 'stu_house' });
  box(47.6, 48.2, 4.2, 20.9, roof, roof + .14, { color: '#b9754c' }); box(42.3, 47.6, 4.2, 4.8, roof, roof + .14, { color: '#b9754c' });
  s.coolers(cooler, [0, cooler.length], [-1.15, 1.15], roof, { step: 1.02 });
  for (const [x, z] of [[24, 20.7], [38.4, 18.2], [42.8, 25.7], [46, 23.3], [55.6, 26.2], [59.4, 25.5], [58.8, 18.7], [56.1, 11.3], [58.9, 5.1], [45.9, .4]]) box(x - .4, x + .4, z - .4, z + .4, roof, roof + .5, { color: '#d5d8d6' });
  const [a, b, c, d] = ringOf([[33.9, 7.3], [41.5, 7.9], [41.5, 4.9], [33.9, 4.9]]), up = wallFrom(d, c), tilt = [up.out.x * .55, .83, up.out.z * .55];
  s.face([[d.x, third[2], d.z], [c.x, third[2], c.z], [b.x, 6.5, b.z], [a.x, 6.5, a.z]], tilt, { color: '#c3d1c3', style: 'seam', cells: [[0, 0], [5, 0], [5, 2], [0, 2]], size: [.76, .9], many: [5, 2] });
}
