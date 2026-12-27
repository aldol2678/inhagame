import { BOOK_MOVE, MASTS } from './gate-front.js';
import { setShownGuestbook } from '../guestbook/guestbook-world.js';
import { TRAFFIC_SIGNAL_INTERSECTION } from '../traffic-signal-layout.js';

// The lights at the crossings before the main gate. The game has its crossings and masts a few metres from where they really
// are. While the look is shown every mast stands with its arm and its heads where the real one does; the lights go on changing.
// The guestbook moves too, with its button and its sign. When the look goes, all go back.

export function createAnimeSignals({ app }) {
  const root = app.root.findByName(`traffic_signals_${TRAFFIC_SIGNAL_INTERSECTION.id}`), moved = new Map();
  return {
    get count() { return moved.size; },
    setActive(active) {
      for (const [node, place] of moved) node.setLocalPosition(place);
      moved.clear();
      setShownGuestbook(active ? BOOK_MOVE : null);
      if (!active) return;
      const move = (node, dx, dz) => {
        const place = node.getLocalPosition().clone();
        moved.set(node, place);
        node.setLocalPosition(place.x + dx, place.y, place.z + dz);
      };
      for (const node of app.root.find(({ name }) => name.startsWith('main_gate_guestbook_'))) move(node, ...BOOK_MOVE);
      if (root) for (const { id, pole } of TRAFFIC_SIGNAL_INTERSECTION.poles) {
        const to = MASTS[id];
        if (to) for (const node of root.children) if (node.name.startsWith(`traffic_signal_${id}_`)) move(node, to[0] - pole.x, to[1] - pole.z);
      }
    },
    destroy() { this.setActive(false); }
  };
}
