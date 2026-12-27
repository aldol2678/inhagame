import { wgslOf } from './shader-common.js';

// The sky is one function, `acSky(direction)`. The dome draws it and the canal
// asks it again for the mirrored ray, so the water always matches the sky.
// Directions are in render space; campus north (+z) is render -z.

const CLOUD_TOP = '62.0';
const LINE_SPAN = '16.0';

/** In the water a small picture of towers and trees closes the horizon. */
const SKYLINE = `
  if (elevation < 11.0) {
    vec4 line = texture2DLod(uAcSkyline, vec2(turn, clamp((11.0 - elevation) / ${LINE_SPAN}, .003, .997)), uAcSkyLod.x);
    float wall = smoothstep(.47, .53, line.r);
    vec3 far = mix(mix(uAcLeafDark, uAcLeafLit, clamp(line.r * 2.17, 0.0, 1.0)),
      mix(uAcWallShade, uAcWallLit, clamp((line.r - .55) * 2.22, 0.0, 1.0)), wall);
    far = mix(far, haze, max(line.b * .74, uAcSkyLod.w));
    far += uAcWindow * line.g * wall;
    color = mix(color, far, smoothstep(.25, .75, line.a));
  }
`;
/** Over the far town (far-town.js) two rows of hills close it, the farther one paler. They sink as one rises. Farther down the sky shows only through hairlines between two pieces of ground, so it has the colour of ground there. */
const HILLS = `
  if (elevation < 3.0) {
    vec2 ridge = texture2DLod(uAcHills, vec2(turn + .0014, .5), 0.0).rg * 1.992 - .3 - view_position.y * vec2(.0115, .0048) - elevation;
    float soft = uAcSkyLod.z * 40.0;
    color = mix(color, mix(uAcLeafDark, haze, .80), smoothstep(-soft, soft, ridge.y));
    color = mix(color, mix(uAcLeafDark, haze, .64), smoothstep(-soft, soft, ridge.x));
    color = mix(color, mix(uAcLeafDark, uAcWallLit, .4), acFall(-9.0, -5.0, elevation));
  }
`;

const uniforms = (type, names) => names.split(' ').map(name => `uniform ${type} ${name};\n`).join('');
/** `haze` is the colour of thick air as the picture shows it; on the ground it goes through the tones of the camera. */
const sky = (horizon, haze = 'uAcHaze') => `
${uniforms('vec3', 'uAcZenith uAcMid uAcHorizon uAcHorizonSun uAcSunColor uAcCloudLit uAcCloudMid uAcCloudLow uAcWallLit uAcWallShade uAcLeafLit uAcLeafDark uAcHaze uAcWindow')}
uniform vec4 uAcSun;      // direction to the sun, w = visible disc
uniform vec4 uAcMoon;     // direction to the moon, w = visible disc
uniform vec4 uAcSkyMix;   // x = closed cloud, y = stars, z = cloud drift, w = fog
uniform vec4 uAcSkyLod;   // detail level for the skyline and the clouds, z = pixel size one unit away, w = haze seen from high up
${uniforms('sampler2D', 'uAcClouds uAcSkyline uAcPaint')}
// 1 below low, 0 above high; smoothstep itself is undefined with its edges reversed.
float acFall(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
float acHash(vec3 cell) {
  vec3 p = fract(cell * vec3(.1031, .1030, .0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 acSky(vec3 d) {
  vec3 haze = ${haze};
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
    float pick = acHash(floor(d * 120.0));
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
${horizon}
  // What fog has swallowed on the ground leaves no outline before the sky.
  float veil = uAcSkyMix.w * (1.0 - .45 * smoothstep(.0, .5, up));
  return mix(color, haze, mix(veil, 1.0, smoothstep(.0, .35, uAcSkyMix.w) * acFall(.02, .22, up)));
}
`;
export const SKY_GLSL = sky(SKYLINE), SKY_WGSL = wgslOf(SKY_GLSL);
const DOME = `
uniform vec3 view_position;
uniform sampler2D uAcHills;  // how high the two rows of hills rise all around
${sky(HILLS, 'toneMap(uAcHaze)')}`;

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
#include "tonemappingPS"
varying vec3 vDirection;
uniform float uAcWeight;
${DOME}
void main(void) { gl_FragColor = vec4(gammaCorrectOutput(acSky(normalize(vDirection))), uAcWeight); }`;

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
#include "tonemappingPS"
varying vDirection: vec3f;
uniform uAcWeight: f32;
${wgslOf(DOME)}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var output: FragmentOutput;
  output.color = vec4f(gammaCorrectOutput(acSky(normalize(input.vDirection))), uniform.uAcWeight);
  return output;
}`;
