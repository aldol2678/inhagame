import { ANIME_CANAL_SURFACES as C } from './palette.js';
import { CANAL_FRAME } from './pool-frame.js';
import { HALL_MIRROR as HALL, MIRROR } from './mirror-map.js';
import { SKY_GLSL, SKY_WGSL } from './sky-shader.js';
import { LIFT_GLSL, LIFT_WGSL } from './lift-shader.js';
import { glColor, gl2, glNumber as n, SHADE_GLSL, SHADE_WGSL, wgColor, wg2, wgTexture } from './shader-common.js';

// The canal surface is a window. Behind it the shader walks the eye ray down
// the blue wall, onto the sunken water, up into the mirrored sky and down to a
// shallow painted floor. No height in the world changes and nothing is drawn
// twice. AC_LITE leaves out the finest layers for phones.

export const WATER_VERTEX_GLSL = `
attribute vec3 vertex_position;
uniform mat4 matrix_viewProjection;
varying vec3 vWorld;
${LIFT_GLSL}
void main(void) {
  vWorld = vertex_position;
  vWorld.y += uAcLift.x * (acHeight(vertex_position) - uAcLift.y);
  gl_Position = matrix_viewProjection * vec4(vWorld, 1.0);
}`;

const HALL_NUMBERS = Object.entries({
  ALONG: HALL.along, MIDDLE: HALL.middle, HALF: HALL.half, WINGS: HALL.wings, COLUMN: HALL.column,
  SILL: HALL.sill, FLOOR: HALL.floor, ROOF: HALL.roof, WING_ROOF: HALL.wingRoof
});
const STREAK = .36 / MIRROR.height;                    // steps of a lamp streak, in parts of the strip
const ALONG = gl2(CANAL_FRAME.along.x, CANAL_FRAME.along.z), ACROSS = gl2(CANAL_FRAME.across.x, CANAL_FRAME.across.z);

export const WATER_FRAGMENT_GLSL = `
#include "gammaPS"
varying vec3 vWorld;
uniform vec3 view_position;
uniform vec3 uAcKeyDir;
uniform vec3 uAcKeyColor;
uniform vec3 uAcFillSky;
uniform vec3 uAcLampColor;
uniform vec4 uAcLight;
uniform vec4 uAcWeather;
uniform vec4 uAcWind;
uniform sampler2D uAcMirror;
${SHADE_GLSL}
${SKY_GLSL}
const vec2 HALF = ${gl2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
const float SUNK = .30;     // water lies this far under the kerb
const float DEPTH = .46;    // and is this deep
${HALL_NUMBERS.map(([name, value]) => `const float HALL_${name} = ${n(value)};`).join('\n')}
float acPixel;              // size of one pixel on the surface

vec2 acPool(vec2 d) { return vec2(dot(d, ${gl2(...CANAL_FRAME.rowA)}), dot(d, ${gl2(...CANAL_FRAME.rowB)})); }

// The hit point jumps between wall and water, so the detail level is computed
// here instead of coming from screen derivatives.
vec4 acPaint(vec2 p, float scale) { return texture2DLod(uAcPaint, p * scale, max(0.0, log2(256.0 * scale * acPixel))); }

// A line on the floor, so wide to each side of its middle, no thinner than a pixel.
float acLine(float d, float wide) { return acFall(wide, wide + acPixel * 1.4 + .01, abs(d)) * min(1.0, wide * 2.6 / max(acPixel, 1e-4)); }

float acWallTime(vec2 q, vec2 r) {
  vec2 t = (HALF - q * sign(r)) / (abs(r) + 1e-5);
  return min(t.x, t.y);
}

// Trees, lamps and the main hall mirrored on upright planes around the canal.
vec4 acBeside(vec2 q, vec2 r, float rise) {
  float t = (${n(MIRROR.plane)} - q.y * sign(r.y)) / (abs(r.y) + 1e-4);
  float along = q.x + r.x * t, up = rise * t - SUNK;
  vec2 uv = vec2(along / ${n(MIRROR.halfSpan * 2)} + .5, 1.0 - up / ${n(MIRROR.height)});
  float row = r.y < 0.0 ? 0.0 : .5;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(.01, uv.y) * step(uv.y, .99);
  vec4 mark = texture2DLod(uAcMirror, vec2(uv.x, row + uv.y * .5), 0.0);
  vec3 leaf = mix(${glColor(C.pineDeep)}, ${glColor(C.pineMid)}, smoothstep(.10, .55, mark.r));
  leaf = mix(leaf, mix(vec3(.16, .06, .03), vec3(.55, .25, .07), mark.r), mark.g);
  leaf = mix(leaf, vec3(1.10, 1.08, 1.0), smoothstep(.86, .93, mark.r));
  vec3 color = leaf * (uAcFillSky * .9 + uAcKeyColor * .55);
  float cover = mark.a * inside;
  // The hall closes the far end behind the steps.
  float th = (HALL_ALONG - q.x) / max(r.x, 1e-4), across = q.y + r.y * th, top = rise * th - SUNK;
  float u = across - HALL_MIDDLE, front = step(abs(u), HALL_HALF);
  float hall = step(1e-3, r.x) * step(abs(u), HALL_WINGS) * step(0.0, top) * acFall(-.12, .12, top - mix(HALL_WING_ROOF, HALL_ROOF, front));
  float gap = abs(fract(u / HALL_COLUMN + .5) - .5) * HALL_COLUMN;               // to the nearest column
  float level = abs(fract((top - HALL_SILL) / HALL_FLOOR + .5) - .5) * HALL_FLOOR; // to the middle of a window row
  float body = step(HALL_SILL - .9, top) * step(top, HALL_ROOF - 1.1);
  float tall = front * step(HALL_HALF - 4.1, abs(u));                             // glass bay at each end
  float glass = body * step(mix(.95, .46, front), gap) * max(tall, step(level, .64));
  float face = mix(.92, mix(.70, 1.06, max(step(gap, .34), step(HALL_ROOF - 1.1, top))), front);  // columns stand before the wall
  vec3 stone = mix(vec3(.72, .69, .60) * face, vec3(.13, .33, .36), glass * .88) * (uAcFillSky + uAcKeyColor * .5);
  vec2 room = floor(vec2((44.39 + across) * .43, (top - .9) * .41));      // the same rooms the hall shows
  stone += vec3(1.0, .74, .42) * step(.68, fract(sin(dot(room, vec2(41.37, 289.11))) * 23758.123)) * glass * .6 * uAcLight.z;
  color = mix(stone, color, cover);
  vec3 lamp = vec3(0.0);
  if (uAcLight.z > .02) {                    // lamp globes stretch into streaks on moving water
    float streak = mark.b * 2.2;
    for (int i = 1; i < 4; i++) {
      float reach = float(i) * ${n(STREAK)};
      streak += (texture2DLod(uAcMirror, vec2(uv.x, row + clamp(uv.y - reach, .01, .99) * .5), 0.0).b + texture2DLod(uAcMirror, vec2(uv.x, row + clamp(uv.y + reach, .01, .99) * .5), 0.0).b) * (.62 - float(i) * .16);
    }
    lamp = vec3(1.0, .80, .50) * streak * inside * uAcLight.z;
  }
  float seen = max(cover, hall * step(th, t + 200.0 * (1.0 - cover)));
  float lit = clamp(dot(lamp, vec3(.4)), 0.0, 1.0);
  return vec4(mix(color, lamp, lit), max(seen, lit));
}

void main(void) {
  vec3 ray = normalize(vWorld - view_position);
  vec2 place = vec2(vWorld.x, -vWorld.z);
  vec2 q = acPool(place - ${gl2(CANAL_FRAME.center.x, CANAL_FRAME.center.z)});
  vec2 r = acPool(vec2(ray.x, -ray.z));
  float time = uAcWind.x, away = distance(vWorld, view_position);
  float down = max(-ray.y, .004);
  acPixel = away * uAcSkyLod.z / sqrt(max(down, .03));
  float toWater = SUNK / down, toWall = acWallTime(q, r);
  vec2 s = q + r * min(toWater, toWall);     // canal position of the hit
  vec2 ground = place + vec2(ray.x, -ray.z) * min(toWater, toWall);
  vec3 color;

  if (toWall < toWater) {
    // --- dry wall between kerb and water
    float depth = down * toWall;
    vec2 keyPool = acPool(vec2(uAcKeyDir.x, -uAcKeyDir.z));
    vec4 worn = acPaint(vec2(s.x + s.y, depth * 5.0), .16);
    bool endWall = (HALF.x - abs(s.x)) < (HALF.y - abs(s.y));
    float faceSun = endWall ? -sign(s.x) * keyPool.x : -sign(s.y) * keyPool.y;
    color = mix(${glColor(C.rimWall)}, ${glColor(C.rim)}, smoothstep(.45, .72, worn.r * .6 + worn.g * .4) * .55);
    color *= uAcFillSky * 1.05 + uAcKeyColor * smoothstep(-.02, .25, faceSun) * .8;
    color *= mix(1.0, .74, smoothstep(SUNK * .62, SUNK * .80, depth));      // damp line
  } else {
    // --- water surface
    float shade = acShadeAt(ground, vec2(0.0), 1e6);          // the engine never draws its shadows on the water
    float sunny = 1.0 - smoothstep(.36, .64, shade) * uAcLight.x;
    float swell = acPaint(s + vec2(time * .064, time * .038), .055).r * 6.2832;
    vec2 g = vec2(cos(s.x * 1.9 + s.y * 1.1 + time * .90 + swell), cos(s.y * 2.6 - s.x * .8 + time * .76 + swell * 1.3));
    g += .45 * vec2(cos(s.x * 5.3 - s.y * 3.1 - time * 1.4 + swell * 2.0), cos(s.y * 6.1 + s.x * 2.7 + time * 1.7 + swell * 1.7));
    float calm = .0062 / (1.0 + away * .030) * (1.0 + uAcWeather.x * 2.4);
    if (uAcWeather.z > .01) {                // rain rings
      vec2 cell = floor(s * 1.6), local = fract(s * 1.6) - .5;
      float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
      float age = fract(time * .9 + seed), ring = length(local - (vec2(seed, fract(seed * 57.0)) - .5) * .5) - age * .42;
      g += normalize(local + 1e-4) * cos(ring * 46.0) * acFall(.0, .09, abs(ring)) * (1.0 - age) * 9.0 * uAcWeather.z / (1.0 + away * .06);
    }
    vec3 normal = normalize(vec3(-g.x * calm, 1.0, -g.y * calm));   // canal axes: x along, z across
    vec3 rayPool = normalize(vec3(r.x, ray.y, r.y));
    vec3 bounce = reflect(rayPool, normal);
    bounce.y = max(bounce.y, .012);
    vec2 flatDir = bounce.x * ${ALONG} + bounce.z * ${ACROSS};
    vec3 bounceWorld = normalize(vec3(flatDir.x, bounce.y, -flatDir.y));
    // Water swallows part of the light, red first, so the picture in it is
    // deeper than the world above. A low sun keeps its warmth.
    vec3 sink = mix(vec3(.74, .78, .84), vec3(.50, .70, .86), uAcLight.w);
    // By day white clouds would only make the shallow water near the eye look
    // milky, so there it mirrors the blue between them.
    vec3 blue = mix(mix(uAcHorizon, uAcMid, smoothstep(0.0, .30, bounceWorld.y)), uAcZenith, smoothstep(.12, .72, bounceWorld.y));
    float clouds = mix(1.0, .20 + .80 * smoothstep(9.0, 34.0, away), smoothstep(.15, .40, uAcSun.y) * (1.0 - uAcSkyMix.x));
    vec3 mirror = mix(blue, acSky(bounceWorld), clouds) * sink;
    vec4 beside = acBeside(s, bounce.xz, bounce.y);
    vec3 clear = mix(sink, vec3(.80, .77, .72), .72);
    mirror = mix(mirror, beside.rgb * clear, beside.a * .94);
    // Lowest in the mirror: the blue wall, then the grass bank above it.
    float climb = bounce.y * acWallTime(s, bounce.xz) + g.x * .012, bank = acFall(.55, .80, climb);
    vec3 shore = mix(mix(${glColor(C.grassDeep)}, ${glColor(C.snow)}, uAcWeather.y), ${glColor(C.rimWall)}, acFall(SUNK - .04, SUNK + .04, climb));
    mirror = mix(mirror, shore * (uAcFillSky * .8 + uAcKeyColor * .35) * clear, bank);

    // Dark things mirror more clearly than bright sky, as on any shallow pond.
    float facing = clamp(dot(-rayPool, normal), 0.0, 1.0);
    float fresnel = .05 + .95 * pow(1.0 - facing, 4.0) + .42 * max(beside.a, bank) * (1.0 - facing);

    // --- shallow floor and the wall below the water line
    vec3 bent = refract(rayPool, normal, .752);
    float toFloor = DEPTH / max(-bent.y, .05), toSide = acWallTime(s, bent.xz);
    float under = min(toFloor, toSide);
    vec2 f = s + bent.xz * under;
    float wash = acPaint(f, .048).r;
    vec4 near = acPaint(f, .31);
    float coat = acFall(17.0, 23.0, f.x + wash * 8.0 - 4.0);
    vec3 floorColor = mix(${glColor(C.waterFloor)}, ${glColor(C.waterFloorDeep)}, smoothstep(.30, .66, wash)) * (.80 + near.g * .40);
#ifdef AC_LITE
    float curl = wash - .5;
#else
    float curl = acPaint(f + 3.1, .13).r - .5;
#endif
    float flakes = acPaint(f + vec2(curl, -curl) * 5.2, .066).r + (near.a - .5) * .10;
    // Turquoise paint: loose strokes of an old coat before the hall, a fresh one over all the rest.
    float strokes = acFall(.006, .034, abs(flakes - .50)) * smoothstep(.42, .62, wash + near.g * .10);
    float patches = smoothstep(.70, .80, flakes);
    vec3 paint = ${glColor(C.waterPaint)} * (.80 + near.g * .34) * mix(1.0, .84 + wash * .30, coat);
    floorColor = mix(floorColor, paint, max(clamp(max(strokes * .80, patches), 0.0, 1.0) * .42, coat * .97));
    // Across it lies the low sill between both basins, along it a drain and a hose.
    float seam = max(acLine(f.x - 1.35, .05), acLine(f.y, .028) * step(-20.0, f.x) * step(f.x, 21.0) * .7);
    floorColor *= 1.0 - seam * .50;
    floorColor = mix(floorColor, paint * 1.35, acLine(f.x, .04) * .6);
    floorColor = mix(floorColor, vec3(.26, .29, .19), acLine(f.y + 1.55, .035) * step(f.x, 0.0) * .7);
#ifndef AC_LITE
    float pebble = acPaint(f + 1.7, .92).g;                                   // stones and fallen leaves
    floorColor = mix(floorColor, mix(vec3(.13, .09, .05), vec3(.46, .25, .10), step(.5, fract(wash * 23.0))), smoothstep(.81, .87, pebble) * .60);
#endif
    if (toSide < toFloor) floorColor = ${glColor(C.rimWall)} * .80;
    float web = acPaint(f + vec2(time * .048, -time * .033) + g * .02, .21).b;
#ifndef AC_LITE
    web *= acPaint(f - vec2(time * .035, time * .053), .17).b * 1.7;
#endif
    vec3 body = floorColor * (uAcFillSky * .68 + uAcKeyColor * sunny * (.58 + web * .34));
    body = mix(body, mix(vec3(.050, .250, .270), vec3(.025, .330, .420), coat) * (uAcFillSky + uAcKeyColor * .55 * sunny), clamp(under * .16, 0.0, .34) * (.35 + coat * .45));

    vec3 water = mix(body, mirror, clamp(fresnel, 0.0, 1.0));
    float edge = min(HALF.x - abs(s.x), HALF.y - abs(s.y));
    water = mix(water, water * 1.25 + .05 * uAcFillSky, acFall(.055, .085 + g.x * .012, edge) * .8);   // bright water line
    // Glints: a soft path below the sun and a few slow sparkles.
    vec3 spark = reflect(rayPool, normalize(vec3(-g.x * .16, 1.0, -g.y * .16)));
    vec2 sparkFlat = spark.x * ${ALONG} + spark.z * ${ACROSS};
    float glitter = pow(max(dot(normalize(vec3(sparkFlat.x, spark.y, -sparkFlat.y)), uAcKeyDir), 0.0), 260.0);
    water += uAcKeyColor * (glitter * 1.6 + pow(max(dot(bounceWorld, uAcKeyDir), 0.0), 900.0) * 2.0) * sunny * (1.0 - uAcWeather.w * .8);
#ifndef AC_LITE
    float cellLight = acPaint(s + vec2(time * .026, 0.0), .47).b * acPaint(s - vec2(0.0, time * .024), .41).b;
    water += uAcKeyColor * smoothstep(.58, .74, cellLight) * .26 * sunny * smoothstep(2.0, 9.0, away) * acFall(20.0, 60.0, away);
#endif
    if (uAcWeather.y > .02) {                // ice and snow after a long snowfall
      float cover = smoothstep(.80 - uAcWeather.y * .55, 1.0 - uAcWeather.y * .55, acPaint(s + 5.0, .06).r * .6 + acPaint(s, .31).g * .4);
      water = mix(water, ${glColor(C.snow)} * (uAcFillSky + uAcKeyColor * .8 * sunny), cover * .82);
    }
    color = water;
  }
  color = mix(color, uAcHaze, uAcSkyMix.w * smoothstep(8.0, 90.0, away) * .9);
  gl_FragColor = vec4(gammaCorrectOutput(color), 1.0);
}`;

export const WATER_VERTEX_WGSL = `
attribute vertex_position: vec3f;
uniform matrix_viewProjection: mat4x4f;
varying vWorld: vec3f;
${LIFT_WGSL}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var output: VertexOutput;
  var world = input.vertex_position;
  world.y = world.y + uniform.uAcLift.x * (acHeight(input.vertex_position) - uniform.uAcLift.y);
  output.vWorld = world;
  output.position = uniform.matrix_viewProjection * vec4f(world, 1.0);
  return output;
}`;

const ALONG_W = wg2(CANAL_FRAME.along.x, CANAL_FRAME.along.z), ACROSS_W = wg2(CANAL_FRAME.across.x, CANAL_FRAME.across.z);
const vec3Uniforms = ['view_position', 'uAcKeyDir', 'uAcKeyColor', 'uAcFillSky', 'uAcLampColor'];
const vec4Uniforms = ['uAcLight', 'uAcWeather', 'uAcWind'];

export const WATER_FRAGMENT_WGSL = `
#include "gammaPS"
varying vWorld: vec3f;
${vec3Uniforms.map(name => `uniform ${name}: vec3f;`).join('\n')}
${vec4Uniforms.map(name => `uniform ${name}: vec4f;`).join('\n')}
${wgTexture('uAcMirror')}
${SHADE_WGSL}
${SKY_WGSL}
const HALF: vec2f = ${wg2(CANAL_FRAME.halfLength, CANAL_FRAME.halfWidth)};
const SUNK: f32 = .30;
const DEPTH: f32 = .46;
${HALL_NUMBERS.map(([name, value]) => `const HALL_${name}: f32 = ${n(value)};`).join('\n')}
var<private> acPixel: f32;

fn acPool(d: vec2f) -> vec2f { return vec2f(dot(d, ${wg2(...CANAL_FRAME.rowA)}), dot(d, ${wg2(...CANAL_FRAME.rowB)})); }

fn acPaint(p: vec2f, scale: f32) -> vec4f { return textureSampleLevel(uAcPaint, uAcPaintSampler, p * scale, max(0.0, log2(256.0 * scale * acPixel))); }

fn acMirror(u: f32, v: f32, row: f32) -> vec4f { return textureSampleLevel(uAcMirror, uAcMirrorSampler, vec2f(u, row + v * .5), 0.0); }

fn acLine(d: f32, wide: f32) -> f32 { return acFall(wide, wide + acPixel * 1.4 + .01, abs(d)) * min(1.0, wide * 2.6 / max(acPixel, 1e-4)); }

fn acWallTime(q: vec2f, r: vec2f) -> f32 {
  let t = (HALF - q * sign(r)) / (abs(r) + vec2f(1e-5));
  return min(t.x, t.y);
}

fn acBeside(q: vec2f, r: vec2f, rise: f32) -> vec4f {
  let t = (${n(MIRROR.plane)} - q.y * sign(r.y)) / (abs(r.y) + 1e-4);
  let along = q.x + r.x * t;
  let up = rise * t - SUNK;
  let uv = vec2f(along / ${n(MIRROR.halfSpan * 2)} + .5, 1.0 - up / ${n(MIRROR.height)});
  let row = select(.5, 0.0, r.y < 0.0);
  let inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(.01, uv.y) * step(uv.y, .99);
  let mark = acMirror(uv.x, uv.y, row);
  var leaf = mix(${wgColor(C.pineDeep)}, ${wgColor(C.pineMid)}, smoothstep(.10, .55, mark.r));
  leaf = mix(leaf, mix(vec3f(.16, .06, .03), vec3f(.55, .25, .07), mark.r), mark.g);
  leaf = mix(leaf, vec3f(1.10, 1.08, 1.0), smoothstep(.86, .93, mark.r));
  var color = leaf * (uniform.uAcFillSky * .9 + uniform.uAcKeyColor * .55);
  let cover = mark.a * inside;
  let th = (HALL_ALONG - q.x) / max(r.x, 1e-4);
  let across = q.y + r.y * th;
  let top = rise * th - SUNK;
  let u = across - HALL_MIDDLE;
  let front = step(abs(u), HALL_HALF);
  let hall = step(1e-3, r.x) * step(abs(u), HALL_WINGS) * step(0.0, top) * acFall(-.12, .12, top - mix(HALL_WING_ROOF, HALL_ROOF, front));
  let gap = abs(fract(u / HALL_COLUMN + .5) - .5) * HALL_COLUMN;
  let level = abs(fract((top - HALL_SILL) / HALL_FLOOR + .5) - .5) * HALL_FLOOR;
  let body = step(HALL_SILL - .9, top) * step(top, HALL_ROOF - 1.1);
  let tall = front * step(HALL_HALF - 4.1, abs(u));
  let glass = body * step(mix(.95, .46, front), gap) * max(tall, step(level, .64));
  let face = mix(.92, mix(.70, 1.06, max(step(gap, .34), step(HALL_ROOF - 1.1, top))), front);
  var stone = mix(vec3f(.72, .69, .60) * face, vec3f(.13, .33, .36), glass * .88) * (uniform.uAcFillSky + uniform.uAcKeyColor * .5);
  let room = floor(vec2f((44.39 + across) * .43, (top - .9) * .41));
  stone = stone + vec3f(1.0, .74, .42) * step(.68, fract(sin(dot(room, vec2f(41.37, 289.11))) * 23758.123)) * glass * .6 * uniform.uAcLight.z;
  color = mix(stone, color, cover);
  var lamp = vec3f(0.0);
  if (uniform.uAcLight.z > .02) {
    var streak = mark.b * 2.2;
    for (var i = 1; i < 4; i++) {
      let reach = f32(i) * ${n(STREAK)};
      streak = streak + (acMirror(uv.x, clamp(uv.y - reach, .01, .99), row).b + acMirror(uv.x, clamp(uv.y + reach, .01, .99), row).b) * (.62 - f32(i) * .16);
    }
    lamp = vec3f(1.0, .80, .50) * streak * inside * uniform.uAcLight.z;
  }
  let seen = max(cover, hall * step(th, t + 200.0 * (1.0 - cover)));
  let lit = clamp(dot(lamp, vec3f(.4)), 0.0, 1.0);
  return vec4f(mix(color, lamp, lit), max(seen, lit));
}

@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var output: FragmentOutput;
  let world = input.vWorld;
  let ray = normalize(world - uniform.view_position);
  let place = vec2f(world.x, -world.z);
  let q = acPool(place - ${wg2(CANAL_FRAME.center.x, CANAL_FRAME.center.z)});
  let r = acPool(vec2f(ray.x, -ray.z));
  let time = uniform.uAcWind.x;
  let away = distance(world, uniform.view_position);
  let down = max(-ray.y, .004);
  acPixel = away * uniform.uAcSkyLod.z / sqrt(max(down, .03));
  let toWater = SUNK / down;
  let toWall = acWallTime(q, r);
  let s = q + r * min(toWater, toWall);
  let ground = place + vec2f(ray.x, -ray.z) * min(toWater, toWall);
  var color: vec3f;

  if (toWall < toWater) {
    let depth = down * toWall;
    let keyPool = acPool(vec2f(uniform.uAcKeyDir.x, -uniform.uAcKeyDir.z));
    let worn = acPaint(vec2f(s.x + s.y, depth * 5.0), .16);
    let endWall = (HALF.x - abs(s.x)) < (HALF.y - abs(s.y));
    let faceSun = select(-sign(s.y) * keyPool.y, -sign(s.x) * keyPool.x, endWall);
    color = mix(${wgColor(C.rimWall)}, ${wgColor(C.rim)}, smoothstep(.45, .72, worn.r * .6 + worn.g * .4) * .55);
    color = color * (uniform.uAcFillSky * 1.05 + uniform.uAcKeyColor * smoothstep(-.02, .25, faceSun) * .8);
    color = color * mix(1.0, .74, smoothstep(SUNK * .62, SUNK * .80, depth));
  } else {
    let shade = acShadeAt(ground, vec2f(0.0), 1e6);
    let sunny = 1.0 - smoothstep(.36, .64, shade) * uniform.uAcLight.x;
    let swell = acPaint(s + vec2f(time * .064, time * .038), .055).r * 6.2832;
    var g = vec2f(cos(s.x * 1.9 + s.y * 1.1 + time * .90 + swell), cos(s.y * 2.6 - s.x * .8 + time * .76 + swell * 1.3));
    g = g + .45 * vec2f(cos(s.x * 5.3 - s.y * 3.1 - time * 1.4 + swell * 2.0), cos(s.y * 6.1 + s.x * 2.7 + time * 1.7 + swell * 1.7));
    let calm = .0062 / (1.0 + away * .030) * (1.0 + uniform.uAcWeather.x * 2.4);
    if (uniform.uAcWeather.z > .01) {
      let cell = floor(s * 1.6);
      let local = fract(s * 1.6) - .5;
      let seed = fract(sin(dot(cell, vec2f(127.1, 311.7))) * 43758.5453);
      let age = fract(time * .9 + seed);
      let ring = length(local - (vec2f(seed, fract(seed * 57.0)) - .5) * .5) - age * .42;
      g = g + normalize(local + vec2f(1e-4)) * cos(ring * 46.0) * acFall(.0, .09, abs(ring)) * (1.0 - age) * 9.0 * uniform.uAcWeather.z / (1.0 + away * .06);
    }
    let normal = normalize(vec3f(-g.x * calm, 1.0, -g.y * calm));
    let rayPool = normalize(vec3f(r.x, ray.y, r.y));
    var bounce = reflect(rayPool, normal);
    bounce.y = max(bounce.y, .012);
    let flatDir = bounce.x * ${ALONG_W} + bounce.z * ${ACROSS_W};
    let bounceWorld = normalize(vec3f(flatDir.x, bounce.y, -flatDir.y));
    let sink = mix(vec3f(.74, .78, .84), vec3f(.50, .70, .86), uniform.uAcLight.w);
    let blue = mix(mix(uniform.uAcHorizon, uniform.uAcMid, smoothstep(0.0, .30, bounceWorld.y)), uniform.uAcZenith, smoothstep(.12, .72, bounceWorld.y));
    let clouds = mix(1.0, .20 + .80 * smoothstep(9.0, 34.0, away), smoothstep(.15, .40, uniform.uAcSun.y) * (1.0 - uniform.uAcSkyMix.x));
    var mirror = mix(blue, acSky(bounceWorld), clouds) * sink;
    let beside = acBeside(s, bounce.xz, bounce.y);
    let clear = mix(sink, vec3f(.80, .77, .72), .72);
    mirror = mix(mirror, beside.rgb * clear, beside.a * .94);
    let climb = bounce.y * acWallTime(s, bounce.xz) + g.x * .012;
    let bank = acFall(.55, .80, climb);
    let shore = mix(mix(${wgColor(C.grassDeep)}, ${wgColor(C.snow)}, uniform.uAcWeather.y), ${wgColor(C.rimWall)}, acFall(SUNK - .04, SUNK + .04, climb));
    mirror = mix(mirror, shore * (uniform.uAcFillSky * .8 + uniform.uAcKeyColor * .35) * clear, bank);

    let facing = clamp(dot(-rayPool, normal), 0.0, 1.0);
    let fresnel = .05 + .95 * pow(1.0 - facing, 4.0) + .42 * max(beside.a, bank) * (1.0 - facing);

    let bent = refract(rayPool, normal, .752);
    let toFloor = DEPTH / max(-bent.y, .05);
    let toSide = acWallTime(s, bent.xz);
    let under = min(toFloor, toSide);
    let f = s + bent.xz * under;
    let wash = acPaint(f, .048).r;
    let near = acPaint(f, .31);
    let coat = acFall(17.0, 23.0, f.x + wash * 8.0 - 4.0);
    var floorColor = mix(${wgColor(C.waterFloor)}, ${wgColor(C.waterFloorDeep)}, smoothstep(.30, .66, wash)) * (.80 + near.g * .40);
#ifdef AC_LITE
    let curl = wash - .5;
#else
    let curl = acPaint(f + 3.1, .13).r - .5;
#endif
    let flakes = acPaint(f + vec2f(curl, -curl) * 5.2, .066).r + (near.a - .5) * .10;
    let strokes = acFall(.006, .034, abs(flakes - .50)) * smoothstep(.42, .62, wash + near.g * .10);
    let patches = smoothstep(.70, .80, flakes);
    let paint = ${wgColor(C.waterPaint)} * (.80 + near.g * .34) * mix(1.0, .84 + wash * .30, coat);
    floorColor = mix(floorColor, paint, max(clamp(max(strokes * .80, patches), 0.0, 1.0) * .42, coat * .97));
    let seam = max(acLine(f.x - 1.35, .05), acLine(f.y, .028) * step(-20.0, f.x) * step(f.x, 21.0) * .7);
    floorColor = floorColor * (1.0 - seam * .50);
    floorColor = mix(floorColor, paint * 1.35, acLine(f.x, .04) * .6);
    floorColor = mix(floorColor, vec3f(.26, .29, .19), acLine(f.y + 1.55, .035) * step(f.x, 0.0) * .7);
#ifndef AC_LITE
    let pebble = acPaint(f + 1.7, .92).g;
    floorColor = mix(floorColor, mix(vec3f(.13, .09, .05), vec3f(.46, .25, .10), step(.5, fract(wash * 23.0))), smoothstep(.81, .87, pebble) * .60);
#endif
    if (toSide < toFloor) { floorColor = ${wgColor(C.rimWall)} * .80; }
    var web = acPaint(f + vec2f(time * .048, -time * .033) + g * .02, .21).b;
#ifndef AC_LITE
    web = web * acPaint(f - vec2f(time * .035, time * .053), .17).b * 1.7;
#endif
    var body = floorColor * (uniform.uAcFillSky * .68 + uniform.uAcKeyColor * sunny * (.58 + web * .34));
    body = mix(body, mix(vec3f(.050, .250, .270), vec3f(.025, .330, .420), coat) * (uniform.uAcFillSky + uniform.uAcKeyColor * .55 * sunny), clamp(under * .16, 0.0, .34) * (.35 + coat * .45));

    var water = mix(body, mirror, clamp(fresnel, 0.0, 1.0));
    let edge = min(HALF.x - abs(s.x), HALF.y - abs(s.y));
    water = mix(water, water * 1.25 + .05 * uniform.uAcFillSky, acFall(.055, .085 + g.x * .012, edge) * .8);
    let spark = reflect(rayPool, normalize(vec3f(-g.x * .16, 1.0, -g.y * .16)));
    let sparkFlat = spark.x * ${ALONG_W} + spark.z * ${ACROSS_W};
    let glitter = pow(max(dot(normalize(vec3f(sparkFlat.x, spark.y, -sparkFlat.y)), uniform.uAcKeyDir), 0.0), 260.0);
    water = water + uniform.uAcKeyColor * (glitter * 1.6 + pow(max(dot(bounceWorld, uniform.uAcKeyDir), 0.0), 900.0) * 2.0) * sunny * (1.0 - uniform.uAcWeather.w * .8);
#ifndef AC_LITE
    let cellLight = acPaint(s + vec2f(time * .026, 0.0), .47).b * acPaint(s - vec2f(0.0, time * .024), .41).b;
    water = water + uniform.uAcKeyColor * smoothstep(.58, .74, cellLight) * .26 * sunny * smoothstep(2.0, 9.0, away) * acFall(20.0, 60.0, away);
#endif
    if (uniform.uAcWeather.y > .02) {
      let snow = uniform.uAcWeather.y * .55;
      let cover = smoothstep(.80 - snow, 1.0 - snow, acPaint(s + 5.0, .06).r * .6 + acPaint(s, .31).g * .4);
      water = mix(water, ${wgColor(C.snow)} * (uniform.uAcFillSky + uniform.uAcKeyColor * .8 * sunny), cover * .82);
    }
    color = water;
  }
  color = mix(color, uniform.uAcHaze, uniform.uAcSkyMix.w * smoothstep(8.0, 90.0, away) * .9);
  output.color = vec4f(gammaCorrectOutput(color), 1.0);
  return output;
}`;
