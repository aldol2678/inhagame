// The people of the campus walk on ways that are worked out once, for the campus of
// the game. A look that puts other things on it leads them round those while it is
// shown. When they set out and arrive never changes, so everybody still sees the same
// people at the same place at the same time: a longer way is walked a little faster.

let detours = null, led = new WeakMap();
const apart = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const lengthOf = points => points.reduce((sum, p, i) => i ? sum + apart(points[i - 1], p) : 0, 0);

/** `next(points)` gives the way people take in place of the one along these points, or the same array; null leads nobody. */
export function setDetours(next = null) { detours = next; led = new WeakMap(); }

/** The pieces of a compiled way, [{ from, to, start, length }], as they are walked now. */
export function walkedSegments(route) {
  const { segments } = route;
  if (!detours || !segments.length) return segments;
  if (!led.has(route)) led.set(route, ledSegments(segments));
  return led.get(route);
}

function ledSegments(segments) {
  const points = [segments[0].from, ...segments.map(({ to }) => to)], way = detours(points);
  if (way === points) return segments;
  const last = segments.at(-1), share = (last.start + last.length) / lengthOf(way), out = [];
  let start = 0;
  way.forEach((to, i) => {
    const from = way[i - 1], length = i ? apart(from, to) * share : 0;
    if (length > 0) out.push({ from, to, start, length });
    start += length;
  });
  return out;
}
