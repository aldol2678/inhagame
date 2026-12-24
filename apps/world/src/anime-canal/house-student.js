import { STUDENT_CONNECTED } from '../student-center-connected-data.js';
import { studentConnectedFrame } from '../student-center-frame.js';
import { block, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { RIM } from './house-kit.js';

// 학생회관. People walk through its two lower floors, so every wall, stair, bench
// and counter down there stays where it is and only gets the colours of the photographs.
// Nobody reaches what lies higher; the folded bands of windows, the round
// tower, the white roofs and the pink stair are drawn after the photographs.

const CREAM = '#e8dcc6', STONE = '#eee6d6', WHITE = '#f3f1ea', ROOF = '#ebebe7', PINK = '#e8a193', STEP = '#d9d3c6', INSIDE = '#ddd0b8', DARK = '#4a5351';
const COLOR = Object.freeze({
  concrete: STONE, warm: CREAM, wall: CREAM, oldWall: CREAM, culture: CREAM, service: CREAM, dark: DARK, terrace: '#cfc8ba', floor: '#d2c4a6', shop: '#c2b58f',
  metal: '#8b9896', table: '#8a6a4c', yellow: '#f0c95c', glass: '#4b827e', red: PINK, plazaStair: STEP, roofService: ROOF
});
/** Parts of today's upper floors and today's skin of the front, all drawn anew below. */
const ANEW = /^SC[3-6]_|^Terrace[3-5]Lip|^ShadowLine|^Rail_[34]F|^Pilotis(Shadow|Column)|^PondLeftWing|^RoofService|^CandidateRedCore|^RoundedCoreTower|^(QA|Wayfinding_|CoreGuide)/;

/** Everything here is given in metres in the frame of the building: x along its front, z towards the pond. */
export function studentCenter(s) {
  const { toWorld } = studentConnectedFrame(), P = (x, z) => { const [a, , b] = toWorld([x, 0, z]); return { x: a, z: b }; }, ringOf = list => list.map(([x, z]) => P(x, z));
  const F = wallFrom(P(0, 0), P(-2, 0)), U = x => -x / 2, V = z => z / 2;                         // the front seen from the pond: +x lies on the left
  const box = (x0, x1, z0, z1, y0, y1, look) => s.box(F, [U(x1), U(x0)], [V(z0), V(z1)], [y0 / 2, y1 / 2], look);
  const line = (a, b) => wallFrom(P(...a), P(...b));
  const cream = { color: CREAM }, stone = { color: STONE };

  // --- the two floors people walk through
  for (const p of STUDENT_CONNECTED.prisms) {
    if (ANEW.test(p.sourceName)) continue;
    const ring = p.polygon, y0 = p.minY / 2, y1 = p.maxY / 2, inside = p.section.startsWith('interior'), sunk = p.minY < .06;
    let color = COLOR[p.material] ?? CREAM, lid = null;
    if (p.sourceName === 'HorizontalBand') { color = STONE; lid = { color: WHITE }; }           // a long planter on the terrace
    if (p.sourceName === 'SC2_TERRACE') { color = STONE; lid = { color: COLOR.terrace }; }
    if (p.sourceName.startsWith('ExtStep')) color = STEP;
    if (p.sourceName.startsWith('StairCheek')) { color = STONE; lid = { color: WHITE }; }
    if (p.sourceName.startsWith('TerraceRail')) lid = { color: WHITE };
    if (inside && color === CREAM) color = INSIDE;
    if (p.sourceName === 'CandidateCoreB' || p.sourceName === 'CoreBMass') color = CREAM;
    s.body(ring.map(({ x, z }) => P(x, z)), y0, y1, { color, style: p.material === 'glass' ? 'pane' : 'plain', lid, under: !sunk && p.maxY - p.minY > .15 });
  }

  // The front below the terrace: glass between cream columns, set back under a white edge.
  const lobby = { ...stone, style: 'stu_lobby', floors: 1 };
  for (const [x0, x1, bays] of [[-28, -18, 4], [-9, 9, 7], [14, 28, 5]]) box(x0, x1, 11.1, 11.4, .25, 3.45, { color: '#3f6f6c', style: 'pane', walls: ({ index }) => index === 3 ? {} : { ...lobby, bays: index === 1 ? bays : 1 } });
  for (const x of [-28, -23, -18, -8, -3, 3, 8, 15, 21, 27]) box(x - .4, x + .4, 10.3, 11.1, 0, 3.6, { ...stone, lid: false });
  for (const [x0, x1] of [[-31, -6.04], [6.04, 31]]) {
    box(x0, x1, 12.97, 13.12, 3.48, 4.045, { ...stone, under: true });
    box(x0, x1, 12.97, 13.16, 4.035, 4.08, { color: WHITE });
  }
  // Windows of the second floor above the planter, and on the back.
  const strip = { ...cream, style: 'stu_strip', bay: 1.5 }, soft = { ...cream, style: 'stu_soft', bay: 1.5 };
  s.wall(line([-7.9, .84], [-19.4, .84]), 5.35 / 2, 8.4 / 2, { ...strip, floors: 1 });
  s.wall(line([22.3, .84], [10.9, .84]), 5.35 / 2, 8.4 / 2, { ...strip, floors: 1 });
  s.wall(line([-19.4, -28.84], [2.6, -28.84]), 4.6 / 2, 8.7 / 2, { ...strip, floors: 1 });
  s.wall(line([9.6, -28.84], [22.4, -28.84]), 4.6 / 2, 8.7 / 2, { ...cream, style: 'stu_small', bays: 5, floors: 1 });
  for (const [a, b] of [[[-9.9, -26.03], [-17.6, -26.03]], [[13.6, -26.03], [.4, -26.03]], [[28.83, -4], [28.83, -21]]]) {
    const w = line(a, b), wall = w.out.x * (P(0, -10).x - w.at(0).x) + w.out.z * (P(0, -10).z - w.at(0).z) > 0 ? line(b, a) : w;
    s.wall(wall, .35, 1.75, { ...cream, style: 'stu_small', bay: 2.2, floors: 1 });
  }

  s.shades([ringOf([[31, 13], [31, .5], [-31, .5], [-31, 13]])], 2);

  // --- the three floors above: a front with gentle folds, every floor a little further back
  const FRONT = [[25, -1.2], [15, 1.5], [-6, 2.2], [-18, .7], [-25.4, -1.6]], LEVEL = [8.75, 12.85, 16.95, 21.05];
  const BACK = [[-25.4, -26.7], [-19.7, -26.7], [-19.7, -29], [22.7, -29], [22.7, -26.7], [25, -26.7]];
  const back = [0, 1.25, 2.3];
  back.forEach((by, k) => {
    const [y0, y1] = [LEVEL[k] / 2, LEVEL[k + 1] / 2], last = k === 2, high = last ? y1 + RIM : y1, front = FRONT.map(([x, z]) => [x, z - by]), ring = ringOf([...front, ...BACK]);
    for (const wall of wallsOf(ring)) {
      const i = wall.index, long = wall.length;
      if (i < 4) {                                                                                 // the front
        const look = k === 1 ? soft : strip;
        if (last && i < 2) s.front(wall, [y1, high, y0], cream, i ? [[long * .55, { style: 'stu_small', bays: 3, floors: 1 }], [0, { style: 'stu_strip', bay: 1.5, floors: 1 }]] : [[0, { style: 'stu_small', bays: 2, floors: 1 }]]);
        else s.rows(wall, y0, last ? [[y1, { ...look, floors: 1 }], [high, cream]] : [[y1, { ...look, floors: 1 }]]);
      } else {
        const windows = i === 4 ? [[.6], [long - 4.6, { style: 'stu_strip', bay: 1.5, floors: 1 }], [0]]
          : i === 7 ? [[.4], [10.9, { style: 'stu_strip', bay: 1.5, floors: 1 }], [14.2], [-.4, { style: 'stu_small', bays: k === 1 ? 3 : 4, floors: 1 }], [0]] : [[0]];
        s.front(wall, [y1, high, y0], cream, windows);
      }
    }
    if (last) s.roof([ring], y1, { color: ROOF, cap: WHITE, rim: RIM });
    else {                                                                                         // the floor of the balcony before the next floor, with a thin rail
      const next = FRONT.map(([x, z]) => [x, z - back[k + 1]]);
      s.level([ringOf([...front, ...[...next].reverse()])], y1, { color: '#dedbd2' });
      for (let i = 1; i < front.length; i++) {
        const wall = line(front[i - 1], front[i]);
        s.wall(partOf(wall, 0, wall.length, -.04), y1, y1 + .16, { color: WHITE });
        s.wall(wallFrom(wall.at(wall.length, -.1), wall.at(0, -.1)), y1, y1 + .16, { color: WHITE });
        s.box(wall, [0, wall.length], [-.1, -.04], [y1 + .16, y1 + .2], { color: WHITE });
        s.box(wall, [0, wall.length], [-.09, -.05], [y1 + .42, y1 + .47], { color: '#b7c9c4', under: true });
      }
    }
    if (!k) s.level([ring], y0, { up: false, color: '#cbbfa8', open: .5 });
  });
  const top = LEVEL[3] / 2, roofBox = (x0, x1, z0, z1, high, look) => box(x0, x1, z0, z1, LEVEL[3], LEVEL[3] + high, look);
  // Two rows of coolers, a pergola near the tower and the stair tower at the back.
  s.coolers(F, [U(4), U(-22)], [V(-7), V(-3.2)], top, { step: 1.15 });
  roofBox(8, 14, -24, -18, 2.6, { ...cream, lid: { color: ROOF } });
  roofBox(16.5, 19, -12, -9.5, 1.3, { color: '#d5d8d6' });
  const stair = ringOf([[3.4, -29.4], [8.8, -29.4], [8.8, -19], [3.4, -19]]), high = 23.5 / 2;
  for (const wall of wallsOf(stair)) {
    if (wall.index) s.wall(wall, top, high + RIM, cream);
    else s.front(wall, [high - .5, high + RIM, 2.3], cream, [[1], [-1, { style: 'stu_slit', bays: 1, floors: 5 }], [0]]);
  }
  for (const x of [3.4, 8.8]) s.wall(x < 5 ? line([x, -29], [x, -29.4]) : line([x, -29.4], [x, -29]), 2.3, high + RIM, cream);
  s.roof([stair], high, { color: ROOF, cap: WHITE, rim: RIM, shade: .5 });

  // --- the round tower at the corner of the square, with one tall strip of windows, and the shaft behind it
  const u = U(-30), v = V(-10), tall = 24.2 / 2, turn = a => a * Math.PI / 180;
  for (const p of STUDENT_CONNECTED.prisms.filter(({ sourceName, minY }) => sourceName === 'RoundedCoreTower' && minY < 7)) s.body(p.polygon.map(({ x, z }) => P(x, z)), p.minY / 2, Math.min(p.maxY, 7) / 2, { ...cream, lid: false });
  s.post(F, u, v, [3.5, tall + RIM], 2.3, { color: CREAM, sides: 20, lid: false });
  s.post(F, u, v, [.5, tall - .7], 2.335, { color: CREAM, sides: 3, from: turn(8), to: turn(34), lid: false, style: 'stu_tower', bays: 1, floors: 6 });
  s.roof([Array.from({ length: 20 }, (_, k) => { const a = -k * Math.PI / 10; return F.at(u + Math.sin(a) * 2.3, v + Math.cos(a) * 2.3); })], tall, { color: ROOF, cap: WHITE, rim: RIM, wide: .22, shade: .5 });
  const shaft = ringOf([[-25.4, -11], [-29.4, -11], [-29.4, -20.4], [-25.4, -20.4]]);
  for (const wall of wallsOf(shaft)) if (wall.index) s.front(wall, [LEVEL[3] / 2, top + RIM, 8.6 / 2], cream, wall.index === 1 ? [[1.4], [-.7, { style: 'stu_strip', bay: 1.5, floors: 3 }], [0]] : [[0]]);
  s.roof([shaft], top, { color: ROOF, cap: WHITE, rim: RIM, shade: .5 });
  s.level([shaft], 8.6 / 2, { up: false, color: '#cbbfa8', open: .5 });

  // --- the pink stair between the two wings: a slanted slab, with white landings that wind around it
  const slab = (x, facing) => {
    const p = [P(x, -7.9), P(x, 2.6)], [a, b] = facing > 0 ? p : [p[1], p[0]], side = wallFrom(b, a), points = facing > 0 ? [[0, 8.3], [5.25, 8.3], [5.25, 17.2], [0, 15.2]] : [[0, 8.3], [5.25, 8.3], [5.25, 15.2], [0, 17.2]];
    s.shape(side, points.map(([q, y]) => [q, y / 2]), { color: PINK });
  };
  slab(28.4, 1); slab(27.2, -1);
  box(27.2, 28.4, -7.9, -3.7, 3.5, 8.3, { color: PINK, lid: false });
  s.wall(line([28.4, 2.6], [27.2, 2.6]), 8.3 / 2, 15.2 / 2, { color: PINK });
  s.wall(line([27.2, -7.9], [28.4, -7.9]), 8.3 / 2, 17.2 / 2, { color: PINK });
  s.level([ringOf([[27.2, -3.7], [28.4, -3.7], [28.4, 2.6], [27.2, 2.6]])], 8.3 / 2, { up: false, color: PINK, open: .5 });
  s.face([P(27.2, -7.9), P(28.4, -7.9), P(28.4, 2.6), P(27.2, 2.6)].map(({ x, z }, i) => [x, (i < 2 ? 17.2 : 15.2) / 2, z]), [F.out.x * .18, .98, F.out.z * .18], { color: '#f0b5a8' });
  s.wall(line([29.8, -2.48], [25.1, -2.48]), 3.35 / 2, 14.6 / 2, { color: PINK });
  [[29.05, 4.45], [27.6, 8.4], [27.6, 12.35]].forEach(([cx, y], k) => {
    const curve = (grow, steps = 14) => Array.from({ length: steps + 1 }, (_, i) => { const a = i * Math.PI / steps; return [cx + (4.1 + grow) * Math.cos(a), -2.38 + (6.72 + grow) * Math.sin(a)]; });
    const outer = curve(0), inner = curve(-.35), low = (y - .7) / 2, floor = y / 2, high = (y + (k ? 1.05 : .02)) / 2;
    for (let i = 1; i < outer.length; i++) {
      s.wall(line(outer[i - 1], outer[i]), low, high, { color: WHITE });
      if (k) s.wall(line(inner[i], inner[i - 1]), floor, high, { color: '#e2ddd2' });
    }
    const flat = (points, y2, look) => { const middle = P(cx, -2.38); for (let i = 1; i < points.length; i++) s.face([middle, P(...points[i - 1]), P(...points[i])].map(q => [q.x, y2, q.z]), [0, look.up === false ? -1 : 1, 0], look); };
    flat(outer, low, { up: false, color: '#d8cfbf', open: .6 });
    flat(k ? inner : outer, floor, { color: '#e6e1d6' });
    if (k) for (let i = 1; i < outer.length; i++) s.face([outer[i - 1], outer[i], inner[i], inner[i - 1]].map(q => { const p = P(...q); return [p.x, high, p.z]; }), [0, 1, 0], { color: WHITE });
  });
  for (const [x0, x1, y] of [[31.6, 23.6, 4.45], [23.6, 31.6, 8.4], [31.6, 23.6, 12.35]]) {
    const flight = [[U(x0), (y - .8) / 2], [U(x1), (y + 1.35) / 2]];
    s.plate(F, flight[0][0] < flight[1][0] ? flight : [...flight].reverse(), .16, [V(-4.3), V(-2.1)], { top: { color: '#e6e1d6' }, under: { color: '#d88f82', open: .6 }, rim: { color: PINK } });
  }

  // --- the wing towards the north: two bands of windows above a glazed ground floor behind columns
  const WING = [[28.1, -9.1], [37.6, -1.1], [48.4, -1.9], [65.7, -1.9], [65.7, 33.2], [48.4, 32.6], [37.6, 19.5], [28.1, -6.6]], wing = ringOf(WING), low = 4.65 / 2, split = 9.2 / 2, wingTop = 13.4 / 2, wingHigh = 14.3 / 2;
  for (const wall of wallsOf(wing)) {
    const i = wall.index, neck = i === 0 || i === 6 || i === 7, y0 = neck ? 8.05 / 2 : low, glazed = { style: 'stu_strip', bay: 1.5, floors: 1 };
    const rows = look => neck ? [[split, {}], [wingTop, look]] : [[split, look], [wingTop, look]];
    if (i >= 3 && i <= 6) s.front(wall, [wingTop, wingHigh, y0], cream, i === 3 ? [[3], [9.5, rows({ style: 'stu_small', bays: 3, floors: 1 })], [-.8, rows(glazed)], [0]] : [[.7], [-.7, rows(glazed)], [0]]);
    else s.front(wall, [wingTop, wingHigh, y0], cream, i === 7 ? [[0]] : [[.8], [-.8, rows({ style: 'stu_small', bay: 2.6, floors: 1 })], [0]]);
  }
  s.roof([wing], wingTop, { color: ROOF, cap: WHITE, rim: RIM });
  s.level([ringOf([WING[1], WING[2], WING[3], WING[4], WING[5], WING[6]])], low, { up: false, color: '#d3c8b3', open: .55 });
  s.level([ringOf([WING[0], WING[1], WING[6], WING[7]])], 8.05 / 2, { up: false, color: '#d3c8b3', open: .55 });
  s.wall(line(WING[6], WING[1]), low, 8.05 / 2, cream);
  const ground = ringOf([[38, 1.1], [48.4, .3], [64, .3], [64, 25.4], [48.4, 23.6], [38, 11.5]]);
  for (const wall of wallsOf(ground)) s.front(wall, [low, low], cream, wall.index === 3 || wall.index === 4 ? [[.35], [-.35, [[.3, {}], [1.85, { style: 'stu_lobby', bay: 2, floors: 1 }], [low, {}]]], [0]] : [[.8], [-.8, [[.35, {}], [1.85, { style: 'stu_small', bay: 2.4, floors: 1 }], [low, {}]]], [0]]);
  for (const [x, z] of [[39.6, 18], [45, 24.15], [51, 30.6], [57, 31.05], [63.7, 31.18]]) box(x - .28, x + .28, z - .31, z + .31, 0, 4.65, { ...stone, lid: false });
  // Its roof: a long skylight, two rows of coolers, vents.
  s.gable(wallFrom(P(54.5, 24), P(54.5, 8)), [0, 8], [-1.2, 1.2], wingTop + .3, .75, { color: '#b9c48f', end: '#d8d4c6', over: 0, style: 'skylight' });
  s.box(wallFrom(P(54.5, 24), P(54.5, 8)), [-.1, 8.1], [-1.3, 1.3], [wingTop, wingTop + .3], { color: '#c98a5a' });
  s.coolers(wallFrom(P(46.4, 27), P(46.4, 7)), [0, 10], [-1.4, 1.4], wingTop, { step: 1.15 });
  for (const [x, z] of [[36, 6], [41, 12], [59.5, 6], [60, 19], [40, 2.5]]) box(x - .5, x + .5, z - .5, z + .5, 13.4, 14.5, { color: '#d5d8d6' });
}
