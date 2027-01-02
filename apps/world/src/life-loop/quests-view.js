// The errand page of the practice bag: what was asked, how far it is, and whether the goal at the upper left
// follows it. Accepting, handing over and reporting happen in person, at the gate.
import { LIFE_SKILL_BY_ID, QUEST_XP } from "./life-rpg-growth.js";
import { keptWords } from "./life-loop-words.js";
import { canTrack, DAILY_BY_ID, dailyProgress, dayWords, LIFE_QUEST, QUEST_INFO, QUEST_STATUS, questParts, statusOf, TRACK_DAILY } from "./life-rpg-quests.js";

const STATE_WORDS = Object.freeze({
  [QUEST_STATUS.LOCKED]: "🔒 아직 잠김", [QUEST_STATUS.OFFERED]: "💬 정문에서 받기", [QUEST_STATUS.ACTIVE]: "진행 중", [QUEST_STATUS.READY]: "✦ 보고 가능", [QUEST_STATUS.REPORTED]: "✓ 완료", CLOCK_BACK: "날짜 확인 필요"
});
export const rewardWords = ({ skillId, stamp = null }) => `${LIFE_SKILL_BY_ID.get(skillId).name} XP ${QUEST_XP}${stamp ? ` · ‘${stamp}’ 도장` : ""}`;
/** { icon, name, brief, skillId, stamp, status, parts } of an errand or of today's request; one that is not chosen yet has no parts. */
export function errandOf(state, id, at) {
  const status = statusOf(state, id, at);
  if (id !== TRACK_DAILY) return { id, ...QUEST_INFO[id], status, parts: questParts(state, id).map(({ name, done }) => ({ name, done, count: null })) };
  const today = [QUEST_STATUS.ACTIVE, QUEST_STATUS.READY, QUEST_STATUS.REPORTED].includes(status) ? dailyProgress(state.rpg.daily) : null;
  if (!today) return { id, name: "오늘의 부탁", icon: "📅", brief: "정문 선배에게서 하루에 하나 골라요.", skillId: null, status, parts: [] };
  const { quest } = today;
  return { id, ...quest, name: `오늘의 부탁 · ${quest.name}`, status, parts: today.parts.map(({ name, done, total }) => ({ name, done: done >= total, count: `${done}/${total}` })) };
}
export function partsList(el, parts) {
  const list = el("ul", "life-conditions");
  for (const { name, done, count } of parts) { const row = el("li", "", `${done ? "✓" : "·"} ${name}${count ? ` ${count}` : ""}`); row.dataset.done = String(done); list.append(row); }
  return list;
}
export const expiredWords = expired => expired && `${dayWords(expired.day)}에 받은 ‘${DAILY_BY_ID.get(expired.questId).name}’는 자정이 지나 끝났어요. 보상은 없고, 오늘 새로 고를 수 있어요.`;
export const clockWords = day => `기기 날짜가 마지막으로 확인한 ${dayWords(day)}보다 앞이에요. 그날이 되면 다시 고를 수 있어요.`;

export function createQuestsPage({ store, otherGuidance = () => false }) {
  return Object.freeze({
    title: "📜 생활 의뢰 · 실습",
    get note() { return keptWords(store).quests; },
    get waiting() { return [LIFE_QUEST.ROOM, LIFE_QUEST.CLUB, TRACK_DAILY].some(id => statusOf(store.state, id, store.now()) === QUEST_STATUS.READY); },
    onOpen() { store.observeDay(); },
    render({ el, button, say }) {
      const { state } = store, { rpg } = state, at = store.now(), list = el("ul", "life-errands");
      for (const id of [LIFE_QUEST.ROOM, LIFE_QUEST.CLUB, TRACK_DAILY]) {
        const errand = errandOf(state, id, at), { status } = errand, box = el("li", "life-errand"), head = el("div", "life-technique-head"), tracked = rpg.tracking === id;
        box.dataset.errand = id; box.dataset.state = status.toLowerCase();
        head.append(el("strong", "", `${errand.icon} ${errand.name}`), el("span", "life-technique-state", STATE_WORDS[status]));
        box.append(head);
        if (status === QUEST_STATUS.LOCKED) box.append(el("p", "life-fine", id === LIFE_QUEST.CLUB ? "‘내 방의 첫 풍경’을 알리고 나면 열려요." : "‘동아리에도 한 장’을 마치면 매일 하나씩 열려요."));
        else {
          box.append(el("p", "life-technique-text", errand.brief));
          if (id === TRACK_DAILY && rpg.daily.expired) box.append(el("p", "life-need-hint", expiredWords(rpg.daily.expired)));
          if (status === "CLOCK_BACK") box.append(el("p", "life-need-hint", clockWords(rpg.daily.day)));
          if ([QUEST_STATUS.ACTIVE, QUEST_STATUS.READY].includes(status)) box.append(partsList(el, errand.parts));
          if (status === QUEST_STATUS.REPORTED && errand.stamp) box.append(el("p", "life-stamp", `✦ ${errand.stamp}`));
          if (errand.skillId && status !== QUEST_STATUS.REPORTED) box.append(el("p", "life-fine", `보고하면 ${rewardWords(errand)}${id === TRACK_DAILY ? " · 오늘 자정까지" : ""}`));
          if (status === QUEST_STATUS.REPORTED && id === TRACK_DAILY) box.append(el("p", "life-fine", "내일 새로운 부탁을 고를 수 있어요."));
        }
        if (tracked || canTrack(state, id, at)) {
          const toggle = button("life-track", tracked ? "추적 끄기" : status === QUEST_STATUS.OFFERED ? "선배에게 가는 길 보기" : "이 의뢰 추적하기", () => {
            if (!toggle.isConnected || !store.track(tracked ? null : id)) return;
            say(tracked ? "추적을 껐어요. 의뢰 진행은 그대로예요." : otherGuidance() ? "추적할게요. 지금 켜진 길 안내가 끝나면 화살표가 나와요." : "왼쪽 위 목표가 이 의뢰를 따라가요.", `track-${id}`);
          }, { key: `track-${id}`, label: `${errand.name} ${tracked ? "추적 끄기" : "추적하기"}` });
          toggle.setAttribute("aria-pressed", String(tracked));
          box.append(toggle);
        }
        list.append(box);
      }
      return [list, el("p", "life-fine", "의뢰를 받고 알리는 일은 정문 옆 생활동아리 선배에게서 해요. 추적을 꺼도 포기한 게 아니에요.")];
    }
  });
}
