import { ANIME_CANAL_SURFACES as C } from './palette.js';
import { CANAL_FRAME } from './pool-frame.js';
import {
  glColor, gl2, LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, wgColor, wg2
} from './shader-common.js';

// Grass, paving, asphalt, the blue rim and field stones in one paint function.
// Heights never change: the banks lean in the light only.

export const GRASS_COLOR_GLSL = `
vec3 acGrass(vec2 p, float dab, float wash, float patchTone) {
  float tone = wash * .58 + patchTone * .42;
  vec3 color = mix(${glColor(C.grassDeep)}, ${glColor(C.grassMid)}, smoothstep(.22, .50, tone));
  color = mix(color, ${glColor(C.grassSun)}, smoothstep(.44, .70, tone));
  color = mix(color, ${glColor(C.grassDry)}, smoothstep(.56, .84, patchTone) * .55);
  return color * (.88 + dab * .26);
}
`;

const ALBEDO_GLSL = `
uniform vec3 material_diffuse;
uniform float uAcKind;
float acSun = 1.0;      // painted sunlight that reaches this point

${GRASS_COLOR_GLSL}

void getAlbedo() {
  vec2 p = acPlace(vPositionW);
  vec2 uv = (p - uAcZoneRect.xy) * uAcZoneRect.z;
  vec2 border = min(uv, 1.0 - uv);
  acInZone = smoothstep(.01, .10, min(border.x, border.y));
  vec4 zone = texture2D(uAcZone, uv);
  float wash = texture2D(uAcPaint, p * .0178).r;
  float patchTone = texture2D(uAcPaint, p * .071 + vec2(.31, .77)).r;
  vec4 near = texture2D(uAcPaint, p * .27);
  float dab = near.g;
#ifdef AC_LITE
  float fine = near.a;
#else
  float fine = texture2D(uAcPaint, p * .93 + vec2(.5, .13)).g;
#endif
  float path = (zone.r - .5) * 4.0;                 // distance from the asphalt edge
  float ragged = (dab - .5) * .34 + (fine - .5) * .16;

  // The banks fall towards the canal in the light only: the ground stays flat.
  vec2 q = acPool(p);
  vec2 over = abs(q) - ${gl2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
  float rim = length(max(over, 0.0)) + min(max(over.x, over.y), 0.0);
  vec2 down = -sign(q) * max(over, 0.0) / max(length(max(over, 0.0)), .001);
  vec2 lean = down.x * ${gl2(CANAL_FRAME.along.x, CANAL_FRAME.along.z)} + down.y * ${gl2(CANAL_FRAME.across.x, CANAL_FRAME.across.z)};
  float bank = acFall(2.1, 3.1, rim) * step(0.0, rim);
  vec3 keyFlat = vec3(uAcKeyDir.x, uAcKeyDir.y, -uAcKeyDir.z);
  float slope = dot(normalize(vec3(lean.x * .62, 1.0, lean.y * .62)), keyFlat) / max(keyFlat.y, .22);
  float lit = mix(1.0, clamp(slope, .42, 1.22), bank * .85);

  vec3 grass = acGrass(p, dab, wash, patchTone);
  grass = mix(grass, grass * vec3(.70, .80, .78), acFall(.05, .55, rim + ragged) * step(0.0, rim));   // damp foot of the bank
  grass = mix(grass, grass * vec3(1.13, 1.10, .92), acFall(.0, .55, abs(rim - 2.35 + ragged)) * .8);  // lit crest
  grass = mix(grass, grass * vec3(.80, .88, .86), acFall(.0, .55, abs(path - 1.05 + ragged)) * .55);  // longer grass by the kerb

  // Paving: a narrow kerb, slabs, then grass that grows over the outer edge.
  vec2 slab = q * vec2(.95, .95);
  vec2 line = abs(fract(slab) - .5);
  vec2 soft = fwidth(slab) * 1.2 + .012;
  float joint = max(smoothstep(.5 - soft.x, .5, line.x), smoothstep(.5 - soft.y, .5, line.y)) * (1.0 - smoothstep(.10, .45, max(soft.x, soft.y)));
  float slabTone = fract(sin(dot(floor(slab), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 paving = ${glColor(C.paving)} * (.90 + wash * .16 + (slabTone - .5) * .07 + (dab - .5) * .06);
  paving = mix(paving, paving * vec3(.72, .74, .80), joint * .62);
  float kerb = acFall(.15, .20, abs(path - .10));
  paving = mix(paving, ${glColor(C.curb)} * 1.10, kerb);
  paving = mix(paving, paving * .72, acFall(.0, .05, abs(path - .28)) * .8);

  vec3 asphalt = mix(${glColor(C.asphaltDeep)}, ${glColor(C.asphalt)}, smoothstep(.10, .90, wash * .6 + patchTone * .4));
  asphalt *= .97 + (fine - .5) * .10 + (dab - .5) * .05;
  asphalt = mix(asphalt, asphalt * vec3(.80, .83, .90), smoothstep(-.42, -.02, path) * .8);

  float overgrown = smoothstep(.74, .82, path + ragged) * (1.0 - smoothstep(1.32, 1.42, path));
  vec3 color = grass;
  if (uAcKind > .5) color = mix(paving, grass, overgrown);
  if (uAcKind > 1.5) color = asphalt;
  if (uAcKind > 2.5) {
    vec3 blue = mix(${glColor(C.rim)}, ${glColor(C.rimWorn)}, smoothstep(.42, .70, patchTone * .5 + dab * .5));
    color = blue * (.90 + fine * .2);
    lit = 1.0;
  }
  if (uAcKind > 3.5) {
    // A low row of field stones with grass growing between them.
    vec2 cell = q * vec2(1.92, 2.05);
    cell.x += step(1.0, mod(floor(cell.y), 2.0)) * .5;
    vec2 away = pow(abs(fract(cell) - .5) * 2.0, vec2(2.6));
    float stoneTone = fract(sin(dot(floor(cell), vec2(41.3, 17.9))) * 43758.5453);
    float body = acFall(.74, .96, length(away) + (dab - .5) * .35);
    body = mix(body, .60, smoothstep(.20, .70, max(fwidth(cell.x), fwidth(cell.y))));
    color = mix(grass * vec3(.78, .85, .80), mix(vec3(.330, .320, .280), vec3(.560, .535, .460), stoneTone) * (.84 + fine * .30), body);
  }
  float isGrass = uAcKind < .5 ? 1.0 : (uAcKind < 1.5 ? overgrown : 0.0);

  float shade = texture2D(uAcShade, uv + vec2(dab - .5, fine - .5) * .0030).r;
  shade = smoothstep(.36, .64, shade + (dab - .5) * .18);
  acSun = lit * (1.0 - shade * uAcLight.x);
  if (isGrass < .5 && uAcKind < 2.5) acSun = 1.0 - shade * uAcLight.x;
  acOpen = 1.0 - zone.g * .42;
  acExtraLight = uAcLampColor * zone.a * uAcLight.z;

  // Rain darkens the ground; snow settles on grass first and leaves tracks on paths.
  color *= mix(vec3(1.0), mix(vec3(.62, .64, .68), vec3(.80, .84, .82), isGrass), uAcWeather.x);
  float drift = wash * .45 + dab * .35 + fine * .20;
  float cover = smoothstep(.86 - uAcWeather.y * 1.05, 1.02 - uAcWeather.y * 1.05, drift + (isGrass - .5) * .22);
  // Roads stay readable: thin snow with two swept tracks, slabs show through.
  if (uAcKind > 1.5 && uAcKind < 2.5) cover *= .50 - .38 * acFall(.16, .42, abs(path + .78 + (dab - .5) * .16));
  else if (uAcKind > .5 && uAcKind < 1.5) cover *= mix(.74 - joint * .3, 1.0, overgrown);
  color = mix(color, mix(${glColor(C.snowShade)}, ${glColor(C.snow)}, .55 + dab * .45), cover * step(.01, uAcWeather.y));
  dAlbedo = mix(material_diffuse, acNight(color, zone.a * uAcLight.z), acInZone);
}
float acKeyLight(vec3 normal, float facing) { return acSun * smoothstep(-.02, .06, uAcKeyDir.y) * mix(1.0, smoothstep(-.05, .25, facing), step(normal.y, .9)); }
float acOtherLight() { return 1.0 - acInZone * .72; }
`;

export const GRASS_COLOR_WGSL = `
fn acGrass(p: vec2f, dab: f32, wash: f32, patchTone: f32) -> vec3f {
  let tone = wash * .58 + patchTone * .42;
  var color = mix(${wgColor(C.grassDeep)}, ${wgColor(C.grassMid)}, smoothstep(.22, .50, tone));
  color = mix(color, ${wgColor(C.grassSun)}, smoothstep(.44, .70, tone));
  color = mix(color, ${wgColor(C.grassDry)}, smoothstep(.56, .84, patchTone) * .55);
  return color * (.88 + dab * .26);
}
`;

const ALBEDO_WGSL = `
uniform material_diffuse: vec3f;
uniform uAcKind: f32;
var<private> acSun: f32 = 1.0;

${GRASS_COLOR_WGSL}

fn getAlbedo() {
  let kind = uniform.uAcKind;
  let p = acPlace(vPositionW);
  let uv = (p - uniform.uAcZoneRect.xy) * uniform.uAcZoneRect.z;
  let border = min(uv, 1.0 - uv);
  acInZone = smoothstep(.01, .10, min(border.x, border.y));
  let zone = textureSample(uAcZone, uAcZoneSampler, uv);
  let wash = textureSample(uAcPaint, uAcPaintSampler, p * .0178).r;
  let patchTone = textureSample(uAcPaint, uAcPaintSampler, p * .071 + vec2f(.31, .77)).r;
  let near = textureSample(uAcPaint, uAcPaintSampler, p * .27);
  let dab = near.g;
#ifdef AC_LITE
  let fine = near.a;
#else
  let fine = textureSample(uAcPaint, uAcPaintSampler, p * .93 + vec2f(.5, .13)).g;
#endif
  let path = (zone.r - .5) * 4.0;
  let ragged = (dab - .5) * .34 + (fine - .5) * .16;

  let q = acPool(p);
  let over = abs(q) - ${wg2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
  let beyond = max(over, vec2f(0.0));
  let rim = length(beyond) + min(max(over.x, over.y), 0.0);
  let down = -sign(q) * beyond / max(length(beyond), .001);
  let lean = down.x * ${wg2(CANAL_FRAME.along.x, CANAL_FRAME.along.z)} + down.y * ${wg2(CANAL_FRAME.across.x, CANAL_FRAME.across.z)};
  let bank = acFall(2.1, 3.1, rim) * step(0.0, rim);
  let keyFlat = vec3f(uniform.uAcKeyDir.x, uniform.uAcKeyDir.y, -uniform.uAcKeyDir.z);
  let slope = dot(normalize(vec3f(lean.x * .62, 1.0, lean.y * .62)), keyFlat) / max(keyFlat.y, .22);
  var lit = mix(1.0, clamp(slope, .42, 1.22), bank * .85);

  var grass = acGrass(p, dab, wash, patchTone);
  grass = mix(grass, grass * vec3f(.70, .80, .78), acFall(.05, .55, rim + ragged) * step(0.0, rim));
  grass = mix(grass, grass * vec3f(1.13, 1.10, .92), acFall(.0, .55, abs(rim - 2.35 + ragged)) * .8);
  grass = mix(grass, grass * vec3f(.80, .88, .86), acFall(.0, .55, abs(path - 1.05 + ragged)) * .55);

  let slab = q * .95;
  let line = abs(fract(slab) - .5);
  let soft = fwidth(slab) * 1.2 + .012;
  let joint = max(smoothstep(.5 - soft.x, .5, line.x), smoothstep(.5 - soft.y, .5, line.y)) * (1.0 - smoothstep(.10, .45, max(soft.x, soft.y)));
  let slabTone = fract(sin(dot(floor(slab), vec2f(12.9898, 78.233))) * 43758.5453);
  var paving = ${wgColor(C.paving)} * (.90 + wash * .16 + (slabTone - .5) * .07 + (dab - .5) * .06);
  paving = mix(paving, paving * vec3f(.72, .74, .80), joint * .62);
  let kerb = acFall(.15, .20, abs(path - .10));
  paving = mix(paving, ${wgColor(C.curb)} * 1.10, kerb);
  paving = mix(paving, paving * .72, acFall(.0, .05, abs(path - .28)) * .8);

  var asphalt = mix(${wgColor(C.asphaltDeep)}, ${wgColor(C.asphalt)}, smoothstep(.10, .90, wash * .6 + patchTone * .4));
  asphalt = asphalt * (.97 + (fine - .5) * .10 + (dab - .5) * .05);
  asphalt = mix(asphalt, asphalt * vec3f(.80, .83, .90), smoothstep(-.42, -.02, path) * .8);

  let overgrown = smoothstep(.74, .82, path + ragged) * (1.0 - smoothstep(1.32, 1.42, path));
  var color = grass;
  if (kind > .5) { color = mix(paving, grass, overgrown); }
  if (kind > 1.5) { color = asphalt; }
  if (kind > 2.5) {
    let blue = mix(${wgColor(C.rim)}, ${wgColor(C.rimWorn)}, smoothstep(.42, .70, patchTone * .5 + dab * .5));
    color = blue * (.90 + fine * .2);
    lit = 1.0;
  }
  if (kind > 3.5) {
    var cell = q * vec2f(1.92, 2.05);
    let row = floor(cell.y);
    cell.x = cell.x + step(1.0, row - 2.0 * floor(row * .5)) * .5;
    let away = pow(abs(fract(cell) - .5) * 2.0, vec2f(2.6));
    let stoneTone = fract(sin(dot(floor(cell), vec2f(41.3, 17.9))) * 43758.5453);
    var body = acFall(.74, .96, length(away) + (dab - .5) * .35);
    body = mix(body, .60, smoothstep(.20, .70, max(fwidth(cell.x), fwidth(cell.y))));
    color = mix(grass * vec3f(.78, .85, .80), mix(vec3f(.330, .320, .280), vec3f(.560, .535, .460), stoneTone) * (.84 + fine * .30), body);
  }
  let isGrass = select(select(0.0, overgrown, kind < 1.5), 1.0, kind < .5);

  var shade = textureSample(uAcShade, uAcShadeSampler, uv + vec2f(dab - .5, fine - .5) * .0030).r;
  shade = smoothstep(.36, .64, shade + (dab - .5) * .18);
  acSun = lit * (1.0 - shade * uniform.uAcLight.x);
  if (isGrass < .5 && kind < 2.5) { acSun = 1.0 - shade * uniform.uAcLight.x; }
  acOpen = 1.0 - zone.g * .42;
  acExtraLight = uniform.uAcLampColor * zone.a * uniform.uAcLight.z;

  color = color * mix(vec3f(1.0), mix(vec3f(.62, .64, .68), vec3f(.80, .84, .82), isGrass), uniform.uAcWeather.x);
  let drift = wash * .45 + dab * .35 + fine * .20;
  let fallen = uniform.uAcWeather.y * 1.05;
  var cover = smoothstep(.86 - fallen, 1.02 - fallen, drift + (isGrass - .5) * .22);
  if (kind > 1.5 && kind < 2.5) { cover = cover * (.50 - .38 * acFall(.16, .42, abs(path + .78 + (dab - .5) * .16))); }
  else if (kind > .5 && kind < 1.5) { cover = cover * mix(.74 - joint * .3, 1.0, overgrown); }
  color = mix(color, mix(${wgColor(C.snowShade)}, ${wgColor(C.snow)}, .55 + dab * .45), cover * step(.01, uniform.uAcWeather.y));
  dAlbedo = mix(uniform.material_diffuse, acNight(color, zone.a * uniform.uAcLight.z), acInZone);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return acSun * smoothstep(-.02, .06, uniform.uAcKeyDir.y) * mix(1.0, smoothstep(-.05, .25, facing), step(normal.y, .9)); }
fn acOtherLight() -> f32 { return 1.0 - acInZone * .72; }
`;

export const GROUND_CHUNKS = Object.freeze({
  glsl: { litUserDeclarationPS: LIT_GLSL, diffusePS: ALBEDO_GLSL, ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL },
  wgsl: { litUserDeclarationPS: LIT_WGSL, diffusePS: ALBEDO_WGSL, ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL }
});
