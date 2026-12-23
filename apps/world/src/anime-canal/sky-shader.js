import { glNumber as n, wgTexture } from './shader-common.js';
import { LAND } from './town-plan.js';
import { LAND_GLSL, LAND_WGSL } from './town-shader.js';

// The sky is one function, `acSky(direction)`. The dome draws it and the canal
// asks it again for the mirrored ray, so the water always matches the sky.
// Directions are in render space; campus north (+z) is render -z.

const CLOUD_TOP = '62.0';
const LINE_LOW = '-5.0';
const LINE_SPAN = '16.0';

export const SKY_GLSL = `
uniform vec3 uAcZenith, uAcMid, uAcHorizon, uAcHorizonSun, uAcSunColor;
uniform vec3 uAcCloudLit, uAcCloudMid, uAcCloudLow;
uniform vec3 uAcWallLit, uAcWallShade, uAcLeafLit, uAcLeafDark, uAcHaze, uAcWindow;
uniform vec4 uAcSun;      // direction to the sun, w = visible disc
uniform vec4 uAcMoon;     // direction to the moon, w = visible disc
uniform vec4 uAcSkyMix;   // x = closed cloud, y = stars, z = cloud drift, w = fog
uniform vec4 uAcSkyLod;   // detail level for the skyline and the clouds, z = pixel size one unit away, w = haze seen from high up
uniform sampler2D uAcClouds, uAcSkyline, uAcPaint;

// 1 below low, 0 above high; smoothstep itself is undefined with its edges reversed.
float acFall(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
float acHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }

vec3 acSky(vec3 d) {
  float up = max(d.y, 0.0);
  vec2 flatDir = normalize(d.xz + vec2(1e-5, 0.0));
  vec2 flatSun = normalize(uAcSun.xz + vec2(1e-5, 0.0));
  float side = dot(flatDir, flatSun) * .5 + .5;
  float towardSun = max(dot(d, uAcSun.xyz), 0.0);
  vec3 low = mix(uAcHorizon, uAcHorizonSun, side * side);
  vec3 color = mix(low, uAcMid, smoothstep(0.0, .30, up));
  color = mix(color, uAcZenith, smoothstep(.12, .72, up));
  float open = 1.0 - uAcSkyMix.x;
  color += uAcSunColor * (pow(towardSun, 6.0) * .10 + pow(towardSun, 40.0) * .22 + pow(towardSun, 420.0) * .5) * uAcSun.w * open;

  // Stars and moon sit behind every cloud.
  if (uAcSkyMix.y > .01) {
    vec3 cell = floor(d * 120.0);
    float pick = acHash(cell);
    vec3 inside = fract(d * 120.0) - .5;
    float star = step(.9925, pick) * acFall(.0, .34, length(inside)) * (.35 + .65 * fract(pick * 7919.0));
    color += vec3(.80, .88, 1.0) * star * uAcSkyMix.y * smoothstep(.04, .35, up);
  }
  float toMoon = dot(d, uAcMoon.xyz);
  float moon = smoothstep(.99915, .99930, toMoon);
  color = mix(color, vec3(.93, .96, 1.0) * (.86 + .14 * texture2DLod(uAcPaint, d.xz * 9.0, 0.0).r), moon * uAcMoon.w);
  color += vec3(.42, .55, .95) * (pow(max(toMoon, 0.0), 26.0) * .16 + pow(max(toMoon, 0.0), 320.0) * .34) * uAcMoon.w;

  float elevation = asin(clamp(d.y, -1.0, 1.0)) * 57.29578;
  float turn = atan(-d.z, d.x) * .15915494;

  // Heaped clouds: two baked light directions, one sky fill, one cover.
  vec4 heap = texture2DLod(uAcClouds, vec2(turn + uAcSkyMix.z, clamp(1.0 - elevation / ${CLOUD_TOP}, .002, .998)), uAcSkyLod.y);
  float across = flatDir.x * -flatSun.y + flatDir.y * flatSun.x;
  float litSide = mix(heap.r, heap.g, clamp(.5 + across * .9, 0.0, 1.0));
  float behind = side * side * acFall(.1, .75, uAcSun.y);
  litSide *= 1.0 - behind * .45;
  vec3 cloud = mix(mix(uAcCloudLow, uAcCloudMid, heap.b), uAcCloudLit, litSide);
  float cover = smoothstep(.14, .86, heap.a) * smoothstep(-.2, 1.2, elevation);
  float rim = cover * (1.0 - cover) * 4.0;
  cloud += uAcSunColor * rim * (.10 + .8 * pow(towardSun, 5.0)) * uAcSun.w * open;
  cloud = mix(low, cloud, .55 + .45 * smoothstep(.02, .20, up));
  color = mix(color, cloud, cover);

  // A closed sheet for cloudy, rainy and snowy weather.
  if (uAcSkyMix.x > .01) {
    vec2 sheet = d.xz / (up + .22) * .16;
    float fold = texture2DLod(uAcPaint, sheet + uAcSkyMix.z * 6.0, 0.0).r * .62 + texture2DLod(uAcPaint, sheet * 2.7 - uAcSkyMix.z * 9.0, 0.0).r * .38;
    vec3 grey = mix(uAcCloudLow, uAcCloudLit, smoothstep(.22, .78, fold));
    grey = mix(low, grey, smoothstep(.0, .34, up) * .8);
    color = mix(color, grey, uAcSkyMix.x * (.62 + .38 * smoothstep(.2, .7, fold)));
  }

  // Apartment towers and a tree belt close the horizon.
  if (elevation < 11.0) {
    vec4 line = texture2DLod(uAcSkyline, vec2(turn, clamp((11.0 - elevation) / ${LINE_SPAN}, .003, .997)), uAcSkyLod.x);
    float wall = smoothstep(.47, .53, line.r);
    vec3 far = mix(mix(uAcLeafDark, uAcLeafLit, clamp(line.r * 2.17, 0.0, 1.0)),
      mix(uAcWallShade, uAcWallLit, clamp((line.r - .55) * 2.22, 0.0, 1.0)), wall);
    far = mix(far, uAcHaze, max(line.b * .74, uAcSkyLod.w));
    far += uAcWindow * line.g * wall;
    color = mix(color, far, smoothstep(.25, .75, line.a));
  }
  return mix(color, uAcHaze, uAcSkyMix.w * (1.0 - .45 * smoothstep(.0, .5, up)));
}
`;

const uniforms = (type, names) => names.map(name => `uniform ${name}: ${type};`).join('\n');

export const SKY_WGSL = `
${uniforms('vec3f', ['uAcZenith', 'uAcMid', 'uAcHorizon', 'uAcHorizonSun', 'uAcSunColor', 'uAcCloudLit', 'uAcCloudMid', 'uAcCloudLow',
    'uAcWallLit', 'uAcWallShade', 'uAcLeafLit', 'uAcLeafDark', 'uAcHaze', 'uAcWindow'])}
${uniforms('vec4f', ['uAcSun', 'uAcMoon', 'uAcSkyMix', 'uAcSkyLod'])}
${wgTexture('uAcClouds')}${wgTexture('uAcSkyline')}${wgTexture('uAcPaint')}
fn acFall(low: f32, high: f32, x: f32) -> f32 { return 1.0 - smoothstep(low, high, x); }
fn acHash(point: vec3f) -> f32 {
  var p = fract(point * vec3f(.1031, .1030, .0973));
  p = p + dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

fn acSky(d: vec3f) -> vec3f {
  let up = max(d.y, 0.0);
  let flatDir = normalize(d.xz + vec2f(1e-5, 0.0));
  let flatSun = normalize(uniform.uAcSun.xz + vec2f(1e-5, 0.0));
  let side = dot(flatDir, flatSun) * .5 + .5;
  let towardSun = max(dot(d, uniform.uAcSun.xyz), 0.0);
  let low = mix(uniform.uAcHorizon, uniform.uAcHorizonSun, side * side);
  var color = mix(low, uniform.uAcMid, smoothstep(0.0, .30, up));
  color = mix(color, uniform.uAcZenith, smoothstep(.12, .72, up));
  let open = 1.0 - uniform.uAcSkyMix.x;
  color = color + uniform.uAcSunColor * (pow(towardSun, 6.0) * .10 + pow(towardSun, 40.0) * .22 + pow(towardSun, 420.0) * .5) * uniform.uAcSun.w * open;

  if (uniform.uAcSkyMix.y > .01) {
    let pick = acHash(floor(d * 120.0));
    let inside = fract(d * 120.0) - .5;
    let star = step(.9925, pick) * acFall(.0, .34, length(inside)) * (.35 + .65 * fract(pick * 7919.0));
    color = color + vec3f(.80, .88, 1.0) * star * uniform.uAcSkyMix.y * smoothstep(.04, .35, up);
  }
  let toMoon = dot(d, uniform.uAcMoon.xyz);
  let moon = smoothstep(.99915, .99930, toMoon);
  color = mix(color, vec3f(.93, .96, 1.0) * (.86 + .14 * textureSampleLevel(uAcPaint, uAcPaintSampler, d.xz * 9.0, 0.0).r), moon * uniform.uAcMoon.w);
  color = color + vec3f(.42, .55, .95) * (pow(max(toMoon, 0.0), 26.0) * .16 + pow(max(toMoon, 0.0), 320.0) * .34) * uniform.uAcMoon.w;

  let elevation = asin(clamp(d.y, -1.0, 1.0)) * 57.29578;
  let turn = atan2(-d.z, d.x) * .15915494;

  let heap = textureSampleLevel(uAcClouds, uAcCloudsSampler, vec2f(turn + uniform.uAcSkyMix.z, clamp(1.0 - elevation / ${CLOUD_TOP}, .002, .998)), uniform.uAcSkyLod.y);
  let across = flatDir.x * -flatSun.y + flatDir.y * flatSun.x;
  var litSide = mix(heap.r, heap.g, clamp(.5 + across * .9, 0.0, 1.0));
  let behind = side * side * acFall(.1, .75, uniform.uAcSun.y);
  litSide = litSide * (1.0 - behind * .45);
  var cloud = mix(mix(uniform.uAcCloudLow, uniform.uAcCloudMid, heap.b), uniform.uAcCloudLit, litSide);
  let cover = smoothstep(.14, .86, heap.a) * smoothstep(-.2, 1.2, elevation);
  let rim = cover * (1.0 - cover) * 4.0;
  cloud = cloud + uniform.uAcSunColor * rim * (.10 + .8 * pow(towardSun, 5.0)) * uniform.uAcSun.w * open;
  cloud = mix(low, cloud, .55 + .45 * smoothstep(.02, .20, up));
  color = mix(color, cloud, cover);

  if (uniform.uAcSkyMix.x > .01) {
    let sheet = d.xz / (up + .22) * .16;
    let fold = textureSampleLevel(uAcPaint, uAcPaintSampler, sheet + uniform.uAcSkyMix.z * 6.0, 0.0).r * .62 + textureSampleLevel(uAcPaint, uAcPaintSampler, sheet * 2.7 - uniform.uAcSkyMix.z * 9.0, 0.0).r * .38;
    var grey = mix(uniform.uAcCloudLow, uniform.uAcCloudLit, smoothstep(.22, .78, fold));
    grey = mix(low, grey, smoothstep(.0, .34, up) * .8);
    color = mix(color, grey, uniform.uAcSkyMix.x * (.62 + .38 * smoothstep(.2, .7, fold)));
  }

  if (elevation < 11.0) {
    let line = textureSampleLevel(uAcSkyline, uAcSkylineSampler, vec2f(turn, clamp((11.0 - elevation) / ${LINE_SPAN}, .003, .997)), uniform.uAcSkyLod.x);
    let wall = smoothstep(.47, .53, line.r);
    var far = mix(mix(uniform.uAcLeafDark, uniform.uAcLeafLit, clamp(line.r * 2.17, 0.0, 1.0)),
      mix(uniform.uAcWallShade, uniform.uAcWallLit, clamp((line.r - .55) * 2.22, 0.0, 1.0)), wall);
    far = mix(far, uniform.uAcHaze, max(line.b * .74, uniform.uAcSkyLod.w));
    far = far + uniform.uAcWindow * line.g * wall;
    color = mix(color, far, smoothstep(.25, .75, line.a));
  }
  return mix(color, uniform.uAcHaze, uniform.uAcSkyMix.w * (1.0 - .45 * smoothstep(.0, .5, up)));
}
`;

// The dome: one triangle over the whole picture at the far plane. (A box around the
// camera has corners that pass through the plane of the camera, where they project
// to nowhere.) Each corner asks the projection which way it looks.
export const SKY_VERTEX_GLSL = `
attribute vec3 vertex_position;
uniform mat4 matrix_projection;
uniform mat4 matrix_viewInverse;
varying vec3 vDirection;
void main(void) {
  vec2 ray = (vertex_position.xy + matrix_projection[2].xy) / vec2(matrix_projection[0][0], matrix_projection[1][1]);
  vDirection = (matrix_viewInverse * vec4(ray, -1.0, 0.0)).xyz;
  gl_Position = vec4(vertex_position.xy, .999999, 1.0);
}`;

export const SKY_FRAGMENT_GLSL = `
#include "gammaPS"
varying vec3 vDirection;
uniform float uAcWeight;
uniform vec3 view_position;
uniform vec4 uAcLift;
uniform vec4 uAcLand;        // light on level ground, w = daylight
uniform vec2 uAcFar;         // start and length of the haze
${SKY_GLSL}
${LAND_GLSL}
void main(void) {
  vec3 d = normalize(vDirection);
  vec3 color = acSky(d);
  // Below the horizon the land around the campus goes on.
  if (d.y < -.004) {
    float high = max(view_position.y - uAcLift.x * (${n(LAND.level)} - uAcLift.y), .5), far = high / -d.y;
    vec3 land = acLand(vec2(view_position.x + d.x * far, -(view_position.z + d.z * far)), far * inversesqrt(-d.y) * uAcSkyLod.z);
    land = mix(dot(land, vec3(.30, .59, .11)) * vec3(.62, .84, 1.30), land, .45 + .55 * uAcLand.w) * uAcLand.rgb;
    land = mix(land, uAcHaze, clamp((far * .92 - uAcFar.x) / uAcFar.y, 0.0, .80));
    color = mix(color, land, smoothstep(.004, .030, -d.y));
  }
  gl_FragColor = vec4(gammaCorrectOutput(color), uAcWeight);
}`;

export const SKY_VERTEX_WGSL = `
attribute vertex_position: vec3f;
uniform matrix_projection: mat4x4f;
uniform matrix_viewInverse: mat4x4f;
varying vDirection: vec3f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var output: VertexOutput;
  let ray = (input.vertex_position.xy + uniform.matrix_projection[2].xy) / vec2f(uniform.matrix_projection[0][0], uniform.matrix_projection[1][1]);
  output.vDirection = (uniform.matrix_viewInverse * vec4f(ray, -1.0, 0.0)).xyz;
  output.position = vec4f(input.vertex_position.xy, .999999, 1.0);
  return output;
}`;

export const SKY_FRAGMENT_WGSL = `
#include "gammaPS"
varying vDirection: vec3f;
uniform uAcWeight: f32;
uniform view_position: vec3f;
uniform uAcLift: vec4f;
uniform uAcLand: vec4f;
uniform uAcFar: vec2f;
${SKY_WGSL}
${LAND_WGSL}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var output: FragmentOutput;
  let d = normalize(input.vDirection);
  var color = acSky(d);
  if (d.y < -.004) {
    let high = max(uniform.view_position.y - uniform.uAcLift.x * (${n(LAND.level)} - uniform.uAcLift.y), .5);
    let far = high / -d.y;
    var land = acLand(vec2f(uniform.view_position.x + d.x * far, -(uniform.view_position.z + d.z * far)), far * inverseSqrt(-d.y) * uniform.uAcSkyLod.z);
    land = mix(dot(land, vec3f(.30, .59, .11)) * vec3f(.62, .84, 1.30), land, .45 + .55 * uniform.uAcLand.w) * uniform.uAcLand.rgb;
    land = mix(land, uniform.uAcHaze, clamp((far * .92 - uniform.uAcFar.x) / uniform.uAcFar.y, 0.0, .80));
    color = mix(color, land, smoothstep(.004, .030, -d.y));
  }
  output.color = vec4f(gammaCorrectOutput(color), uniform.uAcWeight);
  return output;
}`;
