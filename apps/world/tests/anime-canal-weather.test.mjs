import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';

const { pc, app } = await nullApp();
const get = path => import(`../src/${path}.js`);
const [{ isOldWeather }, ...makers] = await Promise.all(['anime-canal/old-weather', 'environment/rain-weather-effects', 'environment/snow-weather-effects', 'environment/snow-object-effects', 'environment/snow-depth-effects', 'environment/snow-thaw-effects', 'environment/meltwater-effects'].map(get));

test('what the weather lays on today\'s ground and roofs goes with them; what falls, and the prints of feet, stay', () => {
  const campus = new pc.Entity('campus'), made = [], state = { getPlayerPosition: () => ({ x: 0, y: 1.15, z: -98 }), getGraphicsTier: () => 'high' };
  for (const what of ['RainIntensity', 'WetnessFactor', 'SnowIntensity', 'SnowAccumulation']) state[`get${what}`] = () => 1;
  app.root.addChild(campus);
  for (const maker of makers) for (const [name, make] of Object.entries(maker)) if (/^create\w+Effects$/.test(name)) made.push(make({ root: campus, app, ...state }));
  assert.equal(made.length, 6);
  const plain = name => name.replace(/_(low|medium|high)(_\d+)?$/, ''), all = campus.find(({ render }) => render).map(({ name }) => name), kinds = list => [...new Set(list.map(plain))].sort();
  assert.deepEqual(kinds(all.filter(name => !isOldWeather(name))), ['environment_rain', 'environment_rain_splash', 'environment_snow', 'environment_snow_footprints']);
  assert.deepEqual(kinds(all.filter(isOldWeather)), [
    'environment_meltwater_drips', 'environment_meltwater_runoff', 'environment_rain_puddles', 'environment_snow_depth', 'environment_snow_ground_lawns', 'environment_snow_ground_roads',
    'environment_snow_ice', 'environment_snow_objects', 'environment_snow_plow', 'environment_snow_slush', 'environment_wet_roads'
  ], 'the look turns its own ground, roofs and leaves wet and white');
  campus.destroy();
});
