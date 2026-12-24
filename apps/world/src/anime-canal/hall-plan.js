import { backRing, BRIDGE, CLIMB, COVERS, EAST, FLOOR, GROVE_PATH, PATH, PITS, POND_PATH, REAR, SQUARE_EDGE, TERRACES, WEST } from './hall-back.js';
import { LEVEL, PAINT, beside, curve, rounded } from './road-tools.js';

// The ground behind 본관 and the junction west of it, with the marks on the roads.
// Places are in the frame of hall-back.js: `u` along the front of the house, `b`
// backwards from it. Words that could not be read clearly in the photographs were
// taken from the same signs elsewhere on the campus.

const at = (u, b) => backRing([[u, b]])[0], TODAY = [PAINT.road, PAINT.pavement, PAINT.white, PAINT.patch];

/** The road at the foot of the bank with cars along both sides, the terraces between it and the house, the lane and the path beside them. */
export function hallBack(s) {
  // The game's own road runs closer to the house, through the terraces.
  s.clear(backRing([[-46.4, 19], [-37, 19.6], [-9, 20.6], [39, 21.2], [39, 27.4], [-46.4, 25.4]]), TODAY);
  s.area(PAINT.road, backRing([
    [-47.4, 20.4], [-45.6, 22.2], [-43.4, 23.7], [-41, 24.15], [-36.2, 24.3], [-34.7, 24.1], [-34.7, 22.3], [-28.8, 22.3], [-28.6, 21.4], [25.6, 21.4], [26, 22.3], [28.4, 22.3], [28.4, 23.68], [44, 23.68],
    [44, 26.6], [36, 26.75], [28, 26.95], [26.9, 27], [25.2, 29.95], [6.1, 29.95], [5.8, 28.9], [5.8, 27], [-7.8, 27], [-7.8, 28.9], [-9.8, 29.95], [-32.6, 29.95], [-32.7, 28.9], [-34.6, 27.2], [-42.5, 27.05], [-45.4, 26.5], [-47.4, 25.8]
  ]));
  // A red strip for bicycles between yellow lines, and a grey one for people below the walls.
  const strip = [[-34.2, 24.2], [28, 24.2], [40.4, 24.2]].map(p => at(...p));
  s.strip(PAINT.cycle, strip, -.5, .5, LEVEL.paving); for (const side of [-.46, .46]) s.line(beside(strip, side), { paint: PAINT.yellow, width: .09 });
  s.area(PAINT.cobble, backRing([[-34.7, 22.3], [-28.8, 22.3], [-28.6, 21.4], [25.6, 21.4], [26, 22.3], [28.4, 22.3], [28.4, 23.68], [-34.7, 23.68]]), LEVEL.paving);

  // Slanting bays along the bank. Everybody drives from the pond to the junction.
  const west = place => at(place, 25.8), bays = { deep: 3, lean: 1.8 };
  s.bays(at(-32.4, 29.85), at(-10, 29.85), { ...bays, pitch: 1.6, blue: [-1] }); s.bays(at(6.3, 29.85), at(24.87, 29.85), { ...bays, pitch: 1.5475, blue: [0] });
  s.zebra(at(-46.9, 21.7), at(-46.9, 26), 1.3); s.hump(at(-42.5, 24.1), at(-42.5, 27.05), 1.2);
  s.word('진입/금지', at(-40.9, 25.56), at(0, 25.56), { size: .72, high: .6, gap: .14 }); s.arrow(at(-39.9, 25.56), at(-37.3, 25.56), { crossed: true });
  for (const [circle, words] of [[-20.1, -21.85], [26.75, 25.05]]) { s.limit(20, west(circle), west(-60), { radius: .8 }); s.word('천천히', west(words), west(-60), { size: .45, high: 1.15, gap: .13 }); }
  s.bump(at(3.5, 24.75), at(3.5, 26.9)); s.bump(at(27.9, 24.75), at(27.9, 26.7), .16);
  s.zebra(at(7.65, 24.75), at(7.65, 26.9), .55, { bar: .22, step: .36 });
  s.fire(backRing([[14.5, 24.8], [20.6, 24.8], [20.6, 26.85], [14.5, 26.85]]), at(40, 25.8), { size: .42, high: .66, band: .34 });
  s.word('일방통행', at(36.35, 25.65), at(0, 25.65), { size: .36, high: 1, gap: .07 }); s.arrow(at(35.4, 25.65), at(33.4, 25.65));

  // Both terraces are floors of large slabs above the hills; pits along the house let light into its basement.
  for (const ring of PITS) s.hole(backRing(ring));
  s.raised(() => FLOOR, () => {
    for (const ring of [TERRACES.west, TERRACES.east]) s.area(PAINT.tiles, backRing(ring));
    for (const [u, side, b0, b1] of [[WEST.end, .5, 9.6, 21], [EAST.end, -.5, 19.4, CLIMB.top]]) s.area(PAINT.tiles, backRing([[u, b0], [u + side, b0], [u + side, b1], [u, b1]]));     // on below the walls of the great hall
    const joint = (p, q) => s.line([at(...p), at(...q)], { paint: PAINT.edge, width: .05, y: LEVEL.bed });
    for (let u = -26.6; u < WEST.end - 1; u += 2.9) joint([u, u < WEST.corner ? WEST.pit + .1 : 9.7], [u, CLIMB.top - .1]);
    for (let u = 11; u < EAST.side - 1; u += 2.9) joint([u, u < EAST.corner ? EAST.recess + .1 : EAST.pit + .1], [u, EAST.bed - .1]);
    for (const b of [15.8, 18.7]) { joint([WEST.side + .1, b], [WEST.end - .05, b]); joint([EAST.end + .1, b], [EAST.side - .1, b]); }
    for (const [[u0, u1], [b0, b1]] of COVERS) s.area(PAINT.pebbles, backRing([[u0, b0], [u1, b0], [u1, b1], [u0, b1]]), LEVEL.bed);
  });
  // Below the roof of the great hall and the bridge one walks on grey paving; two old ginkgos stand beside it.
  s.area(PAINT.cobble, backRing([[REAR.sides[0], REAR.front - .1], [REAR.glass, REAR.front - .1], [REAR.glass, 21.5], [REAR.sides[0], 21.5]]), LEVEL.paving);
  s.area(PAINT.cobble, backRing([[BRIDGE.sides[0], 26.96], [BRIDGE.sides[1], 26.96], [BRIDGE.sides[1], BRIDGE.pier + .3], [BRIDGE.sides[0], BRIDGE.pier + .3]]), LEVEL.paving);
  const [d0, d1] = BRIDGE.sides, [r0, r1] = BRIDGE.ramp;
  s.hole(backRing([[d0, BRIDGE.pier + .2], [d1, BRIDGE.pier + .2], [d1, BRIDGE.head], [d0, BRIDGE.head]])); s.hole(backRing([[r0, BRIDGE.end], [r1, BRIDGE.end], [r1, BRIDGE.out], [r0, BRIDGE.out]]));
  for (const [u0, u1] of [[-7.8, d0], [d1, 5.8]]) s.bed(backRing([[u0, 27.16], [u1, 27.16], [u1, 28.9], [u0, 28.9]]), PAINT.litter);

  // The lane west of the house, with cars across it and a hedge at its end.
  s.area(PAINT.lot, backRing([[-31.4, -6.7], [-28.3, -6.7], [-28.3, 11.6], [WEST.side, 12.2], [WEST.side, 20.6], [-34.2, 20.3], [-36.2, 19.6], [-36.5, 14], [-34.5, 6], [-32.2, 1]]), LEVEL.lot);
  s.area(PAINT.concrete, backRing([[-29.9, 8], [WEST.side, 8], [WEST.side, 20.6], [-29.9, 20.6]]), LEVEL.paving); s.area(PAINT.slab, backRing([[-28.35, .4], [-27.25, .4], [-27.25, 11.5], [-28.35, 11.5]]), LEVEL.paving);
  s.bays(at(-30, 19.6), at(-30, 8.1), { deep: 2.6, pitch: 1.27 }); s.arrow(at(-35, 15.6), at(-34.6, 13));

  // The path east of it, down to the stair behind the hedge.
  s.strip(PAINT.concrete, PATH.line.map(p => at(...p)), -PATH.half, PATH.half, LEVEL.paving);
  s.hole(backRing([[PATH.sides[0], PATH.foot], [PATH.sides[1], PATH.foot], [PATH.sides[1], PATH.head], [PATH.sides[0], PATH.head]]));
  // Under the planes at the edge of the hollow the ground is brown, and so it is before their hedge.
  s.area(PAINT.litter, backRing([[28.6, 20.6], [33, 19.6], [38, 19.4], [42.4, 20.4], [42.8, 23.5], [28.6, 23.5]]), LEVEL.lot);
}

/** The road before 2호관, on top of the bank, and the square at the head of the bridge. */
export function upperRoad(s) {
  s.area(PAINT.road, backRing([[-33, 38.3], [-7, 38.3], [-7, 38.4], [5.2, 38.4], [5.2, 38.35], [24.2, 38.35], [24.2, 41], [-30, 41], [-30, 41.6], [-33, 41.6]]));
  s.area(PAINT.road, backRing([[-33.5, 41.4], [-9, 41.8], [22.4, 41.8], [21.6, 45.4], [10.4, 45.5], [-9, 45.5], [-24.6, 45.6], [-25.2, 44.6], [-33.5, 44.4]]));
  // The square at the bridge is part of the road; two flights of low steps lead down from it, and a ramp between them.
  s.area(PAINT.road, backRing(SQUARE_EDGE));
  // Four cars stand there without bays.
  for (const [u, b, lean] of [[-5, 38.1, .5], [-3.4, 38, .15], [.3, 37.6, 0], [2.2, 38, 0]]) s.park(backRing([[u + .6 - lean, b + 1.2], [u - .6 - lean, b + 1.2], [u - .6 + lean, b - 1.2], [u + .6 + lean, b - 1.2]]));

  // Along the bank and before 2호관 cars stand one behind the other, some of them aslant.
  s.bays(at(-7.2, 38.9), at(-31.4, 38.9), { deep: 1.1, pitch: 3 }); s.bays(at(23.6, 38.75), at(5.9, 38.75), { deep: 1.1, pitch: 2.95 });
  s.bays(at(-24.4, 45.45), at(-11.4, 45.45), { deep: 2.3, pitch: 1.4, lean: 1.2 });
  s.bays(at(11.2, 45.4), at(21.8, 45.4), { deep: 2.1, blue: [0, 1] });
  s.area(PAINT.concrete, backRing([[-4, 43.1], [9.4, 43.1], [9.4, 45.7], [-4, 45.7]]), LEVEL.lot);
  s.fire(backRing([[-16.9, 40.5], [-10.8, 40.5], [-10.8, 43], [-16.9, 43]]), at(0, 41.75));
  s.arrow(at(-25.6, 41.5), at(-23, 41.5), { crossed: true }); s.limit(20, at(3.25, 41), at(-20, 41), { radius: .8 }); s.word('천천히', at(1.65, 41), at(-20, 41), { size: .45, high: 1.1, gap: .13 });
  for (const [from, to, b] of [[-4.5, 6.1, 42.05], [-2.7, 5.7, 42.95]]) s.line([at(from, b), at(to, b)], { paint: PAINT.yellow, width: .11 });
  const lane = [[33.4, 34.2], [30.2, 41.2]].map(p => at(...p));
  s.strip(PAINT.cycle, [at(31.7, 38), at(30.9, 39.8)], -1.4, 1.4, LEVEL.paving); s.arrow(at(31.6, 38), at(30.8, 39.8), { crossed: true }); s.word('진입/금지', at(32.6, 35.7), lane[1], { size: .7, high: .9 }); s.hump(at(36.2, 27.6), at(39.2, 28.9), .9);
  s.clear(backRing([[36.6, 26.2], [41.9, 26.2], [41.9, 28.2], [38.9, 28.6], [36.6, 27.4]]), [PAINT.white]); s.clear(backRing([[38.1, 29], [39.4, 29.4], [41.6, 27.2], [40.6, 26.5], [38.4, 27.9]]), [PAINT.pavement, PAINT.slab]);
  // A way of natural stone leads up from the corner of the pond, below the ginkgos.
  s.strip(PAINT.sandstone, POND_PATH.map(p => at(...p)), -.5, .5, LEVEL.paving);
}

/** Where the roads from 정석, 5호관 and 본관 meet: an open square of asphalt, a lane that leads past the café to the north, and a lot before 5호관. The game's short road to the upper one is a path between ginkgos. */
export function junction(s) {
  s.clear(backRing([[-46.3, 21.6], [-38, 25.6], [-30.8, 37.6], [-33.4, 44], [-40, 43.5], [-51.4, 24.6], [-49, 22.4]]), TODAY);
  s.area(PAINT.road, rounded(backRing([
    [-59.8, 19.9], [-51.2, 19.6], [-50.9, 17.4], [-47.2, 17.4], [-46.2, 21.6], [-46.4, 26.2], [-50.1, 26.5], [-51.2, 27.7], [-51.4, 33], [-51.5, 45], [-55.2, 45],
    [-55.2, 38.2], [-57.2, 38.2], [-66.4, 37.4], [-67, 32.6], [-62.6, 27.4], [-61.6, 25.4]
  ]), .5), LEVEL.lot);
  // Crossings: over the road from the stadium, over the lane, and beside the red strip that turns into the lane from the lot.
  s.zebra(at(-57.4, 19.9), at(-57.4, 25.3), 1.8); s.zebra(at(-54.1, 28.6), at(-51.4, 28.6), 1.6); s.zebra(at(-61.5, 25.9), at(-58.9, 25.9), 1.15); s.zebra(at(-50.6, 18.2), at(-47.4, 18.3), 1.5);
  const strip = [[-58.7, 26.15], [-55.2, 26.15], [-54.75, 26.6], [-54.75, 45]].map(p => at(...p));
  s.strip(PAINT.cycle, strip, -.4, .4, LEVEL.paving); for (const side of [-.38, .38]) s.line(beside(strip, side), { paint: PAINT.yellow, width: .09 });
  // The lot: six cars before a hedge, two more at the wall, and the steps up to 5호관.
  s.bed(rounded(backRing([[-57, 27.5], [-55.35, 27.5], [-55.35, 37.6], [-57, 37.6]]), .6), PAINT.litter); s.bays(at(-57.25, 35.6), at(-57.25, 26.9), { deep: 2.4, pitch: 1.45 });
  s.bays(at(-66.1, 37.1), at(-63.2, 37.1), { deep: 2.4, pitch: 1.4 }); s.area(PAINT.slab, backRing([[-60.6, 36.6], [-57.3, 36.2], [-57.3, 39.4], [-60.6, 39.4]]), LEVEL.bed);
  // Pale paving before the café, and the pink path through the grove.
  s.area(PAINT.sandstone, backRing([[-51.35, 29.4], [-45.2, 29.4], [-45.2, 32.1], [-49.1, 32.1], [-49.3, 38], [-51.35, 38]]), LEVEL.paving);
  s.strip(PAINT.blush, GROVE_PATH.map(p => at(...p)), -.62, .62, LEVEL.paving); for (const [u, b] of GROVE_PATH.slice(1, -1)) s.area(PAINT.blush, curve(at(u, b), .62, 0, 337.5, 15), .0355);
}
