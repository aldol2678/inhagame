import { ANIME_CANAL_LEAVES as L, ANIME_CANAL_SURFACES as C } from './palette.js';
import {
  glColor, gl2, glNumber as n, LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, wgColor, wg2
} from './shader-common.js';
import { GRASS_GLSL, GRASS_WGSL } from './grass-shader.js';
import { GRASS_CARE } from './ground-kinds.js';
import { TOWN_MAP } from './town-map.js';
import { LAND, STREETS } from './town-plan.js';

// The land around the campus. Near it a mesh carries the streets, yards and
// greens of the real map (town-map.js), with houses on it. What lies farther out
// is made up: there the sky dome paints streets, roofs and woods where a ray
// meets the ground (sky-shader.js).

const CENTER = [(LAND.minX + LAND.maxX) / 2, (LAND.minZ + LAND.maxZ) / 2], HALF = [(LAND.maxX - LAND.minX) / 2, (LAND.maxZ - LAND.minZ) / 2];
const FLOOR = '#c5c0b3', STREET = '#a5a4a0', WALK = '#cdcbc3', WOOD_DEEP = '#3f7a4d';
const ROOFS = ['#7fb593', '#c4c5c2', '#c46f55', '#6a9bc4', '#efebe0', '#b0a99c'];
const CARE = GRASS_CARE[0].map(n).join(', ');        // as wild as the banks around the campus

/** `foot` is the size of a pixel on the ground; the paint gets plainer as it grows. Needs uAcPaint and acFall. */
export const LAND_GLSL = `
float acLot(vec2 cell) { return fract(sin(dot(mod(cell, 97.0), vec2(12.9898, 78.233))) * 43758.5453); }
vec3 acLand(vec2 p, float foot) {
  vec2 s = vec2(dot(p, ${gl2(...STREETS.u)}), dot(p, ${gl2(...STREETS.v)}));
  vec2 block = floor(s / ${gl2(...STREETS.pitch)});
  vec2 inside = s - (block + .5) * ${gl2(...STREETS.pitch)}, lots = (${gl2(...STREETS.pitch)} - ${n(STREETS.half * 2)}) / vec2(3.0, 2.0);
  vec2 rim = abs(inside) - lots * vec2(1.5, 1.0);
  float broad = texture2DLod(uAcPaint, p * .0021 + vec2(.13, .57), 0.0).r;
  float wash = texture2DLod(uAcPaint, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  float dab = texture2DLod(uAcPaint, p * .071, log2(max(foot * 36.0, 1.0))).g;
  float plain = smoothstep(2.5, 11.0, foot);
  vec3 color = ${glColor(FLOOR)} * (.93 + wash * .12);
  color = mix(color, mix(${glColor(C.grassDeep)}, ${glColor(C.grassMid)}, dab), smoothstep(.50, .62, wash * .6 + dab * .4) * .75);
  vec2 lot = floor(inside / lots + vec2(1.5, 1.0)), spot = inside - (lot - vec2(1.0, .5)) * lots;
  float dice = acLot(block * vec2(3.0, 2.0) + lot);
  vec2 eave = abs(spot) - lots * (.30 + .12 * fract(dice * 7.7));
  float roof = acFall(-foot * .5 - .05, foot * .5 + .05, max(eave.x, eave.y)) * step(.10, dice);
  vec3 tile = dice < .34 ? ${glColor(ROOFS[0])} : (dice < .52 ? ${glColor(ROOFS[1])} : (dice < .66 ? ${glColor(ROOFS[2])} : (dice < .76 ? ${glColor(ROOFS[3])} : (dice < .90 ? ${glColor(ROOFS[4])} : ${glColor(ROOFS[5])}))));
  color = mix(color, tile * (.84 + .30 * step(0.0, spot.y - spot.x * .4)), roof * (1.0 - plain * .65));
  float street = smoothstep(-foot - .1, foot + .1, max(rim.x, rim.y)) * (1.0 - plain);
  color = mix(color, ${glColor(STREET)}, street);
  color *= vec3(.72, .77, .86);                        // from afar one sees the shaded walls between the roofs
  float wood = smoothstep(.57, .63, broad + (dab - .5) * .10);
  return mix(color, mix(${glColor(WOOD_DEEP)}, ${glColor(L.leaf)}, smoothstep(.30, .75, dab)), wood);
}
`;

export const LAND_WGSL = `
fn acLot(cell: vec2f) -> f32 { return fract(sin(dot(cell - 97.0 * floor(cell / 97.0), vec2f(12.9898, 78.233))) * 43758.5453); }
fn acLand(p: vec2f, foot: f32) -> vec3f {
  let s = vec2f(dot(p, ${wg2(...STREETS.u)}), dot(p, ${wg2(...STREETS.v)}));
  let block = floor(s / ${wg2(...STREETS.pitch)});
  let inside = s - (block + .5) * ${wg2(...STREETS.pitch)};
  let lots = (${wg2(...STREETS.pitch)} - ${n(STREETS.half * 2)}) / vec2f(3.0, 2.0);
  let rim = abs(inside) - lots * vec2f(1.5, 1.0);
  let broad = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .0021 + vec2f(.13, .57), 0.0).r;
  let wash = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  let dab = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .071, log2(max(foot * 36.0, 1.0))).g;
  let plain = smoothstep(2.5, 11.0, foot);
  var color = ${wgColor(FLOOR)} * (.93 + wash * .12);
  color = mix(color, mix(${wgColor(C.grassDeep)}, ${wgColor(C.grassMid)}, dab), smoothstep(.50, .62, wash * .6 + dab * .4) * .75);
  let lot = floor(inside / lots + vec2f(1.5, 1.0));
  let spot = inside - (lot - vec2f(1.0, .5)) * lots;
  let dice = acLot(block * vec2f(3.0, 2.0) + lot);
  let eave = abs(spot) - lots * (.30 + .12 * fract(dice * 7.7));
  let roof = acFall(-foot * .5 - .05, foot * .5 + .05, max(eave.x, eave.y)) * step(.10, dice);
  var tile = ${wgColor(ROOFS[5])};
  if (dice < .34) { tile = ${wgColor(ROOFS[0])}; } else if (dice < .52) { tile = ${wgColor(ROOFS[1])}; } else if (dice < .66) { tile = ${wgColor(ROOFS[2])}; }
  else if (dice < .76) { tile = ${wgColor(ROOFS[3])}; } else if (dice < .90) { tile = ${wgColor(ROOFS[4])}; }
  color = mix(color, tile * (.84 + .30 * step(0.0, spot.y - spot.x * .4)), roof * (1.0 - plain * .65));
  let street = smoothstep(-foot - .1, foot + .1, max(rim.x, rim.y)) * (1.0 - plain);
  color = mix(color, ${wgColor(STREET)}, street);
  color = color * vec3f(.72, .77, .86);
  let wood = smoothstep(.57, .63, broad + (dab - .5) * .10);
  return mix(color, mix(${wgColor(WOOD_DEEP)}, ${wgColor(L.leaf)}, smoothstep(.30, .75, dab)), wood);
}
`;

// ---------------------------------------------------------------- the mesh

const MAP_SIZE = [TOWN_MAP.columns * TOWN_MAP.step, TOWN_MAP.rows * TOWN_MAP.step], EDGE = [LAND.reach - 18, LAND.reach - 4];

const GROUND_GLSL = `
uniform vec3 material_diffuse;
uniform sampler2D uAcTown;   // distance from the asphalt, green, distance from the pavement, shade at the houses
${LAND_GLSL}
${GRASS_GLSL}
vec3 acTown(vec2 p, float foot) {
  vec4 town = texture2DLod(uAcTown, (p - ${gl2(TOWN_MAP.minX, TOWN_MAP.minZ)}) / ${gl2(...MAP_SIZE)}, log2(max(foot * ${n(1 / TOWN_MAP.step)}, 1.0)));
  float drive = (town.r - .5) * ${n(TOWN_MAP.range * 2)}, side = (town.b - .5) * ${n(TOWN_MAP.range * 2)}, soft = max(foot, .24) * .5;
  float wash = texture2DLod(uAcPaint, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  float dab = texture2DLod(uAcPaint, p * .27, log2(max(foot * 138.0, 1.0))).g;
  float tone = texture2DLod(uAcPaint, acPatch(p), log2(max(foot * 15.0, 1.0))).r;
  vec3 color = ${glColor(FLOOR)} * (.93 + wash * .12 + (dab - .5) * .04);
  color = mix(color, acGrass(p, dab, wash, tone, vec3(${CARE})), smoothstep(.34, .52, town.g + (dab - .5) * .16 + (tone - .5) * .16));
  color = mix(color, ${glColor(WALK)} * (.90 + wash * .14), acFall(-soft, soft, side));
  color = mix(color, ${glColor(C.curb)} * 1.10, acFall(.16, .16 + soft * 2.0, abs(drive - .12)) * acFall(.3, 1.2, foot));
  color = mix(color, ${glColor(STREET)} * (.86 + smoothstep(.10, .90, wash * .6 + tone * .4) * .16), acFall(-soft, soft, drive));
  acOpen = 1.0 - town.a * .5;
  return color;
}
void getAlbedo() {
  vec2 p = acPlace(vPositionW), step2 = fwidth(p), over = abs(p - ${gl2(...CENTER)}) - ${gl2(...HALF)};
  float foot = max(step2.x, step2.y), far = smoothstep(${n(EDGE[0])}, ${n(EDGE[1])}, max(over.x, over.y));
  vec3 color = mix(acTown(p, foot), acLand(p, foot), far) * mix(1.0, .70, uAcWeather.x);
  dAlbedo = acNight(mix(color, ${glColor(C.snow)}, smoothstep(.15, .75, uAcWeather.y) * .85), 0.0);
}
float acKeyLight(vec3 normal, float facing) { return smoothstep(-.02, .06, uAcKeyDir.y); }
float acOtherLight() { return .28; }
`;
const GROUND_WGSL = `
uniform material_diffuse: vec3f;
var uAcTown: texture_2d<f32>;
var uAcTownSampler: sampler;
${LAND_WGSL}
${GRASS_WGSL}
fn acTown(p: vec2f, foot: f32) -> vec3f {
  let town = textureSampleLevel(uAcTown, uAcTownSampler, (p - ${wg2(TOWN_MAP.minX, TOWN_MAP.minZ)}) / ${wg2(...MAP_SIZE)}, log2(max(foot * ${n(1 / TOWN_MAP.step)}, 1.0)));
  let drive = (town.r - .5) * ${n(TOWN_MAP.range * 2)};
  let side = (town.b - .5) * ${n(TOWN_MAP.range * 2)};
  let soft = max(foot, .24) * .5;
  let wash = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  let dab = textureSampleLevel(uAcPaint, uAcPaintSampler, p * .27, log2(max(foot * 138.0, 1.0))).g;
  let tone = textureSampleLevel(uAcPaint, uAcPaintSampler, acPatch(p), log2(max(foot * 15.0, 1.0))).r;
  var color = ${wgColor(FLOOR)} * (.93 + wash * .12 + (dab - .5) * .04);
  color = mix(color, acGrass(p, dab, wash, tone, vec3f(${CARE})), smoothstep(.34, .52, town.g + (dab - .5) * .16 + (tone - .5) * .16));
  color = mix(color, ${wgColor(WALK)} * (.90 + wash * .14), acFall(-soft, soft, side));
  color = mix(color, ${wgColor(C.curb)} * 1.10, acFall(.16, .16 + soft * 2.0, abs(drive - .12)) * acFall(.3, 1.2, foot));
  color = mix(color, ${wgColor(STREET)} * (.86 + smoothstep(.10, .90, wash * .6 + tone * .4) * .16), acFall(-soft, soft, drive));
  acOpen = 1.0 - town.a * .5;
  return color;
}
fn getAlbedo() {
  let p = acPlace(vPositionW);
  let step2 = fwidth(p);
  let over = abs(p - ${wg2(...CENTER)}) - ${wg2(...HALF)};
  let foot = max(step2.x, step2.y);
  let far = smoothstep(${n(EDGE[0])}, ${n(EDGE[1])}, max(over.x, over.y));
  let color = mix(acTown(p, foot), acLand(p, foot), far) * mix(1.0, .70, uniform.uAcWeather.x);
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
// of an instance are its wall and roof colour, how its windows lie with a number
// of its own behind the point, and the height of the land under it.

const HOUSE_VERTEX_GLSL = Object.freeze({
  litUserDeclarationVS: `
varying vec4 vAcSpot;        // along the wall and up it, or across the roof; how much roof: .5 where it leans, 1 where it is flat; how deep the roof is
varying vec4 vAcWall;        // colour, and how wide the roof is
varying vec4 vAcRoof;        // colour, and the windows with a number of its own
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
  float across = step(.5, abs(vertex_normal.x)), level = step(.95, vertex_normal.y), wide = length(instance_line1.xyz), deep = length(instance_line3.xyz);
  float run = mix((vertex_position.x + .5) * wide, (vertex_position.z + .5) * deep, across);
  vAcSpot = vec4(run, mix(vertex_position.y * length(instance_line2.xyz), (vertex_position.z + .5) * deep, level), (step(.3, vertex_normal.y) + level) * .5, deep);
  vAcWall = vec4(acUnpack(instance_line1.w), wide);
  vAcRoof = vec4(acUnpack(instance_line2.w), instance_line3.w);
`
});

const HOUSE_GLSL = `
uniform vec3 material_diffuse;
void getAlbedo() {
  float front = floor(vAcRoof.w), own = vAcRoof.w - front, roof = step(.25, vAcSpot.z), level = step(.75, vAcSpot.z);
  vec2 cell = vAcSpot.xy / (front > .5 && front < 1.5 ? vec2(2.9, 1.5) : vec2(2.0, 1.5)), step2 = fwidth(cell), inside = abs(fract(cell) - .5);
  float plain = smoothstep(.25, .9, max(step2.x, step2.y)), soft = max(step2.x, step2.y) * .5;
  vec2 half2 = front < .5 ? vec2(.30, .24) : (front < 1.5 ? vec2(.40, .27) : vec2(.40, .12));
  float pane = acFall(half2.x - soft, half2.x + soft + .01, inside.x) * acFall(half2.y - soft, half2.y + soft + .01, inside.y);
  float dice = fract(sin(dot(floor(cell) + own * 31.0, vec2(41.37, 289.11))) * 23758.123);
  vec3 wall = vAcWall.rgb * mix(.88, 1.0, smoothstep(0.0, 2.0, vAcSpot.y));
  wall *= front > .5 && front < 1.5 ? 1.0 - .10 * step(.5, fract(cell.y + .27)) : 1.0;      // balconies cast a line of shade under every floor
  vec3 glass = mix(vec3(.085, .20, .27), vec3(.20, .40, .50), dice * .7 + .3 * fract(cell.y));
  vec3 color = mix(wall, glass, mix(pane, half2.x * half2.y * 3.2, plain));
  // A flat roof has a pale rim with its shade beside it.
  float rim = min(min(vAcSpot.x, vAcWall.w - vAcSpot.x), min(vAcSpot.y, vAcSpot.w - vAcSpot.y));
  vec3 top = mix(vAcRoof.rgb, vAcRoof.rgb * vec3(.70, .76, .86), acFall(.3, .8, rim) * level);
  top = mix(top, vec3(.80, .77, .69), acFall(.26, .32, rim) * level);
  color = mix(color, top, roof);
  color *= mix(1.0, .80, uAcWeather.x);
  color = mix(color, ${glColor(C.snow)}, roof * smoothstep(.12, .6, uAcWeather.y) * .92);
  float lamp = step(.66, dice) * mix(pane, .14, plain) * (1.0 - roof) * uAcLight.z;
  dAlbedo = mix(acNight(color, 0.0), vec3(1.0, .66, .30), lamp);
  acOpen = mix(.78, 1.0, smoothstep(0.0, 2.5, vAcSpot.y));
  acExtraLight = vec3(lamp * 1.1);
}
float acKeyLight(vec3 normal, float facing) { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35); }
float acOtherLight() { return .4; }
`;

const HOUSE_VERTEX_WGSL = Object.freeze({
  litUserDeclarationVS: `
varying vAcSpot: vec4f;
varying vAcWall: vec4f;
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
  let level = step(.95, vertex_normal.y);
  let wide = length(instance_line1.xyz);
  let deep = length(instance_line3.xyz);
  let run = mix((vertex_position.x + .5) * wide, (vertex_position.z + .5) * deep, across);
  output.vAcSpot = vec4f(run, mix(vertex_position.y * length(instance_line2.xyz), (vertex_position.z + .5) * deep, level), (step(.3, vertex_normal.y) + level) * .5, deep);
  output.vAcWall = vec4f(acUnpack(instance_line1.w), wide);
  output.vAcRoof = vec4f(acUnpack(instance_line2.w), instance_line3.w);
`
});

const HOUSE_WGSL = `
uniform material_diffuse: vec3f;
fn getAlbedo() {
  let front = floor(vAcRoof.w);
  let own = vAcRoof.w - front;
  let roof = step(.25, vAcSpot.z);
  let level = step(.75, vAcSpot.z);
  let bands = front > .5 && front < 1.5;
  let cell = vAcSpot.xy / select(vec2f(2.0, 1.5), vec2f(2.9, 1.5), bands);
  let step2 = fwidth(cell);
  let inside = abs(fract(cell) - .5);
  let plain = smoothstep(.25, .9, max(step2.x, step2.y));
  let soft = max(step2.x, step2.y) * .5;
  let half2 = select(select(vec2f(.40, .12), vec2f(.40, .27), front < 1.5), vec2f(.30, .24), front < .5);
  let pane = acFall(half2.x - soft, half2.x + soft + .01, inside.x) * acFall(half2.y - soft, half2.y + soft + .01, inside.y);
  let dice = fract(sin(dot(floor(cell) + own * 31.0, vec2f(41.37, 289.11))) * 23758.123);
  var wall = vAcWall.rgb * mix(.88, 1.0, smoothstep(0.0, 2.0, vAcSpot.y));
  wall = wall * select(1.0, 1.0 - .10 * step(.5, fract(cell.y + .27)), bands);
  let glass = mix(vec3f(.085, .20, .27), vec3f(.20, .40, .50), dice * .7 + .3 * fract(cell.y));
  var color = mix(wall, glass, mix(pane, half2.x * half2.y * 3.2, plain));
  let rim = min(min(vAcSpot.x, vAcWall.w - vAcSpot.x), min(vAcSpot.y, vAcSpot.w - vAcSpot.y));
  var top = mix(vAcRoof.rgb, vAcRoof.rgb * vec3f(.70, .76, .86), acFall(.3, .8, rim) * level);
  top = mix(top, vec3f(.80, .77, .69), acFall(.26, .32, rim) * level);
  color = mix(color, top, roof);
  color = color * mix(1.0, .80, uniform.uAcWeather.x);
  color = mix(color, ${wgColor(C.snow)}, roof * smoothstep(.12, .6, uniform.uAcWeather.y) * .92);
  let lamp = step(.66, dice) * mix(pane, .14, plain) * (1.0 - roof) * uniform.uAcLight.z;
  dAlbedo = mix(acNight(color, 0.0), vec3f(1.0, .66, .30), lamp);
  acOpen = mix(.78, 1.0, smoothstep(0.0, 2.5, vAcSpot.y));
  acExtraLight = vec3f(lamp * 1.1);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35); }
fn acOtherLight() -> f32 { return .4; }
`;

export const HOUSE_CHUNKS = Object.freeze({
  glsl: {
    ...HOUSE_VERTEX_GLSL, litUserDeclarationPS: `${LIT_GLSL}\nvarying vec4 vAcSpot;\nvarying vec4 vAcWall;\nvarying vec4 vAcRoof;\n`,
    diffusePS: HOUSE_GLSL, ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL
  },
  wgsl: {
    ...HOUSE_VERTEX_WGSL, litUserDeclarationPS: `${LIT_WGSL}\nvarying vAcSpot: vec4f;\nvarying vAcWall: vec4f;\nvarying vAcRoof: vec4f;\n`,
    diffusePS: HOUSE_WGSL, ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL
  }
});
