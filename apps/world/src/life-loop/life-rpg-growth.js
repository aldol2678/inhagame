// Growth in the practice yard: four life skills with their own XP, and twelve little techniques bought with
// the points those levels give. Pure rules over the `rpg` part of the ledger; the store is what changes it.
//
// Only the names and the curve of the game's life skills are borrowed. The techniques carry IDs of their own
// (`trial.…`): no account skill is learned here, and nothing here changes fishing, an account's XP or its level.
// The numbers are a trial balance.
import { LIFE_SKILL_REGISTRY, lifeSkillCurvePosition } from "../life-skills/life-skill-registry.js";
import { LIFE_ITEM } from "./life-loop-catalog.js";
import { LIFE_NODE_KIND } from "./life-loop-places.js";

export const LIFE_SKILL = Object.freeze({ GATHERING: "life.gathering", WOODCUTTING: "life.woodcutting", MINING: "life.mining", CRAFTING: "life.crafting" });
const ICONS = Object.freeze({ [LIFE_SKILL.GATHERING]: "🌿", [LIFE_SKILL.WOODCUTTING]: "🪓", [LIFE_SKILL.MINING]: "⛏️", [LIFE_SKILL.CRAFTING]: "🧵" });
/** In the order they are shown and in which every list of four numbers is written. */
export const LIFE_SKILLS = Object.freeze(Object.values(LIFE_SKILL).map(skillId => {
  const { displayName, curveId } = LIFE_SKILL_REGISTRY.get(skillId);
  return Object.freeze({ skillId, name: displayName, icon: ICONS[skillId], curveId });
}));
export const LIFE_SKILL_BY_ID = new Map(LIFE_SKILLS.map(skill => [skill.skillId, skill]));
/** Far above what anybody can gather here, far below where the sum of four stops being exact. */
export const LIFE_XP_LIMIT = 1_000_000_000;

// ---- experience ----------------------------------------------------------------------------------------------
export const QUEST_XP = 20, BUILD_XP_PER_FABRIC = 5;
const NODE_XP = Object.freeze({
  [LIFE_NODE_KIND.FIBER]: Object.freeze({ skillId: LIFE_SKILL.GATHERING, xp: 25, first: 0 }),
  [LIFE_NODE_KIND.LEAF]: Object.freeze({ skillId: LIFE_SKILL.GATHERING, xp: 15, first: 0 }),
  [LIFE_NODE_KIND.LOG]: Object.freeze({ skillId: LIFE_SKILL.WOODCUTTING, xp: 20, first: 80 }),
  [LIFE_NODE_KIND.ORE]: Object.freeze({ skillId: LIFE_SKILL.MINING, xp: 20, first: 80 })
});
/** The skills whose very first success gives extra, once in the life of a ledger. */
export const FIRST_BONUS_SKILLS = Object.freeze([LIFE_SKILL.WOODCUTTING, LIFE_SKILL.MINING]);
const RECIPE_XP = Object.freeze({ "recipe.plant_fiber_fabric": 20, "recipe.campus_leaf_dye": 20, "recipe.fabric_cushion": 60, "recipe.desk_frame": 80 });
export const recipeXp = recipeId => RECIPE_XP[recipeId] ?? 0;
export const buildXp = (itemId, quantity) => itemId === LIFE_ITEM.FABRIC ? quantity * BUILD_XP_PER_FABRIC : 0;

/** { level, xp, from, next, points }: `next` is null once the last level shown here is reached; the XP still counts on. */
export function skillPosition(skillId, xp) {
  const at = lifeSkillCurvePosition(LIFE_SKILL_BY_ID.get(skillId).curveId, xp);
  return { level: at.level, xp, from: at.currentLevelStartXp, next: at.nextLevelXp, points: at.earnedSp };
}
export const OVERALL_LEVELS = 20;
const overallFrom = level => 100 * level * (level - 1);
const TITLES = Object.freeze([[3, "캠퍼스 공방지기"], [2, "생활 새내기"]]);
/** The sum of the four skills on a slower curve. It gives a name and no points. */
export function overallPosition(xpBySkill) {
  const xp = LIFE_SKILLS.reduce((sum, { skillId }) => sum + (xpBySkill[skillId] ?? 0), 0);
  let level = 1;
  while (level < OVERALL_LEVELS && xp >= overallFrom(level + 1)) level++;
  return { level, xp, from: overallFrom(level), next: level < OVERALL_LEVELS ? overallFrom(level + 1) : null, title: TITLES.find(([from]) => level >= from)?.[1] ?? null };
}
/** Adds XP to a draft of the ledger and tells what that changed: { skillId, amount, from, to, points }. */
export function grantXp(rpg, skillId, amount) {
  const before = skillPosition(skillId, rpg.xp[skillId]), given = Math.min(amount, LIFE_XP_LIMIT - before.xp);
  rpg.xp[skillId] += given;
  const after = skillPosition(skillId, rpg.xp[skillId]);
  return { skillId, amount: given, from: before.level, to: after.level, points: after.points - before.points };
}

// ---- techniques ----------------------------------------------------------------------------------------------
export const TECHNIQUE_EFFECT = Object.freeze({ HOLD: "HOLD", REGROW: "REGROW", EXTRA: "EXTRA", RETURN: "RETURN" });
const { HOLD, REGROW, EXTRA, RETURN } = TECHNIQUE_EFFECT;
const quicker = Object.freeze({ type: HOLD, ms: 200 }), sooner = Object.freeze({ type: REGROW, ms: 10_000 });
const extra = Object.freeze({ type: EXTRA, every: 3, quantity: 1 });
const returns = (recipeId, every, itemId) => Object.freeze({ type: RETURN, recipeId, every, itemId, quantity: 1 });
const BRANCH_LEVEL = 3;
function tree(skillId, [basic, ...branches]) {
  const idOf = ([key]) => `trial.${skillId.slice("life.".length)}.${key}`, technique = (entry, level, requires) => {
    const [, name, text, effect] = entry;
    return Object.freeze({ techniqueId: idOf(entry), skillId, name, text, effect, level, requires, cost: 1 });
  };
  return [technique(basic, 2, null), ...branches.map(entry => technique(entry, BRANCH_LEVEL, idOf(basic)))];
}
/** A basic technique at level 2, then two branches at level 3; whoever has one point there picks one first. */
export const TECHNIQUES = Object.freeze([
  ...tree(LIFE_SKILL.GATHERING, [["pick", "고른 손길", "섬유풀과 낙엽을 더 빨리 모아요.", quicker], ["sprout", "새순 돌보기", "채집한 자리가 더 빨리 자라요.", sooner], ["bundle", "한 줌 더", "섬유풀과 낙엽을 합쳐 세 번째마다, 그때 모은 것을 하나 더 얻어요.", extra]]),
  ...tree(LIFE_SKILL.WOODCUTTING, [["clean_cut", "정교한 벌목", "통나무를 더 빨리 베어요.", quicker], ["stump", "그루터기 관리", "통나무가 더 빨리 다시 준비돼요.", sooner], ["split", "결 따라 쪼개기", "벌목 세 번째마다 목재를 하나 더 얻어요.", extra]]),
  ...tree(LIFE_SKILL.MINING, [["strike", "정확한 타격", "철광석을 더 빨리 캐요.", quicker], ["vein", "광맥 읽기", "철광석이 더 빨리 다시 준비돼요.", sooner], ["sort", "광석 선별", "채광 세 번째마다 철물을 하나 더 얻어요.", extra]]),
  ...tree(LIFE_SKILL.CRAFTING, [["weave", "알뜰한 직조", "직물을 네 번째 짤 때마다 섬유 하나를 돌려받아요.", returns("recipe.plant_fiber_fabric", 4, LIFE_ITEM.FIBER)], ["sew", "자투리 재단", "쿠션을 두 번째 만들 때마다 직물 하나를 돌려받아요.", returns("recipe.fabric_cushion", 2, LIFE_ITEM.FABRIC)], ["plane", "목재 다듬기", "액자를 두 번째 만들 때마다 목재 하나를 돌려받아요.", returns("recipe.desk_frame", 2, LIFE_ITEM.TIMBER)]])
]);
export const TECHNIQUE_BY_ID = new Map(TECHNIQUES.map(entry => [entry.techniqueId, entry]));
export const techniquesOf = skillId => TECHNIQUES.filter(entry => entry.skillId === skillId);

/** Points of one skill that are not spent. They buy nothing in another skill. */
export function freePoints(rpg, skillId) {
  const spent = rpg.learned.reduce((sum, id) => { const entry = TECHNIQUE_BY_ID.get(id); return entry.skillId === skillId ? sum + entry.cost : sum; }, 0);
  return skillPosition(skillId, rpg.xp[skillId]).points - spent;
}
/** Null when it can be learned now, otherwise the first thing that is missing: { code, … }. */
export function learningProblem(rpg, techniqueId) {
  const technique = TECHNIQUE_BY_ID.get(techniqueId);
  if (!technique) return { code: "UNKNOWN_TECHNIQUE" };
  if (rpg.learned.includes(techniqueId)) return { code: "ALREADY_LEARNED" };
  if (technique.requires && !rpg.learned.includes(technique.requires)) return { code: "PREREQUISITE", requires: technique.requires };
  if (skillPosition(technique.skillId, rpg.xp[technique.skillId]).level < technique.level) return { code: "LEVEL_TOO_LOW", level: technique.level };
  return freePoints(rpg, technique.skillId) < technique.cost ? { code: "NOT_ENOUGH_POINTS" } : null;
}
/** Is there anything at all to learn right now? */
export const canLearnSomething = (rpg, skillId = null) => TECHNIQUES.some(entry => (!skillId || entry.skillId === skillId) && !learningProblem(rpg, entry.techniqueId));

const learnedEffect = (rpg, skillId, type, recipeId = null) => techniquesOf(skillId).find(({ techniqueId, effect }) =>
  effect.type === type && (!recipeId || effect.recipeId === recipeId) && rpg.learned.includes(techniqueId)) ?? null;
/** Every `every`th success since it was learned: `left` counts down to it and is 1 when it is this one. */
function turnOf(rpg, technique) {
  if (!technique) return null;
  const { every, quantity } = technique.effect, left = every - (rpg.counts[technique.techniqueId] ?? 0);
  return { techniqueId: technique.techniqueId, name: technique.name, every, quantity, left, due: left === 1 };
}
export const skillOfNode = node => NODE_XP[node.kind].skillId;
/** What working on a resource now would take and give. The start of a harvest, its end and every label read this. */
export function harvestPlan(rpg, node) {
  const { skillId, xp, first } = NODE_XP[node.kind];
  return {
    skillId, holdMs: node.holdMs - (learnedEffect(rpg, skillId, HOLD)?.effect.ms ?? 0), regrowMs: node.regrowMs - (learnedEffect(rpg, skillId, REGROW)?.effect.ms ?? 0),
    xp, firstXp: first && !rpg.firsts[skillId] ? first : 0, bonus: turnOf(rpg, learnedEffect(rpg, skillId, EXTRA))
  };
}
/** What making something now would give besides the thing itself. */
export function craftPlan(rpg, recipeId) {
  const technique = learnedEffect(rpg, LIFE_SKILL.CRAFTING, RETURN, recipeId), turn = turnOf(rpg, technique);
  return { skillId: LIFE_SKILL.CRAFTING, xp: recipeXp(recipeId), returned: turn && { ...turn, itemId: technique.effect.itemId } };
}
/** One success more on a draft of the ledger. */
export function countTurn(rpg, turn) { if (turn) rpg.counts[turn.techniqueId] = turn.due ? 0 : (rpg.counts[turn.techniqueId] ?? 0) + 1; }

// ---- in the ledger -------------------------------------------------------------------------------------------
export const freshGrowth = () => ({ xp: Object.fromEntries(LIFE_SKILLS.map(({ skillId }) => [skillId, 0])), firsts: {}, learned: [], counts: {} });
const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
/** What a stored entry may say about growth. A technique needs its level, its basic technique and a point that paid for it. */
export function readGrowth(source) {
  const growth = freshGrowth(), stored = record(source), learned = Array.isArray(stored.learned) ? stored.learned : [];
  for (const { skillId } of LIFE_SKILLS) {
    const xp = record(stored.xp)[skillId];
    if (Number.isSafeInteger(xp) && xp > 0) growth.xp[skillId] = Math.min(xp, LIFE_XP_LIMIT);
  }
  // Whoever has XP in it has had the first success, whatever became of the note about it.
  for (const skillId of FIRST_BONUS_SKILLS) if (record(stored.firsts)[skillId] === true || growth.xp[skillId] > 0) growth.firsts[skillId] = true;
  for (const { techniqueId } of TECHNIQUES) if (learned.includes(techniqueId) && !learningProblem(growth, techniqueId)) growth.learned.push(techniqueId);
  for (const id of growth.learned) {
    const { every } = TECHNIQUE_BY_ID.get(id).effect, count = record(stored.counts)[id];
    if (every && Number.isSafeInteger(count) && count > 0 && count < every) growth.counts[id] = count;
  }
  return growth;
}

// ---- in words ------------------------------------------------------------------------------------------------
const seconds = ms => `${ms / 1000}초`;
/** { label, before, after } of a technique, for the card one decides on. Leaves are quicker anyway, so both are named. */
export function effectWords({ skillId, effect }, nodes) {
  if (effect.type === HOLD || effect.type === REGROW) {
    const field = effect.type === HOLD ? "holdMs" : "regrowMs", kinds = [...new Map(nodes.filter(node => skillOfNode(node) === skillId).map(node => [node.kind, node])).values()];
    const line = by => kinds.map(node => `${kinds.length > 1 ? `${node.name} ` : ""}${seconds(node[field] - by)}`).join(" · ");
    return { label: effect.type === HOLD ? "길게 누르는 시간" : "다시 준비되는 시간", before: line(0), after: line(effect.ms) };
  }
  if (effect.type === EXTRA) return { label: "채집 결과", before: "언제나 1개", after: `${effect.every}번째마다 ${1 + effect.quantity}개` };
  return { label: "재료 반환", before: "없음", after: `${effect.every}번째마다 ${effect.quantity}개` };
}
/** "벌목 XP +100" and, when a level was reached, "벌목 Lv.2 · 1점 획득". */
export const xpWords = ({ skillId, amount }) => `${LIFE_SKILL_BY_ID.get(skillId).name} XP +${amount}`;
export const levelWords = ({ skillId, from, to, points }) => to > from ? `${LIFE_SKILL_BY_ID.get(skillId).name} Lv.${to}${points ? ` · ${points}점 획득` : ""}` : null;
/** The new name that comes with the level of all four together, or null. */
export function newTitle(xpAfter, { skillId, amount }) {
  const before = overallPosition({ ...xpAfter, [skillId]: xpAfter[skillId] - amount }), after = overallPosition(xpAfter);
  return after.title !== before.title ? after.title : null;
}
/** All of it in one line: "벌목 XP +100 · 벌목 Lv.2 · 1점 획득 · 호칭 ‘생활 새내기’". Empty when nothing was gained. */
export function gainWords(gain, xpAfter) {
  if (!gain?.amount) return "";
  const title = newTitle(xpAfter, gain);
  return [xpWords(gain), levelWords(gain), title && `호칭 ‘${title}’`].filter(Boolean).join(" · ");
}
/** "이번엔 하나 더" or in how many successes that comes; null without such a technique. */
export const turnWords = turn => turn && (turn.due ? `이번엔 +${turn.quantity}` : `${turn.left}번째에 +${turn.quantity}`);
/** Where a learned technique that counts stands now. */
export const turnOfTechnique = (rpg, techniqueId) => { const technique = TECHNIQUE_BY_ID.get(techniqueId); return technique.effect.every && rpg.learned.includes(techniqueId) ? turnOf(rpg, technique) : null; };
