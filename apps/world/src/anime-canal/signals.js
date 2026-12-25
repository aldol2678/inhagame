import { MASTS } from './gate-front.js';
import { TRAFFIC_SIGNAL_INTERSECTION } from '../traffic-signal-layout.js';

// The lights at the crossings before the main gate. The game has its crossings a few
// metres from where they really are, and its masts stand beside them. While the look
// is shown every mast stands with its arm and its heads where the real one does; the
// lights themselves go on changing as they always do. When the look goes, so do they.

export function createAnimeSignals({ app }) {
  const root = app.root.findByName(`traffic_signals_${TRAFFIC_SIGNAL_INTERSECTION.id}`), moved = new Map();
  return {
    get count() { return moved.size; },
    setActive(active) {
      for (const [node, place] of moved) node.setLocalPosition(place);
      moved.clear();
      if (!active || !root) return;
      for (const { id, pole } of TRAFFIC_SIGNAL_INTERSECTION.poles) {
        const to = MASTS[id];
        if (to) for (const node of root.children) if (node.name.startsWith(`traffic_signal_${id}_`)) {
          const place = node.getLocalPosition().clone();
          moved.set(node, place);
          node.setLocalPosition(place.x + to[0] - pole.x, place.y, place.z + to[1] - pole.z);
        }
      }
    },
    destroy() { this.setActive(false); }
  };
}
