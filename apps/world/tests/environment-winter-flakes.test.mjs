import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';

test('snow cycles independently inside one mesh through quality changes and clears', async () => {
  const { pc, app } = await nullApp();
  const { createSnowWeatherEffects } = await import('../src/environment/snow-weather-effects.js');
  const root = new pc.Entity('test');
  app.root.addChild(root);
  let tier = 'low', strength = 0;
  const snow = createSnowWeatherEffects({
    app, root, getGraphicsTier: () => tier, getSnowIntensity: () => strength,
    getPlayerPosition: () => ({ x: 0, y: 1, z: 0 })
  });
  for (tier of ['low', 'medium', 'high', 'low']) {
    const entity = root.findByName('environment_snow_' + tier);
    const mesh = entity.render.meshInstances[0].mesh;
    let before = 0;
    for (strength of [0.35, 0.65, 1]) {
      for (let i = 0; i < 60; i++) {
        snow.update(0.2);
        const { activeFlakes, flakeBudget, drawMeshes } = snow.status();
        assert.equal(drawMeshes, 1);
        assert.equal(mesh.primitive[0].count, activeFlakes * 12);
        assert.ok(activeFlakes > before && activeFlakes <= flakeBudget);
        const positions = [];
        mesh.getPositions(positions);
        assert.equal(positions.length, flakeBudget * 24);
        for (let j = 0; j < activeFlakes; j++) {
          const y = (positions[24 * j + 1] + positions[24 * j + 7]) / 2 + entity.parent.getLocalPosition().y;
          assert.ok(y >= -1.001 && y < 15.001, String(y));
        }
      }
      before = snow.status().activeFlakes;
    }
  }
  strength = 0;
  snow.update(60);
  assert.equal(snow.status().activeFlakes, 0);
  assert.equal(snow.getAccumulation(), 0);
  snow.destroy();
  root.destroy();
  app.destroy();
});
