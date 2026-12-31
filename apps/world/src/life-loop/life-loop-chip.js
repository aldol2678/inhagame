// The goal of the moment at the upper left, with an arrow to where it happens. Touching it opens the bag of
// the practice yard.
import { domKit } from "./life-loop-dom.js";

const KICKER = "생활 실습 · 시험판";
export const ARROW_STEP = 10; // degrees; finer than that only trembles

export function createLifeLoopChip({ doc = document, onOpen, persistent = () => true }) {
  const { el, button } = domKit(doc);
  const chip = button("life-chip", null, onOpen);
  chip.id = "life-loop-chip"; chip.hidden = true;
  chip.setAttribute("aria-keyshortcuts", "B");
  const icon = el("span", "life-chip-icon"), copy = el("span", "life-chip-copy"), kicker = el("small"), arrow = el("span", "life-chip-arrow"), where = el("span", "", KICKER), text = el("strong"), count = el("span", "life-chip-count");
  icon.setAttribute("aria-hidden", "true");
  arrow.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 13.5 14 8 11 2.5 14Z"/></svg>'; arrow.hidden = true;
  const storage = el("small", "life-storage");
  kicker.append(storage, arrow, where); copy.append(kicker, text); chip.append(icon, copy, count); doc.body.append(chip);
  let shown = null, turned = null;

  /** `way` is { name, distance, turn } while the step happens somewhere else, else null. */
  function point(way) {
    const words = way ? `${way.name} ${way.distance}` : KICKER, turn = way ? Math.round(way.turn / ARROW_STEP) * ARROW_STEP : null;
    if (where.textContent !== words) where.textContent = words;
    if (turned === turn) return;
    turned = turn; arrow.hidden = turn === null;
    if (turn !== null) arrow.style.transform = `rotate(${turn}deg)`;
  }
  return Object.freeze({
    update(step, visible, way = null) {
      if (chip.hidden === visible) chip.hidden = !visible;
      if (visible) {
        point(way);
        const local = persistent(), label = local ? "기기 저장" : "저장 불가";
        if (storage.textContent !== label) {
          storage.textContent = label;
          storage.dataset.saved = String(local);
        }
      }
      if (shown === step) return;
      shown = step;
      const progress = step.total ? `${step.done}/${step.total}` : "";
      icon.textContent = step.icon; text.textContent = step.text; count.textContent = progress; count.hidden = !progress;
      chip.setAttribute("aria-label", `생활 실습 목표: ${step.text}${progress ? ` ${progress}` : ""}. 실습 가방 열기`);
    },
    get element() { return chip; },
    dispose() { chip.remove(); }
  });
}
