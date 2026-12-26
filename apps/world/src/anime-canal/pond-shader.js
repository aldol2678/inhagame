import { ANIME_CANAL_LEAVES as LEAF, ANIME_CANAL_SURFACES as C } from './palette.js';
import { DUCK_HOUSE, DUCK_HOUSES, PAVILION, POND_LEVEL, POND_WALLS } from './pond-frame.js';
import { POND_MIRROR as M } from './pond-mirror.js';
import { SKY_GLSL, SKY_WGSL } from './sky-shader.js';
import { glColor, gl2, glNumber as n, SHADE_GLSL, SHADE_WGSL, wgColor, wg2, wgTexture } from './shader-common.js';

// 인경호: murky green water that mirrors the sky, the trees on its banks, the
// pavilion and the duck houses. Boats, ducks and floats swim on it, so the
// surface is flat and keeps its own height where the bank rises beside it;
// ripples only bend what is mirrored. AC_LITE leaves out the finest layers for
// phones.

export const POND_VERTEX_GLSL = `
attribute vec3 vertex_position;
attribute float aAcShore;
uniform mat4 matrix_viewProjection;
uniform vec4 uAcLift;
varying vec3 vWorld;
varying float vShore;
void main(void) {
  vShore = aAcShore;
  vWorld = vertex_position;
  vWorld.y += uAcLift.x * (${n(POND_LEVEL)} - uAcLift.y);
  gl_Position = matrix_viewProjection * vec4(vWorld, 1.0);
}`;

const slot = (i, v) => `(${n(i)} + ${v}.x) / ${n(M.slots)}, (${n(M.rows - 1)} + ${v}.y) / ${n(M.rows)}`;
const HOUSE = `${n(DUCK_HOUSE.half)}, ${n(DUCK_HOUSE.high)}`, FLOATS = DUCK_HOUSES.map(({ roofed }, i) => ({ name: `uAcFloat${i}`, slot: roofed ? 1 : 2 }));

export const POND_FRAGMENT_GLSL = `
#include "gammaPS"
varying vec3 vWorld;
varying float vShore;       // 0 at the bank, 1 where the open water begins
uniform vec3 view_position;
uniform vec3 uAcKeyDir;
uniform vec3 uAcKeyColor;
uniform vec3 uAcFillSky;
uniform vec4 uAcLight;
uniform vec4 uAcWeather;
uniform vec4 uAcWind;
${FLOATS.map(({ name }) => `uniform vec4 ${name};`).join('\n')}
uniform sampler2D uAcPondMirror;
${SHADE_GLSL}
${SKY_GLSL}
float acPixel;              // size of one pixel on the surface

vec4 acPaint(vec2 p, float scale) { return texture2DLod(uAcPaint, p * scale, max(0.0, log2(256.0 * scale * acPixel))); }
float acPick(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }

// The four walls behind the banks.
vec4 acBanks(vec2 s, vec2 r, float rise) {
  float t = 1e4, along = 0.0, row = 0.0, toward, reach;
${POND_WALLS.map(({ along, away, reach, from, start, row }) => `  toward = dot(r, ${gl2(away.x, away.z)});
  reach = (${n(reach)} - dot(s, ${gl2(away.x, away.z)})) / max(toward, 1e-4);
  if (toward > 1e-4 && reach < t) { t = reach; along = dot(s + r * reach, ${gl2(along.x, along.z)}) + ${n(start - from)}; row = ${n(row)}; }`).join('\n')}
  float down = 1.0 - rise * t / ${n(M.height)};
  return texture2DLod(uAcPondMirror, vec2(along / ${n(M.span)}, (row + clamp(down, .01, .99)) / ${n(M.rows)}), 0.0) * step(.01, down);
}

// One thing that stands in the water: how far the mirrored ray passes beside it, and how high.
vec3 acBesides(vec2 s, vec2 r, float rise, vec2 place, vec2 size) {
  vec2 to = place - s;
  float flatLength = max(length(r), 1e-4), t = dot(to, r) / (flatLength * flatLength);
  vec2 uv = vec2((to.x * r.y - to.y * r.x) / flatLength / size.x * .5 + .5, 1.0 - rise * t / size.y);
  return vec3(clamp(uv, .01, .99), step(0.0, t) * step(abs(uv.x - .5), .49) * step(.01, uv.y));
}

void main(void) {
  vec3 ray = normalize(vWorld - view_position);
  vec2 p = vec2(vWorld.x, -vWorld.z);
  float time = uAcWind.x, away = distance(vWorld, view_position);
  acPixel = away * uAcSkyLod.z / sqrt(max(-ray.y, .03));

  float shade = acShadeAt(p, vec2(0.0), 1e6);               // the engine never draws its shadows on the water
  float sunny = 1.0 - smoothstep(.36, .64, shade) * uAcLight.x;
  float swell = acPaint(p + vec2(time * .050, time * .031), .045).r * 6.2832;
  float breeze = smoothstep(.52, .60, acPaint(p * vec2(.62, 1.0) + vec2(time * .16, time * .07), .021).r);
  vec2 g = vec2(cos(p.x * 1.7 + p.y * .9 + time * .80 + swell), cos(p.y * 2.3 - p.x * .7 + time * .66 + swell * 1.3));
  g += (.35 + breeze * .7) * vec2(cos(p.x * 5.1 - p.y * 2.7 - time * 1.3 + swell * 2.0), cos(p.y * 5.7 + p.x * 2.3 + time * 1.5 + swell * 1.7));
  float calm = .0070 / (1.0 + away * .022) * (1.0 + uAcWeather.x * 2.4 + breeze * .8);
  if (uAcWeather.z > .01) {                // rain rings
    vec2 cell = floor(p * 1.6), inside = fract(p * 1.6) - .5;
    float seed = acPick(cell), age = fract(time * .9 + seed);
    float ring = length(inside - (vec2(seed, fract(seed * 57.0)) - .5) * .5) - age * .42;
    g += normalize(inside + 1e-4) * cos(ring * 46.0) * acFall(.0, .09, abs(ring)) * (1.0 - age) * 9.0 * uAcWeather.z / (1.0 + away * .06);
  }
  vec3 normal = normalize(vec3(-g.x * calm, 1.0, g.y * calm));
  vec3 bounce = reflect(ray, normal);
  bounce.y = max(bounce.y, .012);
  vec2 way = vec2(bounce.x, -bounce.z);

  // --- the picture in the water: sky, banks, pavilion, duck houses
  float high = smoothstep(.15, .40, uAcSun.y);               // full day; low sun and night keep the colours of their sky
  vec3 sink = mix(vec3(.74, .70, .78), mix(vec3(.70, .72, .38), vec3(.56, .63, .48), uAcSkyMix.x), high);   // greyer below a grey sky
  vec3 blue = mix(mix(uAcHorizon, uAcMid, smoothstep(0.0, .30, bounce.y)), uAcZenith, smoothstep(.12, .72, bounce.y));
  float clouds = mix(1.0, .35 + .65 * smoothstep(9.0, 34.0, away), high * (1.0 - uAcSkyMix.x));
  vec3 mirror = mix(blue, acSky(bounce), clouds) * sink;
  vec4 seen = acBanks(p, way, bounce.y);
  vec3 at = acBesides(p, way, bounce.y, ${gl2(PAVILION.x, PAVILION.z)}, ${gl2(PAVILION.half, PAVILION.high)});
  seen = mix(seen, texture2DLod(uAcPondMirror, vec2(${slot(0, 'at')}), 0.0), step(.5, at.z) * step(.5, texture2DLod(uAcPondMirror, vec2(${slot(0, 'at')}), 0.0).a));
#ifndef AC_LITE
${FLOATS.map(({ name, slot: s }) => `  at = acBesides(p, way, bounce.y, ${name}.xy, vec2(${HOUSE}));
  seen = mix(seen, texture2DLod(uAcPondMirror, vec2(${slot(s, 'at')}), 0.0), step(.5, at.z) * step(.5, texture2DLod(uAcPondMirror, vec2(${slot(s, 'at')}), 0.0).a));`).join('\n')}
#endif
  float globe = smoothstep(.955, .99, min(min(seen.r, seen.g), seen.b)) * seen.a;
  if (uAcLight.z > .02) {                  // lamp globes stretch into streaks on moving water
    for (int i = 1; i < 4; i++) {
      float nudge = float(i) * .030;
      vec4 above = acBanks(p, way, bounce.y + nudge), below = acBanks(p, way, max(bounce.y - nudge, .012));
      globe += (smoothstep(.955, .99, min(min(above.r, above.g), above.b)) + smoothstep(.955, .99, min(min(below.r, below.g), below.b))) * (.62 - float(i) * .16);
    }
  }
  vec3 banks = seen.rgb * seen.rgb * (uAcFillSky * .80 + uAcKeyColor * .62) * mix(vec3(.80, .84, .86), vec3(.72, .84, .80), uAcLight.w);
  mirror = mix(mirror, banks, seen.a * .96);

  // --- the water itself: green and cloudy, lighter along the banks
  float wash = acPaint(p, .038).r;
  vec3 body = mix(${glColor(C.pondDeep)}, ${glColor(C.pondLight)}, clamp(smoothstep(.34, .66, wash) * .55 + acFall(.0, 1.0, vShore) * .5, 0.0, 1.0));
  body *= uAcFillSky * .80 + uAcKeyColor * sunny * .60;
  float facing = clamp(dot(-ray, normal), 0.0, 1.0);
  float fresnel = (.14 + .80 * pow(1.0 - facing, 3.0)) * mix(1.0, .74, high * (1.0 - seen.a)) + .16 * seen.a * (1.0 - facing);   // the cloudy green keeps the upper hand over a day's blue
  vec3 water = mix(body, mirror, clamp(fresnel, 0.0, 1.0));
  water = mix(water, uAcMid * sink * 1.06, breeze * .16 * uAcLight.w * (1.0 - seen.a) * smoothstep(4.0, 16.0, away));
  water *= mix(.66, 1.0, smoothstep(.0, .22, vShore + g.x * .012));                           // shade below the stones
  water = mix(water, water * 1.30 + .06 * uAcFillSky, acFall(.012, .028, abs(vShore - .25 - g.y * .018)) * .75);

  // --- leaves that gather under the trees
#ifndef AC_LITE
  vec2 cell = floor(p * 3.1), inside = fract(p * 3.1) - .5;
  float pick = acPick(cell), turn = pick * 41.0, other = fract(pick * 57.31);
  vec2 leaf = inside - (vec2(other, fract(other * 31.7)) - .5) * .5;
  leaf = vec2(leaf.x * cos(turn) - leaf.y * sin(turn), leaf.x * sin(turn) + leaf.y * cos(turn));
  float lying = step(1.0 - .02 - .42 * smoothstep(.3, .7, shade) * acFall(.35, 1.1, vShore) - .10 * acFall(.0, .6, vShore), fract(pick * 91.7)) * acFall(.13, .17, length(leaf * vec2(1.0, 1.9))) * acFall(14.0, 34.0, away);
  vec3 fallen = mix(${glColor(LEAF.gold)}, mix(${glColor(LEAF.rust)}, ${glColor(LEAF.amber)}, step(.5, fract(other * 7.0))), step(.42, other));
  water = mix(water, fallen * (uAcFillSky * .8 + uAcKeyColor * sunny * .8), lying * (1.0 - uAcWeather.y));
#endif

  // --- a soft path below the sun and a few slow sparkles
  vec3 spark = reflect(ray, normalize(vec3(-g.x * .16, 1.0, g.y * .16)));
  water += uAcKeyColor * pow(max(dot(spark, uAcKeyDir), 0.0), 260.0) * mix(.45, 1.6, uAcLight.w) * sunny * (1.0 - uAcWeather.w * .8);
#ifndef AC_LITE
  float cellLight = acPaint(p + vec2(time * .026, 0.0), .43).b * acPaint(p - vec2(0.0, time * .024), .37).b;
  water += uAcKeyColor * smoothstep(.66, .78, cellLight) * .34 * sunny * (.35 + breeze) * smoothstep(3.0, 10.0, away) * acFall(24.0, 70.0, away);
#endif
  water = mix(water, vec3(1.0, .80, .50), clamp(globe * uAcLight.z * .8, 0.0, 1.0));
  if (uAcWeather.y > .02) {                // ice and snow after a long snowfall, from the banks inwards
    float cover = smoothstep(.80 - uAcWeather.y * .55, 1.0 - uAcWeather.y * .55, acPaint(p + 5.0, .06).r * .5 + acPaint(p, .31).g * .3 + acFall(.0, 1.0, vShore) * .24);
    water = mix(water, ${glColor(C.snow)} * (uAcFillSky + uAcKeyColor * .8 * sunny), cover * .82);
  }
  water = mix(water, uAcHaze, uAcSkyMix.w * smoothstep(8.0, 90.0, away) * .9);
  gl_FragColor = vec4(gammaCorrectOutput(water), 1.0);
}`;

export const POND_VERTEX_WGSL = `
attribute vertex_position: vec3f;
attribute aAcShore: f32;
uniform matrix_viewProjection: mat4x4f;
uniform uAcLift: vec4f;
varying vWorld: vec3f;
varying vShore: f32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var output: VertexOutput;
  var world = input.vertex_position;
  world.y = world.y + uniform.uAcLift.x * (${n(POND_LEVEL)} - uniform.uAcLift.y);
  output.vShore = input.aAcShore;
  output.vWorld = world;
  output.position = uniform.matrix_viewProjection * vec4f(world, 1.0);
  return output;
}`;

const uniforms = (type, names) => names.map(name => `uniform ${name}: ${type};`).join('\n');

export const POND_FRAGMENT_WGSL = `
#include "gammaPS"
varying vWorld: vec3f;
varying vShore: f32;
${uniforms('vec3f', ['view_position', 'uAcKeyDir', 'uAcKeyColor', 'uAcFillSky'])}
${uniforms('vec4f', ['uAcLight', 'uAcWeather', 'uAcWind', ...FLOATS.map(({ name }) => name)])}
${wgTexture('uAcPondMirror')}
${SHADE_WGSL}
${SKY_WGSL}
var<private> acPixel: f32;

fn acPaint(p: vec2f, scale: f32) -> vec4f { return textureSampleLevel(uAcPaint, uAcPaintSampler, p * scale, max(0.0, log2(256.0 * scale * acPixel))); }
fn acPick(cell: vec2f) -> f32 { return fract(sin(dot(cell, vec2f(127.1, 311.7))) * 43758.5453); }
fn acMirror(u: f32, v: f32) -> vec4f { return textureSampleLevel(uAcPondMirror, uAcPondMirrorSampler, vec2f(u, v), 0.0); }

fn acBanks(s: vec2f, r: vec2f, rise: f32) -> vec4f {
  var t = 1e4;
  var along = 0.0;
  var row = 0.0;
  var toward: f32;
  var reach: f32;
${POND_WALLS.map(({ along, away, reach, from, start, row }) => `  toward = dot(r, ${wg2(away.x, away.z)});
  reach = (${n(reach)} - dot(s, ${wg2(away.x, away.z)})) / max(toward, 1e-4);
  if (toward > 1e-4 && reach < t) { t = reach; along = dot(s + r * reach, ${wg2(along.x, along.z)}) + (${n(start - from)}); row = ${n(row)}; }`).join('\n')}
  let down = 1.0 - rise * t / ${n(M.height)};
  return acMirror(along / ${n(M.span)}, (row + clamp(down, .01, .99)) / ${n(M.rows)}) * step(.01, down);
}

fn acBesides(s: vec2f, r: vec2f, rise: f32, place: vec2f, size: vec2f) -> vec3f {
  let to = place - s;
  let flatLength = max(length(r), 1e-4);
  let t = dot(to, r) / (flatLength * flatLength);
  let uv = vec2f((to.x * r.y - to.y * r.x) / flatLength / size.x * .5 + .5, 1.0 - rise * t / size.y);
  return vec3f(clamp(uv, vec2f(.01), vec2f(.99)), step(0.0, t) * step(abs(uv.x - .5), .49) * step(.01, uv.y));
}

@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var output: FragmentOutput;
  let world = input.vWorld;
  let shore = input.vShore;
  let ray = normalize(world - uniform.view_position);
  let p = vec2f(world.x, -world.z);
  let time = uniform.uAcWind.x;
  let away = distance(world, uniform.view_position);
  acPixel = away * uniform.uAcSkyLod.z / sqrt(max(-ray.y, .03));

  let shade = acShadeAt(p, vec2f(0.0), 1e6);
  let sunny = 1.0 - smoothstep(.36, .64, shade) * uniform.uAcLight.x;
  let swell = acPaint(p + vec2f(time * .050, time * .031), .045).r * 6.2832;
  let breeze = smoothstep(.52, .60, acPaint(p * vec2f(.62, 1.0) + vec2f(time * .16, time * .07), .021).r);
  var g = vec2f(cos(p.x * 1.7 + p.y * .9 + time * .80 + swell), cos(p.y * 2.3 - p.x * .7 + time * .66 + swell * 1.3));
  g = g + (.35 + breeze * .7) * vec2f(cos(p.x * 5.1 - p.y * 2.7 - time * 1.3 + swell * 2.0), cos(p.y * 5.7 + p.x * 2.3 + time * 1.5 + swell * 1.7));
  let calm = .0070 / (1.0 + away * .022) * (1.0 + uniform.uAcWeather.x * 2.4 + breeze * .8);
  if (uniform.uAcWeather.z > .01) {
    let drop = floor(p * 1.6);
    let near = fract(p * 1.6) - .5;
    let seed = acPick(drop);
    let age = fract(time * .9 + seed);
    let ring = length(near - (vec2f(seed, fract(seed * 57.0)) - .5) * .5) - age * .42;
    g = g + normalize(near + vec2f(1e-4)) * cos(ring * 46.0) * acFall(.0, .09, abs(ring)) * (1.0 - age) * 9.0 * uniform.uAcWeather.z / (1.0 + away * .06);
  }
  let normal = normalize(vec3f(-g.x * calm, 1.0, g.y * calm));
  var bounce = reflect(ray, normal);
  bounce.y = max(bounce.y, .012);
  let way = vec2f(bounce.x, -bounce.z);

  let high = smoothstep(.15, .40, uniform.uAcSun.y);
  let sink = mix(vec3f(.74, .70, .78), mix(vec3f(.70, .72, .38), vec3f(.56, .63, .48), uniform.uAcSkyMix.x), high);
  let blue = mix(mix(uniform.uAcHorizon, uniform.uAcMid, smoothstep(0.0, .30, bounce.y)), uniform.uAcZenith, smoothstep(.12, .72, bounce.y));
  let clouds = mix(1.0, .35 + .65 * smoothstep(9.0, 34.0, away), high * (1.0 - uniform.uAcSkyMix.x));
  var mirror = mix(blue, acSky(bounce), clouds) * sink;
  var seen = acBanks(p, way, bounce.y);
  var at = acBesides(p, way, bounce.y, ${wg2(PAVILION.x, PAVILION.z)}, ${wg2(PAVILION.half, PAVILION.high)});
  var picture = acMirror(${slot(0, 'at')});
  seen = mix(seen, picture, step(.5, at.z) * step(.5, picture.a));
#ifndef AC_LITE
${FLOATS.map(({ name, slot: s }) => `  at = acBesides(p, way, bounce.y, uniform.${name}.xy, vec2f(${HOUSE}));
  picture = acMirror(${slot(s, 'at')});
  seen = mix(seen, picture, step(.5, at.z) * step(.5, picture.a));`).join('\n')}
#endif
  var globe = smoothstep(.955, .99, min(min(seen.r, seen.g), seen.b)) * seen.a;
  if (uniform.uAcLight.z > .02) {
    for (var i = 1; i < 4; i++) {
      let nudge = f32(i) * .030;
      let above = acBanks(p, way, bounce.y + nudge);
      let below = acBanks(p, way, max(bounce.y - nudge, .012));
      globe = globe + (smoothstep(.955, .99, min(min(above.r, above.g), above.b)) + smoothstep(.955, .99, min(min(below.r, below.g), below.b))) * (.62 - f32(i) * .16);
    }
  }
  let banks = seen.rgb * seen.rgb * (uniform.uAcFillSky * .80 + uniform.uAcKeyColor * .62) * mix(vec3f(.80, .84, .86), vec3f(.72, .84, .80), uniform.uAcLight.w);
  mirror = mix(mirror, banks, seen.a * .96);

  let wash = acPaint(p, .038).r;
  var body = mix(${wgColor(C.pondDeep)}, ${wgColor(C.pondLight)}, clamp(smoothstep(.34, .66, wash) * .55 + acFall(.0, 1.0, shore) * .5, 0.0, 1.0));
  body = body * (uniform.uAcFillSky * .80 + uniform.uAcKeyColor * sunny * .60);
  let facing = clamp(dot(-ray, normal), 0.0, 1.0);
  let fresnel = (.14 + .80 * pow(1.0 - facing, 3.0)) * mix(1.0, .74, high * (1.0 - seen.a)) + .16 * seen.a * (1.0 - facing);
  var water = mix(body, mirror, clamp(fresnel, 0.0, 1.0));
  water = mix(water, uniform.uAcMid * sink * 1.06, breeze * .16 * uniform.uAcLight.w * (1.0 - seen.a) * smoothstep(4.0, 16.0, away));
  water = water * mix(.66, 1.0, smoothstep(.0, .22, shore + g.x * .012));
  water = mix(water, water * 1.30 + .06 * uniform.uAcFillSky, acFall(.012, .028, abs(shore - .25 - g.y * .018)) * .75);

#ifndef AC_LITE
  let cell = floor(p * 3.1);
  let inside = fract(p * 3.1) - .5;
  let pick = acPick(cell);
  let turn = pick * 41.0;
  let other = fract(pick * 57.31);
  var leaf = inside - (vec2f(other, fract(other * 31.7)) - .5) * .5;
  leaf = vec2f(leaf.x * cos(turn) - leaf.y * sin(turn), leaf.x * sin(turn) + leaf.y * cos(turn));
  let lying = step(1.0 - .02 - .42 * smoothstep(.3, .7, shade) * acFall(.35, 1.1, shore) - .10 * acFall(.0, .6, shore), fract(pick * 91.7)) * acFall(.13, .17, length(leaf * vec2f(1.0, 1.9))) * acFall(14.0, 34.0, away);
  let fallen = mix(${wgColor(LEAF.gold)}, mix(${wgColor(LEAF.rust)}, ${wgColor(LEAF.amber)}, step(.5, fract(other * 7.0))), step(.42, other));
  water = mix(water, fallen * (uniform.uAcFillSky * .8 + uniform.uAcKeyColor * sunny * .8), lying * (1.0 - uniform.uAcWeather.y));
#endif

  let spark = reflect(ray, normalize(vec3f(-g.x * .16, 1.0, g.y * .16)));
  water = water + uniform.uAcKeyColor * pow(max(dot(spark, uniform.uAcKeyDir), 0.0), 260.0) * mix(.45, 1.6, uniform.uAcLight.w) * sunny * (1.0 - uniform.uAcWeather.w * .8);
#ifndef AC_LITE
  let cellLight = acPaint(p + vec2f(time * .026, 0.0), .43).b * acPaint(p - vec2f(0.0, time * .024), .37).b;
  water = water + uniform.uAcKeyColor * smoothstep(.66, .78, cellLight) * .34 * sunny * (.35 + breeze) * smoothstep(3.0, 10.0, away) * acFall(24.0, 70.0, away);
#endif
  water = mix(water, vec3f(1.0, .80, .50), clamp(globe * uniform.uAcLight.z * .8, 0.0, 1.0));
  if (uniform.uAcWeather.y > .02) {
    let snow = uniform.uAcWeather.y * .55;
    let cover = smoothstep(.80 - snow, 1.0 - snow, acPaint(p + 5.0, .06).r * .5 + acPaint(p, .31).g * .3 + acFall(.0, 1.0, shore) * .24);
    water = mix(water, ${wgColor(C.snow)} * (uniform.uAcFillSky + uniform.uAcKeyColor * .8 * sunny), cover * .82);
  }
  water = mix(water, uniform.uAcHaze, uniform.uAcSkyMix.w * smoothstep(8.0, 90.0, away) * .9);
  output.color = vec4f(gammaCorrectOutput(water), 1.0);
  return output;
}`;
