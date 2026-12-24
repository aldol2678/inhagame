// Turns pictures of the ground into outlines, for bake-anime-atlas.mjs. A picture
// is one number per map point; outlines are open rings of [x, z] pairs, holes too.

/** Gives every point without a class the class of the nearest point that has one. */
export function filled(classes, columns, rows, none) {
  const out = classes.slice(), queue = new Int32Array(out.length);
  let head = 0, tail = 0;
  for (let k = 0; k < out.length; k++) if (out[k] !== none) queue[tail++] = k;
  while (head < tail) {
    const k = queue[head++], i = k % columns;
    for (const n of [i ? k - 1 : -1, i < columns - 1 ? k + 1 : -1, k - columns, k + columns]) {
      if (n < 0 || n >= out.length || out[n] !== none) continue;
      out[n] = out[k]; queue[tail++] = n;
    }
  }
  return out;
}

function spread(mask, columns, rows, reach, seek) {
  const across = (from, step, count, stride, lines) => {
    const to = new Uint8Array(from.length);
    for (let line = 0; line < lines; line++) for (let i = 0, last = -Infinity, k = line * stride; i < count; i++, k += step) {
      if (from[k] === seek) last = i;
      if (i - last <= reach) to[k] = 1;
    }
    for (let line = 0; line < lines; line++) for (let i = count - 1, last = Infinity, k = line * stride + (count - 1) * step; i >= 0; i--, k -= step) {
      if (from[k] === seek) last = i;
      if (last - i <= reach) to[k] = 1;
    }
    return seek ? to : to.map(v => 1 - v);
  };
  return across(across(mask, 1, columns, columns, rows), columns, rows, 1, columns);
}
/** Leaves out what is narrower than about twice `reach` points. */
export const opened = (mask, columns, rows, reach) => spread(spread(mask, columns, rows, reach, 0), columns, rows, reach, 1);

/** Softens a picture, so that its outline can run between the points. */
export function softened(mask, columns, rows, times = 1) {
  let from = Float32Array.from(mask);
  for (let n = 0; n < times; n++) {
    const half = new Float32Array(from.length), to = new Float32Array(from.length);
    for (let k = 0; k < from.length; k++) { const i = k % columns; half[k] = (from[i ? k - 1 : k] + from[k] * 2 + from[i < columns - 1 ? k + 1 : k]) / 4; }
    for (let k = 0; k < from.length; k++) to[k] = ((half[k - columns] ?? half[k]) + half[k] * 2 + (half[k + columns] ?? half[k])) / 4;
    from = to;
  }
  return from;
}

/** Where a picture passes one half: rings with the higher side on their left, in points of the picture. */
export function outlines(picture, columns, rows) {
  const value = (i, j) => i < 0 || j < 0 || i >= columns || j >= rows ? 0 : picture[j * columns + i];
  const wide = columns + 2, next = new Map(), rings = [];
  // An outline crosses the side between two neighbours; `2k` names the one to the right of a point, `2k + 1` the one above it.
  const across = (i, j) => ((j + 1) * wide + i + 1) * 2, up = (i, j) => across(i, j) + 1;
  for (let j = -1; j < rows; j++) for (let i = -1; i < columns; i++) {
    const a = value(i, j), b = value(i + 1, j), c = value(i + 1, j + 1), d = value(i, j + 1);
    const code = (a >= .5) + (b >= .5) * 2 + (c >= .5) * 4 + (d >= .5) * 8;
    if (!code || code === 15) continue;
    const south = across(i, j), east = up(i + 1, j), north = across(i, j + 1), west = up(i, j), solid = (a + b + c + d) / 4 >= .5;
    const link = (...pairs) => { for (const [from, to] of pairs) next.set(from, to); };
    switch (code) {
      case 1: link([south, west]); break; case 14: link([west, south]); break;
      case 2: link([east, south]); break; case 13: link([south, east]); break;
      case 4: link([north, east]); break; case 11: link([east, north]); break;
      case 8: link([west, north]); break; case 7: link([north, west]); break;
      case 3: link([east, west]); break; case 12: link([west, east]); break;
      case 6: link([north, south]); break; case 9: link([south, north]); break;
      case 5: solid ? link([south, east], [north, west]) : link([south, west], [north, east]); break;
      case 10: solid ? link([west, south], [east, north]) : link([east, south], [west, north]); break;
    }
  }
  const place = side => {
    const k = side >> 1, i = k % wide - 1, j = Math.floor(k / wide) - 1, from = value(i, j), to = side & 1 ? value(i, j + 1) : value(i + 1, j), t = (.5 - from) / (to - from);
    return side & 1 ? [i, j + t] : [i + t, j];
  };
  for (const start of next.keys()) {
    const ring = [];
    for (let side = start; next.has(side);) { ring.push(place(side)); const to = next.get(side); next.delete(side); side = to; }
    if (ring.length > 2) rings.push(ring);
  }
  return rings;
}
