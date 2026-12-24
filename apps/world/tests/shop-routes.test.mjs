import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP_ROUTES, SHOP_ROUTE_IDS, routesForNpc, relatedShopRoutes } from '../src/shop/shop-routes.js';

test('five regions, retired Student Center departments, no fabricated fishing/photo sale routes', () => {
  assert.equal(new Set(SHOP_ROUTES.map(route => route.region)).size, 5);
  // The Student Center counters were withdrawn with their campus entry points; the records
  // stay for existing receipts but offer no department switch and bind no vendor.
  const student = SHOP_ROUTES.filter(route => route.region === 'student_center');
  assert.deepEqual(student.map(route => [route.label, route.status]), [['기념품', 'RETIRED'], ['패션', 'RETIRED']]);
  for (const route of student) {
    assert.deepEqual(relatedShopRoutes(route.shopId), []);
    assert.deepEqual(routesForNpc('npc-a', [{ npcId: 'npc-a', vendorId: 'vendor-a', shopId: route.shopId }]), []);
  }
  assert.equal(SHOP_ROUTE_IDS.length, 4);
  assert.equal(new Set(SHOP_ROUTE_IDS).size, 4);
  for (const region of ['inkyung', 'library']) {
    const route = SHOP_ROUTES.find(candidate => candidate.region === region);
    assert.equal(route.status, 'PLANNED'); assert.equal(route.shopId, null);
  }
  assert.deepEqual(relatedShopRoutes('shop.dorm_furniture'), [], 'no cross-campus remote shop selector');
  assert.ok(!SHOP_ROUTE_IDS.includes('shop.room_finishes'), 'locked finish catalog remains separate');
});

test('NPC role alone cannot bind trade; exact NPC, vendor and shop are required', () => {
  assert.deepEqual(routesForNpc('npc-a', [{ npcId: 'npc-a', role: 'shop_worker', shopId: 'shop.dorm_furniture' }]), []);
  assert.deepEqual(routesForNpc('npc-b', [{ npcId: 'npc-a', vendorId: 'vendor-a', shopId: 'shop.dorm_furniture' }]), []);
  const routes = routesForNpc('npc-a', [{ npcId: 'npc-a', vendorId: 'vendor-a', shopId: 'shop.dorm_furniture' }]);
  assert.deepEqual(routes.map(route => route.id), ['dorm_furniture']);
  assert.deepEqual(routesForNpc('npc-a', [{ npcId: 'npc-a', vendorId: 'vendor-a', shopId: 'shop.invented' }]), []);
});

test('main has no Student Center HUD/entrance/vendor entry and still closes invalid shop access', async () => {
  const { readFileSync } = await import('node:fs');
  const { createWorldFrameStages } = await import('../src/runtime/world-frame-stages.js');
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const startup = readFileSync(new URL('../src/runtime/world-npc-startup.js', import.meta.url), 'utf8');
  assert.match(source, /return loadWorldNpcRuntime\(\{/);
  assert.doesNotMatch(source + startup, /shopButton|shopEntry|createShopEntryCompatibility|createStudentVendorInteraction|guideStudentCenterShops/);
  assert.match(startup, /studentCenterVendors: false/);
  assert.doesNotMatch(source + startup, /getShopRoutes:/);
  assert.match(source, /if \(worldFrameStages\.handleGuardedFrame\(dt\)\) return;/);
  for (const cause of ['access', 'room', 'realm', 'lobby', 'transition', 'mount', 'combat', 'valid']) {
    let closes = 0, statusReads = 0;
    // Allow the access predicate's first room read to represent the test cause;
    // the subsequent busy state keeps the rest of the frame out of this isolated fixture.
    const frame = createWorldFrameStages({
      syncAudio() {}, photoMode: { update() {} }, dormShop: { update() {} },
      shopPanel: { open: true, setOpen: open => { assert.equal(open, false); closes++; } },
      activeShopAccess: () => cause !== 'access', rooms: { status: () => ({ busy: ++statusReads > 1 || cause === 'room' }) },
      biryongRealm: { busy: cause === 'realm' }, lobbyWorld: { active: cause === 'lobby' },
      lobbyTransition: { active: cause === 'transition' }, controller: { mounted: cause === 'mount' },
      combatRuntime: { active: cause === 'combat' }, playerActivityAudio: { reset() {} },
      orbit: { apply() {} }, player: { getLocalPosition: () => ({ x: 0, y: 0, z: 0 }) },
      character: { eyeHeight: 1.6 }
    });
    assert.equal(frame.handleGuardedFrame(.016), true);
    assert.equal(closes, cause === 'valid' ? 0 : 1, cause);
  }
});
