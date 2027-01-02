// Life loop: its items, its recipes, the community project and what the buyer pays.
//
// The trial of this device works by these definitions. An account's ledger works by the server's own copy of
// them (supabase/migrations/20261020010000_world_life_rpg_account_c.sql); tests hold the two together. The
// items are registered in the Item Catalog as COMING_SOON, so nothing else of the game can hand them out yet.
// The campus leaf was the game's own item before.
import { ITEM_ID_PATTERN } from "../collection/item-catalog.js";
import { normalizeInventoryMutationPlan } from "../collection/inventory-mutation-contract.js";

export const LIFE_ITEM = Object.freeze({
  LEAF: "material.campus_leaf",
  FIBER: "material.plant_fiber",
  FABRIC: "material.woven_fabric",
  DYE: "material.leaf_dye",
  TIMBER: "material.timber",
  HARDWARE: "material.iron_hardware",
  CUSHION: "furniture.crafted_fabric_cushion",
  FRAME: "furniture.crafted_desk_frame"
});
// Public illustrations only. These choices do not depend on the player's journal.
export const LIFE_POSTCARD_IDS = Object.freeze(["poi.inkyung-pond", "poi.main-hall", "poi.building-5", "poi.main-gate"]);
export const LIFE_ITEM_KIND = Object.freeze({ RAW: "RAW", PROCESSED: "PROCESSED", FURNITURE: "FURNITURE" });
export const LIFE_STACK_LIMIT = 99;

const item = (itemId, name, icon, kind, hint, obtainable = true) => {
  if (!ITEM_ID_PATTERN.test(itemId)) throw new TypeError(`Invalid life loop itemId: ${itemId}`);
  return Object.freeze({ itemId, name, icon, kind, hint, obtainable });
};
export const LIFE_ITEMS = Object.freeze([
  item(LIFE_ITEM.FIBER, "식물섬유", "🌿", LIFE_ITEM_KIND.RAW, "중앙 잔디광장 실습장의 섬유풀에서 얻어요."),
  item(LIFE_ITEM.LEAF, "낙엽", "🍂", LIFE_ITEM_KIND.RAW, "중앙 잔디광장 실습장의 낙엽 더미에서 얻어요."),
  item(LIFE_ITEM.FABRIC, "직물", "🧵", LIFE_ITEM_KIND.PROCESSED, "작업대에서 식물섬유로 만들어요."),
  item(LIFE_ITEM.DYE, "염료", "🎨", LIFE_ITEM_KIND.PROCESSED, "작업대에서 낙엽으로 만들어요. 쓰는 곳은 다음 단계의 의상 제작이에요."),
  item(LIFE_ITEM.CUSHION, "직물 쿠션", "🛋️", LIFE_ITEM_KIND.FURNITURE, "작업대에서 직물로 만들어 내 방에 놓아요."),
  item(LIFE_ITEM.TIMBER, "목재", "🪵", LIFE_ITEM_KIND.RAW, "중앙 잔디광장 실습용 통나무를 베어 얻어요."),
  item(LIFE_ITEM.HARDWARE, "철물", "🔩", LIFE_ITEM_KIND.RAW, "중앙 잔디광장 실습장의 철광석을 캐서 얻어요."),
  item(LIFE_ITEM.FRAME, "탁상 액자", "🖼️", LIFE_ITEM_KIND.FURNITURE, "내 방 책상에 놓고 캠퍼스 기본 엽서를 끼워 보세요.")
]);
export const LIFE_ITEM_BY_ID = new Map(LIFE_ITEMS.map(entry => [entry.itemId, entry]));
export const lifeItemName = itemId => LIFE_ITEM_BY_ID.get(itemId)?.name ?? itemId;
/** The name with its subject particle: 직물이, 염료가. */
export const lifeItemSubject = itemId => { const name = lifeItemName(itemId), code = name.charCodeAt(name.length - 1) - 0xac00; return `${name}${code >= 0 && code % 28 ? "이" : "가"}`; };

const RECIPE_ID_PATTERN = /^recipe\.[a-z0-9_]+$/; // the shape the cooking recipes already have
const recipe = ({ recipeId, name, mutationType, inputs, output, doneText }) => {
  if (!RECIPE_ID_PATTERN.test(recipeId)) throw new TypeError(`Invalid life loop recipeId: ${recipeId}`);
  const plan = normalizeInventoryMutationPlan({ consumes: inputs, grants: [output] });
  for (const { itemId } of [...plan.consumes, ...plan.grants])
    if (!LIFE_ITEM_BY_ID.get(itemId)?.obtainable) throw new TypeError(`Recipe ${recipeId} needs an item of this stage: ${itemId}`);
  return Object.freeze({ recipeId, revision: 1, name, mutationType, plan, output: plan.grants[0], doneText });
};
export const LIFE_RECIPES = Object.freeze([
  recipe({ recipeId: "recipe.plant_fiber_fabric", name: "직물 짜기", mutationType: "PROCESS",
    inputs: [{ itemId: LIFE_ITEM.FIBER, quantity: 2 }], output: { itemId: LIFE_ITEM.FABRIC, quantity: 1 }, doneText: "직물을 짰어요." }),
  recipe({ recipeId: "recipe.campus_leaf_dye", name: "낙엽 염료 우리기", mutationType: "PROCESS",
    inputs: [{ itemId: LIFE_ITEM.LEAF, quantity: 3 }], output: { itemId: LIFE_ITEM.DYE, quantity: 1 }, doneText: "염료를 우렸어요." }),
  recipe({ recipeId: "recipe.fabric_cushion", name: "직물 쿠션 만들기", mutationType: "CRAFT",
    inputs: [{ itemId: LIFE_ITEM.FABRIC, quantity: 2 }], output: { itemId: LIFE_ITEM.CUSHION, quantity: 1 }, doneText: "직물 쿠션을 만들었어요!" }),
  recipe({ recipeId: "recipe.desk_frame", name: "탁상 액자 만들기", mutationType: "CRAFT",
    inputs: [{ itemId: LIFE_ITEM.TIMBER, quantity: 1 }, { itemId: LIFE_ITEM.HARDWARE, quantity: 1 }],
    output: { itemId: LIFE_ITEM.FRAME, quantity: 1 }, doneText: "탁상 액자를 만들었어요!" })
]);
export const LIFE_RECIPE_BY_ID = new Map(LIFE_RECIPES.map(entry => [entry.recipeId, entry]));

const need = (itemId, quantity) => Object.freeze({ itemId, quantity });
const stage = (number, name, change, requirements) => Object.freeze({ number, name, change, requirements: Object.freeze(requirements) });
/**
 * The community build is a rehearsal: nobody else's work is shown and nothing is sent anywhere.
 * It opens in the last stage with only four fabrics missing, so it can be finished in one sitting.
 */
export const LIFE_PROJECT = Object.freeze({
  projectId: "project.happy_dorm_rehearsal",
  revision: 1,
  name: "행복기숙사 공동 건설",
  stages: Object.freeze([
    stage(1, "골조", "기초와 골조가 올라가요.", [need(LIFE_ITEM.TIMBER, 24), need(LIFE_ITEM.HARDWARE, 12)]),
    stage(2, "외형", "벽과 지붕이 완성돼요.", [need(LIFE_ITEM.TIMBER, 36), need(LIFE_ITEM.HARDWARE, 18)]),
    stage(3, "공용 라운지", "공용 공간에 불이 켜져요.", [need(LIFE_ITEM.TIMBER, 24), need(LIFE_ITEM.FABRIC, 12)])
  ]),
  start: Object.freeze({ stage: 3, received: Object.freeze({ [LIFE_ITEM.TIMBER]: 24, [LIFE_ITEM.FABRIC]: 8 }) })
});
export const projectStage = number => LIFE_PROJECT.stages.find(entry => entry.number === number) ?? null;

/**
 * What the buyer pays, in INDUCK coins, and how much at most. Shown to whoever tries the yard without an account;
 * an account sees the server's prices, and only the server pays. Raw materials: the plan's draft. Made things:
 * candidates, never more than the raw materials in them would bring, so that no round of making and selling grows.
 */
export const LIFE_OFFER = Object.freeze({
  shopId: "shop.life_workshop_buyer", dailyCap: 30, weeklyCap: 90,
  prices: Object.freeze([[LIFE_ITEM.FRAME, 7], [LIFE_ITEM.CUSHION, 10], [LIFE_ITEM.FABRIC, 7], [LIFE_ITEM.DYE, 6], [LIFE_ITEM.TIMBER, 4], [LIFE_ITEM.HARDWARE, 5], [LIFE_ITEM.FIBER, 4], [LIFE_ITEM.LEAF, 2]]
    .map(([itemId, unitPrice]) => Object.freeze({ itemId, unitPrice })))
});

/** The next goal is up to the player after placing the first cushion. */
export const LIFE_GOAL = Object.freeze({ BUILD: "BUILD", CUSHION: "CUSHION", FRAME: "FRAME", SELL: "SELL" });
