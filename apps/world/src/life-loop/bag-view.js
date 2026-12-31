// The bag of the practice yard: what to do next and what for, what is in it, the way home, and the trial's
// own figures.
import { LIFE_GOAL, LIFE_ITEMS } from "./life-loop-catalog.js";
import { lifeGoals, nextLifeStep, timeUntil } from "./life-loop-progress.js";

const TIMES = Object.freeze([["firstHarvestAt", "첫 채집"], ["firstCushionAt", "첫 쿠션 제작"], ["firstPlacedAt", "첫 배치"], ["firstFrameAt", "첫 액자 제작"], ["firstExhibitedAt", "첫 작품 전시"], ["projectFinishedAt", "모의 건설 완료"]]);
const GOALS = Object.freeze({
  [LIFE_GOAL.BUILD]: { icon: "🏗️", name: "모의 건설에 보태기", amount: "직물", closed: "모두 끝났어요" },
  [LIFE_GOAL.FRAME]: { icon: "🖼️", name: "탁상 액자 만들기", amount: "내 방에", closed: "내 방이 가득 찼어요" },
  [LIFE_GOAL.CUSHION]: { icon: "🛋️", name: "쿠션 더 만들기", amount: "내 방에", closed: "내 방이 가득 찼어요" }
});

export function goalButtons(store, { el, button }, onChosen) {
  const choices = lifeGoals(store.state);
  if (!choices.length) return null;
  const goals = el("div", "life-goals");
  goals.setAttribute("role", "group"); goals.setAttribute("aria-label", "다음 목표");
  for (const { goal, chosen, open, done, total } of choices) {
    const { icon, name, amount, closed } = GOALS[goal], card = button("life-recipe", null, () => {
      if (card.isConnected && store.chooseGoal(goal)) onChosen?.();
    }, { disabled: !open, key: `goal-${goal}` });
    card.setAttribute("aria-pressed", String(chosen));
    card.append(el("span", "life-recipe-icon", icon), el("strong", "", store.state.awaitingGoal && goal === LIFE_GOAL.FRAME ? "액자 더 만들기" : name), el("small", "", open ? `${amount} ${done}/${total}` : closed));
    goals.append(card);
  }
  return goals;
}

export function createBagView({ store, canGuide = () => false, onGuide = () => false }) {
  let asking = false;
  return Object.freeze({
    title: "🧺 생활 실습 가방",
    note: "시험 재료예요. 계정 가방과 따로이고 이 기기에만 남아요.",
    onOpen() { asking = false; },
    render({ el, button, refresh, say }) {
      const { bag, placements, milestones } = store.state, step = nextLifeStep(store.state);
      const next = el("p", "life-next", `${step.icon} 다음: ${step.text}${step.total ? ` ${step.done}/${step.total}` : ""}`);
      const goals = goalButtons(store, { el, button });
      const list = el("ul", "life-bag"), held = LIFE_ITEMS.filter(item => bag[item.itemId]);
      for (const item of held) {
        const row = el("li");
        row.append(el("span", "life-recipe-icon", item.icon), el("strong", "", item.name), el("span", "life-bag-count", `${bag[item.itemId]}개`), el("small", "", item.hint));
        list.append(row);
      }
      const parts = [next, ...goals ? [goals] : [], held.length ? list : el("p", "shop-empty", "아직 비어 있어요. 자원 앞에서 F나 화면 버튼을 길게 눌러 모아 보세요.")];
      if (placements.length) parts.push(el("p", "life-fine", `내 방에 놓은 시험 가구 ${placements.length}개 · 전시 중인 엽서 ${Object.keys(store.state.postcardByPlacementId).length}장`));
      if (!store.persistent) parts.push(el("p", "life-need-hint", "이 브라우저에 저장할 수 없어서 새로고침하면 사라져요."));
      const times = TIMES.map(([name, text]) => [text, timeUntil(milestones, name)]).filter(([, time]) => time);
      if (times.length) parts.push(el("p", "life-fine", `시작부터 걸린 시간 · ${times.map(([text, time]) => `${text} ${time}`).join(" · ")}`));
      const reset = el("div", "life-reset");
      if (asking) reset.append(el("p", "", "시험 재료, 가구와 엽서, 모의 건설 기록을 모두 지울까요? 되돌릴 수 없어요."),
        button("shop-retry", "지우기", () => { asking = false; store.reset(); say("처음부터 다시 시작해요."); }, { key: "reset-yes" }), button("shop-retry", "취소", () => { asking = false; refresh(); }, { key: "reset" }));
      else reset.append(button("life-link", "시험 기록 처음부터", () => { asking = true; refresh(); }, { key: "reset" }));
      return [...parts, reset];
    },
    actions({ button, close, say }) {
      if (!canGuide()) return [];
      const guide = button("shop-offer-buy life-confirm", "🏠 제1생활관(내 방)까지 안내", () => { if (onGuide()) close(); else say("지금은 길을 안내할 수 없어요."); }, { key: "guide" });
      guide.dataset.first = "";
      return [guide];
    }
  });
}
