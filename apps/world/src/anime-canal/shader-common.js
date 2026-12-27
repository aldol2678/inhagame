import * as pc from 'playcanvas';
import { linear } from './palette.js';
import { CAMPUS_FRAME } from './campus-map.js';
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

const TYPES = { float: 'f32', int: 'i32', bool: 'bool', vec2: 'vec2f', vec3: 'vec3f', vec4: 'vec4f', mat4: 'mat4x4f' }, KNOWN = Object.keys(TYPES).join('|'), PICTURES = 'Paint|Town|Hills|Clouds|Skyline';
const typed = list => list.replace(new RegExp(`(${KNOWN}) (\\w+)`, 'g'), (_, type, name) => `${name}: ${TYPES[type]}`);
const inside = code => code
  .replace(/texture2DLod\((\w+), /g, 'textureSampleLevel($1, $1Sampler, ')
  .replace(/const int (\w+)/g, 'const $1').replace(new RegExp(`\\b(${KNOWN}) (\\w+) = `, 'g'), 'var $2 = ')
  .replace(/\b(vec[234]|mat4)\(/g, (_, type) => `${TYPES[type]}(`).replaceAll('inversesqrt', 'inverseSqrt').replace(/\batan\(/g, 'atan2(').replace(/^( *)(vAc\w+) = /gm, '$1output.$2 = ')
  .replace(new RegExp(`\\b(uAc(?!(${PICTURES})(Sampler)?\\b)\\w+|view_position|matrix_\\w+)\\b`, 'g'), 'uniform.$1');
/**
 * The WebGPU text of a shader part written once, in WebGL's language but plainly: one
 * name a declaration, braces after every `if`, no `? :`, no `mod`, and no number
 * where a vector is due.
 */
export const wgslOf = text => text.split('\n').map(line => {
  const [, kind, type, name] = /^(uniform|varying|attribute) (\w+) (\w+);/.exec(line) ?? [];
  if (kind) return type === 'sampler2D' ? wgTexture(name) : `${kind} ${name}: ${TYPES[type]};`;
  const [head, back, call, list] = /^(\w+) (\w+)\((.*?)\) \{/.exec(line) ?? [];
  if (head) return `fn ${call}(${typed(list)})${TYPES[back] ? ` -> ${TYPES[back]}` : ''} {${inside(line.slice(head.length))}`;
  return inside(line).replace(/^var (\w+) = (.*)$/, (_, own, value) => `var<private> ${own}: ${TYPES[line.split(' ')[0]]} = ${value}`);
}).join('\n');

/** The chunks of a lit material in both languages from parts written once; `glsl` and `wgsl` are helpers that exist in both already. */
export const litChunks = ({ litUserDeclarationPS = '', ...parts }, { glsl = '', wgsl = '' } = {}) => Object.freeze({
  glsl: { ...parts, litUserDeclarationPS: LIT_GLSL + glsl + litUserDeclarationPS, ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL },
  wgsl: { ...Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, wgslOf(text)])), litUserDeclarationPS: LIT_WGSL + wgsl + wgslOf(litUserDeclarationPS), ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL }
});

/** Installs our shader chunks in both languages. */
export function addChunks(material, { glsl, wgsl }) {
  material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).add(glsl);
  material.getShaderChunks(pc.SHADERLANGUAGE_WGSL).add(wgsl);
}

export function dropChunks(material, { glsl, wgsl }) {
  for (const name of Object.keys(glsl)) material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).delete(name);
  for (const name of Object.keys(wgsl)) material.getShaderChunks(pc.SHADERLANGUAGE_WGSL).delete(name);
}

/** Where a campus place lies in the campus pictures. */
export const PLAN_GLSL = `
vec2 acPlanUv(vec2 p) { return (p - ${gl2(CAMPUS_FRAME.minX, CAMPUS_FRAME.minZ)}) / ${gl2(CAMPUS_FRAME.width, CAMPUS_FRAME.depth)}; }
`;
export const PLAN_WGSL = `
fn acPlanUv(p: vec2f) -> vec2f { return (p - ${wg2(CAMPUS_FRAME.minX, CAMPUS_FRAME.minZ)}) / ${wg2(CAMPUS_FRAME.width, CAMPUS_FRAME.depth)}; }
`;

/** The same, and the painted shade there. */
export const SHADE_GLSL = `${PLAN_GLSL}
uniform sampler2D uAcShade;
uniform sampler2D uAcShadeFar;
uniform vec4 uAcShadeRect;
// Painted shade, 0 to 1. Buildings are left out where the engine draws their shadow.
float acShadeAt(vec2 p, vec2 shake, float away) {
  vec2 uv = (p - uAcShadeRect.xy) * uAcShadeRect.z;
  vec2 edge = min(uv, 1.0 - uv);
  float inside = smoothstep(.0, .05, min(edge.x, edge.y));
  vec4 far = texture2DLod(uAcShadeFar, acPlanUv(p), 0.0);
  float near = texture2DLod(uAcShade, uv + shake, 0.0).r;
  float walls = uAcShadeRect.w > 0.0 ? smoothstep(uAcShadeRect.w * .90, uAcShadeRect.w * .99, away) : 1.0 - inside;
  return max(mix(far.r, near, inside), far.g * walls);
}
`;

export const SHADE_WGSL = `${PLAN_WGSL}
${wgTexture('uAcShade')}${wgTexture('uAcShadeFar')}
uniform uAcShadeRect: vec4f;
fn acShadeAt(p: vec2f, shake: vec2f, away: f32) -> f32 {
  let uv = (p - uniform.uAcShadeRect.xy) * uniform.uAcShadeRect.z;
  let edge = min(uv, 1.0 - uv);
  let inside = smoothstep(.0, .05, min(edge.x, edge.y));
  let far = textureSampleLevel(uAcShadeFar, uAcShadeFarSampler, acPlanUv(p), 0.0);
  let near = textureSampleLevel(uAcShade, uAcShadeSampler, uv + shake, 0.0).r;
  let walls = select(1.0 - inside, smoothstep(uniform.uAcShadeRect.w * .90, uniform.uAcShadeRect.w * .99, away), uniform.uAcShadeRect.w > 0.0);
  return max(mix(far.r, near, inside), far.g * walls);
}
`;

/**
 * Uniforms and helpers shared by every lit material of the look. The engine
 * merges both stages line by line, so each uniform keeps a line of its own.
 *   uAcPlan      the campus from above: road edges, tree and wall feet, grass, lamps
 *   uAcRelief    how the ground climbs, its crests and hollows
 *   uAcShade     fine shade in the square uAcShadeRect: min x, min z, 1 / size,
 *                and how far the engine draws building shadows itself (0: not at all)
 *   uAcShadeFar  rough shade of the whole campus: x trees, y buildings
 *   uAcKeyDir    towards the sun or moon, render space
 *   uAcLight     x shadow depth, y gain for the engine light, z lamps, w daylight
 *   uAcWeather   x wetness, y snow, z rain, w closed cloud
 *   uAcWind      x seconds, y strength
 */
export const LIT_GLSL = `
uniform sampler2D uAcPlan;
uniform sampler2D uAcPaint;
uniform vec3 uAcKeyDir;
uniform vec3 uAcFillSky;
uniform vec3 uAcFillGround;
uniform vec3 uAcLampColor;
uniform vec4 uAcLight;
uniform vec4 uAcWeather;
uniform vec4 uAcWind;
float acOpen = 1.0;         // how much sky a point sees
vec3 acExtraLight = vec3(0.0);
// 1 below low, 0 above high; smoothstep itself is undefined with its edges reversed.
float acFall(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
vec2 acPlace(vec3 world) { return vec2(world.x, -world.z); }
${SHADE_GLSL}// Eyes see less colour and more blue at night; lamp light brings the warmth back.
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
${wgTexture('uAcPlan')}${wgTexture('uAcPaint')}
uniform uAcKeyDir: vec3f;
uniform uAcFillSky: vec3f;
uniform uAcFillGround: vec3f;
uniform uAcLampColor: vec3f;
uniform uAcLight: vec4f;
uniform uAcWeather: vec4f;
uniform uAcWind: vec4f;
var<private> acOpen: f32 = 1.0;
var<private> acExtraLight: vec3f = vec3f(0.0);
fn acFall(low: f32, high: f32, x: f32) -> f32 { return 1.0 - smoothstep(low, high, x); }
fn acPlace(world: vec3f) -> vec2f { return vec2f(world.x, -world.z); }
${SHADE_WGSL}fn acNight(color: vec3f, lamp: f32) -> vec3f {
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
  dDiffuseLight += fill;
}
`;

export const LIT_AMBIENT_WGSL = `
fn addAmbient(worldNormal: vec3f) {
  let fill = mix(uniform.uAcFillGround, uniform.uAcFillSky, clamp(worldNormal.y * .5 + .5, 0.0, 1.0)) * acOpen + acExtraLight;
  dDiffuseLight = dDiffuseLight + fill;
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
  return mix(max(facing, 0.0) * acOtherLight(), acKeyLight(worldNormal, facing) * uAcLight.y, isKey);
}
`;

export const LIT_DIFFUSE_WGSL = `
fn getLightDiffuse(worldNormal: vec3f, viewDir: vec3f, lightDirNorm: vec3f) -> f32 {
  let facing = dot(worldNormal, -lightDirNorm);
  let isKey = step(.99999, dot(-lightDirNorm, uniform.uAcKeyDir));
  return mix(max(facing, 0.0) * acOtherLight(), acKeyLight(worldNormal, facing) * uniform.uAcLight.y, isKey);
}
`;
