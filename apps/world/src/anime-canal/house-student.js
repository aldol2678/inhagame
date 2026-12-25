import { STUDENT_CONNECTED } from '../student-center-connected-data.js';
import { moved, wallFrom, wallsOf } from './building-shapes.js';
import { ANNEXE, COLUMNS, EAST, END, FOURTH, MIDDLE, MIDDLE_ABOVE, PILLARS, PINK, SHAFT, THIRD, TIER, TOP, WEST, WING, endRing, hallAt, landingEdge, pinkAt, shaftEnd } from './student-hall.js';

// 학생회관. People walk through its two lower floors, so every wall, stair, bench
// and counter down there stays where it is and only gets the colours of the photographs.
// Nobody reaches what lies higher: the decks that step back, the bands of windows, the
// tall end, the pink stair and the wing stand where student-hall.js puts them.

const CREAM = '#ead9c1', STONE = '#eee5d4', WHITE = '#f5f3ec', ROOF = '#ecebe7', DECK = '#dcd7cc', PINK_WALL = '#e8a596', STEP = '#d9d3c6', INSIDE = '#ddd0b8', DARK = '#4a5351', BELOW = '#efe5ee', SHADED = '#e4dfd4';
const COLOR = Object.freeze({
  concrete: STONE, warm: CREAM, wall: CREAM, oldWall: CREAM, culture: CREAM, service: CREAM, dark: DARK, terrace: '#cfc8ba', floor: '#d2c4a6', shop: '#c2b58f',
  metal: '#eef0ec', table: '#8a6a4c', yellow: '#f0c95c', glass: '#4b827e', plazaStair: STEP
});
/** Parts of today's upper floors, of today's wing and of today's skin of the front, all drawn anew below. */
const ANEW = /^SC[3-6]_|^Terrace[3-5]Lip|^ShadowLine|^HorizontalBand|^Rail_[34]F|^Pilotis(Shadow|Column)|^PondLeftWing|^RoofService|^CandidateRedCore|^(QA|Wayfinding_|CoreGuide)/;
const cream = { color: CREAM }, stone = { color: STONE }, white = { color: WHITE };

/** Everything here is given in metres in the frame of the building, x along its front, z towards the pond, and in campus units above its floor. */
export function studentCenter(s) {
  const ringOf = list => list.map(place => hallAt(...place)), line = (a, b) => wallFrom(hallAt(...a), hallAt(...b));
  const F = wallFrom(hallAt(0, 0), hallAt(-2, 0)), U = x => -x / 2, V = z => z / 2;               // the front seen from the pond: +x lies on the left
  const box = (x0, x1, z0, z1, y0, y1, look) => s.box(F, [U(x1), U(x0)], [V(z0), V(z1)], [y0, y1], look);
  const { terrace, third, fourth, top, wing } = TIER, FOOT = -.6;

  // --- the two floors people walk through
  for (const p of STUDENT_CONNECTED.prisms) {
    const name = p.sourceName, inside = p.section.startsWith('interior'), sunk = p.minY < .06;
    if (ANEW.test(name) || name === 'SC2_MainMass' && p.minY > 8 || name === 'RoundedCoreTower' && p.minY > 6) continue;
    let y1 = p.maxY / 2, color = COLOR[p.material] ?? CREAM, lid = null;
    if (name === 'SC2_TERRACE') { color = STONE; lid = { color: COLOR.terrace }; }
    if (name.startsWith('ExtStep')) color = STEP;
    if (name.startsWith('StairCheek')) { color = STONE; lid = white; }
    if (name.startsWith('TerraceRail')) { color = CREAM; lid = white; }
    if (inside && color === CREAM) color = INSIDE;
    if (name === 'CandidateCoreB' || name === 'CoreBMass') color = CREAM;
    if (name === 'CandidateCoreB' || name === 'RoundedCoreTower' && !sunk) { y1 = third[0]; lid = false; }
    s.body(ringOf(p.polygon.map(({ x, z }) => [x, z])), p.minY / 2, y1, { color, style: p.material === 'glass' ? 'pane' : 'plain', lid, under: !sunk && p.maxY - p.minY > .15 });
  }

  // The front below the terrace: glass between cream columns, set back under the broad parapet.
  const lobby = { ...stone, style: 'stu_lobby', floors: 1 };
  for (const [x0, x1, bays] of [[-28, -18, 4], [-9, 9, 7], [14, 28, 5]]) box(x0, x1, 11.1, 11.4, .12, 1.73, { color: '#3f6f6c', style: 'pane', walls: ({ index }) => index === 3 ? {} : { ...lobby, bays: index === 1 ? bays : 1 } });
  for (const x of [-28, -23, -18, -8, -3, 3, 8, 15, 21, 27]) box(x - .4, x + .4, 10.3, 11.1, 0, 1.8, { ...stone, lid: false });
  const parapet = { ...cream, lid: white, under: true };
  for (const [x0, x1] of [[-31.1, -29.6], [-19.8, -7.04], [7.04, 16]]) box(x0, x1, 12.3, 13.1, terrace[0], terrace[2], parapet);
  box(-31.1, -30.75, .9, 12.3, terrace[0], terrace[2], parapet); box(30.75, 31.1, 1, 12.3, terrace[0], terrace[2], parapet);
  // The second floor: windows above a long planter, and windows at the back.
  const strip = { ...cream, style: 'stu_strip', bay: 1.5, floors: 1 }, small = { ...cream, style: 'stu_small', floors: 1 }, ribbon = { style: 'stu_band', bay: 4.6, floors: 1 }, lilac = { style: 'stu_lilac', bay: 3.7, floors: 1 };
  for (const [x0, x1] of [[-30.7, -.9], [.9, 30.7]]) box(x0, x1, -.1, 2.3, terrace[1], 2.66, { ...stone, lid: white });
  s.wall(line([-7.9, .84], [-19.4, .84]), 2.68, 4.2, strip);
  s.wall(line([22.3, .84], [10.9, .84]), 2.68, 4.2, strip);
  s.wall(line([-19.4, -28.84], [2.6, -28.84]), 2.3, 4.35, strip);
  s.wall(line([13.2, -28.84], [22.4, -28.84]), 2.3, 4.35, { ...small, bays: 4 });
  for (const [a, b] of [[[-9.9, -26.03], [-17.6, -26.03]], [[13.6, -26.03], [.4, -26.03]], [[28.83, -4], [28.83, -21]]]) {
    const w = line(a, b), middle = hallAt(0, -10), wall = w.out.x * (middle.x - w.at(0).x) + w.out.z * (middle.z - w.at(0).z) > 0 ? line(b, a) : w;
    s.wall(wall, .35, 1.75, { ...small, bay: 2.2 });
  }
  s.shades([ringOf([[31, 13], [31, .5], [-31, .5], [-31, 13]])], 2);

  /** A stretch [u0, u1] of a wall along a line of points whose corners look rounded. */
  const bent = (points, [u0, u1], y0, y1, { bays = 1, floors = 1, turned = false, ...look }) => {
    const walls = points.slice(1).map((q, i) => wallFrom(points[i], q)), size = [(u1 - u0) / bays, (y1 - y0) / floors];
    const lean = (a, b) => { const x = a.x + b.x, z = a.z + b.z, by = (turned ? -1 : 1) / (Math.hypot(x, z) || 1); return [x * by, 0, z * by]; };
    const normals = points.map((_, i) => lean((walls[i - 1] ?? walls[i]).out, (walls[i] ?? walls[i - 1]).out));
    let run = 0;
    walls.forEach((wall, i) => {
      const a = Math.max(u0, run), b = Math.min(u1, run + wall.length), at = u => { const t = (u - run) / wall.length, p = wall.at(u - run); return { p, n: normals[i].map((v, k) => v + (normals[i + 1][k] - v) * t), c: (u - u0) / size[0] }; };
      if (b - a > 1e-3) {
        const [l, r] = turned ? [at(b), at(a)] : [at(a), at(b)];
        s.face([[l.p.x, y0, l.p.z], [r.p.x, y0, r.p.z], [r.p.x, y1, r.p.z], [l.p.x, y1, l.p.z]], [l.n, r.n, r.n, l.n], { ...look, cells: [[l.c, 0], [r.c, 0], [r.c, floors], [l.c, floors]], size, many: [bays, floors], seed: 7 + Math.round(y0 * 5) % 40 });
      }
      run += wall.length;
    });
    return run;
  };
  const longOf = points => points.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - points[i].x, q.z - points[i].z), 0);
  /** A thin white rail on a parapet. */
  const rail = (wall, y) => {
    s.box(wall, [0, wall.length], [-.11, -.05], [y + .13, y + .18], { ...white, under: true });
    for (let u = .5; u < wall.length; u += 2.4) s.box(wall, [u, u + .05], [-.1, -.05], [y, y + .13], { color: '#d9dcd6', lid: false });
  };
  /** A deck with its parapet. `hidden` names the edges that lie inside other parts, `rails` those with a rail. */
  const deck = (places, [low, floor, high], { hidden = [], rails = [] }) => {
    const ring = ringOf(places), walls = wallsOf(ring);
    for (const wall of walls) if (!hidden.includes(wall.index)) s.wall(wall, low, high, cream);
    s.roof([ring], floor, { color: DECK, cap: WHITE, rim: high - floor, wide: .13, shade: .6 });
    s.level([ring], low, { up: false, color: BELOW, open: .55 });
    for (const wall of walls) if (rails.includes(wall.index)) rail(wall, high);
  };
  const windows = (y0, y1, from, to) => look => [[from, {}], [to, look], [y1, {}]];

  // --- the decks, every one a little further back, on beige columns over the terrace
  deck(THIRD, third, { hidden: [3, 4, 18, 19], rails: [0, 1, 2] });
  deck(FOURTH, fourth, { hidden: [3, 4, 10, 11, 12], rails: [0, 1, 2] });
  for (const [x, z] of COLUMNS) box(x - .28, x + .28, z - .28, z + .28, terrace[1], third[0], { ...cream, lid: false });
  // The fourth floor: a white grid with lilac curtains, white doors where the front bends.
  const mid = windows(third[1], fourth[0], 5.3, 6.6), midLook = {
    0: [[.9, mid({ style: 'stu_lobby', bays: 1, floors: 1 })], [2, mid({})], [0, mid(lilac)]], 1: [[6.4, mid(lilac)], [8.2, mid({ color: WHITE, style: 'slabs', bays: 3, floors: 1 })], [0, mid({ style: 'stu_ribbon', bays: 2, floors: 1 })]],
    2: [[4.4, mid(lilac)], [4.9], [9.2, mid(ribbon)], [9.7], [-.5, mid(lilac)], [0]], 8: [[1], [-6.5, mid(ribbon)], [0]]
  };
  for (const wall of wallsOf(moved(ringOf(FOURTH), -.5))) if (![3, 4, 10, 11, 12, 13].includes(wall.index)) s.front(wall, [fourth[0], fourth[0], third[1]], cream, midLook[wall.index] ?? [[0]]);
  // The fifth: green glass all along, under the edge of the top floor.
  const inset = moved(ringOf(TOP), -.4), all = ringOf(TOP), fifth = [all[0], hallAt(16.3, 6.24), inset[2], inset[3], inset[4], ...all.slice(5)], high = windows(fourth[1], top[0], 7.5, 8.75);
  const highLook = {
    1: [[3, high({ ...ribbon, color: '#dfe7d6' })], [3.4], [0, high(ribbon)]], 2: [[-1.4, high(ribbon)], [-.8, high({ color: WHITE, style: 'stu_lobby', bays: 1, floors: 1 })], [0, high(ribbon)]], 3: [[-.3, high(ribbon)], [0]],
    8: [[.2], [11.8, [[7.75, {}], [8.6, ribbon], [top[0], {}]]], [-.1, [[7.75, {}], [8.6, { color: WHITE, style: 'slabs', bays: 2, floors: 1 }], [top[0], {}]]], [0]]
  };
  for (const wall of wallsOf(fifth)) if (![0, 4, 10, 11].includes(wall.index)) s.front(wall, [top[0], top[0], fourth[1]], cream, highLook[wall.index] ?? [[0]]);

  // --- the top floor with its long ribbon; towards the wing only single windows
  const [bottom, roof, edge] = top, band = look => [[9.9, {}], [11, look], [edge, {}]], one = { style: 'stu_ribbon', bays: 1, floors: 1 };
  const topLook = {
    1: [[1.1], [2.2, band(one)], [3.1], [4.2, band(one)], [5.1], [6.2, band(one)], [0]], 2: [[.6], [0, band(ribbon)]], 3: [[-2.1, band(ribbon)], [-1.7], [-.2, band(one)], [0]],
    5: [[.2], [2.8, band(ribbon)], [0]], 8: [[.2], [11.8, band(ribbon)], [-.1, band({ color: WHITE, style: 'slabs', bays: 2, floors: 1 })], [0]]
  };
  for (const wall of wallsOf(all)) {
    const i = wall.index;
    if (i === 4) continue;
    if (i === 0) s.front(wall, [edge, edge, wing[1]], cream, [[2], [3.1, [[9.9, {}], [11, one], [edge, {}]]], [6], [7.1, [[9.9, {}], [11, one], [edge, {}]]], [0]]);
    else if (i === 11) s.wall(wall, third[1], edge, cream);
    else if (i !== 10) s.front(wall, [edge, edge, bottom], cream, topLook[i] ?? [[0]]);
    else {
      // The slanted back is one flat wall with three rows of small windows, no two alike.
      const cuts = [[[.3, 1.7], [2.75, 4.05], [5.2, 6.5], [7.6, 8.9], [10.1, 11.4]], [[1.6, 2.6], [3, 5.9], [6.3, 7.3], [7.8, 10.6], [11, 11.95]], [[1, 3.6], [4.6, 5.8], [6.8, 8.05], [9.1, 10.4]]];
      let from = third[1];
      for (const [k, y0, y1, to] of [[2, 5.75, 6.4, 7.2], [1, 8, 8.7, 9.3], [0, 10.1, 10.8, edge]]) {
        s.wall(wall, from, y0, cream); s.wall(wall, y1, to, cream);
        s.front(wall, [y1, y1, y0], cream, [...cuts[k].flatMap(([a, b]) => [[a], [b, { style: 'stu_ribbon', bays: Math.max(1, Math.round((b - a) / 1.4)), floors: 1 }]]), [0]]);
        from = to;
      }
    }
  }
  s.level([all], bottom, { up: false, color: BELOW, open: .6 });
  s.roof([all], roof, { color: ROOF, cap: WHITE, rim: edge - roof, wide: .24 });
  // Rows of coolers with their pipes along the south-western half of the roof.
  for (const [x0, x1, z0, z1] of [[-22.2, -3.5, -8.1, -6.3], [-27.5, -18, -10.4, -8.6], [-9.1, -3.7, -10.3, -8.5]]) s.coolers(F, [U(x1), U(x0)], [V(z0), V(z1)], roof, { step: 1.02 });
  box(-27.6, -3, -6.2, -5.8, roof, roof + .12, { color: '#b98d6c' });

  // --- the tall end: a round corner with a slit and broad windows, a slanted glass roof, a column of windows on the side of the road
  const outline = endRing(6), bend = ringOf(outline.slice(0, -2)), round = longOf(bend), group = { ...cream, style: 'stu_ribbon' }, slit = { ...cream, style: 'stu_slit', bays: 1 };
  bent(bend, [0, .25], FOOT, END.low, cream); bent(bend, [2.05, round], FOOT, END.low, cream);
  let from = FOOT;
  for (const [to, look] of [[.5, cream], [1.9, group], [2.9, slit], [4.1, group], [5.2, slit], [6.4, group], [11.2, slit], [END.low, cream]]) {
    if (look === slit) { bent(bend, [.25, .95], from, to, cream); bent(bend, [.95, 1.35], from, to, { ...slit, floors: Math.max(1, Math.round((to - from) / 1.2)) }); bent(bend, [1.35, 2.05], from, to, cream); }
    else bent(bend, [.25, 2.05], from, to, look);
    from = to;
  }
  const west = line(outline.at(-3), [END.west, END.back]), at = z => (outline.at(-3)[1] - z) / 2, [z0, z1] = END.slope, pale = { color: '#bccdc0' };
  s.front(west, [END.low, END.low, FOOT], cream, [[at(-7.9)], [at(-10.6), [[.5, {}], [1.7, group], [2.5, pale], [3.8, group], [4.7, pale], [6, group], [6.9, pale], [8.2, group], [9.1, pale], [11.6, { ...group, floors: 2 }], [END.low, {}]]], [0]]);
  s.shape(west, [[at(z0), END.low], [west.length, END.low], [west.length, END.high], [at(z1), END.high]], cream);
  s.shape(west, [[.1, 8.55], [at(-6.3), 8.55], [at(-6.3), 11.6], [.1, 11.6]], { color: '#eceee9', style: 'slabs', out: .05 });
  const east = line([END.east, END.back], [END.east, -.4]), back = line([END.west, END.back], [END.east, END.back]);
  s.wall(wallFrom(east.at(0), east.at(2.1)), fourth[1], END.low, cream); s.wall(wallFrom(east.at(2.1), east.at(east.length)), roof, END.low, cream);
  s.shape(east, [[0, END.low], [(z0 - END.back) / 2, END.low], [(z1 - END.back) / 2, END.high], [0, END.high]], cream);
  s.wall(wallFrom(back.at(0), back.at(.65)), FOOT, END.high, cream); s.wall(wallFrom(back.at(.65), back.at(back.length)), third[1], END.high, cream);
  s.wall(line([END.east, -1.2], [END.east, -.4]), third[1], top[0], cream);
  const wide = (END.east - END.west) / 2;
  s.sheet(west, [[at(z0), END.low], [at(z1), END.high]], [-wide, 0], { color: WHITE, style: 'stu_white' });
  s.roof([ringOf([...outline.slice(0, -2), [-45.6, z0], [END.east, z0]])], END.low - .35, { color: ROOF, cap: WHITE, rim: .35, wide: .2, shade: 0 });
  s.roof([ringOf([[END.west, z1], [END.west, END.back], [END.east, END.back], [END.east, z1]])], END.high - .3, { color: ROOF, cap: WHITE, rim: .3, wide: .2, shade: 0 });

  // --- beside the terrace the house stands on the ground
  const ground = { 0: [[.4], [2.3, [[1.05, { color: '#b39067', style: 'shutter' }], [2.9, {}], [4.2, group]]], [2.7], [-.2, [[1.05, { ...white, style: 'slabs', bays: 2 }], [2.9, {}], [4.2, group]]], [0]], 3: [[0]], 4: [[3.5], [4.1, [[.55, {}], [1.6, group], [third[0], {}]]], [4.5], [5.7, [[.3, {}], [1.75, { ...group, bays: 2 }], [third[0], {}]]], [0]] };
  for (const wall of wallsOf(ringOf(WEST))) if (ground[wall.index]) s.front(wall, [third[0], third[0], FOOT], cream, ground[wall.index]);
  s.wall(line([-31, -18.6], [-31, -.7]), terrace[1], third[0], cream);
  box(-40.5, -31, -.7, -.15, terrace[0], terrace[2], parapet);
  // Coolers stand below those windows at the back, a small annexe beside them.
  s.coolers(F, [U(-33.2), U(-37.4)], [V(-20), V(-18.9)], 0, { step: 1.02 });
  [ANNEXE.tall, ANNEXE.low].forEach((places, k) => { const y = ANNEXE.heights[k]; for (const wall of wallsOf(ringOf(places))) if (wall.index) s.wall(wall, FOOT, y, cream); s.roof([ringOf(places)], y - .25, { color: ROOF, cap: WHITE, rim: .25, wide: .16, shade: .4 }); });

  // --- the stair tower at the back, with a slit all the way up its round end
  const shaft = [...SHAFT.body, ...shaftEnd().reverse()], half = ringOf(shaftEnd().reverse()), turn = longOf(half), foot = ringOf(shaftEnd(30, 150, 6).reverse());
  for (const wall of wallsOf(ringOf(shaft))) if (wall.index < 4 || wall.index === shaft.length - 1 || wall.index === 4) s.wall(wall, third[1], SHAFT.high, cream);
  const slot = [turn / 2 - .24, turn / 2 + .24];
  bent(half, [0, slot[0]], third[1], SHAFT.high, cream); bent(half, [slot[1], turn], third[1], SHAFT.high, cream);
  bent(half, slot, third[1], 13, { ...slit, floors: 6 }); bent(half, slot, 13, SHAFT.high, cream);
  const lower = longOf(foot), gap = [lower / 2 - .24, lower / 2 + .24];
  bent(foot, [0, gap[0]], FOOT, third[1], cream); bent(foot, [gap[1], lower], FOOT, third[1], cream);
  bent(foot, gap, FOOT, 1.2, cream); bent(foot, gap, 1.2, third[1], { ...slit, floors: 3 });
  s.roof([ringOf(shaft)], SHAFT.roof, { color: ROOF, cap: WHITE, rim: SHAFT.high - SHAFT.roof, shade: .5 });

  // --- the pink wall and the white landings of the stair that winds around it
  const flat = pts => ringOf(pts), P = (q, t) => hallAt(...pinkAt(q, t));
  s.body([P(0, PINK.half), P(PINK.long, PINK.half), P(PINK.long, -PINK.half), P(0, -PINK.half)], FOOT, PINK.high, { color: PINK_WALL, lid: { color: '#f2bfb2' } });
  const outer = flat(landingEdge(PINK.reach, 10)), within = flat(landingEdge(PINK.reach - .22, 10)), around = longOf(outer), along = longOf(within), decks = [terrace[1], third[1], fourth[1]];
  const platform = flat([...landingEdge(PINK.reach, 10), pinkAt(PINK.from, PINK.half), pinkAt(0, PINK.half), pinkAt(0, -PINK.half), pinkAt(4.6, -PINK.half)]);
  PINK.landings.forEach((y, k) => {
    const under = k ? y - .5 : FOOT, high = y + .9, to = PINK.flights[k], rise = decks[k] - y, start = to - rise / .62 * 2, side = wallFrom(P(PINK.from, PINK.reach), P(to, PINK.reach)), bendAt = (start - PINK.from) / 2;
    bent(outer, [0, around], under, high, k ? white : cream);
    bent(within, [0, along], y, high, { color: SHADED, turned: true });
    outer.slice(1).forEach((q, i) => { const p = outer[i], a = within[i], b = within[i + 1]; s.face([p, q, b, a].map(({ x, z }) => [x, high, z]), [0, 1, 0], white); });
    s.level([platform], y, { color: '#e2dccf' });
    if (k) s.level([platform], under, { up: false, color: BELOW, open: .6 });
    // From the landing the parapet goes on level, then climbs with the flight to the deck.
    const profile = [[0, y], [bendAt, y], [side.length, decks[k]]], deep = (PINK.reach - PINK.half) / 2;
    s.sheet(side, profile, [-deep, 0], { color: '#ddd6c8' });
    s.sheet(side, [...profile].reverse().map(([u, h]) => [u, h - .5]), [-deep, 0], { color: BELOW, open: .6 });
    const climb = [[0, y + .2], [bendAt, y + .2], [side.length, decks[k] + .2]];
    s.band(side, climb, .7, [-.11, 0], k ? white : cream);
    const facing = wallFrom(P(to, PINK.reach - .22), P(PINK.from, PINK.reach - .22)), back = u => side.length - u;
    s.shape(facing, [[back(bendAt), y], [back(0), y], [back(0), high], [back(bendAt), high]], { color: SHADED });
    s.shape(facing, [[0, decks[k]], [back(bendAt), y], [back(bendAt), high], [0, decks[k] + .9]], { color: SHADED });
  });
  // The lane between the pink wall and the wing, level with the upper landing.
  s.body(flat([pinkAt(4.6, -PINK.half), pinkAt(13.1, -PINK.half), WING[1], pinkAt(4.6, -PINK.reach)]), 5.8, PINK.landings[2], { ...cream, lid: { color: '#d3d0c8' }, under: true });

  // --- the wing: one storey on pillars, with a ribbon of green glass
  const [low, wingRoof, wingEdge] = wing, glazed = [[5.4, {}], [6.35, ribbon], [wingEdge, {}]], wings = ringOf(WING);
  const louvres = [[4.5, {}], [4.8, white], [5.9, {}], [6.2, white], [wingEdge, {}]], pair = [[2.6, {}], [3.3, one], [5.3, {}], [6, one], [wingEdge, {}]];
  const wingLook = { 1: [[1.5, glazed], [0]], 2: [[.3], [0, glazed]], 3: [[.2], [5.6, glazed], [0]], 4: [[.3], [-.3, glazed], [0]], 8: [[.2], [1.2, pair], [0]], 10: [[.2], [1.4, louvres], [2.4], [3.6, louvres], [6.9], [7.9, pair], [0]] };
  for (const wall of wallsOf(wings)) {
    const i = wall.index;
    if (i === 13 || i === 14) continue;
    s.front(wall, [wingEdge, wingEdge, i > 5 && i < 11 ? FOOT : low], cream, wingLook[i] ?? [[0]]);      // its north-eastern end and its back stand on the ground
  }
  s.roof([wings], wingRoof, { color: ROOF, cap: WHITE, rim: wingEdge - wingRoof, wide: .24 });
  s.level([wings], low, { up: false, color: BELOW, open: .5 });
  // Its closed block beside the stair has two rows of upright slots, the one beyond the passage a glazed front.
  const slots = [[.9, {}], [2.6, { style: 'stu_slot', bay: .95, floors: 1 }], [3.3, {}], [4.05, { style: 'stu_slot', bay: .95, floors: 1 }], [low, {}]];
  for (const wall of wallsOf(ringOf(MIDDLE))) if (wall.index < 4) s.front(wall, [wall.index % 3 ? low : 1.75, wall.index % 3 ? low : 1.75, FOOT], cream, wall.index % 3 ? [[.3], [-.3, slots], [0]] : [[0]]);
  for (const wall of wallsOf(ringOf(MIDDLE_ABOVE))) if (!(wall.index === 1 || wall.index === 2)) s.wall(wall, 1.75, low, cream);
  for (const wall of wallsOf(ringOf(EAST))) {
    const i = wall.index, facade = [[.35, {}], [3.9, { style: 'stu_lobby', bay: 1.8, floors: 2 }], [low, {}]];
    if (i < 2 || i > 5) s.front(wall, [low, low, FOOT], cream, i === 7 || i === 8 ? [[.35], [-.35, facade], [0]] : [[0]]);
  }
  for (const [x, z] of PILLARS) box(x - .28, x + .28, z - .31, z + .31, FOOT, low, { ...stone, lid: false });
  // Its roof: a greenhouse with its pipes, a double row of coolers, vents. A pale glass roof leans against its back above the passage.
  const house = line([50.6, 19.7], [50.6, 7.3]), cooler = line([50.1, 36.6], [50.1, 22.8]);
  s.box(house, [-.05, house.length + .05], [-.95, .95], [wingRoof, wingRoof + .35], { color: '#cfc6b0' });
  s.gable(house, [0, house.length], [-.9, .9], wingRoof + .35, .8, { color: '#c9cdb0', end: '#c9cfae', over: 0, style: 'stu_house' });
  box(47.6, 48.2, 4.2, 20.9, wingRoof, wingRoof + .14, { color: '#b9754c' }); box(42.3, 47.6, 4.2, 4.8, wingRoof, wingRoof + .14, { color: '#b9754c' });
  s.coolers(cooler, [0, cooler.length], [-1.15, 1.15], wingRoof, { step: 1.02 });
  for (const [x, z] of [[24, 20.7], [38.4, 18.2], [42.8, 25.7], [46, 23.3], [55.6, 26.2], [59.4, 25.5], [58.8, 18.7], [56.1, 11.3], [58.9, 5.1], [45.9, .4]]) box(x - .4, x + .4, z - .4, z + .4, wingRoof, wingRoof + .5, { color: '#d5d8d6' });
  const [a, b, c, d] = [[33.9, 7.3], [41.5, 7.9], [41.5, 4.9], [33.9, 4.9]].map(place => hallAt(...place)), up = wallFrom(d, c), tilt = [up.out.x * .55, .83, up.out.z * .55];
  s.face([[d.x, third[2], d.z], [c.x, third[2], c.z], [b.x, 6.5, b.z], [a.x, 6.5, a.z]], tilt, { color: '#c3d1c3', style: 'seam', cells: [[0, 0], [5, 0], [5, 2], [0, 2]], size: [.76, .9], many: [5, 2] });
}
