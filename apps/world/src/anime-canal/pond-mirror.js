import { ANIME_CANAL_LEAVES, linear } from './palette.js';
import { cloudsOf } from './plant-list.js';
import { DUCK_HOUSE, PAVILION, POND_WALLS } from './pond-frame.js';
import { finish } from './steps.js';

// The picture the pond mirrors: two rows with what stands behind the banks, seen
// from the water, and one row with the pavilion and the duck houses by
// themselves. Colours are stored as square roots of linear light; pure white is
// kept for the globes of the lamps, so the shader can tell them apart.

export const POND_MIRROR = Object.freeze({
  width: 1024, rowHeight: 64, rows: 3,
  span: Math.ceil(Math.max(...[0, 1].map(row => POND_WALLS.filter(wall => wall.row === row).reduce((sum, wall) => sum + wall.long, 0)))),
  height: 8.5, slots: 8
});
const VIEW = [11, 16, 12, 16];     // how far from each wall the water lies that mirrors most of it
const WHITE = .985;

const clamp01 = value => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp01(t));
const times = (a, by) => a.map((v, i) => v * by[i]);

/** Sunny, middle and deep tone of a leaf colour, as the leaf shader mixes them. */
function leafTones(name) {
  const sunny = linear(ANIME_CANAL_LEAVES[name]), green = clamp01(((sunny[1] - sunny[0]) / Math.max(sunny[0], sunny[1]) + .1) / .4);
  return [times(sunny, mix([.27, .18, .30], [.20, .30, .36], green)), times(sunny, mix([.60, .46, .50], [.30, .48, .72], green)), sunny.map(v => v * .92)];
}

/** RGBA rows from the top of the picture to the water line. */
export function* pondMirrorSteps({ plants, lamps, prisms }) {
  const { width, rowHeight, rows, span, height, slots } = POND_MIRROR, data = new Uint8Array(width * rowHeight * rows * 4), wide = width / span, tall = rowHeight / height;
  const put = (at, color, cover) => {
    for (let c = 0; c < 3; c++) { const now = data[at + c]; data[at + c] = Math.round(now + (Math.sqrt(clamp01(color[c])) * 255 - now) * cover); }
    data[at + 3] = Math.max(data[at + 3], Math.round(cover * 255));
  };
  /** Fills a round or square patch of a wall; places in campus units, `tone(u, v)` gives its colour. */
  const patch = ({ row, start, long }, along, y, ru, rv, tone, square = false) => {
    const i0 = Math.max(Math.round(start * wide), Math.floor((start + along - ru) * wide)), i1 = Math.min(Math.round((start + long) * wide), width, Math.ceil((start + along + ru) * wide));
    const j0 = Math.max(0, Math.floor((y - rv) * tall)), j1 = Math.min(rowHeight, Math.ceil((y + rv) * tall)), sharp = Math.min(ru * wide, rv * tall);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const u = ((i + .5) / wide - start - along) / ru, v = ((j + .5) / tall - y) / rv, cover = clamp01((1 - (square ? Math.max(Math.abs(u), Math.abs(v)) : Math.hypot(u, v))) * sharp + .5);
      if (cover > 0) put(((row + 1) * rowHeight - 1 - j) * width * 4 + i * 4, tone(u, v), cover);
    }
  };

  for (const [side, wall] of POND_WALLS.entries()) {
    const local = ({ x, z }) => ({ along: x * wall.along.x + z * wall.along.z - wall.from, away: x * wall.away.x + z * wall.away.z - wall.reach });
    const smaller = away => Math.min(1.5, VIEW[side] / Math.max(1, VIEW[side] + away)), things = [];
    // The grass of the bank closes the foot of every wall.
    patch(wall, wall.long / 2, .1, wall.long, .34, (u, v) => mix(linear('#4d7440'), linear('#8fa552'), v * .8 + .3), true);
    for (const { ring, height: high } of prisms) {
      const points = ring.map(local), away = Math.min(...points.map(p => p.away)), from = Math.min(...points.map(p => p.along)), to = Math.max(...points.map(p => p.along));
      if (away < 1 || away > 44 || to < -12 || from > wall.long + 12) continue;
      things.push({ away, wall: { middle: (from + to) / 2, half: (to - from) / 2, high } });
    }
    for (const plant of plants) {
      const { along, away } = local(plant);
      if (away > -9 && away < 30 && along > -4 && along < wall.long + 4) things.push({ away, along, plant });
    }
    for (const { head } of lamps) {
      const { along, away } = local(head);
      if (away > -3 && away < 16 && along > 0 && along < wall.long) things.push({ away, along, globe: head.y });
    }
    things.sort((p, q) => q.away - p.away);
    for (const [n, { away, along, wall: house, plant, globe }] of things.entries()) {
      if (n % 8 === 0) yield;
      const k = smaller(away);
      if (house) {
        const pale = linear('#d9d6cc'), glass = linear('#6d8f98');
        patch(wall, house.middle, house.high * k / 2, house.half * k, house.high * k / 2, (u, v) => ((v * .5 + .5) * house.high / 2.6 + .3) % 1 < .42 && v < .9 ? glass : pale, true);
      } else if (globe) {
        const wide = globe / 4.5;
        patch(wall, along, globe * k / 2, .07, globe * k / 2, () => linear('#dcdad2'), true);
        for (const s of [-1, 1]) patch(wall, along + s * .77 * wide * k, (globe - .65 * wide) * k, .28 * wide * k, .28 * wide * k, () => [1, 1, 1]);
      } else {
        const [deep, mid, sunny] = leafTones(plant.colour), clouds = cloudsOf(plant).sort((p, q) => p.y - q.y), top = Math.max(...clouds.map(c => c.y + c.v));
        if (top > 1.5) patch(wall, along, .7 * k, .12 * k, .8 * k, () => linear('#4b3a30'), true);
        for (const cloud of clouds) {
          const lift = cloud.y / top;
          patch(wall, along + (local(cloud).along - along) * k, cloud.y * k, cloud.r * 1.15 * k, cloud.v * 1.12 * k, (u, v) => {
            const tone = lift * .30 + v * .42 + .34 + Math.sin(u * 9 + cloud.x * 5) * .05;
            return (tone < .5 ? mix(deep, mid, tone * 2.2) : mix(mid, sunny, (tone - .5) * 2.4)).map(c => Math.min(c, WHITE * .9));
          });
        }
      }
    }
  }

  /** One small picture of its own: `look(u, y)` in campus units from its middle and the water. */
  const picture = (slot, half, high, look) => {
    const size = width / slots;
    for (let j = 0; j < rowHeight; j++) for (let i = 0; i < size; i++) {
      const color = look(((i + .5) / size * 2 - 1) * half, (j + .5) / rowHeight * high);
      if (color) put((rows * rowHeight - 1 - j) * width * 4 + (slot * size + i) * 4, color, 1);
    }
  };
  const [timber, rail, tile, ridge, knob, stone] = ['#5d4636', '#7d6152', '#4d545b', '#969da0', '#d9d6cb', '#bdb8aa'].map(linear);
  picture(0, PAVILION.half, PAVILION.high, (u, y) => {
    const { floor, posts, ledge, eaves, eave, top } = PAVILION, off = Math.abs(u), middle = off / posts, rise = (y - eave + .1) / (top - eave + .1);
    if (y < floor - .12) return [.42, .95].some(at => Math.abs(off - at * (posts - .15)) < .13) ? stone : null;
    if (y < floor) return off < ledge * .97 ? timber : null;
    // Seen from the shores: the slope of the roof hollow, its ridges pale, a knob on top.
    if (rise >= 0) { const wide = eaves * (1 - clamp01(rise) ** .7); return off < wide ? (off > wide - .09 || Math.abs(off - wide * .42) < .05 ? ridge : tile) : rise < 1.35 && off < .13 ? knob : null; }
    if ([.42, .97].some(at => Math.abs(middle - at) < .055) || (y > eave - .14 && middle < 1)) return timber;
    return middle < 1 && (Math.abs(y - floor - .56) < .05 || y < floor + .5 && off % .24 < .07) ? rail : null;
  });
  const [wood, white, dark] = ['#a3937b', '#e8e5da', '#54504a'].map(linear), gable = (u, at, half, foot, high) => high - Math.abs(u - at) / half * (high - foot) * .55;
  [true, false].forEach((roofed, i) => picture(1 + i, DUCK_HOUSE.half, DUCK_HOUSE.high, (u, y) => {
    if (y < .1) return Math.abs(u) < .62 ? wood : null;
    if (!roofed) return y < .17 && Math.abs(u) > .5 && Math.abs(u) < .62 ? wood : null;
    for (const at of [-.4, .4]) if (Math.abs(u - at) < .18 && y < gable(u, at, .18, .3, .56)) return Math.abs(u - at) < .07 && y < .3 ? dark : white;
    return Math.abs(u) < .24 && Math.abs(y - gable(u, 0, .24, .34, .5)) < .03 ? white : null;
  }));
  return data;
}
export const paintPondMirror = things => finish(pondMirrorSteps(things));
