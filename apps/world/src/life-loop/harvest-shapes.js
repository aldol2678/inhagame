// Small practice props in the same block mesh as the yard. Each pile and each tool is one mesh.
const prism = (at, size, color, sides = 8) => ({ shape: "prism", at, size, color, sides });
const STEEL = "#466581", EDGE = "#c7e5ed", BRASS = "#e7ad4d", OAK = "#b5743d";

/** A bundle of three logs. Both cut faces have a pale sapwood ring and darker heartwood. */
export function logPile() {
  const parts = [];
  for (const [y, z, dx, bark] of [[.14, -.14, -.025, "#784129"], [.14, .14, .02, "#915435"], [.38, 0, 0, "#a95f32"]]) {
    const round = (x, length, r, color) => ({ ...prism([x + dx, y, z], [r, length, r], color), roll: -90 });
    parts.push(round(-.38, .76, .14, bark), round(-.383, .766, .119, "#f9d894"),
      round(-.386, .772, .084, "#d89052"), round(-.389, .778, .057, "#f8bf72"));
    for (const x of [-.24, .2]) parts.push(round(x - dx, .04, .144, "#256ca0"));
  }
  return parts;
}

export function oreVein() {
  const parts = [
    { ...prism([.03, -.015, -.04], [.36, .33, .24], "#596477", 7), yaw: 21 },
    { ...prism([-.22, 0, .13], [.22, .24, .15], "#747c8c", 6), pitch: 10 },
    prism([.26, 0, .18], [.165, .18, .1], "#414859", 5)
  ];
  // Blue iron facets and a light-catching cap on each crystal.
  for (const [x, z, h, tilt, color] of [[-.2, -.1, .43, 18, STEEL], [.03, 0, .57, 3, "#518cb2"], [.14, -.11, .44, -24, "#356990"], [-.08, .21, .35, 10, "#75abc6"]]) {
    const a = tilt * Math.PI / 180;
    parts.push({ ...prism([x, 0, z], [.13, h, .094], color, 5), roll: tilt },
      { ...prism([x - h * Math.sin(a), h * Math.cos(a), z], [.094, .08, .017], EDGE, 5), roll: tilt });
  }
  return parts;
}

export const woodChip = () => [{ at: [0, 0, 0], size: [.075, .16, .045], taper: [.45, 1], color: "#f5bd6f" }];
export const ironShard = () => [prism([0, 0, 0], [.04, .12, .067], "#70b4df", 5), prism([0, .12, 0], [.067, .05, .01], EDGE, 5)];
export function remnants(bit) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.4, r = .12 + (i % 3) * .1;
    return { ...bit()[0], at: [Math.sin(a) * r, .03, Math.cos(a) * r], yaw: i * 138, pitch: 77 };
  });
}

// Tool pivots at the palm, handle up local Y and blade towards +Z.
const handle = () => [prism([0, -.09, 0], [.022, .53, .023], OAK),
  prism([0, -.1, 0], [.026, .15, .026], "#874625"), prism([0, .316, 0], [.026, .036, .026], BRASS)];
export const axe = () => [
  ...handle(), { at: [0, .35, 0], size: [.07, .1, .15], color: STEEL },
  { at: [0, .4, .05], size: [.065, .12, .095], pitch: 90, taper: [.5, 1.95], color: "#ca4829" },
  { at: [0, .4, .17], size: [.033, .032, .185], pitch: 90, taper: [.25, 1.08], color: EDGE }
];
export const pickaxe = () => [
  ...handle(), { at: [0, .354, 0], size: [.08, .09, .155], color: STEEL },
  ...[-1, 1].flatMap(side => [
    { at: [0, .4, side * .066], size: [.073, .126, .083], pitch: side * 100, taper: .73, color: STEEL },
    { at: [0, .379, side * .187], size: [.055, .103, .062], pitch: side * 120, taper: .09, color: EDGE }
  ])
];
