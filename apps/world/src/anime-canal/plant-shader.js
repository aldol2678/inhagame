import { ANIME_CANAL_SURFACES as C } from './palette.js';
import { GRASS_CODE } from './campus-map.js';
import { GRASS_CARE } from './ground-kinds.js';
import { LIFT_GLSL, LIFT_WGSL } from './lift-shader.js';
import { CANAL_FRAME } from './pool-frame.js';
import {
  glColor, gl2, glNumber as n, LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, PLAN_GLSL, PLAN_WGSL,
  wgColor, wg2, wgTexture
} from './shader-common.js';
import { LAWN_GLSL, LAWN_WGSL } from './ground-shader.js';

// Leaves, bark, hedge, flowers, lamps and grass tufts. Leaf cards turn to the
// camera (AC_CARDS); lamps share the instancing but stay rigid. The fourth free
// number of an instance is the height of the ground it stands on (lift-shader.js).

const PLANT_VERTEX_GLSL = Object.freeze({
  litUserDeclarationVS: `
attribute vec4 aAcCard;   // corner offset, atlas uv
attribute vec4 aAcPart;   // part, light height, random, sway
varying vec2 vAcUv;
varying vec4 vAcPart;
varying vec4 vAcTint;
uniform vec3 uAcViewRight;
uniform vec3 uAcViewUp;
uniform vec4 uAcWind;
uniform vec4 uAcLift;
#ifdef AC_CARDS
varying float vAcHole;
uniform vec3 uAcEye;
uniform vec4 uAcHero;     // the player as drawn, w = how wide leaves in front of them open, 0 = not at all
float acHole(vec3 world) {
  vec3 way = uAcHero.xyz - uAcEye, rel = world - uAcEye;
  float far = max(length(way), .001), along = max(dot(rel, way) / far, .001), off = length(rel - way * along / far) * far / along;
  return step(.001, uAcHero.w) * (1.0 - smoothstep(uAcHero.w * .6, max(uAcHero.w, .001), off)) * step(along, far - .5);
}
#endif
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
  float size = length(dModelMatrix[0].xyz);
  float phase = dot(world.xz, vec2(.37, .29));
  float gust = sin(uAcWind.x * .9 + phase) * .6 + sin(uAcWind.x * 2.3 + phase * 2.1 + aAcPart.z * 6.2832) * .4;
  world += vec3(.050, .012, .034) * gust * aAcPart.w * uAcWind.y;
  float turn = gust * .07 * aAcPart.w * uAcWind.y;
  vec2 corner = vec2(aAcCard.x - aAcCard.y * turn, aAcCard.y + aAcCard.x * turn) * size;
#ifdef AC_CARDS
  vAcHole = acHole(world + vec3(0.0, uAcLift.x * (instance_line4.w - uAcLift.y), 0.0)) * step(aAcPart.x, 1.5);
#ifdef SHADOW_PASS
  vAcHole = 0.0;
#endif
  if (aAcPart.x < .5) world += uAcViewRight * corner.x + uAcViewUp * corner.y;
#endif
  dPositionW = world;
#ifndef SHADOW_PASS
  world.y += uAcLift.x * (instance_line4.w - uAcLift.y);
#endif
  return matrix_viewProjection * vec4(world, 1.0);
}
vec3 getWorldPosition() { return dPositionW; }
`,
  litUserMainEndVS: `
  vAcUv = aAcCard.zw;
  vAcPart = aAcPart;
  // Kind of plant, and its leaf colour from one whole number. Painted wood brings its own.
  float code = aAcPart.x > 2.5 && aAcCard.z > .5 ? aAcCard.z : instance_line2.w;
  vAcTint = vec4(instance_line1.w, pow(floor(mod(vec3(code / 65536.0, code / 256.0, code), 256.0)) / 255.0, vec3(2.2)));
`
});

const LEAF_DECLARATION_GLSL = `${LIT_GLSL}
uniform sampler2D uAcBrush;
varying vec2 vAcUv;
varying vec4 vAcPart;
varying vec4 vAcTint;
varying float vAcHole;
uniform vec3 uAcKeyColor;
uniform vec3 view_position;
vec4 acMark;
`;

const LEAF_OPACITY_GLSL = `
uniform float material_opacity;
uniform float material_alphaDitherScale;
void getOpacity() {
  acMark = texture2D(uAcBrush, vAcUv);
  // Small cards lose cover in the lower mip levels; lower the threshold there.
  vec2 dx = dFdx(vAcUv) * 512.0, dy = dFdy(vAcUv) * 512.0;
  float level = .5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1.0));
  float cover = acMark.a * (1.0 + clamp(level, 0.0, 5.0) * .16);
  // What comes too near to the camera gives way: leaves, a little earlier the boughs, and first the smooth cores of the crowns.
  float gap = distance(vPositionW, view_position), near = vAcPart.x < .5 ? smoothstep(.55, 1.7, gap) : (vAcPart.x < 1.5 ? smoothstep(1.4, 3.6, gap) : smoothstep(.9, 2.6, gap));
  dAlpha = vAcPart.x < .5 ? cover * near : (vAcPart.x < 2.5 ? near : 1.0);
  // Leaves between the eye and the player open like a window.
  dAlpha *= step(vAcHole, .02 + .96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))));
}
`;

const LEAF_ALBEDO_GLSL = `
uniform vec3 material_diffuse;
void getAlbedo() {
  vec3 normal = normalize(vNormalW);
  float wrap = dot(normal, uAcKeyDir) * .5 + .5;
  float leaf = vAcPart.x < .5 ? acMark.r : .20;
  float height = vAcPart.y;
  float tone = wrap * .62 + normal.y * .16 + height * .14 + (leaf - .5) * .40 + (vAcPart.z - .5) * .12;
  vec3 deep = ${glColor(C.hedgeDeep)} * .72, mid = ${glColor(C.hedgeDeep)}, sunny = ${glColor(C.hedgeSun)};
  if (vAcTint.x > 2.5) {          // leaves between the flowers
    mid = mid * vec3(.78, .95, .95); sunny = mix(sunny, mid, .45);
  } else if (vAcTint.x < 1.5) {   // the plant's own colour; the shade of green leaves leans to teal, of yellow ones to olive, of red ones to brown
    sunny = vAcTint.yzw;
    float hue = (sunny.g - sunny.r) / max(max(sunny.g, sunny.r), .001);
    float green = smoothstep(-.10, .30, hue), yellow = smoothstep(-.56, -.36, hue);
    mid = sunny * mix(mix(vec3(.60, .46, .50), vec3(.64, .56, .40), yellow), vec3(.30, .48, .82), green);
    deep = mix(${glColor(C.pineDeep)}, sunny * mix(vec3(.27, .18, .30), vec3(.30, .25, .24), yellow), mix(.74, .24, green));
  }
  vec3 color = mix(deep, mid, smoothstep(.30, .52, tone));
  color = mix(color, sunny, smoothstep(.56, .82, tone));
  float petal = vAcPart.x < .5 ? smoothstep(.35, .65, acMark.g) : 0.0;
  color = mix(color, mix(${glColor(C.petalDeep)}, ${glColor(C.petal)}, smoothstep(.2, .7, acMark.r)), petal);
  if (vAcPart.x > .5) color = deep * .85;
  if (vAcPart.x > 1.5) color = ${glColor(C.bark)} * (.66 + texture2DLod(uAcPaint, vec2(vAcUv.x * 2.0, vAcUv.y), 1.0).g * .62);
  if (vAcPart.x > 2.5) {          // boulders, with moss at their foot, and painted wood
    float worn = texture2DLod(uAcPaint, vec2(vPositionW.x + vPositionW.y, vPositionW.z) * .23, 0.0).r;
    color = vAcTint.yzw * (.84 + worn * .26) * mix(.58, 1.0, height) * mix(1.0, mix(.70, 1.06, smoothstep(.30, .85, normal.y)), step(vAcUv.x, .5));
    color = mix(color, ${glColor(C.hedgeDeep)}, smoothstep(.46, .60, worn) * acFall(.45, .95, height) * step(vAcUv.x, .5) * .75);
  }
  if (vAcPart.x > 3.5) {          // lacquer and glass: the sky lies on what faces up or away
    float away = 1.0 - clamp(dot(normalize(view_position - vPositionW), normal), 0.0, 1.0);
    color = mix(vAcTint.yzw * mix(.52, 1.0, height), ${glColor(C.gloss)}, vAcPart.z * (away * away * .75 + smoothstep(.50, .95, normal.y) * .40));
  }
  float settled = smoothstep(1.02 - uAcWeather.y * .9, 1.16 - uAcWeather.y * .9, normal.y * .62 + leaf * .34 + height * .12) * step(.01, uAcWeather.y);
  color = mix(color, mix(${glColor(C.snowShade)}, ${glColor(C.snow)}, clamp(tone, 0.0, 1.0)), settled);
  color *= mix(1.0, .80, uAcWeather.x);
  // Under blue moonlight bark goes grey, leaves stay green and petals stay yellow.
  dAlbedo = acNight(color, 0.0);
  float moonlit = (1.0 - uAcLight.w) * petal * (1.0 - settled);
  if (vAcPart.x < 1.5) dAlbedo = mix(acNight(color, 1.0), color * mix(vec3(1.0), vec3(1.25, 1.45, .90), moonlit), .5 + .4 * petal);
  acOpen = mix(.50, 1.0, smoothstep(-.75, .55, normal.y)) * mix(.80, 1.0, height);
  if (vAcPart.x > 1.5) acOpen = .92;
  // Leaves between the eye and the sun glow at their edge.
  vec3 ray = normalize(vPositionW - view_position);
  float through = pow(clamp(dot(ray, uAcKeyDir), 0.0, 1.0), 4.0) * acFall(.20, .62, wrap) * smoothstep(.35, .8, leaf);
  if (vAcPart.x < .5) acExtraLight = uAcKeyColor * through * .9;
}
float acKeyLight(vec3 normal, float facing) {
  float edge = facing * .5 + .5 + (vAcPart.x < .5 ? (acMark.r - .5) * .22 : 0.0);
  float key = smoothstep(.44, .62, edge) * mix(.62, 1.0, vAcPart.y);
  if (vAcPart.x > 1.5) key = smoothstep(.45, .60, edge) * (vAcPart.x > 2.5 ? .95 : .72);
  return key * mix(.55, 1.0, uAcLight.x);
}
float acOtherLight() { return .45; }
`;

const LAMP_ALBEDO_GLSL = `
uniform vec3 material_diffuse;
void getAlbedo() {
  float globe = step(.5, vAcPart.x);
  dAlbedo = mix(${glColor(C.lampMetal)} * .92, vec3(.93, .92, .88), globe);
  dAlbedo = mix(dAlbedo, ${glColor(C.snow)}, smoothstep(.3, .8, uAcWeather.y) * smoothstep(.45, .8, normalize(vNormalW).y));
  acOpen = 1.0;
  float hot = globe * uAcLight.z;
  acExtraLight = vec3(1.0, .80, .50) * hot * 1.9;
}
float acKeyLight(vec3 normal, float facing) { return smoothstep(-.10, .28, facing) * .92; }
float acOtherLight() { return .6; }
`;

const CARE_GLSL = GRASS_CARE.map(care => `vec3(${care.map(n).join(', ')})`);

const TUFT_VERTEX_GLSL = Object.freeze({
  litUserDeclarationVS: `
attribute vec4 aAcSeed;      // place in the patch, size, tone
attribute vec2 aAcReach;     // how far the blade reaches from the middle of its tuft
varying vec4 vAcBlade;       // height on the blade, tone, place
uniform vec4 uAcPatch;       // campus centre x, z, patch size, 1 when on
uniform vec4 uAcWind;
uniform vec4 uAcWeather;
uniform sampler2D uAcPlan;
varying float vAcCare;       // row of GRASS_CARE
${LIFT_GLSL}
${PLAN_GLSL}
float acFall(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
`,
  transformInstancingVS: 'mat4 getModelMatrix() { return matrix_model; }\n',
  transformVS: `
vec4 getPosition() {
  dModelMatrix = matrix_model;
  float size = uAcPatch.z;
  vec2 rel = mod(aAcSeed.xy * size - uAcPatch.xy, size) - size * .5;
  vec2 place = uAcPatch.xy + rel;
  vec2 uv = acPlanUv(place);
  float path = (textureLod(uAcPlan, uv, 0.0).r - .5) * 4.0;
  // The code of the grass must not be blended with its neighbours.
  vec2 cells = vec2(textureSize(uAcPlan, 0));
  float code = texelFetch(uAcPlan, ivec2(clamp(uv, vec2(0.0), vec2(.9999)) * cells), 0).b * 255.0 - ${n(GRASS_CODE.first)} + .5;
  vAcCare = floor(max(code, 0.0) / ${n(GRASS_CODE.heights)});
  float high = floor(code - vAcCare * ${n(GRASS_CODE.heights)}) / ${n(GRASS_CODE.step)} - 1.0;
  vec2 d = place - ${gl2(CANAL_FRAME.center.x, CANAL_FRAME.center.z)};
  vec2 over = abs(vec2(dot(d, ${gl2(...CANAL_FRAME.rowA)}), dot(d, ${gl2(...CANAL_FRAME.rowB)}))) - ${gl2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
  float rim = max(over.x, over.y);
  float grows = step(0.0, code) * step(.24, path) * step(.24, rim) * step(vAcCare, 1.5);
  float edge = max(max(acFall(.0, .45, abs(path - 1.15)), acFall(.0, .35, path - .24)), acFall(.0, .5, rim - .24));
  float tall = (.050 + .034 * aAcSeed.z + edge * .034) * (1.0 - .30 * uAcWeather.y) * grows * (1.0 - smoothstep(.62, .98, length(rel) / (size * .5)));
  float turn = aAcSeed.w * 6.2832, c = cos(turn), s = sin(turn);
  // No blade hangs over a kerb beside the lawn.
  vec2 reach = place + vec2(aAcReach.x * c - aAcReach.y * s, aAcReach.x * s + aAcReach.y * c) * (tall * 1.9 + .10);
  tall *= step(${n(GRASS_CODE.first)}, texelFetch(uAcPlan, ivec2(clamp(acPlanUv(reach), vec2(0.0), vec2(.9999)) * cells), 0).b * 255.0 + .5);
  vec3 blade = vertex_position.xyz;
  float gust = sin(uAcWind.x * 1.4 + place.x * .5 + place.y * .37) * .5 + sin(uAcWind.x * 3.1 + place.x * 1.7) * .25;
  vec2 flatPos = vec2(blade.x * c - blade.z * s, blade.x * s + blade.z * c) * (tall * 1.9 + .10) * step(.001, tall);
  flatPos += vec2(.35, .22) * gust * blade.y * blade.y * tall * uAcWind.y;
  vec3 world = vec3(place.x + flatPos.x, high + blade.y * tall * 2.0 - .010, -(place.y + flatPos.y));
  vAcBlade = vec4(blade.y, aAcSeed.z, place);
  dPositionW = world;
  world.y += uAcLift.x * (acHeight(world) - uAcLift.y);
  return matrix_viewProjection * vec4(world, 1.0);
}
vec3 getWorldPosition() { return dPositionW; }
`,
  normalVS: `
mat3 dNormalMatrix;
vec3 getNormal() { return vec3(0.0, 1.0, 0.0); }
`
});

const TUFT_ALBEDO_GLSL = `
uniform vec3 material_diffuse;
float acSun = 1.0;
${LAWN_GLSL}
void getAlbedo() {
  vec2 p = vAcBlade.zw;
  vec4 plan = texture2D(uAcPlan, acPlanUv(p));
  float wash = texture2D(uAcPaint, p * .0178).r;
  float patchTone = texture2D(uAcPaint, acPatch(p)).r;
  vec3 color = acGrass(p, .5, wash, patchTone, vAcCare < .5 ? ${CARE_GLSL[0]} : ${CARE_GLSL[1]});
  color *= mix(vec3(.78, .88, .84), vec3(1.16, 1.12, .92), vAcBlade.x) * (.92 + vAcBlade.y * .16);
  float shade = smoothstep(.36, .64, acShadeAt(p, vec2(0.0), 1.0 / gl_FragCoord.w));
  acSun = acSlope(texture2D(uAcRelief, acPlanUv(p))) * (1.0 - shade * uAcLight.x);
  acExtraLight = uAcLampColor * plan.a * uAcLight.z;
  color *= mix(1.0, .82, uAcWeather.x);
  color = mix(color, ${glColor(C.snow)}, smoothstep(.25, .7, uAcWeather.y) * smoothstep(.2, .9, vAcBlade.x));
  dAlbedo = acNight(color, plan.a * uAcLight.z);
}
float acKeyLight(vec3 normal, float facing) { return acSun * smoothstep(-.02, .06, uAcKeyDir.y); }
float acOtherLight() { return .3; }
`;

// ------------------------------------------------------------------ WebGPU

const PLANT_VERTEX_WGSL = Object.freeze({
  litUserDeclarationVS: `
attribute aAcCard: vec4f;
attribute aAcPart: vec4f;
varying vAcUv: vec2f;
varying vAcPart: vec4f;
varying vAcTint: vec4f;
uniform uAcViewRight: vec3f;
uniform uAcViewUp: vec3f;
uniform uAcWind: vec4f;
uniform uAcLift: vec4f;
#ifdef AC_CARDS
varying vAcHole: f32;
uniform uAcEye: vec3f;
uniform uAcHero: vec4f;
var<private> dAcHole: f32;
fn acHole(world: vec3f) -> f32 {
  let way = uniform.uAcHero.xyz - uniform.uAcEye;
  let rel = world - uniform.uAcEye;
  let far = max(length(way), .001);
  let along = max(dot(rel, way) / far, .001);
  let off = length(rel - way * along / far) * far / along;
  return step(.001, uniform.uAcHero.w) * (1.0 - smoothstep(uniform.uAcHero.w * .6, max(uniform.uAcHero.w, .001), off)) * step(along, far - .5);
}
#endif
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
  let size = length(dModelMatrix[0].xyz);
  let phase = dot(world.xz, vec2f(.37, .29));
  let gust = sin(uniform.uAcWind.x * .9 + phase) * .6 + sin(uniform.uAcWind.x * 2.3 + phase * 2.1 + aAcPart.z * 6.2832) * .4;
  world = world + vec3f(.050, .012, .034) * gust * aAcPart.w * uniform.uAcWind.y;
#ifdef AC_CARDS
  dAcHole = acHole(world + vec3f(0.0, uniform.uAcLift.x * (instance_line4.w - uniform.uAcLift.y), 0.0)) * step(aAcPart.x, 1.5);
#ifdef SHADOW_PASS
  dAcHole = 0.0;
#endif
  let turn = gust * .07 * aAcPart.w * uniform.uAcWind.y;
  let corner = vec2f(aAcCard.x - aAcCard.y * turn, aAcCard.y + aAcCard.x * turn) * size;
  if (aAcPart.x < .5) { world = world + uniform.uAcViewRight * corner.x + uniform.uAcViewUp * corner.y; }
#endif
  dPositionW = world;
#ifndef SHADOW_PASS
  world.y = world.y + uniform.uAcLift.x * (instance_line4.w - uniform.uAcLift.y);
#endif
  return uniform.matrix_viewProjection * vec4f(world, 1.0);
}
fn getWorldPosition() -> vec3f { return dPositionW; }
`,
  litUserMainEndVS: `
  output.vAcUv = aAcCard.zw;
  output.vAcPart = aAcPart;
  let code = select(instance_line2.w, aAcCard.z, aAcPart.x > 2.5 && aAcCard.z > .5);
  output.vAcTint = vec4f(instance_line1.w, pow(floor(vec3f(code / 65536.0, code / 256.0, code) % vec3f(256.0)) / 255.0, vec3f(2.2)));
#ifdef AC_CARDS
  output.vAcHole = dAcHole;
#endif
`
});

const PLANT_VARYINGS_WGSL = `
varying vAcUv: vec2f;
varying vAcPart: vec4f;
varying vAcTint: vec4f;
`;

const LEAF_OPACITY_WGSL = `
uniform material_opacity: f32;
uniform material_alphaDitherScale: f32;
fn getOpacity() {
  acMark = textureSample(uAcBrush, uAcBrushSampler, vAcUv);
  let dx = dpdx(vAcUv) * 512.0;
  let dy = dpdy(vAcUv) * 512.0;
  let level = .5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1.0));
  let cover = acMark.a * (1.0 + clamp(level, 0.0, 5.0) * .16);
  let gap = distance(vPositionW, uniform.view_position);
  let near = select(select(smoothstep(.9, 2.6, gap), smoothstep(1.4, 3.6, gap), vAcPart.x < 1.5), smoothstep(.55, 1.7, gap), vAcPart.x < .5);
  dAlpha = select(select(1.0, near, vAcPart.x < 2.5), cover * near, vAcPart.x < .5);
  dAlpha = dAlpha * step(vAcHole, .02 + .96 * fract(52.9829189 * fract(dot(pcPosition.xy, vec2f(.06711056, .00583715)))));
}
`;

const LEAF_ALBEDO_WGSL = `
uniform material_diffuse: vec3f;
fn getAlbedo() {
  let normal = normalize(vNormalW);
  let wrap = dot(normal, uniform.uAcKeyDir) * .5 + .5;
  let isCard = vAcPart.x < .5;
  let isBark = vAcPart.x > 1.5;
  let leaf = select(.20, acMark.r, isCard);
  let height = vAcPart.y;
  let tone = wrap * .62 + normal.y * .16 + height * .14 + (leaf - .5) * .40 + (vAcPart.z - .5) * .12;
  var deep = ${wgColor(C.hedgeDeep)} * .72;
  var mid = ${wgColor(C.hedgeDeep)};
  var sunny = ${wgColor(C.hedgeSun)};
  if (vAcTint.x > 2.5) {
    mid = mid * vec3f(.78, .95, .95); sunny = mix(sunny, mid, .45);
  } else if (vAcTint.x < 1.5) {
    sunny = vAcTint.yzw;
    let hue = (sunny.g - sunny.r) / max(max(sunny.g, sunny.r), .001);
    let green = smoothstep(-.10, .30, hue); let yellow = smoothstep(-.56, -.36, hue);
    mid = sunny * mix(mix(vec3f(.60, .46, .50), vec3f(.64, .56, .40), yellow), vec3f(.30, .48, .82), green);
    deep = mix(${wgColor(C.pineDeep)}, sunny * mix(vec3f(.27, .18, .30), vec3f(.30, .25, .24), yellow), mix(.74, .24, green));
  }
  var color = mix(deep, mid, smoothstep(.30, .52, tone));
  color = mix(color, sunny, smoothstep(.56, .82, tone));
  let petal = select(0.0, smoothstep(.35, .65, acMark.g), isCard);
  color = mix(color, mix(${wgColor(C.petalDeep)}, ${wgColor(C.petal)}, smoothstep(.2, .7, acMark.r)), petal);
  if (vAcPart.x > .5) { color = deep * .85; }
  if (isBark) { color = ${wgColor(C.bark)} * (.66 + textureSampleLevel(uAcPaint, uAcPaintSampler, vec2f(vAcUv.x * 2.0, vAcUv.y), 1.0).g * .62); }
  if (vAcPart.x > 2.5) {
    let worn = textureSampleLevel(uAcPaint, uAcPaintSampler, vec2f(vPositionW.x + vPositionW.y, vPositionW.z) * .23, 0.0).r;
    color = vAcTint.yzw * (.84 + worn * .26) * mix(.58, 1.0, height) * mix(1.0, mix(.70, 1.06, smoothstep(.30, .85, normal.y)), step(vAcUv.x, .5));
    color = mix(color, ${wgColor(C.hedgeDeep)}, smoothstep(.46, .60, worn) * acFall(.45, .95, height) * step(vAcUv.x, .5) * .75);
  }
  if (vAcPart.x > 3.5) {
    let away = 1.0 - clamp(dot(normalize(uniform.view_position - vPositionW), normal), 0.0, 1.0);
    color = mix(vAcTint.yzw * mix(.52, 1.0, height), ${wgColor(C.gloss)}, vAcPart.z * (away * away * .75 + smoothstep(.50, .95, normal.y) * .40));
  }
  let fallen = uniform.uAcWeather.y * .9;
  let settled = smoothstep(1.02 - fallen, 1.16 - fallen, normal.y * .62 + leaf * .34 + height * .12) * step(.01, uniform.uAcWeather.y);
  color = mix(color, mix(${wgColor(C.snowShade)}, ${wgColor(C.snow)}, clamp(tone, 0.0, 1.0)), settled);
  color = color * mix(1.0, .80, uniform.uAcWeather.x);
  dAlbedo = acNight(color, 0.0);
  let moonlit = (1.0 - uniform.uAcLight.w) * petal * (1.0 - settled);
  if (!isBark) { dAlbedo = mix(acNight(color, 1.0), color * mix(vec3f(1.0), vec3f(1.25, 1.45, .90), moonlit), .5 + .4 * petal); }
  acOpen = mix(.50, 1.0, smoothstep(-.75, .55, normal.y)) * mix(.80, 1.0, height);
  if (isBark) { acOpen = .92; }
  let ray = normalize(vPositionW - uniform.view_position);
  let through = pow(clamp(dot(ray, uniform.uAcKeyDir), 0.0, 1.0), 4.0) * acFall(.20, .62, wrap) * smoothstep(.35, .8, leaf);
  if (isCard) { acExtraLight = uniform.uAcKeyColor * through * .9; }
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 {
  let edge = facing * .5 + .5 + select(0.0, (acMark.r - .5) * .22, vAcPart.x < .5);
  var key = smoothstep(.44, .62, edge) * mix(.62, 1.0, vAcPart.y);
  if (vAcPart.x > 1.5) { key = smoothstep(.45, .60, edge) * select(.72, .95, vAcPart.x > 2.5); }
  return key * mix(.55, 1.0, uniform.uAcLight.x);
}
fn acOtherLight() -> f32 { return .45; }
`;

const LAMP_ALBEDO_WGSL = `
uniform material_diffuse: vec3f;
fn getAlbedo() {
  let globe = step(.5, vAcPart.x);
  dAlbedo = mix(${wgColor(C.lampMetal)} * .92, vec3f(.93, .92, .88), globe);
  dAlbedo = mix(dAlbedo, ${wgColor(C.snow)}, smoothstep(.3, .8, uniform.uAcWeather.y) * smoothstep(.45, .8, normalize(vNormalW).y));
  acOpen = 1.0;
  acExtraLight = vec3f(1.0, .80, .50) * globe * uniform.uAcLight.z * 1.9;
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return smoothstep(-.10, .28, facing) * .92; }
fn acOtherLight() -> f32 { return .6; }
`;

const CARE_WGSL = GRASS_CARE.map(care => `vec3f(${care.map(n).join(', ')})`);

const TUFT_VERTEX_WGSL = Object.freeze({
  litUserDeclarationVS: `
attribute aAcSeed: vec4f;
attribute aAcReach: vec2f;
varying vAcBlade: vec4f;
uniform uAcPatch: vec4f;
uniform uAcWind: vec4f;
uniform uAcWeather: vec4f;
${wgTexture('uAcPlan')}
varying vAcCare: f32;
var<private> dAcBlade: vec4f;
var<private> dAcCare: f32;
${LIFT_WGSL}
${PLAN_WGSL}
fn acFall(low: f32, high: f32, x: f32) -> f32 { return 1.0 - smoothstep(low, high, x); }
`,
  transformInstancingVS: 'fn getModelMatrix() -> mat4x4f { return uniform.matrix_model; }\n',
  transformVS: `
fn getPosition() -> vec4f {
  dModelMatrix = uniform.matrix_model;
  let centre = uniform.uAcPatch.xy;
  let size = uniform.uAcPatch.z;
  let from_edge = aAcSeed.xy * size - centre;
  let rel = from_edge - size * floor(from_edge / size) - size * .5;
  let place = centre + rel;
  let uv = acPlanUv(place);
  let path = (textureSampleLevel(uAcPlan, uAcPlanSampler, uv, 0.0).r - .5) * 4.0;
  let cells = vec2f(textureDimensions(uAcPlan));
  let code = textureLoad(uAcPlan, vec2i(clamp(uv, vec2f(0.0), vec2f(.9999)) * cells), 0).b * 255.0 - ${n(GRASS_CODE.first)} + .5;
  dAcCare = floor(max(code, 0.0) / ${n(GRASS_CODE.heights)});
  let high = floor(code - dAcCare * ${n(GRASS_CODE.heights)}) / ${n(GRASS_CODE.step)} - 1.0;
  let d = place - ${wg2(CANAL_FRAME.center.x, CANAL_FRAME.center.z)};
  let over = abs(vec2f(dot(d, ${wg2(...CANAL_FRAME.rowA)}), dot(d, ${wg2(...CANAL_FRAME.rowB)}))) - ${wg2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
  let rim = max(over.x, over.y);
  let grows = step(0.0, code) * step(.24, path) * step(.24, rim) * step(dAcCare, 1.5);
  let edge = max(max(acFall(.0, .45, abs(path - 1.15)), acFall(.0, .35, path - .24)), acFall(.0, .5, rim - .24));
  var tall = (.050 + .034 * aAcSeed.z + edge * .034) * (1.0 - .30 * uniform.uAcWeather.y) * grows * (1.0 - smoothstep(.62, .98, length(rel) / (size * .5)));
  let turn = aAcSeed.w * 6.2832;
  let c = cos(turn);
  let s = sin(turn);
  let reach = place + vec2f(aAcReach.x * c - aAcReach.y * s, aAcReach.x * s + aAcReach.y * c) * (tall * 1.9 + .10);
  tall = tall * step(${n(GRASS_CODE.first)}, textureLoad(uAcPlan, vec2i(clamp(acPlanUv(reach), vec2f(0.0), vec2f(.9999)) * cells), 0).b * 255.0 + .5);
  let blade = vertex_position.xyz;
  let gust = sin(uniform.uAcWind.x * 1.4 + place.x * .5 + place.y * .37) * .5 + sin(uniform.uAcWind.x * 3.1 + place.x * 1.7) * .25;
  var flatPos = vec2f(blade.x * c - blade.z * s, blade.x * s + blade.z * c) * (tall * 1.9 + .10) * step(.001, tall);
  flatPos = flatPos + vec2f(.35, .22) * gust * blade.y * blade.y * tall * uniform.uAcWind.y;
  var world = vec3f(place.x + flatPos.x, high + blade.y * tall * 2.0 - .010, -(place.y + flatPos.y));
  dAcBlade = vec4f(blade.y, aAcSeed.z, place);
  dPositionW = world;
  world.y = world.y + uniform.uAcLift.x * (acHeight(world) - uniform.uAcLift.y);
  return uniform.matrix_viewProjection * vec4f(world, 1.0);
}
fn getWorldPosition() -> vec3f { return dPositionW; }
`,
  normalVS: `
var<private> dNormalMatrix: mat3x3f;
fn getNormal() -> vec3f { return vec3f(0.0, 1.0, 0.0); }
`,
  litUserMainEndVS: '  output.vAcBlade = dAcBlade;\n  output.vAcCare = dAcCare;\n'
});

const TUFT_ALBEDO_WGSL = `
uniform material_diffuse: vec3f;
var<private> acSun: f32 = 1.0;
${LAWN_WGSL}
fn getAlbedo() {
  let p = vAcBlade.zw;
  let plan = textureSample(uAcPlan, uAcPlanSampler, acPlanUv(p));
  let wash = textureSample(uAcPaint, uAcPaintSampler, p * .0178).r;
  let patchTone = textureSample(uAcPaint, uAcPaintSampler, acPatch(p)).r;
  var color = acGrass(p, .5, wash, patchTone, select(${CARE_WGSL[1]}, ${CARE_WGSL[0]}, vAcCare < .5));
  color = color * mix(vec3f(.78, .88, .84), vec3f(1.16, 1.12, .92), vAcBlade.x) * (.92 + vAcBlade.y * .16);
  let shade = smoothstep(.36, .64, acShadeAt(p, vec2f(0.0), 1.0 / pcPosition.w));
  acSun = acSlope(textureSample(uAcRelief, uAcReliefSampler, acPlanUv(p))) * (1.0 - shade * uniform.uAcLight.x);
  acExtraLight = uniform.uAcLampColor * plan.a * uniform.uAcLight.z;
  color = color * mix(1.0, .82, uniform.uAcWeather.x);
  color = mix(color, ${wgColor(C.snow)}, smoothstep(.25, .7, uniform.uAcWeather.y) * smoothstep(.2, .9, vAcBlade.x));
  dAlbedo = acNight(color, plan.a * uniform.uAcLight.z);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return acSun * smoothstep(-.02, .06, uniform.uAcKeyDir.y); }
fn acOtherLight() -> f32 { return .3; }
`;

const litGlsl = { ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL };
const litWgsl = { ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL };

export const LEAF_CHUNKS = Object.freeze({
  glsl: { ...PLANT_VERTEX_GLSL, ...litGlsl, litUserDeclarationPS: LEAF_DECLARATION_GLSL, opacityPS: LEAF_OPACITY_GLSL, diffusePS: LEAF_ALBEDO_GLSL },
  wgsl: {
    ...PLANT_VERTEX_WGSL, ...litWgsl, opacityPS: LEAF_OPACITY_WGSL, diffusePS: LEAF_ALBEDO_WGSL,
    litUserDeclarationPS: `${LIT_WGSL}${PLANT_VARYINGS_WGSL}${wgTexture('uAcBrush')}
varying vAcHole: f32;
uniform uAcKeyColor: vec3f;
uniform view_position: vec3f;
var<private> acMark: vec4f;
`
  }
});

export const LAMP_CHUNKS = Object.freeze({
  glsl: { ...PLANT_VERTEX_GLSL, ...litGlsl, diffusePS: LAMP_ALBEDO_GLSL, litUserDeclarationPS: `${LIT_GLSL}\nvarying vec2 vAcUv;\nvarying vec4 vAcPart;\nvarying vec4 vAcTint;\n` },
  wgsl: { ...PLANT_VERTEX_WGSL, ...litWgsl, diffusePS: LAMP_ALBEDO_WGSL, litUserDeclarationPS: `${LIT_WGSL}${PLANT_VARYINGS_WGSL}` }
});

export const TUFT_CHUNKS = Object.freeze({
  glsl: { ...TUFT_VERTEX_GLSL, ...litGlsl, diffusePS: TUFT_ALBEDO_GLSL, litUserDeclarationPS: `${LIT_GLSL}\nvarying vec4 vAcBlade;\nvarying float vAcCare;\n` },
  wgsl: { ...TUFT_VERTEX_WGSL, ...litWgsl, diffusePS: TUFT_ALBEDO_WGSL, litUserDeclarationPS: `${LIT_WGSL}\nvarying vAcBlade: vec4f;\nvarying vAcCare: f32;\n` }
});
