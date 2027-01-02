// The growth page of the practice bag: how far each skill has come, and the three techniques of the chosen one.
// It shows what a technique changes before the point is spent, and it never spends one by itself.
import { isPending, whenSettled } from "./life-loop-ledger.js";
import { LIFE_NODES } from "./life-loop-places.js";
import { accountRefusal, keptWords } from "./life-loop-words.js";
import {
  canLearnSomething, effectWords, freePoints, learningProblem, LIFE_SKILLS, LIFE_SKILL_BY_ID, overallPosition, skillPosition, TECHNIQUE_BY_ID, techniquesOf, turnOfTechnique, turnWords
} from "./life-rpg-growth.js";

const SETTLE_MS = 350; // after spending a point the next card moves up under the finger
const number = value => value.toLocaleString("ko-KR");
export const xpLine = ({ xp, next }) => next === null ? `누적 ${number(xp)} XP` : `${number(xp)} / ${number(next)} XP`;
/** The same two numbers that stand beside it. At the last level there is no next one to fill it for. */
export function xpBar(el, { xp, next }, label) {
  const percent = next === null ? 100 : Math.floor(xp / next * 100), bar = el("div", "life-bar life-xp"), fill = el("span");
  bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", label);
  bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100"); bar.setAttribute("aria-valuenow", String(percent));
  fill.style.width = `${percent}%`; bar.append(fill);
  return bar;
}
const REFUSED = Object.freeze({
  ALREADY_LEARNED: "이미 배운 기술이에요.", PREREQUISITE: "먼저 배워야 할 기술이 있어요.", LEVEL_TOO_LOW: "아직 레벨이 모자라요.", NOT_ENOUGH_POINTS: "기술 점수가 모자라요.",
  NOTHING_LEARNED: "되돌릴 기술이 없어요.", UNKNOWN: "바꾸지 못했어요. 점수는 그대로예요."
});

export function createGrowthPage({ store, createId, onLearned = () => {}, setTimer = setTimeout }) {
  let selected = null, asking = false, resting = false, fresh = null;

  function rest(refresh) { resting = true; setTimer(() => { resting = false; refresh(); }, SETTLE_MS); }
  const refusal = (code, refuse) => refuse(accountRefusal(code) ?? REFUSED[code] ?? REFUSED.UNKNOWN);
  /** `resting` also holds the buttons while an account's answer is on its way. */
  function press(answer, refresh, next) {
    resting = isPending(answer);
    if (resting) refresh();
    whenSettled(answer, result => { resting = false; next(result); });
  }
  function learn(techniqueId, { say, refuse, refresh }) {
    if (resting) return;
    const { skillId, name } = TECHNIQUE_BY_ID.get(techniqueId);
    press(store.learn({ requestId: createId(), techniqueId }), refresh, result => {
      if (!result.ok) return refusal(result.code, refuse);
      fresh = techniqueId;
      rest(refresh);
      say(`‘${name}’ 습득! 다음 작업부터 달라져요.`, `skill-${skillId}`);
      onLearned(result.receipt);
    });
  }
  function unlearn(skillId, { say, refuse, refresh }) {
    if (resting) return;
    const answer = store.unlearn({ requestId: createId(), skillId });
    asking = false; fresh = null;
    press(answer, refresh, result => {
      if (!result.ok) return refusal(result.code, refuse);
      rest(refresh);
      say(`${LIFE_SKILL_BY_ID.get(skillId).name} 기술을 되돌리고 ${result.receipt.points}점을 돌려받았어요.`, `skill-${skillId}`);
    });
  }
  /** Everything it takes, with what of it is there: one line each. */
  function conditions({ skillId, level, requires, cost }, rpg) {
    const at = skillPosition(skillId, rpg.xp[skillId]).level, free = freePoints(rpg, skillId), skill = LIFE_SKILL_BY_ID.get(skillId).name;
    return [
      { text: `${skill} Lv.${level}`, done: at >= level },
      ...requires ? [{ text: `‘${TECHNIQUE_BY_ID.get(requires).name}’ 먼저 배우기`, done: rpg.learned.includes(requires) }] : [],
      { text: `기술 점수 ${cost}점 (지금 ${free}점)`, done: free >= cost }
    ];
  }
  function card(technique, tools) {
    const { el, button } = tools, { rpg } = store.state, { techniqueId, skillId, name, text, cost, requires } = technique;
    const learned = rpg.learned.includes(techniqueId), open = !learned && !learningProblem(rpg, techniqueId), free = freePoints(rpg, skillId);
    const box = el("li", "life-technique"), head = el("div", "life-technique-head"), effect = effectWords(technique, LIFE_NODES), change = el("p", "life-effect");
    box.dataset.state = learned ? "learned" : open ? "open" : "locked"; box.dataset.technique = techniqueId;
    if (fresh === techniqueId) box.dataset.fresh = "true";
    head.append(el("strong", "", name), el("span", "life-technique-state", learned ? "✓ 습득" : open ? "＋ 학습 가능" : "🔒 잠김"));
    change.append(el("span", "", effect.label), el("span", "life-effect-before", effect.before), el("span", "life-effect-arrow", "→"), el("strong", "", effect.after));
    box.append(head, el("p", "life-technique-text", text), change);
    if (requires) box.dataset.branch = "true";
    if (learned) {
      const turn = turnOfTechnique(rpg, techniqueId);
      if (turn) box.append(el("p", "life-fine", `다음 보너스 · ${turnWords(turn)}`));
      return box;
    }
    const list = el("ul", "life-conditions");
    for (const { text: words, done } of conditions(technique, rpg)) { const row = el("li", "", `${done ? "✓" : "·"} ${words}`); row.dataset.done = String(done); list.append(row); }
    box.append(list);
    if (open) {
      const press = button("life-learn", `배우기 · ${cost}점 쓰고 ${free - cost}점 남아요`, () => { if (press.isConnected) learn(techniqueId, tools); }, { disabled: resting, key: `learn-${techniqueId}`, label: `${name} 배우기. ${cost}점 쓰고 ${free - cost}점 남아요` });
      box.append(press);
    }
    return box;
  }
  return Object.freeze({
    title: "🌱 생활 성장 · 실습",
    get note() { return keptWords(store).growth; },
    /** Is there a point to spend? The tab and the goal of the moment carry a small dot then. */
    get waiting() { return canLearnSomething(store.state.rpg); },
    onOpen() {
      asking = false; fresh = null;
      const { rpg } = store.state;
      selected = (LIFE_SKILLS.find(({ skillId }) => canLearnSomething(rpg, skillId)) ?? LIFE_SKILL_BY_ID.get(selected) ?? LIFE_SKILLS[0]).skillId;
    },
    render(tools) {
      const { el, button, say, refresh } = tools, { rpg } = store.state, overall = overallPosition(rpg.xp);
      const total = el("div", "life-growth-total"), words = el("div", "life-growth-words");
      words.append(el("strong", "", `종합 생활 Lv.${overall.level}`), el("span", "life-title", overall.title ?? "아직 호칭이 없어요"), el("small", "", xpLine(overall)));
      total.append(words, xpBar(el, overall, "종합 생활 경험치"));
      const skills = el("div", "life-skills");
      skills.setAttribute("role", "group"); skills.setAttribute("aria-label", "직종");
      for (const { skillId, name, icon } of LIFE_SKILLS) {
        const { level, xp } = skillPosition(skillId, rpg.xp[skillId]), points = freePoints(rpg, skillId);
        const pick = button("life-recipe life-skill", null, () => { selected = skillId; asking = false; fresh = null; say(""); }, { key: `skill-${skillId}`, label: `${name} 레벨 ${level}, 경험치 ${xp}, 남은 기술 점수 ${points}점` });
        pick.setAttribute("aria-pressed", String(skillId === selected));
        pick.dataset.skill = skillId; pick.dataset.points = String(points);
        pick.append(el("span", "life-recipe-icon", icon), el("strong", "", `${name} Lv.${level}`), el("small", "", `${number(xp)} XP`), el("small", "life-points", `점수 ${points}점`));
        skills.append(pick);
      }
      const { name } = LIFE_SKILL_BY_ID.get(selected), at = skillPosition(selected, rpg.xp[selected]), head = el("div", "life-skill-head");
      head.append(el("h3", "", `${name} Lv.${at.level}`), el("small", "", xpLine(at)));
      const list = el("ul", "life-techniques");
      for (const technique of techniquesOf(selected)) list.append(card(technique, tools));
      const parts = [total, skills, head, xpBar(el, at, `${name} 경험치`), list], learned = techniquesOf(selected).filter(({ techniqueId }) => rpg.learned.includes(techniqueId));
      if (!learned.length) return parts;
      const back = el("div", "life-reset"), points = learned.reduce((sum, { cost }) => sum + cost, 0), skillId = selected;
      if (asking) back.append(el("p", "", `${name} 기술 ${learned.length}개를 되돌리고 ${points}점을 돌려받을까요? XP와 재료는 그대로이고, 보너스 횟수는 처음부터 세요.`),
        button("shop-retry", "되돌리기", () => unlearn(skillId, tools), { key: "unlearn-yes" }), button("shop-retry", "취소", () => { asking = false; refresh(); }, { key: "unlearn" }));
      else back.append(button("life-link", `${name} 기술 되돌리기`, () => { asking = true; refresh(); }, { key: "unlearn", disabled: resting }));
      return [...parts, back];
    }
  });
}
