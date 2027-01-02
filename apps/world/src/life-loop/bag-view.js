// The bag of the practice yard: what to do next and what for, what is in it, the way home, and the trial's
// own figures. Growth and errands are two more pages of the same window, so there is one thing to open.
import { LIFE_GOAL, LIFE_ITEMS } from "./life-loop-catalog.js";
import { lifeGoals, timeUntil } from "./life-loop-progress.js";
import { keptWords } from "./life-loop-words.js";
import { currentLifeStep, LIFE_QUEST, QUEST_STATUS, statusOf, TRACK_DAILY } from "./life-rpg-quests.js";
import { errandOf } from "./quests-view.js";

const TIMES = Object.freeze([["firstHarvestAt", "첫 채집"], ["firstCushionAt", "첫 쿠션 제작"], ["firstPlacedAt", "첫 배치"], ["firstFrameAt", "첫 액자 제작"], ["firstExhibitedAt", "첫 작품 전시"], ["projectFinishedAt", "모의 건설 완료"]]);
const GOALS = Object.freeze({
  [LIFE_GOAL.BUILD]: { icon: "🏗️", name: "모의 건설에 보태기", amount: "직물", closed: "모두 끝났어요" },
  [LIFE_GOAL.FRAME]: { icon: "🖼️", name: "탁상 액자 만들기", amount: "내 방에", closed: "내 방이 가득 찼어요" },
  [LIFE_GOAL.CUSHION]: { icon: "🛋️", name: "쿠션 더 만들기", amount: "내 방에", closed: "내 방이 가득 찼어요" },
  [LIFE_GOAL.SELL]: { icon: "🪙", name: "만든 물건 팔기", amount: "오늘 코인", closed: { ACCOUNT: "로그인하면 열려요", MARKET: "준비 중이에요", DAY: "내일 또 팔 수 있어요", WEEK: "월요일에 또 팔 수 있어요" } }
});

/** An accepted errand stands beside the goals. It is one more choice, never the one that is made for the player. */
function errandCards(store, { el, button }, onChosen) {
  const { state } = store, at = store.now();
  return [LIFE_QUEST.ROOM, LIFE_QUEST.CLUB, TRACK_DAILY].filter(id => [QUEST_STATUS.ACTIVE, QUEST_STATUS.READY].includes(statusOf(state, id, at))).map(id => {
    const { name, status } = errandOf(state, id, at), card = button("life-recipe", null, () => { if (card.isConnected && store.track(id)) onChosen?.(); }, { key: `goal-${id}` });
    card.setAttribute("aria-pressed", String(state.rpg.tracking === id));
    card.append(el("span", "life-recipe-icon", "💬"), el("strong", "", status === QUEST_STATUS.READY ? "선배에게 알리러 가기" : "의뢰 따라가기"), el("small", "", name.replace("오늘의 부탁 · ", "")));
    return card;
  });
}
export function goalButtons(store, { el, button }, onChosen) {
  const choices = lifeGoals(store.state);
  if (!choices.length) return null;
  const goals = el("div", "life-goals");
  goals.setAttribute("role", "group"); goals.setAttribute("aria-label", "다음 목표");
  for (const { goal, chosen, open, closed: why, done, total } of choices) {
    const { icon, name, amount, closed } = GOALS[goal], card = button("life-recipe", null, () => {
      if (card.isConnected && store.chooseGoal(goal)) onChosen?.();
    }, { disabled: !open, key: `goal-${goal}` });
    card.setAttribute("aria-pressed", String(chosen && !store.state.rpg.tracking));
    card.append(el("span", "life-recipe-icon", icon), el("strong", "", store.state.awaitingGoal && goal === LIFE_GOAL.FRAME ? "액자 더 만들기" : name), el("small", "", open ? `${amount} ${done}/${total}` : closed[why] ?? closed));
    goals.append(card);
  }
  goals.append(...errandCards(store, { el, button }, onChosen));
  return goals;
}

function createThings({ store, canGuide, onGuide }) {
  let asking = false;
  return Object.freeze({
    title: "🧺 생활 실습 가방",
    get note() { return keptWords(store).bag; },
    waiting: false,
    onOpen() { asking = false; },
    render({ el, button, refresh, say }) {
      const { bag, placements, milestones } = store.state, step = currentLifeStep(store.state, store.now());
      const next = el("p", "life-next", `${step.icon} 다음: ${step.text}${step.total ? ` ${step.done}/${step.total}` : ""}`);
      const goals = goalButtons(store, { el, button });
      const list = el("ul", "life-bag"), held = LIFE_ITEMS.filter(item => bag[item.itemId]);
      for (const item of held) {
        const row = el("li");
        row.append(el("span", "life-recipe-icon", item.icon), el("strong", "", item.name), el("span", "life-bag-count", `${bag[item.itemId]}개`), el("small", "", item.hint));
        list.append(row);
      }
      const parts = [next, ...goals ? [goals] : [], held.length ? list : el("p", "shop-empty", "아직 비어 있어요. 자원 앞에서 F나 화면 버튼을 길게 눌러 모아 보세요.")];
      if (placements.length) parts.push(el("p", "life-fine", `내 방에 놓은 ${store.canReset ? "시험 " : ""}가구 ${placements.length}개 · 전시 중인 엽서 ${Object.keys(store.state.postcardByPlacementId).length}장`));
      if (!store.persistent) parts.push(el("p", "life-need-hint", "이 브라우저에 저장할 수 없어서 새로고침하면 사라져요."));
      const times = TIMES.map(([name, text]) => [text, timeUntil(milestones, name)]).filter(([, time]) => time);
      if (times.length) parts.push(el("p", "life-fine", `시작부터 걸린 시간 · ${times.map(([text, time]) => `${text} ${time}`).join(" · ")}`));
      // An account's record is not a trial that one starts over.
      if (store.canReset === false) return parts;
      const reset = el("div", "life-reset");
      if (asking) reset.append(el("p", "", "시험 재료, 가구와 엽서, 모의 건설, 생활 성장과 의뢰 기록을 모두 지울까요? 되돌릴 수 없어요."),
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

const PAGES = Object.freeze([["bag", "가방"], ["growth", "성장"], ["quests", "의뢰"]]);
/** `growth` and `quests` are pages like the bag itself: { title, note, waiting, onOpen, render, actions? }. */
export function createBagView({ store, canGuide = () => false, onGuide = () => false, growth = null, quests = null }) {
  const pages = { bag: createThings({ store, canGuide, onGuide }), growth, quests }, tabs = PAGES.filter(([id]) => pages[id]);
  let page = "bag";
  return Object.freeze({
    get title() { return pages[page].title; },
    get note() { return pages[page].note; },
    get page() { return page; },
    onOpen() { page = "bag"; pages.bag.onOpen(); },
    render(tools) {
      const { el, button, say } = tools, shown = pages[page].render(tools);
      if (tabs.length < 2) return shown;
      const bar = el("div", "life-tabs");
      bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "생활 실습 화면");
      for (const [id, name] of tabs) {
        const dot = id !== page && pages[id].waiting, tab = button("life-tab", name, () => {
          if (!tab.isConnected || page === id) return;
          page = id; pages[id].onOpen?.();
          say("", `tab-${id}`);
        }, { key: `tab-${id}`, label: dot ? `${name}, ${id === "growth" ? "배울 수 있는 기술이 있어요" : "알릴 의뢰가 있어요"}` : name });
        tab.setAttribute("aria-pressed", String(id === page));
        tab.dataset.page = id;
        if (dot) tab.append(el("i", "life-dot"));
        bar.append(tab);
      }
      return [bar, ...shown];
    },
    actions: tools => pages[page].actions?.(tools) ?? []
  });
}
