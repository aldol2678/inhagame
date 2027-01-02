import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEM_CATALOG, ITEM_ID_PATTERN, getItemDefinition } from '../src/collection/item-catalog.js';
import { CARP_RECIPE } from '../src/rooms/cooking-client.js';
import {
  LIFE_ITEM, LIFE_ITEMS, LIFE_ITEM_BY_ID, LIFE_ITEM_KIND, LIFE_OFFER, LIFE_PROJECT, LIFE_RECIPES, LIFE_RECIPE_BY_ID, LIFE_STACK_LIMIT, lifeItemName, lifeItemSubject, projectStage
} from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODES, LIFE_NODE_KIND, LIFE_NODE_RULES } from '../src/life-loop/life-loop-places.js';

const consumes = recipeId => LIFE_RECIPE_BY_ID.get(recipeId).plan.consumes;

test('the campus leaf is the game’s own item; every other one is registered, and not in use anywhere else yet', () => {
  assert.equal(LIFE_ITEM_BY_ID.size, LIFE_ITEMS.length);
  assert.deepEqual([...LIFE_ITEM_BY_ID.keys()].sort(), Object.values(LIFE_ITEM).sort());
  assert.ok(getItemDefinition(LIFE_ITEM.LEAF), 'the leaf is in the Item Catalog already');
  for (const { itemId, name } of LIFE_ITEMS) {
    assert.match(itemId, ITEM_ID_PATTERN);
    const entry = ITEM_CATALOG.filter(definition => definition.itemId === itemId);
    assert.equal(entry.length, 1, itemId);
    if (itemId !== LIFE_ITEM.LEAF) assert.deepEqual([entry[0].status, entry[0].displayName], ['COMING_SOON', name], itemId);
    assert.ok(entry[0].maxStack >= LIFE_STACK_LIMIT, `${itemId}: what fits the bag fits the account`);
  }
});

test('whoever looks without an account sees the prices the server pays, and making never earns more than gathering', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20261020010000_world_life_rpg_account_c.sql', import.meta.url), 'utf8');
  const rows = /insert into private\.world_life_rpg_buy_prices[^;]*;/i.exec(sql)[0];
  const server = [...rows.matchAll(/\(\s*'shop\.life_workshop_buyer'\s*,\s*'([a-z_.]+)'\s*,\s*\d+\s*,\s*(\d+)/g)].map(match => [match[1], Number(match[2])]);
  const price = new Map(LIFE_OFFER.prices.map(({ itemId, unitPrice }) => [itemId, unitPrice]));
  assert.equal(server.length, 8);
  assert.deepEqual([...price], server, 'the same goods, in the same order, at the same prices');
  assert.match(sql, new RegExp(`'${LIFE_OFFER.shopId}'[^;]*\\b${LIFE_OFFER.dailyCap}\\b[^;]*\\b${LIFE_OFFER.weeklyCap}\\b`));
  for (const { recipeId, output, plan } of LIFE_RECIPES) {
    const worth = plan.consumes.reduce((sum, { itemId, quantity }) => sum + price.get(itemId) * quantity, 0);
    assert.ok(price.get(output.itemId) * output.quantity <= worth, `${recipeId}: ${price.get(output.itemId)} for ${worth}`);
  }
});

test('the three original recipes keep their inputs and order, followed by the desk frame', () => {
  assert.deepEqual(LIFE_RECIPES.map(({ recipeId }) => recipeId), ['recipe.plant_fiber_fabric', 'recipe.campus_leaf_dye', 'recipe.fabric_cushion', 'recipe.desk_frame']);
  assert.deepEqual(consumes('recipe.plant_fiber_fabric'), [{ itemId: LIFE_ITEM.FIBER, quantity: 2 }]);
  assert.deepEqual(consumes('recipe.campus_leaf_dye'), [{ itemId: LIFE_ITEM.LEAF, quantity: 3 }]);
  assert.deepEqual(consumes('recipe.fabric_cushion'), [{ itemId: LIFE_ITEM.FABRIC, quantity: 2 }]);
  assert.deepEqual(consumes('recipe.desk_frame'), [{ itemId: LIFE_ITEM.HARDWARE, quantity: 1 }, { itemId: LIFE_ITEM.TIMBER, quantity: 1 }]);
  assert.deepEqual(LIFE_RECIPE_BY_ID.get('recipe.desk_frame').output, { itemId: LIFE_ITEM.FRAME, quantity: 1 });
  for (const recipe of LIFE_RECIPES) {
    assert.ok(Object.isFrozen(recipe));
    assert.deepEqual(recipe.plan.grants, [{ itemId: recipe.output.itemId, quantity: 1 }]);
    for (const { itemId } of [...recipe.plan.consumes, ...recipe.plan.grants]) assert.ok(LIFE_ITEM_BY_ID.get(itemId).obtainable, `${itemId} can be had in this stage`);
  }
  assert.ok(CARP_RECIPE.recipeId && LIFE_RECIPES.every(({ recipeId }) => recipeId !== CARP_RECIPE.recipeId), 'not the id of the kitchen');
});

test('the original plants still lead to a cushion alone, the log and ore to a frame', () => {
  function furnitureFrom(kinds, expected) {
    const made = new Set(LIFE_NODES.filter(node => kinds.includes(node.kind)).map(({ itemId }) => itemId));
    assert.deepEqual([...made].sort(), expected.sort());
    for (let round = 0; round < LIFE_RECIPES.length; round++) for (const { plan, output } of LIFE_RECIPES) if (plan.consumes.every(({ itemId }) => made.has(itemId))) made.add(output.itemId);
    return [...made].filter(id => LIFE_ITEM_BY_ID.get(id).kind === LIFE_ITEM_KIND.FURNITURE);
  }
  assert.deepEqual(furnitureFrom([LIFE_NODE_KIND.FIBER, LIFE_NODE_KIND.LEAF], [LIFE_ITEM.FIBER, LIFE_ITEM.LEAF]), [LIFE_ITEM.CUSHION]);
  assert.deepEqual(furnitureFrom([LIFE_NODE_KIND.LOG, LIFE_NODE_KIND.ORE], [LIFE_ITEM.TIMBER, LIFE_ITEM.HARDWARE]), [LIFE_ITEM.FRAME]);
  assert.deepEqual(furnitureFrom(Object.values(LIFE_NODE_KIND), [LIFE_ITEM.FIBER, LIFE_ITEM.LEAF, LIFE_ITEM.TIMBER, LIFE_ITEM.HARDWARE]), [LIFE_ITEM.CUSHION, LIFE_ITEM.FRAME]);
  // Even somebody who waits for a single plant again and again is far inside the first fifteen minutes.
  const { holdMs, regrowMs } = LIFE_NODE_RULES[LIFE_NODE_KIND.FIBER];
  assert.ok(4 * (holdMs + regrowMs) < 15 * 60_000);
});

test('the community build is a rehearsal that opens in its last stage and can be finished with fabric alone', () => {
  assert.deepEqual(LIFE_PROJECT.stages.map(({ number }) => number), [1, 2, 3]);
  assert.match(LIFE_PROJECT.projectId, /rehearsal/);
  const stage = projectStage(LIFE_PROJECT.start.stage), missing = stage.requirements.map(({ itemId, quantity }) => ({ itemId, left: quantity - (LIFE_PROJECT.start.received[itemId] ?? 0) })).filter(({ left }) => left > 0);
  assert.deepEqual(missing, [{ itemId: LIFE_ITEM.FABRIC, left: 4 }]);
  assert.equal(projectStage(4), null);
  assert.ok(LIFE_PROJECT.stages.every(({ requirements }) => requirements.every(({ itemId, quantity }) => LIFE_ITEM_BY_ID.has(itemId) && quantity > 0 && quantity <= LIFE_STACK_LIMIT)));
});

test('names carry the right Korean particle', () => {
  assert.equal(lifeItemName(LIFE_ITEM.FABRIC), '직물');
  assert.equal(lifeItemSubject(LIFE_ITEM.FABRIC), '직물이');
  assert.equal(lifeItemSubject(LIFE_ITEM.DYE), '염료가');
  assert.equal(lifeItemSubject(LIFE_ITEM.FIBER), '식물섬유가');
  assert.equal(lifeItemName('material.unknown'), 'material.unknown');
});
