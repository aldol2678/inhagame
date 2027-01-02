// What to do next, read from the ledger alone: one small step at a time from the first plant to the finished build.
//
// The first round is the same for everybody: gather, weave, sew, place. From then on the player chooses what
// to make next, including a desk frame from wood and iron. Every step asks what the bag holds, so an
// empty bag leads back to the plants and never to a board that has nothing to take.
import { CRAFTED_PLACEMENT_LIMIT } from "./crafted-furniture-rules.js";
import { LIFE_GOAL, LIFE_ITEM, LIFE_PROJECT, LIFE_RECIPE_BY_ID, lifeItemName, projectStage } from "./life-loop-catalog.js";

export const LIFE_STEP = Object.freeze({ GATHER: "GATHER", SUPPLIES: "SUPPLIES", DISPLAY: "DISPLAY", CHOOSE: "CHOOSE", WEAVE: "WEAVE", CRAFT: "CRAFT", PLACE: "PLACE", BUILD: "BUILD", TAKE: "TAKE", SELL: "SELL", REPORT: "REPORT", DONE: "DONE", WAIT: "WAIT" });
const uses = (recipeId, itemId) => LIFE_RECIPE_BY_ID.get(recipeId).plan.consumes.find(entry => entry.itemId === itemId).quantity;
export const FIBER_PER_FABRIC = uses("recipe.plant_fiber_fabric", LIFE_ITEM.FIBER);
export const FABRIC_PER_CUSHION = uses("recipe.fabric_cushion", LIFE_ITEM.FABRIC);
/** For the build, at one go: what four of the yard's five plants give, so that nobody has to wait for them. */
export const FABRIC_PER_TRIP = 2;

export const step = (id, icon, text, done = null, total = null) => Object.freeze({ id, icon, text, done, total });

/** How much fabric the stage of the build has and wants: { done, total }. */
function fabricOfStage({ stage, received }) {
  const { quantity = 0 } = projectStage(stage).requirements.find(({ itemId }) => itemId === LIFE_ITEM.FABRIC) ?? {};
  return { done: received[LIFE_ITEM.FABRIC] ?? 0, total: quantity };
}
/** How many coins the buyer still pays today: the day's rest or the week's, whichever is less. */
export const coinsLeft = market => Math.max(0, Math.min(market.dailyCap - market.soldToday, market.weeklyCap - market.soldThisWeek));
const priceOf = (market, itemId) => market.prices.find(entry => entry.itemId === itemId)?.unitPrice ?? Infinity;
/** What is made for selling, the quickest first. Raw materials are bought too, but nobody is sent there with them. */
const MADE_TO_SELL = [LIFE_ITEM.FRAME, LIFE_ITEM.CUSHION, LIFE_ITEM.FABRIC, LIFE_ITEM.DYE];
/** `closed` tells why selling cannot be chosen: without an account, nothing bought now, or the day or week is full. */
function sellGoal(market, selected) {
  const left = market ? coinsLeft(market) : 0, closed = market === undefined ? "ACCOUNT" : !market ? "MARKET" : left >= priceOf(market, LIFE_ITEM.FRAME) ? null : market.weeklyCap - market.soldThisWeek <= market.dailyCap - market.soldToday ? "WEEK" : "DAY";
  return { goal: LIFE_GOAL.SELL, chosen: selected === LIFE_GOAL.SELL, open: !closed, closed, done: market?.soldToday ?? 0, total: market?.dailyCap ?? 0 };
}
/** What there is to choose from, in the order it is shown; nothing before the first cushion lies in the room. */
export function lifeGoals({ goal, placements, project, milestones, awaitingGoal, market }) {
  if (!milestones.firstPlacedAt) return [];
  // A full room has no place for one more: then the build is what goes on. Selling needs no room, but a buyer.
  const full = placements.length >= CRAFTED_PLACEMENT_LIMIT, wanted = goal === LIFE_GOAL.SELL && !market ? LIFE_GOAL.BUILD : goal;
  const selected = awaitingGoal ? null : full && wanted !== LIFE_GOAL.SELL ? LIFE_GOAL.BUILD : wanted;
  const placed = itemId => placements.filter(piece => piece.itemId === itemId).length;
  return [
    { goal: LIFE_GOAL.BUILD, chosen: selected === LIFE_GOAL.BUILD, open: !project.finishedAt, ...fabricOfStage(project) },
    { goal: LIFE_GOAL.CUSHION, chosen: selected === LIFE_GOAL.CUSHION, open: !full, done: placed(LIFE_ITEM.CUSHION), total: CRAFTED_PLACEMENT_LIMIT },
    { goal: LIFE_GOAL.FRAME, chosen: selected === LIFE_GOAL.FRAME, open: !full, done: placed(LIFE_ITEM.FRAME), total: CRAFTED_PLACEMENT_LIMIT },
    sellGoal(market, selected)
  ];
}
export function nextLifeStep(ledger) {
  const { bag, project } = ledger, held = itemId => bag[itemId] ?? 0;
  const choices = lifeGoals(ledger), goal = choices.find(({ chosen }) => chosen)?.goal;
  if (ledger.awaitingGoal && choices.length) return choices.some(choice => choice.open)
    ? step(LIFE_STEP.CHOOSE, "✨", "가방에서 다음 목표 고르기")
    : step(LIFE_STEP.DONE, "✨", "첫 전시 완료 · 내 방이 가득 찼어요");
  if (goal === LIFE_GOAL.BUILD) return buildStep(held, project);
  if (goal === LIFE_GOAL.SELL) return sellStep(held, ledger.market);
  if (goal === LIFE_GOAL.FRAME) {
    if (held(LIFE_ITEM.FRAME)) return step(LIFE_STEP.PLACE, "🖼️", "내 방 책상에 액자 놓기");
    if (!held(LIFE_ITEM.TIMBER) && !held(LIFE_ITEM.HARDWARE) && ledger.placements.some(piece => piece.itemId === LIFE_ITEM.FRAME && !ledger.postcardByPlacementId?.[piece.id]))
      return step(LIFE_STEP.DISPLAY, "🖼️", "책상에서 엽서 끼우기");
    return frameSupplyStep(held);
  }
  if (held(LIFE_ITEM.CUSHION)) return step(LIFE_STEP.PLACE, "🏠", "내 방에 쿠션 놓기");
  if (held(LIFE_ITEM.FABRIC) >= FABRIC_PER_CUSHION) return step(LIFE_STEP.CRAFT, "🛋️", "작업대에서 쿠션 만들기");
  return fabricStep(held, FABRIC_PER_CUSHION, goal ? "쿠션용" : null);
}
/** Wood and iron, in whichever order, then the workbench. `use` tells for whom, when it is not for the own room. */
export function frameSupplyStep(held, use = "") {
  const wood = held(LIFE_ITEM.TIMBER), iron = held(LIFE_ITEM.HARDWARE);
  if (wood && iron) return step(LIFE_STEP.CRAFT, "🖼️", `작업대에서 ${use}액자 만들기`);
  return step(LIFE_STEP.SUPPLIES, wood ? "⛏️" : "🪓", wood ? "채광해 철물 얻기" : iron ? "벌목해 목재 얻기" : "목재와 철물 모으기", wood || iron ? 1 : 0, 2);
}
/** Whatever made thing is in the bag already goes to the buyer; otherwise a frame is the quickest to make. */
function sellStep(held, market) {
  const left = coinsLeft(market), ready = MADE_TO_SELL.find(itemId => held(itemId) && priceOf(market, itemId) <= left);
  if (ready) return step(LIFE_STEP.SELL, "🪙", `공방지기에게 ${lifeItemName(ready)} 팔기`, market.soldToday, market.dailyCap);
  return left < priceOf(market, LIFE_ITEM.FRAME) ? step(LIFE_STEP.CHOOSE, "✨", `${sellGoal(market).closed === "WEEK" ? "월요일에" : "내일"} 또 팔 수 있어요 · 다음 목표 고르기`) : frameSupplyStep(held, "팔 ");
}
function buildStep(held, project) {
  if (project.finishedAt) return step(LIFE_STEP.DONE, "🎉", "실습장 한 바퀴 완료");
  const { done, total } = fabricOfStage(project), wanted = Math.min(FABRIC_PER_TRIP, total - done), fabric = held(LIFE_ITEM.FABRIC);
  // One fabric is worth the way as well when there is no fibre for a second.
  if (fabric >= wanted || fabric && held(LIFE_ITEM.FIBER) < FIBER_PER_FABRIC) return step(LIFE_STEP.BUILD, "🏗️", "모의 건설에 직물 보태기", done, total);
  return fabricStep(held, wanted, "모의 건설용");
}
/** To the plants for the fibre that is missing, then to the workbench. `use` tells what for, except in the first round. */
function fabricStep(held, wanted, use) {
  const fabric = held(LIFE_ITEM.FABRIC), fiber = held(LIFE_ITEM.FIBER), missing = (wanted - fabric) * FIBER_PER_FABRIC;
  return fiber >= missing ? step(LIFE_STEP.WEAVE, "🧵", use ? `${use} 직물 짜기` : "작업대에서 직물 짜기", fabric, wanted)
    : step(LIFE_STEP.GATHER, "🌿", use ? `${use} 섬유 채집` : "섬유풀 채집하기", fiber, missing);
}

/** Share of the whole build that is there, 0 to 1. Finished stages count in full. */
export function projectProgress(project) {
  const total = LIFE_PROJECT.stages.length;
  if (project.finishedAt) return 1;
  const stage = projectStage(project.stage), wanted = stage.requirements.reduce((sum, entry) => sum + entry.quantity, 0);
  const there = stage.requirements.reduce((sum, entry) => sum + Math.min(entry.quantity, project.received[entry.itemId] ?? 0), 0);
  return (stage.number - 1 + there / wanted) / total;
}

/** "3분 12초" from the first visit to a milestone, or null. This is what the 15 minute goal is measured with. */
export function timeUntil(milestones, name) {
  const from = milestones.startedAt, to = milestones[name];
  if (!from || !to || to < from) return null;
  const seconds = Math.round((to - from) / 1000);
  return seconds < 60 ? `${seconds}초` : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
}
