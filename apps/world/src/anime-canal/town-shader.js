import { ANIME_CANAL_LEAVES as L, ANIME_CANAL_SURFACES as C } from './palette.js';
import {
  glColor, gl2, glNumber as n, LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, wgColor, wg2
} from './shader-common.js';
import { GRASS_GLSL, GRASS_WGSL } from './grass-shader.js';
import { GRASS_CARE } from './ground-kinds.js';
import { LAND, STREETS } from './town-plan.js';

// The land around the campus: streets, lots, roofs and woods. Near the campus it
// is a mesh with houses on it; farther out the sky dome paints the same land
// where a ray meets the ground (sky-shader.js).

const CENTER = [(LAND.minX + LAND.maxX) / 2, (LAND.minZ + LAND.maxZ) / 2], HALF = [(LAND.maxX - LAND.minX) / 2, (LAND.maxZ - LAND.minZ) / 2];
const FLOOR = '#c3bdae', FLOOR_WARM = '#d3cab6', STREET = '#a5a6a8', WOOD_DEEP = '#3f7a4d';
const MEADOW = GRASS_CARE[0].map(n).join(', ');      // as wild as the edge of the campus
const ROOFS = ['#7fb593', '#c4c5c2', '#c46f55', '#6a9bc4', '#efebe0', '#b0a99c'];

/** `foot` is the size of a pixel on the ground; the paint gets plainer as it grows. Needs uAcPaint and acFall. */
export const LAND_GLSL = `
${GRASS_GLSL}float acLot(vec2 cell) { return fract(sin(dot(mod(cell, 97.0), vec2(12.9898, 78.233))) * 43758.5453); }
vec3 acLand(vec2 p, float foot) {
  vec2 over = abs(p - ${gl2(...CENTER)}) - ${gl2(...HALF)};
  float away = length(max(over, 0.0));
  vec2 s = vec2(dot(p, ${gl2(...STREETS.u)}), dot(p, ${gl2(...STREETS.v)}));
  vec2 block = floor(s / ${gl2(...STREETS.pitch)});
  vec2 inside = s - (block + .5) * ${gl2(...STREETS.pitch)}, lots = (${gl2(...STREETS.pitch)} - ${n(STREETS.half * 2)}) / vec2(3.0, 2.0);
  vec2 rim = abs(inside) - lots * vec2(1.5, 1.0);
  float broad = texture2DLod(uAcPaint, p * .0021 + vec2(.13, .57), 0.0).r;
  float wash = texture2DLod(uAcPaint, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  float dab = texture2DLod(uAcPaint, p * .071, log2(max(foot * 36.0, 1.0))).g;
  float plain = smoothstep(2.5, 11.0, foot);
  vec3 color = mix(${glColor(FLOOR)}, ${glColor(FLOOR_WARM)}, wash);
  color = mix(color, mix(${glColor(C.grassDeep)}, ${glColor(C.grassMid)}, dab), smoothstep(.50, .62, wash * .6 + dab * .4) * .75);
  // Beyond the last real houses roofs are only painted.
  vec2 lot = floor(inside / lots + vec2(1.5, 1.0)), spot = inside - (lot - vec2(1.0, .5)) * lots;
  float dice = acLot(block * vec2(3.0, 2.0) + lot);
  vec2 eave = abs(spot) - lots * (.30 + .12 * fract(dice * 7.7));
  float roof = acFall(-foot * .5 - .05, foot * .5 + .05, max(eave.x, eave.y)) * step(.10, dice) * smoothstep(${n(LAND.reach - 22)}, ${n(LAND.reach + 10)}, away);
  vec3 tile = dice < .34 ? ${glColor(ROOFS[0])} : (dice < .52 ? ${glColor(ROOFS[1])} : (dice < .66 ? ${glColor(ROOFS[2])} : (dice < .76 ? ${glColor(ROOFS[3])} : (dice < .90 ? ${glColor(ROOFS[4])} : ${glColor(ROOFS[5])}))));
  color = mix(color, tile * (.84 + .30 * step(0.0, spot.y - spot.x * .4)), roof * (1.0 - plain * .65));
  float street = smoothstep(-foot - .1, foot + .1, max(rim.x, rim.y)) * (1.0 - plain);
  color = mix(color, ${glColor(STREET)}, street);
  color *= mix(vec3(1.0), vec3(.62, .68, .80), smoothstep(${n(LAND.reach - 40)}, ${n(LAND.reach + 60)}, away));      // from afar one sees the shaded walls between the roofs
  float wood = smoothstep(.57, .63, broad + (dab - .5) * .10) * smoothstep(20.0, 70.0, away);
  color = mix(color, mix(${glColor(WOOD_DEEP)}, ${glColor(L.leaf)}, smoothstep(.30, .75, dab)), wood);
  if (away > 20.0) return color;
  vec3 meadow = acGrass(p, .5, wash, texture2DLod(uAcPaint, acPatch(p), log2(max(foot * 15.0, 1.0))).r, vec3(${MEADOW}));
  return mix(meadow, color, smoothstep(4.0, 11.0, away + (dab - .5) * 7.0));
}
`;

export const LAND_WGSL = `
${GRASS_WGSL}fn acLot(cell: vec2f) -> f32 { return fract(sin(dot(cell - 97.0 * floor(cell / 97.0), vec2f(12.9898, 78.233))) * 43758.5453); }
fn acLand(p: vec2f, foot: f32) -> vec3f {
  let over = abs(p - ${wg2(...CENTER)}) - ${wg2(...HALF)};
  let away = length(max(over, vec2f(0.0)));
  let s = vec2f(dot(p, ${wg2(...STREETS.u)}), dot(p, ${wg2(...STREETS.v)}));
  let block = floor(s / ${wg2(...STREETS.pitch)});
  let inside = s - (block + .5) * ${wg2(...STREETS.pitch)};
  let lots = (${wg2(...STREETS.pitch)} - ${n(STREETS.half * 2)}) / vec2f(3.0, 2.0);
  let rim = abs(inside) - lots * vec2f(1.5, 1.0);
  let broad = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .0021 + vec2f(.13, .57), 0.0).r;
  let wash = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  let dab = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .071, log2(max(foot * 36.0, 1.0))).g;
  let plain = smoothstep(2.5, 11.0, foot);
  var color = mix(${wgColor(FLOOR)}, ${wgColor(FLOOR_WARM)}, wash);
  color = mix(color, mix(${wgColor(C.grassDeep)}, ${wgColor(C.grassMid)}, dab), smoothstep(.50, .62, wash * .6 + dab * .4) * .75);
  let lot = floor(inside / lots + vec2f(1.5, 1.0));
  let spot = inside - (lot - vec2f(1.0, .5)) * lots;
  let dice = acLot(block * vec2f(3.0, 2.0) + lot);
  let eave = abs(spot) - lots * (.30 + .12 * fract(dice * 7.7));
  let roof = acFall(-foot * .5 - .05, foot * .5 + .05, max(eave.x, eave.y)) * step(.10, dice) * smoothstep(${n(LAND.reach - 22)}, ${n(LAND.reach + 10)}, away);
  var tile = ${wgColor(ROOFS[5])};
  if (dice < .34) { tile = ${wgColor(ROOFS[0])}; } else if (dice < .52) { tile = ${wgColor(ROOFS[1])}; } else if (dice < .66) { tile = ${wgColor(ROOFS[2])}; }
  else if (dice < .76) { tile = ${wgColor(ROOFS[3])}; } else if (dice < .90) { tile = ${wgColor(ROOFS[4])}; }
  color = mix(color, tile * (.84 + .30 * step(0.0, spot.y - spot.x * .4)), roof * (1.0 - plain * .65));
  let street = smoothstep(-foot - .1, foot + .1, max(rim.x, rim.y)) * (1.0 - plain);
  color = mix(color, ${wgColor(STREET)}, street);
  color = color * mix(vec3f(1.0), vec3f(.62, .68, .80), smoothstep(${n(LAND.reach - 40)}, ${n(LAND.reach + 60)}, away));
  let wood = smoothstep(.57, .63, broad + (dab - .5) * .10) * smoothstep(20.0, 70.0, away);
  color = mix(color, mix(${wgColor(WOOD_DEEP)}, ${wgColor(L.leaf)}, smoothstep(.30, .75, dab)), wood);
  if (away > 20.0) { return color; }
  let meadow = acGrass(p, .5, wash, textureSampleLevel(uAcPaint, uAcPaintSampler, acPatch(p), log2(max(foot * 15.0, 1.0))).r, vec3f(${MEADOW}));
  return mix(meadow, color, smoothstep(4.0, 11.0, away + (dab - .5) * 7.0));
}
`;

// ---------------------------------------------------------------- the mesh

const GROUND_GLSL = `
uniform vec3 material_diffuse;
${LAND_GLSL}
void getAlbedo() {
  vec2 p = acPlace(vPositionW), step2 = fwidth(p);
  vec3 color = acLand(p, max(step2.x, step2.y)) * mix(1.0, .70, uAcWeather.x);
  dAlbedo = acNight(mix(color, ${glColor(C.snow)}, smoothstep(.15, .75, uAcWeather.y) * .85), 0.0);
}
float acKeyLight(vec3 normal, float facing) { return smoothstep(-.02, .06, uAcKeyDir.y); }
float acOtherLight() { return .28; }
`;
const GROUND_WGSL = `
uniform material_diffuse: vec3f;
${LAND_WGSL}
fn getAlbedo() {
  let p = acPlace(vPositionW);
  let step2 = fwidth(p);
  let color = acLand(p, max(step2.x, step2.y)) * mix(1.0, .70, uniform.uAcWeather.x);
  dAlbedo = acNight(mix(color, ${wgColor(C.snow)}, smoothstep(.15, .75, uniform.uAcWeather.y) * .85), 0.0);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return smoothstep(-.02, .06, uniform.uAcKeyDir.y); }
fn acOtherLight() -> f32 { return .28; }
`;

export const LAND_CHUNKS = Object.freeze({
  glsl: { litUserDeclarationPS: LIT_GLSL, diffusePS: GROUND_GLSL, ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL },
  wgsl: { litUserDeclarationPS: LIT_WGSL, diffusePS: GROUND_WGSL, ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL }
});

// --------------------------------------------------------------- the houses
// One box or one gabled box per kind, stretched per instance. The free numbers
// of an instance are its wall and roof colour, a number of its own and the
// height of the land under it.

const HOUSE_VERTEX_GLSL = Object.freeze({
  litUserDeclarationVS: `
varying vec3 vAcSpot;        // along the wall, height, how much roof
varying vec3 vAcWall;
varying vec4 vAcRoof;        // colour, and a number of its own
uniform vec4 uAcLift;
`,
  transformInstancingVS: `
attribute vec4 instance_line1;
attribute vec4 instance_line2;
attribute vec4 instance_line3;
attribute vec4 instance_line4;
mat4 getModelMatrix() {
  return matrix_model * mat4(vec4(instance_line1.xyz, 0.0), vec4(instance_line2.xyz, 0.0), vec4(instance_line3.xyz, 0.0), vec4(instance_line4.xyz, 1.0));
}
`,
  transformVS: `
vec4 getPosition() {
  dModelMatrix = getModelMatrix();
  vec3 world = (dModelMatrix * vec4(getLocalPosition(vertex_position.xyz), 1.0)).xyz;
  dPositionW = world;
#ifndef SHADOW_PASS
  world.y += uAcLift.x * (instance_line4.w - uAcLift.y);
#endif
  return matrix_viewProjection * vec4(world, 1.0);
}
vec3 getWorldPosition() { return dPositionW; }
vec3 acUnpack(float code) { return pow(floor(mod(vec3(code / 65536.0, code / 256.0, code), 256.0)) / 255.0, vec3(2.2)); }
`,
  litUserMainEndVS: `
  float across = step(.5, abs(vertex_normal.x));
  float run = mix((vertex_position.x + .5) * length(instance_line1.xyz), (vertex_position.z + .5) * length(instance_line3.xyz), across);
  vAcSpot = vec3(run, vertex_position.y * length(instance_line2.xyz), step(.3, vertex_normal.y));
  vAcWall = acUnpack(instance_line1.w);
  vAcRoof = vec4(acUnpack(instance_line2.w), instance_line3.w);
`
});

const HOUSE_GLSL = `
uniform vec3 material_diffuse;
void getAlbedo() {
  vec2 cell = vec2(vAcSpot.x / 1.55, vAcSpot.y / 1.4), step2 = fwidth(cell), inside = abs(fract(cell) - .5);
  float plain = smoothstep(.25, .9, max(step2.x, step2.y));
  float pane = acFall(.27, .30, inside.x) * acFall(.22, .25, inside.y) * step(.15, cell.y);
  float dice = fract(sin(dot(floor(cell) + vAcRoof.w * 31.0, vec2(41.37, 289.11))) * 23758.123);
  vec3 wall = vAcWall * mix(.90, 1.0, smoothstep(0.0, 2.0, vAcSpot.y));
  vec3 glass = mix(vec3(.10, .17, .23), vec3(.26, .40, .50), dice);
  vec3 color = mix(wall, glass, mix(pane, .22, plain));
  color = mix(color, vAcRoof.rgb, vAcSpot.z);
  color *= mix(1.0, .80, uAcWeather.x);
  color = mix(color, ${glColor(C.snow)}, vAcSpot.z * smoothstep(.12, .6, uAcWeather.y) * .92);
  float lamp = step(.72, dice) * mix(pane, .10, plain) * (1.0 - vAcSpot.z) * uAcLight.z;
  dAlbedo = mix(acNight(color, 0.0), vec3(1.0, .66, .30), lamp);
  acOpen = mix(.78, 1.0, smoothstep(0.0, 2.5, vAcSpot.y));
  acExtraLight = vec3(lamp * 1.1);
}
float acKeyLight(vec3 normal, float facing) { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35); }
float acOtherLight() { return .4; }
`;

const HOUSE_VERTEX_WGSL = Object.freeze({
  litUserDeclarationVS: `
varying vAcSpot: vec3f;
varying vAcWall: vec3f;
varying vAcRoof: vec4f;
uniform uAcLift: vec4f;
`,
  transformInstancingVS: `
attribute instance_line1: vec4f;
attribute instance_line2: vec4f;
attribute instance_line3: vec4f;
attribute instance_line4: vec4f;
fn getModelMatrix() -> mat4x4f {
  return uniform.matrix_model * mat4x4f(vec4f(instance_line1.xyz, 0.0), vec4f(instance_line2.xyz, 0.0), vec4f(instance_line3.xyz, 0.0), vec4f(instance_line4.xyz, 1.0));
}
`,
  transformVS: `
fn getPosition() -> vec4f {
  dModelMatrix = getModelMatrix();
  var world = (dModelMatrix * vec4f(getLocalPosition(vertex_position.xyz), 1.0)).xyz;
  dPositionW = world;
#ifndef SHADOW_PASS
  world.y = world.y + uniform.uAcLift.x * (instance_line4.w - uniform.uAcLift.y);
#endif
  return uniform.matrix_viewProjection * vec4f(world, 1.0);
}
fn getWorldPosition() -> vec3f { return dPositionW; }
fn acUnpack(code: f32) -> vec3f { return pow(floor(vec3f(code / 65536.0, code / 256.0, code) % vec3f(256.0)) / 255.0, vec3f(2.2)); }
`,
  litUserMainEndVS: `
  let across = step(.5, abs(vertex_normal.x));
  let run = mix((vertex_position.x + .5) * length(instance_line1.xyz), (vertex_position.z + .5) * length(instance_line3.xyz), across);
  output.vAcSpot = vec3f(run, vertex_position.y * length(instance_line2.xyz), step(.3, vertex_normal.y));
  output.vAcWall = acUnpack(instance_line1.w);
  output.vAcRoof = vec4f(acUnpack(instance_line2.w), instance_line3.w);
`
});

const HOUSE_WGSL = `
uniform material_diffuse: vec3f;
fn getAlbedo() {
  let cell = vec2f(vAcSpot.x / 1.55, vAcSpot.y / 1.4);
  let step2 = fwidth(cell);
  let inside = abs(fract(cell) - .5);
  let plain = smoothstep(.25, .9, max(step2.x, step2.y));
  let pane = acFall(.27, .30, inside.x) * acFall(.22, .25, inside.y) * step(.15, cell.y);
  let dice = fract(sin(dot(floor(cell) + vAcRoof.w * 31.0, vec2f(41.37, 289.11))) * 23758.123);
  let wall = vAcWall * mix(.90, 1.0, smoothstep(0.0, 2.0, vAcSpot.y));
  let glass = mix(vec3f(.10, .17, .23), vec3f(.26, .40, .50), dice);
  var color = mix(wall, glass, mix(pane, .22, plain));
  color = mix(color, vAcRoof.rgb, vAcSpot.z);
  color = color * mix(1.0, .80, uniform.uAcWeather.x);
  color = mix(color, ${wgColor(C.snow)}, vAcSpot.z * smoothstep(.12, .6, uniform.uAcWeather.y) * .92);
  let lamp = step(.72, dice) * mix(pane, .10, plain) * (1.0 - vAcSpot.z) * uniform.uAcLight.z;
  dAlbedo = mix(acNight(color, 0.0), vec3f(1.0, .66, .30), lamp);
  acOpen = mix(.78, 1.0, smoothstep(0.0, 2.5, vAcSpot.y));
  acExtraLight = vec3f(lamp * 1.1);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35); }
fn acOtherLight() -> f32 { return .4; }
`;

export const HOUSE_CHUNKS = Object.freeze({
  glsl: {
    ...HOUSE_VERTEX_GLSL, litUserDeclarationPS: `${LIT_GLSL}\nvarying vec3 vAcSpot;\nvarying vec3 vAcWall;\nvarying vec4 vAcRoof;\n`,
    diffusePS: HOUSE_GLSL, ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL
  },
  wgsl: {
    ...HOUSE_VERTEX_WGSL, litUserDeclarationPS: `${LIT_WGSL}\nvarying vAcSpot: vec3f;\nvarying vAcWall: vec3f;\nvarying vAcRoof: vec4f;\n`,
    diffusePS: HOUSE_WGSL, ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL
  }
});
