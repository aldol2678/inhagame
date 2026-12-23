import { CANAL_FRAME, toCanal } from './pool-frame.js';

// What stands beside the water, seen from the side, as two long strips. The
// canal mirrors these instead of drawing the campus a second time.

export const MIRROR = Object.freeze({ width: 1024, rowHeight: 80, halfSpan: 48, height: 8, plane: 12.7 });

const clamp01 = value => Math.min(1, Math.max(0, value));

/** RGBA rows, west bank first. R tone, G autumn colour, B lamp light, A cover. */
export function paintMirror({ trees, lamps }) {
  const { width, rowHeight, halfSpan, height } = MIRROR, data = new Uint8Array(width * rowHeight * 2 * 4);
  const stepA = halfSpan * 2 / width, stepY = height / rowHeight;
  const put = (row, a, y, ra, ry, shade) => {
    const i0 = Math.max(0, Math.floor((a - ra + halfSpan) / stepA)), i1 = Math.min(width - 1, Math.ceil((a + ra + halfSpan) / stepA));
    const j0 = Math.max(0, Math.floor((y - ry) / stepY)), j1 = Math.min(rowHeight - 1, Math.ceil((y + ry) / stepY));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const u = ((i + .5) * stepA - halfSpan - a) / ra, v = ((j + .5) * stepY - y) / ry;
      const cover = clamp01((1 - Math.max(Math.abs(u), Math.abs(v)) * (shade.box ? 1 : 0) - (shade.box ? 0 : Math.hypot(u, v))) * Math.min(ra / stepA, ry / stepY) + .5);
      if (cover <= 0) continue;
      // Row 0 of the strip is the top of the picture.
      const k = ((row * rowHeight) + (rowHeight - 1 - j)) * width + i, value = shade.tone(u, v);
      data[k * 4] = Math.round(data[k * 4] + (clamp01(value) * 255 - data[k * 4]) * cover);
      data[k * 4 + 1] = Math.round(data[k * 4 + 1] + (shade.warm * 255 - data[k * 4 + 1]) * cover);
      data[k * 4 + 2] = Math.round(data[k * 4 + 2] + (shade.lamp * 255 - data[k * 4 + 2]) * cover);
      data[k * 4 + 3] = Math.max(data[k * 4 + 3], Math.round(cover * 255));
    }
  };
  const things = [];
  for (const tree of trees) {
    const { a, b } = toCanal(tree.x, tree.z), side = Math.abs(b) - CANAL_FRAME.halfWidth;
    if (side > 24 || Math.abs(a) > halfSpan + 3) continue;
    // Trees behind the first row look smaller from the water.
    things.push({ row: b < 0 ? 0 : 1, a, distance: side, scale: Math.min(1.1, (MIRROR.plane - CANAL_FRAME.halfWidth) / side), tree });
  }
  for (const { pole, head } of lamps) {
    const { a, b } = toCanal(pole.x, pole.z), side = Math.abs(b) - CANAL_FRAME.halfWidth;
    if (side < 1 || side > 14) continue;
    things.push({ row: b < 0 ? 0 : 1, a, distance: side, scale: Math.min(1.6, (MIRROR.plane - CANAL_FRAME.halfWidth) / side), lamp: head });
  }
  things.sort((p, q) => q.distance - p.distance);
  for (const { row, a, scale, tree, lamp } of things) {
    if (lamp) {
      put(row, a, lamp.y * scale / 2, .10, lamp.y * scale / 2, { box: true, tone: () => .95, warm: 0, lamp: 0 });
      for (const side of [-.55, .55]) put(row, a + side * scale, (lamp.y - .45) * scale, .22 * scale, .22 * scale, { tone: () => 1, warm: 0, lamp: 1 });
      continue;
    }
    const warm = tree.shape === 'maple' ? 1 : 0;
    put(row, a, 1.3 * scale, .13 * scale, 1.4 * scale, { box: true, tone: () => .12, warm, lamp: 0 });
    for (const pad of [...tree.pads].sort((p, q) => p.y - q.y)) {
      const at = toCanal(pad.x, pad.z).a, high = clamp01((pad.y - tree.y - 2) / 2.4);
      put(row, a + (at - a) * scale, pad.y * scale, pad.r * scale, pad.v * 1.15 * scale,
        { tone: (u, v) => .16 + high * .16 + clamp01(v * .5 + .5) ** 2 * .46, warm, lamp: 0 });
    }
  }
  return data;
}
