import { SLOPE_RANGE } from './campus-map.js';
import { GRASS_GLSL, GRASS_WGSL } from './grass-shader.js';
import { GRASS_CARE } from './ground-kinds.js';
import { ANIME_CANAL_SURFACES as C } from './palette.js';
import { CANAL_FRAME } from './pool-frame.js';
import { DRAGON, towerAt } from './tower-square.js';
import {
  glColor, gl2, glNumber as n, LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, wgColor, wg2, wgTexture
} from './shader-common.js';

/** The small stones on the square of 비룡탑 lie in rings around its pillar: its middle, and how wide and how long a stone is with its joint. */
const PILLAR = towerAt(DRAGON.u, DRAGON.v), STONE = [.12, .15];

// Grass, paving, asphalt, brick, courts, soil and field stones in one paint
// function. What a surface is and its colour come with the vertices; where it
// lies and how it slopes come from the painted maps.

/** Sunlit against shaded side of a slope, 1 on level ground, from the relief map. */
export const LAWN_GLSL = `
uniform sampler2D uAcRelief;
${GRASS_GLSL}
float acSlope(vec4 dip) {
  vec2 lean = (dip.xy * 2.007874 - 1.0) * ${n(SLOPE_RANGE)};
  vec3 key = vec3(uAcKeyDir.x, uAcKeyDir.y, -uAcKeyDir.z);
  float gain = (dot(normalize(vec3(-lean.x, 1.0, -lean.y)), key) - key.y) / max(key.y, .22);
  return clamp(1.0 + gain * 1.6, .42, 1.26);
}
`;

const ALBEDO_GLSL = `
float acSun = 1.0;      // painted sunlight that reaches this point

${LAWN_GLSL}

float acJoint(vec2 cell, vec2 pixel) {     // 1 on the lines of a grid, fading where a cell gets as small as a pixel
  vec2 line = abs(fract(cell) - .5);
  vec2 soft = pixel * 1.2 + .012;
  return max(smoothstep(.5 - soft.x, .5, line.x), smoothstep(.5 - soft.y, .5, line.y)) * (1.0 - smoothstep(.10, .45, max(soft.x, soft.y)));
}
float acDice(vec2 cell) { return fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453); }

void getAlbedo() {
  float kind = floor(vVertexColor.a * 15.9375);    // KIND in ground-kinds.js
  vec3 own = vVertexColor.rgb;                     // its paint; for grass how sunny, dry and mown it is
  vec2 p = acPlace(vPositionW);
  vec2 uv = acPlanUv(p);
  vec4 plan = texture2D(uAcPlan, uv);
  vec4 dip = texture2D(uAcRelief, uv);
  if (fract(vVertexColor.a * 15.9375) > .6) {      // a floor above the hills has a slope of its own
    vec2 lean = vec2(-vNormalW.x, vNormalW.z) / max(vNormalW.y, .1);
    dip = vec4((lean / ${n(SLOPE_RANGE)} + 1.0) / 2.007874, .498039, min(length(lean) * 2.0, 1.0));
  }
  float wash = texture2D(uAcPaint, p * .0178).r;
  float patchTone = texture2D(uAcPaint, acPatch(p)).r;
  vec4 near = texture2D(uAcPaint, p * .27);
  float dab = near.g;
#ifdef AC_LITE
  float fine = near.a;
#else
  float fine = texture2D(uAcPaint, p * .93 + vec2(.5, .13)).g;
#endif
  float path = (plan.r - .5) * 4.0;                // distance from the asphalt edge
  float ragged = (dab - .5) * .34 + (fine - .5) * .16;
  float steep = dip.a, crest = dip.b * 2.007874 - 1.0;
  float lit = acSlope(dip);

  // Slabs and bricks follow the canal, as the streets of the campus do.
  vec2 q = acPool(p);
  vec2 pixel = fwidth(q);
  vec2 over = abs(q) - ${gl2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
  float rim = length(max(over, 0.0)) + min(max(over.x, over.y), 0.0);

  vec3 grass = acGrass(p, dab, wash, patchTone, kind < .5 ? own : ${`vec3(${GRASS_CARE[1].map(n).join(', ')})`});
  grass = mix(grass, grass * vec3(.80, .90, .82), smoothstep(.12, .75, steep + (dab - .5) * .20) * .8);     // long grass on banks
  grass = mix(grass, grass * vec3(1.16, 1.12, .90), smoothstep(.10, .55, crest + ragged * .5));             // dry crest
  grass = mix(grass, grass * vec3(.74, .84, .80), smoothstep(.10, .60, ragged * .5 - crest));               // damp foot
  grass = mix(grass, grass * vec3(.70, .80, .78), acFall(.05, .55, rim + ragged) * step(0.0, rim));
  grass = mix(grass, grass * vec3(.80, .88, .86), acFall(.0, .55, abs(path - 1.05 + ragged)) * .55);        // longer grass by the kerb

  float curb = acFall(.15, .20, abs(path - .10));
  float lip = acFall(.0, .05, abs(path - .28)) * .8;                                                        // its shadow line
  float slab = acJoint(q * .95, pixel * .95);
  vec2 course = vec2(q.x * 1.5 + step(1.0, mod(floor(q.y * 3.0), 2.0)) * .5, q.y * 3.0);
  float seam = acJoint(course, pixel * vec2(1.5, 3.0));
  float overgrown = 0.0, isGrass = 0.0, hold = .74;       // hold: how well snow stays
  vec3 color = own;
  if (kind < .5) {
    color = grass;
    isGrass = 1.0;
    hold = 1.0;
    float stone = acFall(.12, .16, abs(path - .10));      // a narrow kerb where lawn meets the road
    color = mix(color, ${glColor(C.curb)} * (.98 + fine * .16), stone);
    isGrass = 1.0 - stone;
  } else if (kind < 1.5 || (kind > 5.5 && kind < 6.5)) {
    color = own * (.90 + wash * .14 + (acDice(q * .95) - .5) * .06 + (dab - .5) * .05);
    color = mix(color, color * vec3(.74, .76, .82), slab * .58);
    color = mix(color, ${glColor(C.curb)} * 1.10, curb);
    color = mix(color, color * .72, lip);
    // Grass from the lawn beside grows over the outer edge of a path.
    overgrown = kind < 1.5 ? smoothstep(.74, .82, path + ragged) * (1.0 - smoothstep(1.32, 1.42, path)) * smoothstep(.002, .010, plan.b) : 0.0;
    color = mix(color, grass, overgrown);
    isGrass = overgrown;
    hold = mix(.74 - slab * .3, 1.0, overgrown);
  } else if (kind < 2.5) {
    color = own * (.86 + smoothstep(.10, .90, wash * .6 + patchTone * .4) * .16);
    color *= .98 + (fine - .5) * .08 + (dab - .5) * .05;
    color = mix(color, color * vec3(.80, .83, .90), smoothstep(-.42, -.02, path) * .8);
    // Roads stay readable: thin snow with two swept tracks.
    hold = .50 - .38 * acFall(.16, .42, abs(path + .78 + (dab - .5) * .16));
  } else if (kind < 3.5) {
    color = mix(${glColor(C.rim)}, ${glColor(C.rimWorn)}, smoothstep(.42, .70, patchTone * .5 + dab * .5)) * (.90 + fine * .2);
    lit = 1.0;
  } else if (kind < 4.5) {
    // A low row of field stones with grass growing between them.
    vec2 cell = q * vec2(1.92, 2.05);
    cell.x += step(1.0, mod(floor(cell.y), 2.0)) * .5;
    vec2 away = pow(abs(fract(cell) - .5) * 2.0, vec2(2.6));
    float body = acFall(.74, .96, length(away) + (dab - .5) * .35);
    body = mix(body, .60, smoothstep(.20, .70, max(pixel.x, pixel.y) * 2.0));
    color = mix(grass * vec3(.78, .85, .80), mix(vec3(.330, .320, .280), vec3(.560, .535, .460), acDice(cell)) * (.84 + fine * .30), body);
  } else if (kind < 5.5) {
    color = own * (.90 + wash * .16 + (acDice(course) - .5) * .13 + (dab - .5) * .06);
    color = mix(color, color * vec3(.80, .78, .82), seam * .5);
    color = mix(color, ${glColor(C.curb)} * 1.10, acFall(.07, .11, path));      // bricks lie flush, between narrow stones
    color = mix(color, color * .74, acFall(.0, .04, abs(path - .15)) * .8);
  } else if (kind < 7.5) {
    color = own * (.93 + wash * .12 + (dab - .5) * .04);
    hold = .45;
  } else if (kind < 8.5) {
    color = own * (.80 + wash * .22 + patchTone * .12 + (dab - .5) * .22 + (fine - .5) * .14);
    hold = .95;
  } else if (kind < 9.5) {
    color = own * (.94 + (dab - .5) * .10);
    hold = .38;
  } else {
    vec2 spoke = p - ${gl2(PILLAR.x, PILLAR.z)};
    float ring = length(spoke) * ${n(1 / STONE[0])}, count = floor((floor(ring) + .5) * ${n(Math.PI * 2 * STONE[0] / STONE[1])}) + 1.0;
    vec2 cell = vec2((atan(spoke.y, spoke.x) * .15915494 + .5) * count + fract(floor(ring) * .5), ring);
    vec2 grain = max(pixel.x, pixel.y) * ${gl2(1 / STONE[1], 1 / STONE[0])};
    color = own * (.90 + wash * .16 + (acDice(cell) - .5) * .20 * (1.0 - smoothstep(.25, .8, grain.y)) + (dab - .5) * .06);
    color = mix(color, color * vec3(.70, .70, .74), acJoint(cell, grain) * .62);
    hold = .60;
  }

  float away = 1.0 / gl_FragCoord.w;
  float shade = acShadeAt(p, vec2(dab - .5, fine - .5) * .0034, away);
  shade = smoothstep(.36, .64, shade + (dab - .5) * .18);
  acSun = lit * (1.0 - shade * uAcLight.x);
  color = mix(color, color * vec3(1.15, 1.02, .82), shade * uAcLight.x * (1.0 - isGrass));      // stone and asphalt mirror less of the blue sky
  acOpen = 1.0 - plan.g * .42;
  acExtraLight = uAcLampColor * plan.a * uAcLight.z;

  // Rain darkens the ground; snow settles on grass first and leaves tracks on paths.
  color *= mix(vec3(1.0), mix(vec3(.62, .64, .68), vec3(.80, .84, .82), isGrass), uAcWeather.x);
  float drift = wash * .45 + dab * .35 + fine * .20;
  float cover = smoothstep(.86 - uAcWeather.y * 1.05, 1.02 - uAcWeather.y * 1.05, drift + (isGrass - .5) * .22) * hold;
  color = mix(color, mix(${glColor(C.snowShade)}, ${glColor(C.snow)}, .55 + dab * .45), cover * step(.01, uAcWeather.y));
  dAlbedo = acNight(color, plan.a * uAcLight.z);
}
float acKeyLight(vec3 normal, float facing) { return acSun * smoothstep(-.02, .06, uAcKeyDir.y) * mix(1.0, smoothstep(-.05, .25, facing), step(normal.y, .9)); }
float acOtherLight() { return .28; }
`;

export const LAWN_WGSL = `
${wgTexture('uAcRelief')}
${GRASS_WGSL}
fn acSlope(dip: vec4f) -> f32 {
  let lean = (dip.xy * 2.007874 - 1.0) * ${n(SLOPE_RANGE)};
  let key = vec3f(uniform.uAcKeyDir.x, uniform.uAcKeyDir.y, -uniform.uAcKeyDir.z);
  let gain = (dot(normalize(vec3f(-lean.x, 1.0, -lean.y)), key) - key.y) / max(key.y, .22);
  return clamp(1.0 + gain * 1.6, .42, 1.26);
}
`;

const ALBEDO_WGSL = `
var<private> acSun: f32 = 1.0;

${LAWN_WGSL}

fn acJoint(cell: vec2f, pixel: vec2f) -> f32 {
  let line = abs(fract(cell) - .5);
  let soft = pixel * 1.2 + .012;
  return max(smoothstep(.5 - soft.x, .5, line.x), smoothstep(.5 - soft.y, .5, line.y)) * (1.0 - smoothstep(.10, .45, max(soft.x, soft.y)));
}
fn acDice(cell: vec2f) -> f32 { return fract(sin(dot(floor(cell), vec2f(12.9898, 78.233))) * 43758.5453); }

fn getAlbedo() {
  let kind = floor(vVertexColor.a * 15.9375);
  let own = vVertexColor.rgb;
  let p = acPlace(vPositionW);
  let uv = acPlanUv(p);
  let plan = textureSample(uAcPlan, uAcPlanSampler, uv);
  var dip = textureSample(uAcRelief, uAcReliefSampler, uv);
  if (fract(vVertexColor.a * 15.9375) > .6) {
    let lean = vec2f(-vNormalW.x, vNormalW.z) / max(vNormalW.y, .1);
    dip = vec4f((lean / ${n(SLOPE_RANGE)} + 1.0) / 2.007874, .498039, min(length(lean) * 2.0, 1.0));
  }
  let wash = textureSample(uAcPaint, uAcPaintSampler, p * .0178).r;
  let patchTone = textureSample(uAcPaint, uAcPaintSampler, acPatch(p)).r;
  let near = textureSample(uAcPaint, uAcPaintSampler, p * .27);
  let dab = near.g;
#ifdef AC_LITE
  let fine = near.a;
#else
  let fine = textureSample(uAcPaint, uAcPaintSampler, p * .93 + vec2f(.5, .13)).g;
#endif
  let path = (plan.r - .5) * 4.0;
  let ragged = (dab - .5) * .34 + (fine - .5) * .16;
  let steep = dip.a;
  let crest = dip.b * 2.007874 - 1.0;
  var lit = acSlope(dip);

  let q = acPool(p);
  let pixel = fwidth(q);
  let over = abs(q) - ${wg2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
  let rim = length(max(over, vec2f(0.0))) + min(max(over.x, over.y), 0.0);

  var grass = acGrass(p, dab, wash, patchTone, select(${`vec3f(${GRASS_CARE[1].map(n).join(', ')})`}, own, kind < .5));
  grass = mix(grass, grass * vec3f(.80, .90, .82), smoothstep(.12, .75, steep + (dab - .5) * .20) * .8);
  grass = mix(grass, grass * vec3f(1.16, 1.12, .90), smoothstep(.10, .55, crest + ragged * .5));
  grass = mix(grass, grass * vec3f(.74, .84, .80), smoothstep(.10, .60, ragged * .5 - crest));
  grass = mix(grass, grass * vec3f(.70, .80, .78), acFall(.05, .55, rim + ragged) * step(0.0, rim));
  grass = mix(grass, grass * vec3f(.80, .88, .86), acFall(.0, .55, abs(path - 1.05 + ragged)) * .55);

  let curb = acFall(.15, .20, abs(path - .10));
  let lip = acFall(.0, .05, abs(path - .28)) * .8;
  let slab = acJoint(q * .95, pixel * .95);
  let row = floor(q.y * 3.0);
  let course = vec2f(q.x * 1.5 + step(1.0, row - 2.0 * floor(row * .5)) * .5, q.y * 3.0);
  let seam = acJoint(course, pixel * vec2f(1.5, 3.0));
  var overgrown = 0.0;
  var isGrass = 0.0;
  var hold = .74;
  var color = own;
  if (kind < .5) {
    color = grass;
    hold = 1.0;
    let stone = acFall(.12, .16, abs(path - .10));
    color = mix(color, ${wgColor(C.curb)} * (.98 + fine * .16), stone);
    isGrass = 1.0 - stone;
  } else if (kind < 1.5 || (kind > 5.5 && kind < 6.5)) {
    color = own * (.90 + wash * .14 + (acDice(q * .95) - .5) * .06 + (dab - .5) * .05);
    color = mix(color, color * vec3f(.74, .76, .82), slab * .58);
    color = mix(color, ${wgColor(C.curb)} * 1.10, curb);
    color = mix(color, color * .72, lip);
    overgrown = select(0.0, smoothstep(.74, .82, path + ragged) * (1.0 - smoothstep(1.32, 1.42, path)) * smoothstep(.002, .010, plan.b), kind < 1.5);
    color = mix(color, grass, overgrown);
    isGrass = overgrown;
    hold = mix(.74 - slab * .3, 1.0, overgrown);
  } else if (kind < 2.5) {
    color = own * (.86 + smoothstep(.10, .90, wash * .6 + patchTone * .4) * .16);
    color = color * (.98 + (fine - .5) * .08 + (dab - .5) * .05);
    color = mix(color, color * vec3f(.80, .83, .90), smoothstep(-.42, -.02, path) * .8);
    hold = .50 - .38 * acFall(.16, .42, abs(path + .78 + (dab - .5) * .16));
  } else if (kind < 3.5) {
    color = mix(${wgColor(C.rim)}, ${wgColor(C.rimWorn)}, smoothstep(.42, .70, patchTone * .5 + dab * .5)) * (.90 + fine * .2);
    lit = 1.0;
  } else if (kind < 4.5) {
    var cell = q * vec2f(1.92, 2.05);
    let line = floor(cell.y);
    cell.x = cell.x + step(1.0, line - 2.0 * floor(line * .5)) * .5;
    let away = pow(abs(fract(cell) - .5) * 2.0, vec2f(2.6));
    var body = acFall(.74, .96, length(away) + (dab - .5) * .35);
    body = mix(body, .60, smoothstep(.20, .70, max(pixel.x, pixel.y) * 2.0));
    color = mix(grass * vec3f(.78, .85, .80), mix(vec3f(.330, .320, .280), vec3f(.560, .535, .460), acDice(cell)) * (.84 + fine * .30), body);
  } else if (kind < 5.5) {
    color = own * (.90 + wash * .16 + (acDice(course) - .5) * .13 + (dab - .5) * .06);
    color = mix(color, color * vec3f(.80, .78, .82), seam * .5);
    color = mix(color, ${wgColor(C.curb)} * 1.10, acFall(.07, .11, path));
    color = mix(color, color * .74, acFall(.0, .04, abs(path - .15)) * .8);
  } else if (kind < 7.5) {
    color = own * (.93 + wash * .12 + (dab - .5) * .04);
    hold = .45;
  } else if (kind < 8.5) {
    color = own * (.80 + wash * .22 + patchTone * .12 + (dab - .5) * .22 + (fine - .5) * .14);
    hold = .95;
  } else if (kind < 9.5) {
    color = own * (.94 + (dab - .5) * .10);
    hold = .38;
  } else {
    let spoke = p - ${wg2(PILLAR.x, PILLAR.z)};
    let ring = length(spoke) * ${n(1 / STONE[0])};
    let count = floor((floor(ring) + .5) * ${n(Math.PI * 2 * STONE[0] / STONE[1])}) + 1.0;
    let cell = vec2f((atan2(spoke.y, spoke.x) * .15915494 + .5) * count + fract(floor(ring) * .5), ring);
    let grain = max(pixel.x, pixel.y) * ${wg2(1 / STONE[1], 1 / STONE[0])};
    color = own * (.90 + wash * .16 + (acDice(cell) - .5) * .20 * (1.0 - smoothstep(.25, .8, grain.y)) + (dab - .5) * .06);
    color = mix(color, color * vec3f(.70, .70, .74), acJoint(cell, grain) * .62);
    hold = .60;
  }

  let away = 1.0 / pcPosition.w;
  var shade = acShadeAt(p, vec2f(dab - .5, fine - .5) * .0034, away);
  shade = smoothstep(.36, .64, shade + (dab - .5) * .18);
  acSun = lit * (1.0 - shade * uniform.uAcLight.x);
  color = mix(color, color * vec3f(1.15, 1.02, .82), shade * uniform.uAcLight.x * (1.0 - isGrass));
  acOpen = 1.0 - plan.g * .42;
  acExtraLight = uniform.uAcLampColor * plan.a * uniform.uAcLight.z;

  color = color * mix(vec3f(1.0), mix(vec3f(.62, .64, .68), vec3f(.80, .84, .82), isGrass), uniform.uAcWeather.x);
  let drift = wash * .45 + dab * .35 + fine * .20;
  let fallen = uniform.uAcWeather.y * 1.05;
  let cover = smoothstep(.86 - fallen, 1.02 - fallen, drift + (isGrass - .5) * .22) * hold;
  color = mix(color, mix(${wgColor(C.snowShade)}, ${wgColor(C.snow)}, .55 + dab * .45), cover * step(.01, uniform.uAcWeather.y));
  dAlbedo = acNight(color, plan.a * uniform.uAcLight.z);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return acSun * smoothstep(-.02, .06, uniform.uAcKeyDir.y) * mix(1.0, smoothstep(-.05, .25, facing), step(normal.y, .9)); }
fn acOtherLight() -> f32 { return .28; }
`;

export const GROUND_CHUNKS = Object.freeze({
  glsl: { litUserDeclarationPS: LIT_GLSL, diffusePS: ALBEDO_GLSL, ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL },
  wgsl: { litUserDeclarationPS: LIT_WGSL, diffusePS: ALBEDO_WGSL, ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL }
});
