// What the walls, windows and roofs of the campus are made of. One row per
// style; the vertex shader reads the row and hands it on. Lengths are campus
// units (about two metres), counted inside one bay of one floor.

export const KIND = Object.freeze({ wall: 0, window: 1, roof: 2, seam: 3, solar: 4, pane: 5 });

/**
 * A window: `pier` half the width of the upright between two bays, `band` the
 * strip above every floor, both in the plane of the wall; `panel` how far the
 * wall between them lies back, `glass` how far the window does. `side`, `sill`
 * and `head` keep the opening off the panel's edges. `arch` 1 rounds its top.
 * `panes` counts the panes, `line` is half the width of a bar between them.
 * `mirror` 0 leaves the glass out: an open gallery with a railing up to the sill.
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
  two_fins: window({ pier: .13, panel: .24, glass: .34, side: .1, sill: .98, head: .1, panes: [3, 2], line: .035, fill: '#8d8a80', frame: '#e6e6df', pane: '#4f7d84' }),
  two_base: window({ pier: .3, glass: .3, side: .12, sill: .75, head: .55, panes: [5, 1], fill: '#dcd8cd', frame: '#6f7a7c', pane: '#33505a' }),
  two_slab: window({ pier: .5, glass: .22, side: .18, sill: .55, head: .55, panes: [2, 1], frame: '#e9ebe7', pane: '#2f5660' }),
  two_grid: window({ pier: .1, band: .16, panel: .3, glass: .38, side: .06, sill: .72, head: .1, panes: [3, 1], fill: '#c9c4bb', frame: '#eceae3', pane: '#4b6f78' }),
  two_slot: window({ pier: .5, glass: .16, side: .1, sill: .5, head: .3, panes: [1, 2], frame: '#dfe3e0', pane: '#3b6268' }),
  two_tall: window({ pier: .12, glass: .18, side: .06, sill: .25, head: .2, panes: [2, 3], line: .035, frame: '#cfd6d6', pane: '#2e4f58' }),
  two_door: window({ pier: .12, glass: .5, side: .05, sill: .02, head: .1, panes: [2, 1], frame: '#4c585c', pane: '#26373e', blind: 0 }),
  two_brown: window({ pier: .24, band: .1, panel: .1, glass: .2, side: .1, sill: .95, head: .35, panes: [2, 1], fill: '#b98a7c', frame: '#dcdcd6', pane: '#34525a' }),
  two_north: window({ pier: .22, glass: .16, side: .1, sill: .72, head: .42, panes: [3, 1], frame: '#e6ebe7', pane: '#35756f' }),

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
  sixty_base: window({ pier: .06, glass: .4, side: 0, sill: .05, head: .2, panes: [2, 1], line: .035, frame: '#7f898c', pane: '#2c4247', lit: .6, blind: 0 }),

  // --- 본관: pale stone; deep windows behind the columns, glass grids in the two blocks beside them
  hall_deep: window({ pier: .13, glass: .3, side: .02, sill: .74, head: .13, panes: [3, 1], line: .045, frame: '#e3e8e3', pane: '#3d7f7b', blind: .34 }),
  hall_grid: window({ pier: 0, glass: .3, side: 0, sill: 0, head: 0, panes: [4, 9], line: .05, frame: '#e2e9e4', pane: '#3c8283', lit: .42, blind: .12 }),
  hall_wing: window({ pier: .27, panel: .13, glass: .25, side: .03, sill: .86, head: .12, panes: [2, 1], line: .045, fill: '#cfc8bb', frame: '#dfe5e0', pane: '#44706f', blind: .3 }),
  hall_ribbon: window({ pier: .06, glass: .34, side: 0, sill: .98, head: .1, panes: [4, 1], line: .035, frame: '#7e8987', pane: '#37464a' }),
  hall_door: window({ pier: .04, glass: .05, side: 0, sill: .06, head: .12, panes: [2, 1], line: .045, frame: '#eef0ec', pane: '#2f5f63', lit: .7, blind: 0 }),
  hall_strip: window({ pier: .05, glass: .3, side: 0, sill: 0, head: 0, panes: [2, 3], line: .04, frame: '#8fa7a2', pane: '#2f5d5d', lit: .4, blind: 0 }),

  // --- 정석학술정보관: cream stone, green glass with white fins
  lib_window: window({ pier: .3, glass: .17, side: .04, sill: .52, head: .84, panes: [2, 1], line: .05, frame: '#c9c2b3', pane: '#3f9580', blind: .3 }),
  lib_glass: window({ pier: 0, band: .13, glass: .05, side: 0, sill: 0, head: 0, panes: [2, 3], line: .028, frame: '#8fc4b7', pane: '#16504f', lit: .45, blind: 0 }),
  lib_light: window({ pier: 0, band: .12, glass: .05, side: 0, sill: 0, head: 0, panes: [3, 2], line: .032, frame: '#c4e6da', pane: '#3f9c8a', lit: .45, blind: 0 }),
  lib_cap: window({ pier: 0, band: .1, glass: .04, side: 0, sill: 0, head: 0, panes: [3, 1], line: .035, frame: '#2b7f75', pane: '#33ab9b', lit: .3, blind: 0 }),
  lib_terrace: window({ pier: 0, band: 1.02, glass: .5, side: 0, sill: 0, head: 0, panes: [6, 1], line: .03, frame: '#41504f', pane: '#264644', mirror: .7, lit: .4, blind: 0 }),
  lib_lobby: window({ pier: .12, glass: .16, side: 0, sill: .05, head: .2, panes: [2, 2], line: .04, frame: '#aeb8b4', pane: '#2b5753', lit: .75, blind: 0 }),
  lib_small: window({ pier: .3, glass: .16, side: 0, sill: 1.05, head: .75, panes: [1, 1], frame: '#8c918b', pane: '#3b5753', blind: 0 }),

  // --- 학생회관: long bands of green glass between broad cream parapets, a floor with lilac curtains
  stu_strip: window({ pier: .035, glass: .2, side: 0, sill: .62, head: .22, panes: [2, 1], line: .045, frame: '#dce9e2', pane: '#3f8d80', lit: .5, blind: .12 }),
  stu_ribbon: window({ pier: .03, glass: .16, side: 0, sill: 0, head: 0, panes: [4, 2], line: .035, frame: '#e2ede6', pane: '#3f9184', lit: .5, blind: .1 }),
  stu_band: window({ pier: .02, glass: .14, side: 0, sill: 0, head: 0, panes: [12, 2], line: .03, frame: '#e2ede6', pane: '#3f9184', lit: .6, blind: 0 }),
  stu_lilac: window({ pier: .02, glass: .14, side: 0, sill: 0, head: 0, panes: [9, 3], line: .045, frame: '#f4f2f6', pane: '#8b8eb6', lit: .6, blind: 0 }),
  stu_house: window({ pier: .02, glass: .01, side: 0, sill: .02, head: .02, panes: [1, 2], line: .02, frame: '#83887c', pane: '#c4c7a4', lit: 0, blind: 0 }),
  stu_white: window({ pier: .03, glass: .01, side: 0, sill: .03, head: .03, panes: [1, 2], line: .03, frame: '#f4f5f1', pane: '#b9cbc9', lit: 0, blind: 0 }),
  stu_small: window({ pier: .42, glass: .17, side: .02, sill: .8, head: .5, panes: [2, 1], line: .045, frame: '#dce6e0', pane: '#3f8579', blind: .24 }),
  stu_lobby: window({ pier: .1, glass: .1, side: 0, sill: .06, head: .16, panes: [2, 1], line: .04, frame: '#cdd8d1', pane: '#2c5c58', lit: .8, blind: 0 }),
  stu_slit: window({ pier: .02, glass: .14, side: 0, sill: .3, head: .3, panes: [1, 2], line: .035, frame: '#a9bdb6', pane: '#33605c', blind: 0 }),
  stu_slot: window({ pier: .3, glass: .2, side: 0, sill: .3, head: .3, panes: [1, 2], line: .035, frame: '#cdd6cd', pane: '#3a5f5b', lit: .4, blind: 0 }),

  // --- 6·9호관
  six_arch: window({ pier: .15, glass: .55, side: 0, sill: .02, head: .02, arch: 1, panes: [5, 11], line: .035, frame: '#4c443c', pane: '#2d2825', mirror: .55, lit: .3, blind: 0 }),
  six_bars: window({ pier: .02, glass: .14, side: 0, sill: 0, head: 0, panes: [4, 3], line: .035, frame: '#4c443c', pane: '#2d2825', mirror: .55, lit: .3, blind: 0 }),
  six_back: window({ pier: .5, glass: .16, side: .1, sill: .8, head: .5, panes: [3, 1], frame: '#dfe3e0', pane: '#3a4a4e' }),

  // --- 하이테크센터: `band` and `fill` are the two tones of its stone
  tech_stone: window({ pier: 0, band: .62, glass: 0, side: 99, sill: 0, head: 0, line: 0, fill: '#e9e4d9', lit: 0, blind: 0 }),
  tech_wing: window({ pier: .24, glass: .2, side: .02, sill: .82, head: .34, panes: [4, 1], line: .045, frame: '#dfe7e4', pane: '#358983', blind: .4 }),
  tech_tower: window({ pier: .36, glass: .2, side: .02, sill: .62, head: .3, panes: [4, 1], line: .06, frame: '#e6e6de', pane: '#358983', blind: .34 }),
  tech_small: window({ pier: .28, glass: .12, side: 0, sill: .9, head: .55, panes: [1, 1], frame: '#6d7672', pane: '#33504f', blind: 0 }),
  tech_strip: window({ pier: .03, glass: .1, side: 0, sill: 0, head: .03, panes: [3, 2], line: .03, frame: '#8fb0aa', pane: '#255f5c', lit: .4, blind: 0 }),
  tech_louvre: window({ pier: .06, glass: .3, side: 0, sill: 0, head: .1, panes: [1, 1], line: .01, frame: '#aeb4b3', pane: '#8b9493', mirror: .1, lit: 0, blind: 0 }),

  // --- 서호관
  west_pink: window({ pier: 0, band: .13, panel: .1, glass: .24, side: .26, sill: .8, head: .36, panes: [2, 2], line: .035, fill: '#dcbcae', frame: '#cfd8d4', pane: '#2f7f7a', blind: .42 }),
  west_strip: window({ pier: .04, glass: .16, side: 0, sill: 0, head: 0, panes: [3, 1], line: .03, frame: '#a8cfc6', pane: '#2b7a70', lit: .4, blind: 0 }),
  west_gable: window({ pier: .3, glass: .16, side: .1, sill: .8, head: .6, panes: [2, 1], frame: '#8b8c86', pane: '#2f5a58' }),

  // --- 김현태 인하드림센터 and the other two
  dream: window({ pier: .44, band: .1, panel: .05, glass: .18, side: .02, sill: .3, head: .12, panes: [1, 2], line: .03, fill: '#dcd7cb', frame: '#3d555c', pane: '#205a66', blind: .1 }),
  dream_strip: window({ pier: 0, glass: .1, side: 0, sill: 0, head: 0, panes: [2, 1], line: .04, frame: '#4d6a72', pane: '#1f4d5a', lit: .5, blind: 0 }),
  dream_plain: window({ pier: .36, glass: .16, side: .06, sill: .85, head: .42, panes: [2, 1], frame: '#e3e6e2', pane: '#3b7078' }),

  // --- 현경체육관
  gym_front: window({ pier: .13, glass: .35, side: 0, sill: 0, head: .1, panes: [3, 1], line: .035, frame: '#3b4146', pane: '#33424a', lit: .8, blind: 0 }),
  gym_side: window({ pier: .16, panel: .14, glass: .14, side: 99, sill: 0, head: 0, line: 0, fill: '#d8d4c9', lit: 0, blind: 0 }),

  // --- 로스쿨관, 평생교육관, 학군단, C호관: white walls
  law: window({ pier: .34, glass: .18, side: .04, sill: .8, head: .46, panes: [2, 1], frame: '#e3eae6', pane: '#35716f' }),
  law_door: window({ pier: .05, glass: .08, side: 0, sill: .02, head: .06, panes: [2, 1], line: .05, frame: '#dbe6e2', pane: '#1f4e4a', lit: .8, blind: 0 }),
  law_glass: window({ pier: .03, glass: .06, side: 0, sill: 0, head: 0, panes: [2, 2], line: .03, frame: '#cfe0da', pane: '#2b7d72', lit: .5, blind: .05 }),
  ribbon: window({ pier: .12, glass: .22, side: .02, sill: .82, head: .5, panes: [4, 1], line: .04, frame: '#6f7c80', pane: '#30434a' }),
  small: window({ pier: .4, glass: .16, side: .08, sill: .8, head: .5, panes: [2, 1], frame: '#e3e6e4', pane: '#3d565c' }),

  // --- 나빌레관: open galleries before pale yellow walls
  gallery: window({ pier: .16, band: .42, glass: 1.1, side: 0, sill: .52, head: 0, panes: [1, 1], line: 0, mirror: 0, frame: '#a3b2ba', pane: '#eee2ae', lit: 0, blind: 0 }),

  // --- 제1·2생활관
  dorm: window({ pier: .5, glass: .16, side: .02, sill: .78, head: .62, panes: [2, 2], line: .045, frame: '#f2f4f2', pane: '#47636c', blind: .45 }),
  dorm_stair: window({ pier: .02, glass: .08, side: 0, sill: .22, head: .04, panes: [3, 1], line: .035, frame: '#e7efee', pane: '#6fa3a6', lit: .6, blind: 0 }),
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
  school: window({ pier: .2, glass: .18, side: .02, sill: .72, head: .36, panes: [4, 1], line: .04, frame: '#edf2ef', pane: '#3f8398', lit: .3, blind: .26 }),
  balcony: window({ pier: .1, band: .12, glass: .26, side: .02, sill: .46, head: .12, panes: [4, 1], line: .035, frame: '#f0f2ee', pane: '#5b8d98', lit: .45, blind: .3 }),
  tower_glass: window({ pier: .08, band: .2, glass: .1, side: 0, sill: .3, head: .06, panes: [2, 1], line: .035, frame: '#dfe9ea', pane: '#4d8ba1', lit: .5, blind: .12 }),

  // --- 4호관
  four: window({ pier: .2, glass: .18, side: .08, sill: .75, head: .45, panes: [3, 1], frame: '#dfe4e4', pane: '#2f5460' }),
  four_bars: window({ pier: .22, glass: .2, side: .04, sill: .55, head: .3, panes: [8, 2], line: .03, frame: '#8a9296', pane: '#3b4a50' }),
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
