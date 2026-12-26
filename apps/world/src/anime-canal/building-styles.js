// What the walls, windows and roofs of the campus are made of. One row per
// style; the vertex shader reads the row and hands it on. Lengths are campus
// units (about two metres), counted inside one bay of one floor.

export const KIND = Object.freeze({ wall: 0, window: 1, roof: 2, seam: 3, solar: 4, pane: 5 });

/**
 * A window: `pier` half the width of the upright between two bays, `band` the
 * strip above every floor, both in the plane of the wall; `panel` how far the
 * wall between them lies back, `glass` how far the window does. `side`, `sill`
 * and `head` keep the opening off the panel's edges. `arch` 1 rounds its top;
 * what it has above 1 is the height of a storey, for tall glass with floors behind.
 * `panes` counts the panes, `line` is half the width of a bar between them. A part
 * of a pane, 1.2 of them, is a strip of low lights that open, at the foot of the window.
 * `mirror` is how much of the sky the glass shows; .2 or less leaves the glass
 * out: an open gallery with a railing up to the sill. With two panes it runs on behind
 * its uprights, `panel` deep, past a door and a window for every bay.
 * `lit` is the share of rooms with light at night, `blind` of those with a blind.
 */
const WINDOW = Object.freeze({
  kind: KIND.window, pier: .14, band: 0, panel: 0, glass: .16, side: .2, sill: .85, head: .4, arch: 0,
  panes: [2, 1], line: .04, mirror: 1, fill: null, frame: '#eef0ec', pane: '#2f6672', lit: .34, blind: .28
});
const window = values => Object.freeze({ ...WINDOW, ...values });
const surface = (kind, values = {}) => Object.freeze({ ...WINDOW, kind, line: 0, lit: 0, blind: 0, ...values });

const TABLE = {
  // --- plain things: `line` draws the joints between slabs, `fill` colours them
  plain: surface(KIND.wall),
  slabs: surface(KIND.wall, { line: .02, fill: '#8f9090' }),
  roof: surface(KIND.roof),
  seam: surface(KIND.seam, { line: .035 }),
  solar: surface(KIND.solar, { line: .03, frame: '#8fa3b8' }),
  pane: surface(KIND.pane, { pane: '#33606b' }),
  skylight: window({ pier: .03, glass: .01, side: 0, sill: .03, head: .03, panes: [1, 2], line: .02, frame: '#e6eeec', pane: '#5c9a96', lit: 0, blind: 0 }),

  // --- 2호관
  two_fins: window({ pier: .11, panel: .2, glass: .3, side: .03, sill: .06, head: .86, panes: [3, 1], line: .035, fill: '#a7a297', frame: '#e3e0d6', pane: '#46616a', blind: .5 }),
  two_base: window({ pier: .2, glass: .28, side: .04, sill: .62, head: .12, panes: [2, 1], frame: '#8d9695', pane: '#33505a' }),
  two_slab: window({ pier: .5, glass: .22, side: .18, sill: .55, head: .55, panes: [2, 1], frame: '#e9ebe7', pane: '#2f5660' }),
  two_grid: window({ pier: .15, glass: .07, side: .02, sill: .22, head: .12, panes: [2, 1], line: .03, frame: '#dfe0dc', pane: '#3f5f62', blind: .16 }),
  two_slot: window({ pier: .5, glass: .16, side: .1, sill: .5, head: .3, panes: [1, 2], frame: '#dfe3e0', pane: '#3b6268' }),
  two_tall: window({ pier: .09, glass: .14, side: .02, sill: .28, head: .2, panes: [2, 2], line: .035, frame: '#dcdcd6', pane: '#3d6d68', blind: .2 }),
  two_door: window({ pier: .12, glass: .5, side: .05, sill: .02, head: .1, panes: [2, 1], frame: '#4c585c', pane: '#26373e', blind: 0 }),
  two_brown: window({ pier: .24, band: .08, panel: .08, glass: .16, side: .08, sill: .7, head: .22, panes: [2, 1], fill: '#a5796d', frame: '#dcdcd6', pane: '#34525a' }),
  two_north: window({ pier: .2, glass: .12, side: .03, sill: .52, head: .4, panes: [5, 1], frame: '#e6ebe7', pane: '#3b7c74', blind: .3 }),
  two_pair: window({ pier: .24, glass: .16, side: .02, sill: .02, head: .02, panes: [2, 2], line: .035, frame: '#d9dcda', pane: '#5b757a', blind: .45 }),
  two_stair: window({ pier: .02, glass: .14, side: .02, sill: .2, head: .2, panes: [2, 1], frame: '#e4e5e1', pane: '#37494f', blind: .1 }),
  two_small: window({ pier: .06, glass: .1, side: .04, sill: .62, head: .56, panes: [2, 1], frame: '#e4e5e1', pane: '#3a5a5e', blind: .2 }),
  two_ridge: surface(KIND.wall, { line: .035, fill: '#dfe7e4' }),
  two_link: window({ pier: .16, glass: .1, side: .02, sill: .2, head: .14, panes: [1, 1], frame: '#cfe0da', pane: '#2f4a50', blind: 0 }),

  // --- 평생교육관
  ever_row: window({ pier: .02, glass: .14, side: 0, sill: .74, head: .4, panes: [9, 1], line: .022, frame: '#b9bdb8', pane: '#3b4648', blind: .16 }),
  ever_green: window({ pier: .02, glass: .14, side: 0, sill: .74, head: .4, panes: [9, 1], line: .022, frame: '#d3dcd8', pane: '#3f8078', blind: .16 }),
  ever_small: window({ pier: .48, glass: .12, side: .02, sill: .62, head: .36, panes: [2, 2], frame: '#c4c9c6', pane: '#35464b', blind: 0 }),
  ever_stair: window({ pier: .03, glass: .05, side: 0, sill: .03, head: .03, panes: [3, 7], line: .035, frame: '#5a5450', pane: '#46403d', lit: .3, blind: 0 }),

  // --- 5호관
  five_row: window({ pier: .72, panel: .14, glass: .3, side: 0, sill: .8, head: .14, panes: [4, 1], line: .035, fill: '#d5d3c8', frame: '#a39a8b', pane: '#3a6d66', lit: .3 }),
  five_arch: window({ pier: .72, panel: .14, glass: .3, side: 0, sill: .66, head: .76, arch: 1, panes: [6, 3], line: .03, fill: '#e9eae7', frame: '#e6e7df', pane: '#35695f', lit: .2, blind: 0 }),
  five_wing: window({ pier: .2, panel: .22, glass: .36, side: .06, sill: .82, head: .22, panes: [4, 1], line: .035, fill: '#d3d2c9', frame: '#c9c8bd', pane: '#38605f' }),
  five_stair: window({ pier: .05, glass: .1, side: 0, sill: .035, head: .035, panes: [4, 1], line: .035, mirror: .4, fill: '#75685d', frame: '#75685d', pane: '#4b3b32', lit: .4, blind: 0 }),
  five_side: window({ pier: .12, glass: .3, side: 0, sill: .8, head: .14, panes: [3, 1], line: .035, frame: '#a39a8b', pane: '#3a6d66', lit: .3, blind: 0 }),
  five_small: window({ pier: .34, glass: .16, side: 0, sill: .5, head: .5, panes: [2, 1], line: .03, frame: '#c9cbc6', pane: '#33474d' }),
  five_hall: window({ pier: .78, glass: .24, side: 0, sill: .7, head: .7, panes: [2, 4], line: .035, frame: '#8c928f', pane: '#31484a', lit: .3, blind: 0 }),
  five_gate: window({ pier: 1.15, glass: 1.3, side: 0, sill: 0, head: .32, arch: 1, panes: [1, 1], line: 0, mirror: .06, frame: '#b9b8b0', pane: '#3b3732', lit: .25, blind: 0 }),
  five_slot: window({ pier: .3, glass: .14, side: 0, sill: .28, head: .22, panes: [1, 1], line: .02, frame: '#c4c7c5', pane: '#37424a', lit: 0, blind: 0 }),
  five_bars: window({ pier: .05, glass: .02, side: 0, sill: .05, head: .05, panes: [1, 1], line: 0, frame: '#d8d6cc', pane: '#a9a698', lit: 0, blind: 0 }),

  // --- 60주년기념관
  sixty: window({ pier: 0, glass: .05, side: 0, sill: 0, head: 0, panes: [2, 1], line: .03, frame: '#79a8a2', pane: '#1a7a72', lit: .3, blind: .07 }),
  sixty_grey: window({ pier: 0, glass: .05, side: 0, sill: 0, head: 0, panes: [2, 1], line: .03, frame: '#9da3a1', pane: '#5f6f70', lit: .3, blind: .06 }),
  cafe_dark: window({ pier: .015, glass: .04, side: 0, sill: .015, head: .03, panes: [1, 1], line: .02, frame: '#9dbcae', pane: '#235e55', lit: .7, blind: .05 }),
  cafe_light: window({ pier: .015, glass: .04, side: 0, sill: .015, head: .03, panes: [1, 1], line: .02, frame: '#9dbcae', pane: '#4f9d8c', mirror: .7, lit: .7, blind: .3 }),

  // --- 본관: pale stone; deep windows behind the columns, glass grids in the two blocks beside them
  hall_deep: window({ pier: .13, glass: .3, side: .02, sill: .74, head: .13, panes: [3, 1], line: .045, frame: '#e3e8e3', pane: '#3d7f7b', blind: .34 }),
  hall_grid: window({ pier: 0, glass: .3, side: 0, sill: 0, head: 0, panes: [4, 9], line: .05, frame: '#e2e9e4', pane: '#3c8283', lit: .42, blind: .12 }),
  hall_wing: window({ pier: .27, panel: .13, glass: .25, side: .03, sill: .86, head: .12, panes: [2, 1], line: .045, fill: '#cfc8bb', frame: '#dfe5e0', pane: '#44706f', blind: .3 }),
  hall_ribbon: window({ pier: .06, glass: .34, side: 0, sill: .98, head: .1, panes: [4, 1], line: .035, frame: '#7e8987', pane: '#37464a' }),
  hall_door: window({ pier: .04, glass: .05, side: 0, sill: .06, head: .12, panes: [2, 1], line: .045, frame: '#eef0ec', pane: '#2f5f63', lit: .7, blind: 0 }),
  hall_strip: window({ pier: .05, glass: .3, side: 0, sill: 0, head: 0, panes: [2, 3], line: .04, frame: '#8fa7a2', pane: '#2f5d5d', lit: .4, blind: 0 }),

  // --- 정석학술정보관: cream stone, green glass with white fins
  lib_window: window({ pier: .27, band: .87, panel: .05, glass: .15, side: .1, sill: 0, head: .14, panes: [2, 1], line: .03, fill: '#f4f1ea', frame: '#d9ddd6', pane: '#5fb39b', mirror: .7, blind: 0 }),
  lib_sash: window({ pier: .27, panel: .05, glass: .15, side: .1, sill: .15, head: 0, panes: [2, 1], line: .03, fill: '#f4f1ea', frame: '#d9ddd6', pane: '#23423f', lit: .5, blind: 0 }),
  lib_shop: window({ pier: .4, glass: .45, side: 0, sill: .04, head: .03, panes: [5, 1], line: .03, frame: '#2b5a4f', pane: '#2f8470', lit: .6, blind: .2 }),
  lib_glass: window({ pier: 0, band: .1, glass: .06, side: 0, sill: 0, head: 0, panes: [1, 1], line: .022, frame: '#2a6a61', pane: '#124c47', lit: .45, blind: 0 }),
  lib_blind: window({ pier: 0, band: .1, glass: .06, side: 0, sill: 0, head: 0, panes: [1, 1], line: .03, frame: '#2f665b', pane: '#6fbd9c', mirror: .55, lit: .45, blind: 0 }),
  lib_teal: window({ pier: 0, band: .1, glass: .06, side: 0, sill: 0, head: 0, panes: [1, 1], line: .03, frame: '#22756b', pane: '#2faa97', mirror: .55, lit: .45, blind: 0 }),
  lib_cap: window({ pier: 0, band: .05, glass: .04, side: 0, sill: 0, head: 0, panes: [1, 1], line: .03, frame: '#127068', pane: '#17a598', mirror: .6, lit: .3, blind: 0 }),
  lib_loft: window({ pier: 0, band: .07, glass: .06, side: 0, sill: 0, head: 0, panes: [1, 1], line: .025, frame: '#1a4f49', pane: '#1c625a', lit: .45, blind: 0 }),
  lib_terrace: window({ pier: 0, band: .85, panel: .1, glass: .45, side: 0, sill: .46, head: .04, panes: [5, 1], line: .03, fill: '#c6c3bc', frame: '#3c4c49', pane: '#214b46', mirror: .8, lit: .4, blind: 0 }),
  lib_lobby: window({ pier: .12, glass: .16, side: 0, sill: .05, head: .2, panes: [2, 2], line: .04, frame: '#aeb8b4', pane: '#2b5753', lit: .75, blind: 0 }),
  lib_vent: window({ pier: 0, glass: .2, side: .1, sill: .6, head: .58, panes: [2, 1], line: .045, mirror: .3, frame: '#cbc8c1', pane: '#5d6266', lit: .1, blind: 0 }),
  lib_niche: window({ pier: .27, band: 1.18, panel: .2, glass: .34, side: .06, sill: .66, head: .03, panes: [4, 1], line: .025, fill: '#c4c1ba', frame: '#7f9896', pane: '#1f7c84', lit: .3, blind: 0 }),
  lib_small: window({ pier: .3, glass: .16, side: 0, sill: 1.05, head: .75, panes: [1, 1], frame: '#8c918b', pane: '#3b5753', blind: 0 }),

  // --- 학생회관: long bands of green glass between broad cream parapets, a floor with lilac curtains
  stu_strip: window({ pier: .035, glass: .2, side: 0, sill: .62, head: .22, panes: [2, 1], line: .045, frame: '#dce9e2', pane: '#3f8d80', lit: .5, blind: .12 }),
  stu_ribbon: window({ pier: 0, glass: .1, side: 0, sill: 0, head: 0, panes: [4, 3], line: .04, frame: '#fbfdfa', pane: '#55a092', lit: .5, blind: .1 }),
  stu_band: window({ pier: 0, glass: .05, side: 0, sill: 0, head: 0, panes: [12, 1.28], line: .03, frame: '#e2ede6', pane: '#46897e', lit: .6, blind: 0 }),
  stu_lilac: window({ pier: .02, glass: .14, side: 0, sill: 0, head: 0, panes: [9, 3], line: .045, frame: '#fbfafd', pane: '#9a90bd', lit: .6, blind: 0 }),
  stu_house: window({ pier: .02, glass: .01, side: 0, sill: .02, head: .02, panes: [1, 2], line: .02, frame: '#83887c', pane: '#c4c7a4', lit: 0, blind: 0 }),
  stu_white: window({ pier: .03, glass: .01, side: 0, sill: .03, head: .03, panes: [1, 2], line: .03, frame: '#f4f5f1', pane: '#b9cbc9', lit: 0, blind: 0 }),
  stu_small: window({ pier: .42, glass: .17, side: .02, sill: .8, head: .5, panes: [2, 1], line: .045, frame: '#dce6e0', pane: '#3f8579', blind: .24 }),
  stu_lobby: window({ pier: .1, glass: .1, side: 0, sill: .06, head: .16, panes: [2, 1], line: .04, frame: '#cdd8d1', pane: '#27403e', mirror: .5, lit: .8, blind: 0 }),
  stu_slit: window({ pier: .02, glass: .14, side: 0, sill: .03, head: .03, panes: [1, 2], line: .035, frame: '#c6d0cc', pane: '#3b5f5e', mirror: .8, blind: 0 }),
  stu_slot: window({ pier: .3, glass: .2, side: 0, sill: .3, head: .3, panes: [1, 2], line: .035, frame: '#cdd6cd', pane: '#3a5f5b', lit: .4, blind: 0 }),

  // --- 6·9호관
  six_arch: window({ pier: .15, glass: .55, side: 0, sill: .02, head: .02, arch: 2.9, panes: [5, 15], line: .03, frame: '#9b958d', pane: '#3a322d', mirror: .3, lit: .3, blind: .36 }),
  six_wing: window({ pier: .24, glass: .55, side: 0, sill: .02, head: .02, arch: 1, panes: [7, 16], line: .028, frame: '#8f9190', pane: '#34302d', mirror: .3, lit: .3, blind: 0 }),
  six_bars: window({ pier: .02, glass: .14, side: 0, sill: 0, head: 0, panes: [4, 3], line: .03, frame: '#9b958d', pane: '#3a322d', mirror: .3, lit: .3, blind: 0 }),
  six_link: window({ pier: .06, glass: .06, side: 0, sill: 0, head: 0, panes: [4, 12], line: .025, frame: '#2b5f8f', pane: '#1d5684', mirror: .4, lit: .2, blind: 0 }),
  six_slit: window({ pier: .56, glass: .06, side: 0, sill: .3, head: .2, panes: [2, 1], line: .03, frame: '#d5d7d6', pane: '#3a3d3e', mirror: .3, lit: 0, blind: 0 }),
  six_back: window({ pier: .5, glass: .16, side: .1, sill: .8, head: .5, panes: [3, 1], frame: '#dfe3e0', pane: '#3a4a4e' }),

  // --- 하이테크센터: `band` and `fill` are the two tones of its stone
  tech_stone: window({ pier: 0, band: .6, glass: 0, side: 99, sill: 0, head: 0, line: 0, fill: '#ebe1d8', lit: 0, blind: 0 }),
  tech_row: window({ pier: .1, panel: .05, glass: .15, side: .02, sill: .5, head: .26, panes: [2, 1.2], line: .03, fill: '#dcc5b7', frame: '#dfe6e2', pane: '#4a9d95', blind: .2 }),
  tech_wing: window({ pier: .1, glass: .15, side: 0, sill: .57, head: .18, panes: [2, 1.2], line: .03, frame: '#dfe6e2', pane: '#4a9d95', blind: .2 }),
  tech_tall: window({ pier: .1, glass: .15, side: 0, sill: .33, head: .18, panes: [2, 1.45], line: .03, frame: '#dfe6e2', pane: '#4a9d95', blind: .2 }),
  tech_pair: window({ pier: .12, glass: .15, side: 0, sill: .36, head: .18, panes: [1, 1.3], line: .03, frame: '#dfe6e2', pane: '#4f9184', blind: .24 }),
  tech_small: window({ pier: .02, glass: .12, side: 0, sill: .98, head: .55, panes: [1, 1], frame: '#6d7672', pane: '#33504f', blind: 0 }),
  tech_strip: window({ pier: 0, glass: .06, side: 0, sill: 0, head: 0, panes: [3, 1.45], line: .035, frame: '#e2eae6', pane: '#2b6c66', lit: .4, blind: 0 }),
  tech_low: window({ pier: .25, glass: .12, side: 0, sill: 0, head: 0, panes: [1, 1], line: .05, frame: '#c9d2cd', pane: '#3b5654', mirror: .4, lit: .2, blind: 0 }),
  tech_louvre: window({ pier: .06, glass: .1, side: 0, sill: .04, head: .04, panes: [1, 11], line: .032, frame: '#eceeea', pane: '#5f747d', mirror: .8, lit: 0, blind: 0 }),

  // --- 서호관
  west_row: window({ pier: 0, band: .06, panel: .02, glass: .08, side: .19, sill: .84, head: .24, panes: [2, 1], line: .03, fill: '#efd8cf', frame: '#d3dcd8', pane: '#47817a', blind: .3 }),
  west_strip: window({ pier: 0, glass: .1, side: 0, sill: 0, head: 0, panes: [2, 1], line: .022, frame: '#86a99e', pane: '#2c5c52', lit: .4, blind: 0 }),
  west_floor: window({ pier: 0, glass: .1, side: 0, sill: 0, head: 0, panes: [2, 1], line: .022, frame: '#a5d6c4', pane: '#4fae90', mirror: .5, lit: .4, blind: 0 }),
  west_shop: window({ pier: .04, glass: .08, side: 0, sill: .05, head: .05, panes: [1, 1], line: .02, frame: '#e6e9e6', pane: '#41605f', lit: .8, blind: 0 }),
  west_gable: window({ pier: .3, glass: .16, side: .1, sill: .8, head: .6, panes: [2, 1], frame: '#8b8c86', pane: '#2f5a58' }),

  // --- 김현태 인하드림센터 and the other two
  dream_slit: window({ pier: .55, glass: .13, side: 0, sill: .08, head: .1, panes: [1, 3], line: .028, frame: '#cfd3cf', pane: '#21668a', lit: .3, blind: .12 }),
  dream_slot: window({ pier: .01, glass: .13, side: 0, sill: .08, head: .1, panes: [1, 3], line: .028, frame: '#cfd3cf', pane: '#21668a', lit: .3, blind: .12 }),
  dream_glass: window({ pier: 0, glass: .06, side: 0, sill: 0, head: 0, panes: [2, 1], line: .03, frame: '#3f5f74', pane: '#1d4a66', mirror: .7, lit: .6, blind: 0 }),
  dream_plain: window({ pier: .36, glass: .16, side: .06, sill: .85, head: .42, panes: [2, 1], frame: '#e3e6e2', pane: '#3b7078' }),

  // --- 현경체육관
  gym_front: window({ pier: .13, glass: .35, side: 0, sill: 0, head: .1, panes: [3, 1], line: .035, frame: '#3b4146', pane: '#33424a', lit: .8, blind: 0 }),
  gym_side: window({ pier: .16, panel: .14, glass: .14, side: 99, sill: 0, head: 0, line: 0, fill: '#d8d4c9', lit: 0, blind: 0 }),

  // --- 로스쿨관, 평생교육관, 학군단, C호관: white walls
  law: window({ pier: .15, glass: .12, side: .02, sill: .74, head: .54, panes: [1, 2], line: .03, frame: '#dfe6e2', pane: '#4b7a7c', blind: .85 }),
  law_balcony: window({ pier: 0, band: .45, glass: .9, side: 0, sill: .48, head: 0, panes: [2, 1], line: 0, mirror: 0, frame: '#eceae2', pane: '#dfe5e6', lit: 0, blind: 0 }),
  law_door: window({ pier: .05, glass: .08, side: 0, sill: .02, head: .06, panes: [2, 1], line: .05, frame: '#dbe6e2', pane: '#1f4e4a', lit: .8, blind: 0 }),
  law_glass: window({ pier: .03, glass: .06, side: 0, sill: 0, head: 0, panes: [2, 2], line: .03, frame: '#cfe0da', pane: '#2b7d72', lit: .5, blind: .05 }),
  ribbon: window({ pier: .12, glass: .22, side: .02, sill: .82, head: .5, panes: [4, 1], line: .04, frame: '#6f7c80', pane: '#30434a' }),
  small: window({ pier: .4, glass: .16, side: .08, sill: .8, head: .5, panes: [2, 1], frame: '#e3e6e4', pane: '#3d565c' }),

  // --- 나빌레관: open galleries before pale yellow walls
  gallery: window({ pier: .17, band: .44, panel: .3, glass: 1.1, side: 0, sill: .5, head: 0, panes: [2, 1], line: 0, mirror: 0, frame: '#a3b2ba', pane: '#ece8b6', lit: 0, blind: 0 }),
  arcade: window({ pier: .17, band: .44, panel: .3, glass: 1.1, side: 0, sill: 0, head: 0, panes: [2, 1], line: 0, mirror: 0, frame: '#a3b2ba', pane: '#e6e2b0', lit: 0, blind: 0 }),

  // --- 제1·2생활관
  dorm: window({ pier: .5, glass: .16, side: .02, sill: .78, head: .62, panes: [2, 2], line: .045, frame: '#f2f4f2', pane: '#47636c', blind: .45 }),
  dorm_stair: window({ pier: .02, glass: .08, side: 0, sill: .2, head: .04, panes: [3, 1], line: .03, frame: '#dfe5da', pane: '#557f6e', lit: .6, blind: 0 }),
  dorm_court: window({ pier: .02, glass: .06, side: 0, sill: 0, head: .02, panes: [3, 4], line: .02, frame: '#b9c6ba', pane: '#33564a', lit: .5, blind: 0 }),
  dorm_small: window({ pier: .46, glass: .14, side: 0, sill: .18, head: .68, panes: [2, 2], line: .025, frame: '#e9ece9', pane: '#3b5560', blind: .3 }),
  dorm_brick: window({ pier: .28, band: .5, panel: .02, glass: .14, side: .13, sill: .18, head: .14, panes: [2, 2], line: .025, fill: '#f0f0ec', frame: '#e9ece9', pane: '#3b5560', blind: .3 }),
  dorm_tall: window({ pier: .56, glass: .16, side: .02, sill: .72, head: .52, panes: [2, 2], line: .05, frame: '#f4f4f0', pane: '#3f6d74', blind: .45 }),
  dorm_bands: window({ pier: 0, band: .3, glass: .12, side: 0, sill: 0, head: 0, panes: [4, 1], line: .025, frame: '#7fb0ac', pane: '#2c6f6c', lit: .5, blind: 0 }),

  // --- the houses around the campus (neighbour-houses.js)
  home: window({ pier: .24, glass: .15, side: .02, sill: .5, head: .28, panes: [3, 1], line: .04, frame: '#f1f1ea', pane: '#4c7884', lit: .42, blind: .42 }),
  home_small: window({ pier: .56, glass: .14, side: .04, sill: .68, head: .36, panes: [2, 1], line: .045, frame: '#eef0ea', pane: '#456b78', lit: .36, blind: .4 }),
  home_stair: window({ pier: .3, glass: .1, side: 0, sill: .3, head: .3, panes: [2, 1], line: .04, frame: '#e9efec', pane: '#6fa0a8', lit: .6, blind: 0 }),
  shop: window({ pier: .09, glass: .24, side: 0, sill: .12, head: .16, panes: [3, 1], line: .035, frame: '#57656a', pane: '#33565e', lit: .85, blind: .06 }),
  shutter: surface(KIND.wall, { line: .015, fill: '#77868a' }),
  office: window({ pier: .3, glass: .16, side: .02, sill: .58, head: .34, panes: [2, 1], line: .04, frame: '#e6ebe8', pane: '#3f6f7d', lit: .4, blind: .22 }),
  office_band: window({ pier: .05, glass: .14, side: 0, sill: .6, head: .26, panes: [2, 1], line: .04, frame: '#dbe4e4', pane: '#38697a', lit: .45, blind: .2 }),
  school_frames: window({ pier: .2, glass: .12, side: .02, sill: .56, head: .3, panes: [2, 1], line: .1, frame: '#f7f8f5', pane: '#48717c', lit: .3, blind: .3 }),
  school: window({ pier: .2, glass: .18, side: .02, sill: .72, head: .36, panes: [4, 1], line: .04, frame: '#edf2ef', pane: '#3f8398', lit: .3, blind: .26 }),
  balcony: window({ pier: .1, band: .12, glass: .26, side: .02, sill: .46, head: .12, panes: [4, 1], line: .035, frame: '#f0f2ee', pane: '#5b8d98', lit: .45, blind: .3 }),
  tower_glass: window({ pier: .08, band: .2, glass: .1, side: 0, sill: .3, head: .06, panes: [2, 1], line: .035, frame: '#dfe9ea', pane: '#4d8ba1', lit: .5, blind: .12 }),

  // --- 4호관
  four: window({ pier: .2, glass: .18, side: .08, sill: .75, head: .45, panes: [3, 1], frame: '#dfe4e4', pane: '#2f5460' }),
  four_bars: window({ pier: .22, glass: .2, side: .04, sill: .55, head: .3, panes: [8, 2], line: .03, frame: '#8a9296', pane: '#3b4a50' }),
  four_row: window({ pier: .3, glass: .14, side: .02, sill: .16, head: .14, panes: [2, 1], line: .03, frame: '#c9ccca', pane: '#34474d', blind: 0 }),
  four_small: window({ pier: .5, glass: .12, side: .2, sill: .62, head: .52, panes: [2, 1], frame: '#dfe2e0', pane: '#3a5058' }),
  four_dark: window({ pier: .06, glass: .2, side: 0, sill: .35, head: .25, panes: [2, 1], fill: '#6d7577', frame: '#56636a', pane: '#22424f' }),

  // --- 비룡탑: stones set close together
  ashlar: surface(KIND.wall, { line: .0075, fill: '#aaa394' }),

  // --- the guard's booth at the main gate, where somebody is always awake
  booth: window({ pier: .12, glass: .3, side: .05, sill: .02, head: .1, panes: [2, 1], frame: '#4c585c', pane: '#26373e', lit: 1, blind: 0 }),
  // --- the tall house beside 소성로: pale panels on its dark base
  panels: window({ pier: .24, glass: .02, side: 0, sill: .16, head: .3, panes: [1, 1], line: 0, mirror: 0, frame: '#d6d8d5', pane: '#e2e3df', lit: 0, blind: 0 })
};

export const STYLES = Object.freeze(TABLE);
const NAMES = Object.keys(TABLE), IDS = new Map(NAMES.map((name, i) => [name, i]));
if (NAMES.length > 128) throw new Error('The shader counts up to 128 styles');
export const styleId = name => { const id = IDS.get(name); if (id === undefined) throw new Error(`No such building style: ${name}`); return id; };

/** Six texels per style; the order is that of vAcMake0 to vAcMake5 in building-shader.js. */
export const STYLE_TEXELS = 6;
const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
export function stylePixels() {
  return Float32Array.from(Object.values(TABLE).flatMap(({ kind, pier, band, panel, glass, side, sill, head, arch, panes, line, mirror, fill, frame, pane, lit, blind }) => [
    pier, panel, glass, kind,
    side, sill, head, arch,
    ...panes, line, mirror,
    ...(fill ? linear(fill) : [-1, -1, -1]), lit,
    ...linear(frame), blind,
    ...linear(pane), band
  ]));
}
