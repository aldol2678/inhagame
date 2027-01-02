// The workbench: choose a recipe, compare what it takes with what is in the bag, look at the result, confirm.
import { LIFE_GOAL, LIFE_ITEM, LIFE_ITEM_BY_ID, LIFE_RECIPE_BY_ID, LIFE_RECIPES, lifeItemName, lifeItemSubject } from "./life-loop-catalog.js";
import { FABRIC_PER_CUSHION, LIFE_STEP } from "./life-loop-progress.js";
import { isPending, whenSettled } from "./life-loop-ledger.js";
import { accountRefusal, keptWords } from "./life-loop-words.js";
import { craftPlan, gainWords, LIFE_SKILL_BY_ID, turnWords } from "./life-rpg-growth.js";
import { currentLifeStep, LIFE_QUEST } from "./life-rpg-quests.js";

const SETTLE_MS = 350; // a double click is one wish, not two
const REFUSED = Object.freeze({ BAG_FULL: "가방이 가득 차서 만들 수 없어요.", NO_ROOM_FOR_BONUS: "돌려받을 재료를 담을 자리가 없어요. 재료와 보너스 차례는 그대로예요.", UNKNOWN: "만들지 못했어요. 재료는 그대로예요." });

/** How often the bag allows a recipe right now. */
export const craftableTimes = (recipe, bag) => Math.min(...recipe.plan.consumes.map(({ itemId, quantity }) => Math.floor((bag[itemId] ?? 0) / quantity)));

function recommendedRecipe(state, at) {
  const { id: step, quest } = currentLifeStep(state, at), frame = quest === LIFE_QUEST.CLUB || [LIFE_GOAL.FRAME, LIFE_GOAL.SELL].includes(state.goal);
  if (step === LIFE_STEP.SUPPLIES || (step === LIFE_STEP.CRAFT && frame && state.milestones.firstPlacedAt)) return "recipe.desk_frame";
  return step === LIFE_STEP.CRAFT ? "recipe.fabric_cushion" : "recipe.plant_fiber_fabric";
}

export function createWorkbenchView({ store, createId, preview, onCrafted = () => {}, setTimer = setTimeout }) {
  let recipeId = LIFE_RECIPES[0].recipeId, resting = false, asking = false;

  function craft(tools) {
    if (resting || asking) return;
    const { refresh } = tools;
    const recipe = LIFE_RECIPE_BY_ID.get(recipeId), answer = store.craft({ requestId: createId(), recipeId });
    asking = isPending(answer);
    if (asking) refresh();
    whenSettled(answer, result => { asking = false; made(recipe, result, tools); });
  }
  function made(recipe, result, { say, refuse, refresh, close }) {
    if (!result.ok) {
      refuse(result.code === "NOT_ENOUGH" ? `${lifeItemSubject(result.itemIds[0])} 모자라요.` : accountRefusal(result.code) ?? REFUSED[result.onlyBonus ? "NO_ROOM_FOR_BONUS" : result.code] ?? REFUSED.UNKNOWN);
      return;
    }
    resting = true;
    setTimer(() => { resting = false; refresh(); }, SETTLE_MS);
    const ready = recipe.output.itemId === LIFE_ITEM.FABRIC && store.held(LIFE_ITEM.FABRIC) === FABRIC_PER_CUSHION
      && recommendedRecipe(store.state, store.now()) === "recipe.fabric_cushion";
    const { returned, xp } = result.receipt, back = returned && `${lifeItemName(returned.itemId)} ${returned.quantity}개를 돌려받았어요.`;
    say([ready ? `직물 ${FABRIC_PER_CUSHION}개가 모였어요. 위에서 ‘직물 쿠션’을 골라 만드세요.` : `${recipe.doneText} 가방에 ${lifeItemName(recipe.output.itemId)} ${store.held(recipe.output.itemId)}개가 있어요.`, back, gainWords(xp, store.state.rpg.xp)].filter(Boolean).join("\n"));
    onCrafted({ recipe, receipt: result.receipt, close });
  }
  return Object.freeze({
    title: "🧵 생활 작업대",
    get note() { return keptWords(store).workbench; },
    onOpen() {
      const wanted = recommendedRecipe(store.state, store.now());
      recipeId = LIFE_RECIPE_BY_ID.has(wanted) ? wanted : recipeId;
      preview.open(LIFE_RECIPE_BY_ID.get(recipeId).output.itemId);
    },
    onClose() { preview.close(); },
    render({ el, button, refresh }) {
      const { bag } = store.state, recipe = LIFE_RECIPE_BY_ID.get(recipeId), output = LIFE_ITEM_BY_ID.get(recipe.output.itemId);
      const list = el("div", "life-recipes");
      list.setAttribute("role", "group"); list.setAttribute("aria-label", "만들 것");
      for (const entry of LIFE_RECIPES) {
        const item = LIFE_ITEM_BY_ID.get(entry.output.itemId), times = craftableTimes(entry, bag);
        const choice = button("life-recipe", null, () => { recipeId = entry.recipeId; preview.show(entry.output.itemId); refresh(); }, { key: entry.recipeId });
        choice.setAttribute("aria-pressed", String(entry === recipe));
        if (entry === recipe) choice.dataset.first = "";
        choice.append(el("span", "life-recipe-icon", item.icon), el("strong", "", item.name), el("small", "", times ? `${times}번 가능` : "재료 부족"));
        list.append(choice);
      }
      const detail = el("div", "life-recipe-detail"), facts = el("div", "life-recipe-facts"), needs = el("ul", "life-needs");
      for (const { itemId, quantity } of recipe.plan.consumes) {
        const item = LIFE_ITEM_BY_ID.get(itemId), held = bag[itemId] ?? 0, row = el("li");
        row.dataset.enough = String(held >= quantity);
        row.append(el("span", "", `${item.icon} ${item.name}`), el("strong", "", `${held} / ${quantity}`));
        needs.append(row);
        if (held < quantity) needs.append(el("li", "life-need-hint", item.hint));
      }
      facts.append(el("h3", "", recipe.name), needs, el("p", "life-result", `결과: ${output.icon} ${output.name} ${recipe.output.quantity}개 · 지금 ${bag[output.itemId] ?? 0}개`));
      const { skillId, xp, returned } = craftPlan(store.state.rpg, recipeId);
      facts.append(el("p", "life-fine life-gain-plan", `${LIFE_SKILL_BY_ID.get(skillId).name} XP +${xp}${returned ? ` · ${lifeItemName(returned.itemId)} 절약 ${turnWords(returned)}` : ""}`));
      detail.append(preview.element, facts);
      return [list, detail, el("p", "life-fine", output.hint)];
    },
    actions(tools) {
      const recipe = LIFE_RECIPE_BY_ID.get(recipeId), missing = recipe.plan.consumes.find(({ itemId, quantity }) => store.held(itemId) < quantity);
      const text = asking ? "만드는 중…" : missing ? `${lifeItemName(missing.itemId)} ${missing.quantity - store.held(missing.itemId)}개가 더 필요해요`
        : `${recipe.name} (${recipe.plan.consumes.map(({ itemId, quantity }) => `${lifeItemName(itemId)} ${quantity}개 사용`).join(", ")})`;
      const confirm = tools.button("shop-offer-buy life-confirm", text, () => craft(tools), { disabled: Boolean(missing) || resting || asking, key: "confirm" });
      confirm.dataset.sound = "sfx_ui_button";
      return [confirm];
    }
  });
}
