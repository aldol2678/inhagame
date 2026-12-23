import * as pc from 'playcanvas';
import { linear } from './palette.js';
import { CANAL_FRAME } from './pool-frame.js';

// The engine draws with WebGPU where it can and WebGL2 elsewhere, so every
// shader of the look exists twice. Keep both texts in step, line for line.

const number = v => { const s = Number(v).toFixed(5); return s.includes('.') ? s : `${s}.0`; };
export const glColor = hex => `vec3(${linear(hex).map(number).join(', ')})`;
export const gl2 = (x, y) => `vec2(${number(x)}, ${number(y)})`;
export const wgColor = hex => `vec3f(${linear(hex).map(number).join(', ')})`;
export const wg2 = (x, y) => `vec2f(${number(x)}, ${number(y)})`;
export const glNumber = number;

/** One `var` line for the texture and one for its sampler, as the engine expects. */
export const wgTexture = name => `var ${name}: texture_2d<f32>;\nvar ${name}Sampler: sampler;\n`;

/** Installs our shader chunks in both languages. */
export function addChunks(material, { glsl, wgsl }) {
  material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).add(glsl);
  material.getShaderChunks(pc.SHADERLANGUAGE_WGSL).add(wgsl);
}

export function dropChunks(material, { glsl, wgsl }) {
  for (const name of Object.keys(glsl)) material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).delete(name);
  for (const name of Object.keys(wgsl)) material.getShaderChunks(pc.SHADERLANGUAGE_WGSL).delete(name);
}

/**
 * Uniforms and helpers shared by every lit material of the look. The engine
 * merges both stages line by line, so each uniform keeps a line of its own.
 *   uAcZoneRect  campus min x, min z, 1 / size
 *   uAcKeyDir    towards the sun or moon, render space
 *   uAcLight     x shadow depth, y gain for the engine light, z lamps, w daylight
 *   uAcWeather   x wetness, y snow, z rain, w closed cloud
 *   uAcWind      x seconds, y strength
 */
export const LIT_GLSL = `
uniform sampler2D uAcZone;
uniform sampler2D uAcShade;
uniform sampler2D uAcPaint;
uniform vec4 uAcZoneRect;
uniform vec3 uAcKeyDir;
uniform vec3 uAcFillSky;
uniform vec3 uAcFillGround;
uniform vec3 uAcLampColor;
uniform vec4 uAcLight;
uniform vec4 uAcWeather;
uniform vec4 uAcWind;
float acOpen = 1.0;         // how much sky a point sees
float acInZone = 1.0;
vec3 acExtraLight = vec3(0.0);
// 1 below low, 0 above high; smoothstep itself is undefined with its edges reversed.
float acFall(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
vec2 acPlace(vec3 world) { return vec2(world.x, -world.z); }
// Eyes see less colour and more blue at night; lamp light brings the warmth back.
vec3 acNight(vec3 color, float lamp) {
  float grey = dot(color, vec3(.30, .59, .11));
  return mix(color, grey * vec3(.62, .84, 1.30), .55 * (1.0 - uAcLight.w) * (1.0 - .45 * clamp(lamp, 0.0, 1.0)));
}
vec2 acPool(vec2 p) {
  vec2 d = p - ${gl2(CANAL_FRAME.center.x, CANAL_FRAME.center.z)};
  return vec2(dot(d, ${gl2(...CANAL_FRAME.rowA)}), dot(d, ${gl2(...CANAL_FRAME.rowB)}));
}
`;

export const LIT_WGSL = `
${wgTexture('uAcZone')}${wgTexture('uAcShade')}${wgTexture('uAcPaint')}
uniform uAcZoneRect: vec4f;
uniform uAcKeyDir: vec3f;
uniform uAcFillSky: vec3f;
uniform uAcFillGround: vec3f;
uniform uAcLampColor: vec3f;
uniform uAcLight: vec4f;
uniform uAcWeather: vec4f;
uniform uAcWind: vec4f;
var<private> acOpen: f32 = 1.0;
var<private> acInZone: f32 = 1.0;
var<private> acExtraLight: vec3f = vec3f(0.0);
fn acFall(low: f32, high: f32, x: f32) -> f32 { return 1.0 - smoothstep(low, high, x); }
fn acPlace(world: vec3f) -> vec2f { return vec2f(world.x, -world.z); }
fn acNight(color: vec3f, lamp: f32) -> vec3f {
  let grey = dot(color, vec3f(.30, .59, .11));
  return mix(color, grey * vec3f(.62, .84, 1.30), .55 * (1.0 - uniform.uAcLight.w) * (1.0 - .45 * clamp(lamp, 0.0, 1.0)));
}
fn acPool(p: vec2f) -> vec2f {
  let d = p - ${wg2(CANAL_FRAME.center.x, CANAL_FRAME.center.z)};
  return vec2f(dot(d, ${wg2(...CANAL_FRAME.rowA)}), dot(d, ${wg2(...CANAL_FRAME.rowB)}));
}
`;

/** Sky light from above, ground light from below, and the painted lamp pools. */
export const LIT_AMBIENT_GLSL = `
void addAmbient(vec3 worldNormal) {
  vec3 fill = mix(uAcFillGround, uAcFillSky, clamp(worldNormal.y * .5 + .5, 0.0, 1.0)) * acOpen + acExtraLight;
  dDiffuseLight += mix(light_globalAmbient, fill, acInZone);
}
`;

export const LIT_AMBIENT_WGSL = `
fn addAmbient(worldNormal: vec3f) {
  let fill = mix(uniform.uAcFillGround, uniform.uAcFillSky, clamp(worldNormal.y * .5 + .5, 0.0, 1.0)) * acOpen + acExtraLight;
  dDiffuseLight = dDiffuseLight + mix(uniform.light_globalAmbient, fill, acInZone);
}
`;

/**
 * The key light comes through each material's own \`acKeyLight\`; every other
 * light (street lamps, headlights) keeps the engine's ordinary falloff.
 */
export const LIT_DIFFUSE_GLSL = `
float getLightDiffuse(vec3 worldNormal, vec3 viewDir, vec3 lightDirNorm) {
  float facing = dot(worldNormal, -lightDirNorm);
  float isKey = step(.99999, dot(-lightDirNorm, uAcKeyDir));
  float plain = max(facing, 0.0);
  float key = mix(plain, acKeyLight(worldNormal, facing) * uAcLight.y, acInZone);
  return mix(plain * acOtherLight(), key, isKey);
}
`;

export const LIT_DIFFUSE_WGSL = `
fn getLightDiffuse(worldNormal: vec3f, viewDir: vec3f, lightDirNorm: vec3f) -> f32 {
  let facing = dot(worldNormal, -lightDirNorm);
  let isKey = step(.99999, dot(-lightDirNorm, uniform.uAcKeyDir));
  let plain = max(facing, 0.0);
  let key = mix(plain, acKeyLight(worldNormal, facing) * uniform.uAcLight.y, acInZone);
  return mix(plain * acOtherLight(), key, isKey);
}
`;
