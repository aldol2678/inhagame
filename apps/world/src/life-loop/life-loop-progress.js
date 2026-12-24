// What to do next, read from the ledger alone: one small step at a time from the first plant to the finished build.
import { LIFE_ITEM, LIFE_PROJECT, LIFE_RECIPE_BY_ID, projectStage } from "./life-loop-catalog.js";

export const LIFE_STEP = Object.freeze({ GATHER: "GATHER", WEAVE: "WEAVE", CRAFT: "CRAFT", PLACE: "PLACE", BUILD: "BUILD", DONE: "DONE" });
const uses = (recipeId, itemId) => LIFE_RECIPE_BY_ID.get(recipeId).plan.consumes.find(entry => entry.itemId === itemId).quantity;
export const FIBER_PER_FABRIC = uses("recipe.plant_fiber_fabric", LIFE_ITEM.FIBER);
export const FABRIC_PER_CUSHION = uses("recipe.fabric_cushion", LIFE_ITEM.FABRIC);

const step = (id, icon, text, done = null, total = null) => Object.freeze({ id, icon, text, done, total });

export function nextLifeStep({ bag, placements, project }) {
  const held = itemId => bag[itemId] ?? 0;
  if (!placements.length && held(LIFE_ITEM.CUSHION)) return step(LIFE_STEP.PLACE, "🏠", "내 방에 쿠션 놓기");
  if (!placements.length) {
    const fabric = held(LIFE_ITEM.FABRIC), fiber = held(LIFE_ITEM.FIBER);
    if (fabric >= FABRIC_PER_CUSHION) return step(LIFE_STEP.CRAFT, "🛋️", "작업대에서 쿠션 만들기");
    const wanted = (FABRIC_PER_CUSHION - fabric) * FIBER_PER_FABRIC;
    return fiber >= wanted ? step(LIFE_STEP.WEAVE, "🧵", "작업대에서 직물 짜기", fabric, FABRIC_PER_CUSHION)
      : step(LIFE_STEP.GATHER, "🌿", "섬유풀 채집하기", fiber, wanted);
  }
  if (project.finishedAt) return step(LIFE_STEP.DONE, "🎉", "실습장 한 바퀴 완료");
  const required = projectStage(project.stage).requirements.find(entry => entry.itemId === LIFE_ITEM.FABRIC);
  return step(LIFE_STEP.BUILD, "🏗️", "건설 게시판에 직물 보태기", project.received[LIFE_ITEM.FABRIC] ?? 0, required?.quantity ?? null);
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
