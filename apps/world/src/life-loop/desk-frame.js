// The front faces +Z, as on the workbench. Its print is inlaid between a linen mat and
// walnut rails. The back has a brass hinge and a sloped support, both inside the foot.
export const PRINT = Object.freeze({ width: .36, height: .275, y: .177, z: .051 });

export function deskFrame() {
  const walnut = "#75442f", oak = "#bd7948", brass = "#f3c571";
  const box = (x, y, z, width, height, depth, color) => ({ at: [x, y, z], size: [width, height, depth], color });
  const parts = [
    box(0, .008, .026, .438, .338, .028, walnut),
    box(0, .027, .042, .397, .3, .012, "#fff3cd"),
    box(0, .148, .006, .088, .058, .018, walnut),
    box(0, .189, -.003, .102, .019, .022, brass),
    { ...box(0, .012, -.07, .077, .197, .018, oak), pitch: 21 },
    box(0, 0, -.07, .102, .016, .032, walnut)
  ];
  for (const sign of [-1, 1]) {
    parts.push(
      box(sign * .208, .009, .046, .024, .336, .034, oak),
      box(sign * .193, .032, .052, .006, .29, .011, brass),
      box(sign * .157, 0, .027, .069, .012, .056, walnut)
    );
    for (const y of [.009, .321]) parts.push(box(sign * .208, y, .064, .024, .024, .004, brass));
  }
  for (const y of [.009, .321]) parts.push(box(0, y, .046, .392, .024, .034, oak));
  return parts;
}
