// What the senior of the living club asks for: two errands that follow one another, then one small request a day.
//
// Pure rules over the ledger, like the growth beside them. An errand only reads what the player has done
// anyway; it never takes a piece out of the room, and nothing is paid without a report in person. These
// errands are the practice yard's own. The game's main quests and the account's quests are not touched.
import { LIFE_GOAL, LIFE_ITEM } from "./life-loop-catalog.js";
import { CRAFTED_PLACEMENT_LIMIT } from "./crafted-furniture-rules.js";
import { LIFE_NODE_KIND } from "./life-loop-places.js";
import { frameSupplyStep, LIFE_STEP, nextLifeStep, step } from "./life-loop-progress.js";
import { LIFE_SKILL } from "./life-rpg-growth.js";

export const LIFE_QUEST = Object.freeze({ ROOM: "Q1", CLUB: "Q2" });
export const TRACK_DAILY = "DAILY";
export const QUEST_INFO = Object.freeze({
  [LIFE_QUEST.ROOM]: Object.freeze({ questId: LIFE_QUEST.ROOM, name: "내 방의 첫 풍경", icon: "🖼️", stamp: "첫 전시", skillId: LIFE_SKILL.CRAFTING, brief: "첫 쿠션을 놓고, 책상 액자에 학교 풍경 한 장 걸기" }),
  [LIFE_QUEST.CLUB]: Object.freeze({ questId: LIFE_QUEST.CLUB, name: "동아리에도 한 장", icon: "🤝", stamp: "공방의 이웃", skillId: LIFE_SKILL.CRAFTING, brief: "액자를 하나 새로 만들어 빈 액자 한 개 건네기" })
});
const part = (key, name, total, kinds = null) => Object.freeze({ key, name, total, kinds });
/** One of these a day. Only what succeeds after accepting counts, and nothing is handed over. */
export const DAILY_QUESTS = Object.freeze([
  Object.freeze({ questId: "D1", name: "바구니 채우기", icon: "🧺", brief: "섬유풀 네 번 채집하기", skillId: LIFE_SKILL.GATHERING, parts: Object.freeze([part("fiber", "섬유풀", 4, [LIFE_NODE_KIND.FIBER])]) }),
  Object.freeze({ questId: "D2", name: "공방 재료 조사", icon: "🪓", brief: "통나무 한 번, 철광석 한 번 · 순서는 자유", skillId: LIFE_SKILL.WOODCUTTING, parts: Object.freeze([part("log", "통나무", 1, [LIFE_NODE_KIND.LOG]), part("ore", "철광석", 1, [LIFE_NODE_KIND.ORE])]) }),
  Object.freeze({ questId: "D3", name: "베틀 점검", icon: "🧵", brief: "직물 두 번 짜기", skillId: LIFE_SKILL.CRAFTING, parts: Object.freeze([part("weave", "직물", 2)]) })
]);
export const DAILY_BY_ID = new Map(DAILY_QUESTS.map(entry => [entry.questId, entry]));

// ---- days ----------------------------------------------------------------------------------------------------
const KST = 9 * 3_600_000, DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
/** The date in Korea, whatever zone the browser is set to: "2027-01-02". Keys compare as text. */
export const dayKey = ms => new Date(ms + KST).toISOString().slice(0, 10);
export const dayWords = key => `${Number(key.slice(5, 7))}월 ${Number(key.slice(8))}일`;
const freshDaily = day => ({ day, questId: null, acceptedAt: null, done: {}, reportedAt: null, expired: null });
/**
 * Turns the page of the calendar on a draft when a later day has come, and tells whether it did. `day` is the
 * latest day ever seen: a clock that is set back opens no earlier day again.
 */
export function rollDay(rpg, at) {
  const today = dayKey(at), { day, questId, reportedAt } = rpg.daily;
  if (day && today <= day) return false;
  const expired = questId && !reportedAt ? { questId, day } : null;
  rpg.daily = { ...freshDaily(today), expired };
  if (rpg.tracking === TRACK_DAILY) rpg.tracking = null;
  return true;
}
/** A success that today's request asked for. */
export function countDaily(rpg, at, matches) {
  const { daily } = rpg, quest = DAILY_BY_ID.get(daily.questId);
  if (!quest || daily.reportedAt || daily.day !== dayKey(at)) return;
  for (const entry of quest.parts) if (matches(entry)) daily.done[entry.key] = Math.min(entry.total, (daily.done[entry.key] ?? 0) + 1);
}
export function dailyProgress(daily) {
  const quest = DAILY_BY_ID.get(daily.questId);
  if (!quest) return null;
  const parts = quest.parts.map(entry => ({ ...entry, done: daily.done[entry.key] ?? 0 }));
  return { quest, parts, done: parts.reduce((sum, entry) => sum + entry.done, 0), total: parts.reduce((sum, entry) => sum + entry.total, 0), ready: parts.every(entry => entry.done >= entry.total) };
}

// ---- the two errands -----------------------------------------------------------------------------------------
const framesPlaced = state => state.placements.filter(piece => piece.itemId === LIFE_ITEM.FRAME);
export const isExhibited = state => Boolean(state.milestones.firstExhibitedAt || state.exhibitedBeforeTracking);
/** Every condition with whether it holds, in the order one meets them. */
export function questParts(state, questId) {
  if (questId === LIFE_QUEST.ROOM) return [
    { name: "내 방에 첫 쿠션 놓기", done: Boolean(state.milestones.firstPlacedAt) }, { name: "책상 액자에 엽서 전시하기", done: isExhibited(state) }];
  const bag = state.bag[LIFE_ITEM.FRAME] ?? 0, room = framesPlaced(state).length;
  return [{ name: "의뢰를 받은 뒤 액자 하나 만들기", done: Boolean(state.rpg.quests.Q2.madeAt) }, { name: "빈 액자 한 개를 가방에 두기", done: bag >= 1 }, { name: "내 몫까지 액자 두 개 이상", done: bag + room >= 2 }];
}
export const QUEST_STATUS = Object.freeze({ LOCKED: "LOCKED", OFFERED: "OFFERED", ACTIVE: "ACTIVE", READY: "READY", REPORTED: "REPORTED" });
export function questStatus(state, questId) {
  const { quests } = state.rpg, quest = quests[questId];
  if (quest.reportedAt) return QUEST_STATUS.REPORTED;
  if (questId === LIFE_QUEST.CLUB && !quests.Q1.reportedAt) return QUEST_STATUS.LOCKED;
  if (!quest.acceptedAt) return QUEST_STATUS.OFFERED;
  return questParts(state, questId).every(entry => entry.done) ? QUEST_STATUS.READY : QUEST_STATUS.ACTIVE;
}
/** The same for the request of the day. `at` decides: yesterday's is neither open nor paid any more. */
export function dailyStatus(state, at) {
  const { daily, quests } = state.rpg, today = dayKey(at);
  if (!quests.Q2.reportedAt) return QUEST_STATUS.LOCKED;
  if (daily.day && today < daily.day) return "CLOCK_BACK";
  if (daily.day !== today || !daily.questId) return QUEST_STATUS.OFFERED;
  if (daily.reportedAt) return QUEST_STATUS.REPORTED;
  return dailyProgress(daily).ready ? QUEST_STATUS.READY : QUEST_STATUS.ACTIVE;
}
/** Has the senior anything for the player right now? The mark over the head and the name plate say so. */
export function seniorHas(state, at) {
  const all = [questStatus(state, LIFE_QUEST.ROOM), questStatus(state, LIFE_QUEST.CLUB), dailyStatus(state, at)];
  return all.includes(QUEST_STATUS.READY) ? QUEST_STATUS.READY : all.includes(QUEST_STATUS.OFFERED) ? QUEST_STATUS.OFFERED : null;
}
export const statusOf = (state, id, at) => id === TRACK_DAILY ? dailyStatus(state, at) : QUEST_INFO[id] ? questStatus(state, id) : null;
/** What is offered can be followed too: then the way leads to the senior, who alone hands it out. */
export const canTrack = (state, id, at) => typeof id === "string" && [QUEST_STATUS.OFFERED, QUEST_STATUS.ACTIVE, QUEST_STATUS.READY].includes(statusOf(state, id, at));

// ---- the next step of a tracked errand -----------------------------------------------------------------------
const forQuest = (made, quest, extra = {}) => Object.freeze({ ...made, quest, ...extra });
const report = (quest, text) => forQuest(step(LIFE_STEP.REPORT, "💬", text), quest);
function roomStep(state) {
  if (!state.milestones.firstPlacedAt) return nextLifeStep(state);
  if (isExhibited(state)) return report(LIFE_QUEST.ROOM, "정문 선배에게 첫 전시 알리기");
  if (framesPlaced(state).length) return step(LIFE_STEP.DISPLAY, "🖼️", "책상에서 엽서 끼우기");
  if (state.placements.length >= CRAFTED_PLACEMENT_LIMIT) return step(LIFE_STEP.TAKE, "🏠", "내 방에 액자 놓을 자리 비우기");
  if (state.bag[LIFE_ITEM.FRAME]) return step(LIFE_STEP.PLACE, "🖼️", "내 방 책상에 액자 놓기");
  // What to make is the player's own choice, also when an errand is waiting for it.
  return state.goal === LIFE_GOAL.FRAME && !state.awaitingGoal ? nextLifeStep(state) : step(LIFE_STEP.CHOOSE, "✨", "가방에서 ‘탁상 액자 만들기’ 고르기");
}
function clubStep(state) {
  if (!state.rpg.quests.Q2.madeAt) return frameSupplyStep(itemId => state.bag[itemId] ?? 0, "동아리 ");
  return state.bag[LIFE_ITEM.FRAME] ? report(LIFE_QUEST.CLUB, "정문 선배에게 액자 건네기") : step(LIFE_STEP.TAKE, "🖼️", "내 방 액자 하나 가방에 넣기");
}
function dailyStep(state) {
  const { quest, parts, done, total, ready } = dailyProgress(state.rpg.daily);
  if (ready) return report(TRACK_DAILY, "정문 선배에게 오늘의 부탁 알리기");
  const [next] = parts.filter(entry => entry.done < entry.total);
  if (quest.questId === "D3") return (state.bag[LIFE_ITEM.FIBER] ?? 0) >= 2 ? step(LIFE_STEP.WEAVE, "🧵", "베틀 점검 · 직물 짜기", done, total) : step(LIFE_STEP.GATHER, "🌿", "베틀 점검용 섬유 채집", done, total);
  if (quest.questId === "D1") return step(LIFE_STEP.GATHER, "🌿", "바구니 채우기 · 섬유풀", done, total);
  return forQuest(step(LIFE_STEP.SUPPLIES, "🪓", parts.every(entry => !entry.done) ? "재료 조사 · 통나무와 철광석" : `재료 조사 · ${next.name}`, done, total), TRACK_DAILY,
    { kinds: parts.filter(entry => entry.done < entry.total).flatMap(entry => entry.kinds) });
}
/** What the chip shows: the tracked errand while it can go on, otherwise the goal chosen in the bag. */
export function currentLifeStep(state, at) {
  const { tracking } = state.rpg;
  if (!tracking || !canTrack(state, tracking, at)) return nextLifeStep(state);
  if (statusOf(state, tracking, at) === QUEST_STATUS.OFFERED) return report(tracking, tracking === TRACK_DAILY ? "정문 선배에게 오늘의 부탁 받기" : "정문 선배에게 의뢰 받기");
  const made = tracking === LIFE_QUEST.ROOM ? roomStep(state) : tracking === LIFE_QUEST.CLUB ? clubStep(state) : dailyStep(state);
  return made.quest ? made : forQuest(made, tracking);
}

// ---- in the ledger -------------------------------------------------------------------------------------------
export const freshQuests = () => ({ quests: { Q1: { acceptedAt: null, reportedAt: null }, Q2: { acceptedAt: null, madeAt: null, reportedAt: null } }, daily: freshDaily(null), tracking: null });
const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const time = value => Number.isFinite(value) && value > 0 ? value : null;
function isDay(value) {
  if (typeof value !== "string" || !DAY_KEY.test(value)) return false;
  // Date.parse normalizes some impossible dates (February 30, for example).
  const at = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(at) && dayKey(at) === value;
}
function storedDay(daily, quest) {
  if (isDay(daily.day)) return daily.day;
  // If only the key broke, keep the date of a real report or acceptance.
  if (quest) for (const stamp of [daily.reportedAt, daily.acceptedAt]) {
    if (!time(stamp) || !Number.isFinite(new Date(stamp + KST).getTime())) continue;
    const day = dayKey(stamp);
    if (isDay(day)) return day;
  }
  return null;
}
/** What a stored entry may say. Each part needs the one before it; what was paid stays paid. */
export function readQuests(source) {
  const read = freshQuests(), stored = record(source), quests = record(stored.quests), { Q1, Q2 } = read.quests;
  Q1.reportedAt = time(record(quests.Q1).reportedAt);
  Q1.acceptedAt = time(record(quests.Q1).acceptedAt) ?? Q1.reportedAt;
  if (Q1.reportedAt) {
    Q2.reportedAt = time(record(quests.Q2).reportedAt);
    Q2.acceptedAt = time(record(quests.Q2).acceptedAt) ?? Q2.reportedAt;
    if (Q2.acceptedAt) Q2.madeAt = time(record(quests.Q2).madeAt) ?? Q2.reportedAt;
  }
  const daily = record(stored.daily), quest = DAILY_BY_ID.get(daily.questId);
  const day = storedDay(daily, quest);
  if (Q2.reportedAt && day) {
    read.daily = freshDaily(day);
    if (quest) {
      read.daily.questId = quest.questId;
      read.daily.reportedAt = time(daily.reportedAt);
      read.daily.acceptedAt = time(daily.acceptedAt) ?? read.daily.reportedAt;
      for (const { key, total } of quest.parts) { const done = record(daily.done)[key]; if (Number.isSafeInteger(done) && done > 0) read.daily.done[key] = Math.min(done, total); }
      if (!read.daily.acceptedAt) read.daily = freshDaily(day);
    }
    const expired = record(daily.expired);
    if (DAILY_BY_ID.has(expired.questId) && isDay(expired.day)) read.daily.expired = { questId: expired.questId, day: expired.day };
  }
  const open = { Q1: !Q1.reportedAt, Q2: Q1.reportedAt && !Q2.reportedAt, [TRACK_DAILY]: Q2.reportedAt && !read.daily.reportedAt };
  if (typeof stored.tracking === "string" && Object.hasOwn(open, stored.tracking) && open[stored.tracking]) read.tracking = stored.tracking;
  return read;
}
