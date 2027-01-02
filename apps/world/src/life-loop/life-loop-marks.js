// Marks over the scene: the name of the thing in front of the player, the ring that fills while holding and
// the "+1" that rises from a plant. Decoration only: it takes no pointer and is hidden from screen readers,
// which hear the same through the F button and the status line.
import { domKit } from "./life-loop-dom.js";

const RING = 2 * Math.PI * 20, GAIN_SECONDS = 1.5;

export function createLifeLoopMarks({ doc = document, camera, canvas, reducedMotion = () => false }) {
  const { el } = domKit(doc), root = el("div", "life-marks");
  root.setAttribute("aria-hidden", "true");
  const label = el("div", "life-mark"), icon = el("span", "life-mark-icon"), copy = el("span", "life-mark-copy"), title = el("strong"), hint = el("small");
  copy.append(title, hint); label.append(icon, copy); label.hidden = true;
  const ring = el("div", "life-ring");
  ring.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20"/><circle class="life-ring-fill" cx="24" cy="24" r="20"/></svg><span></span>';
  ring.hidden = true;
  const fill = ring.querySelector(".life-ring-fill"), ringIcon = ring.querySelector("span");
  fill.style.strokeDasharray = String(RING);
  root.append(label, ring); doc.body.append(root);
  const gains = [];
  let labelled = null, held = null;

  /** The place on the page of a point of the engine's world. Out of view it is null, or with `always` the nearest edge. */
  function project(point, always) {
    const at = camera.camera.worldToScreen(point), rect = canvas.getBoundingClientRect(), { clientWidth: width, clientHeight: height } = canvas;
    if (at.z > 0 && (always || at.x >= 0 && at.x <= width && at.y >= 0 && at.y <= height)) return { x: at.x + rect.left, y: at.y + rect.top };
    return always ? { x: rect.left + width / 2, y: rect.top + height / 2 } : null;
  }
  function follow(node, point, always = false, side = "var(--life-side)") {
    const at = point ? project(point, always) : null;
    if (node.hidden !== !at) node.hidden = !at;
    if (!at) return;
    // The edges of the screen belong to others: the map and the place above, the F button below. See life-loop.css.
    node.style.left = `clamp(${side}, ${Math.round(at.x)}px, calc(100% - ${side}))`;
    node.style.top = `clamp(var(--life-top), ${Math.round(at.y)}px, calc(100% - var(--life-lane)))`;
  }
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };

  return Object.freeze({
    /** { point, icon, title, hint, near } or null. */
    name(next) { labelled = next; },
    /** { point, icon, progress } or null. */
    hold(next) { held = next; },
    gain(point, text) {
      const node = el("div", "life-gain", text);
      node.dataset.still = String(reducedMotion());
      root.append(node);
      // With a new level it is wider than a name, and still has to stay on a narrow screen.
      const gain = { node, point: point.clone(), age: 0, side: `max(var(--life-side), ${Math.ceil(node.offsetWidth / 2) + 8}px)` };
      gains.push(gain);
      follow(node, gain.point, false, gain.side); // the answer of a server comes between two frames
    },
    update(dt, visible = true) {
      if (root.hidden === visible) root.hidden = !visible;
      follow(label, visible && !held && !gains.length ? labelled?.point : null); // the "+1" rises where the name stands
      if (!label.hidden) { write(icon, labelled.icon); write(title, labelled.title); write(hint, labelled.hint); label.classList.toggle("is-near", labelled.near === true); }
      follow(ring, visible ? held?.point : null, true); // whoever is holding always sees how long it takes
      if (!ring.hidden) { write(ringIcon, held.icon); fill.style.strokeDashoffset = String(RING * (1 - held.progress)); }
      for (let i = gains.length - 1; i >= 0; i--) {
        const gain = gains[i];
        if ((gain.age += dt) >= GAIN_SECONDS) { gain.node.remove(); gains.splice(i, 1); } else follow(gain.node, gain.point, false, gain.side);
      }
    },
    dispose() { root.remove(); gains.length = 0; }
  });
}
