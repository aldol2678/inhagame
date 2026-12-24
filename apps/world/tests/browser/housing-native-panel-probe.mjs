import assert from "node:assert/strict";

export async function checkNativeHousingPanel(page, fatalError, waitFor, label) {
  // Actual World editor (not the standalone furniture fixture below): ensure the moved
  // focus callbacks and readback run in the real authorized synthetic room composition.
  await page.evaluate(() => {
    const d=window.__INHAGAME_P0__;
    if (!d.furnitureEditor.openEditor()) throw Error("native room editor refused ready owner");
  });
  await waitFor(page,fatalError,()=>window.__INHAGAME_P0__.getStatus().inputFocus.topOwners.includes("room-furniture"),null,`${label} native editor focus`);
  assert.equal(await page.locator("#furniture-editor").isVisible(),true);
  const ownerFocus=await page.evaluate(()=>window.__INHAGAME_P0__.getStatus().inputFocus);
  assert.equal(ownerFocus.movement,false);
  await page.locator("#furniture-editor footer button").filter({hasText:/^완료$/}).click();
  await waitFor(page,fatalError,()=>!window.__INHAGAME_P0__.furnitureEditor.open&&!window.__INHAGAME_P0__.getStatus().inputFocus.topOwners.includes("room-furniture")&&!window.__INHAGAME_P0__.roomFurniture.state().reading,null,`${label} native editor release and readback`);
  assert.equal(await page.locator("#furniture-editor").isVisible(),false);
  assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.getStatus().inputFocus.movement),true);
  assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.cookingFeature.panel.open),false);
  console.log(`native housing panel ${label}: focus acquire, release, layout readback, cooking remains closed PASS`);
}
