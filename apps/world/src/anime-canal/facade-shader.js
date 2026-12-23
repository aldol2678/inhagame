import { LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, wgTexture } from './shader-common.js';

// Walls keep their own colour; glass answers with the sky and, after dark, with
// lit rooms.

const DECLARATION_GLSL = `${LIT_GLSL}
uniform vec3 uAcZenith;
uniform vec3 uAcMid;
uniform vec3 uAcHorizon;
uniform vec3 uAcCloudLit;
uniform vec3 uAcCloudMid;
uniform vec3 uAcHaze;
uniform vec4 uAcSkyMix;
uniform sampler2D uAcClouds;
uniform vec3 view_position;
uniform float uAcGlass;
`;

const ALBEDO_GLSL = `
uniform vec3 material_diffuse;
void getAlbedo() {
  acInZone = 1.0;
  vec3 normal = normalize(vNormalW);
  vec2 side = normalize(vec2(normal.z, -normal.x) + vec2(1e-5, 0.0));
  float run = dot(vPositionW.xz, side), high = vPositionW.y;
  float brush = texture2D(uAcPaint, vec2(run, high) * .16).r;
#ifdef AC_LITE
  float wash = brush;
#else
  float wash = texture2D(uAcPaint, vec2(run, high * 1.3) * .045).r;
#endif
  vec3 color = material_diffuse;
  float foot = smoothstep(0.0, 2.4, high);
  if (uAcGlass > .5) {
    // Each pane leans a little differently, so the reflected sky breaks up.
    vec2 pane = floor(vec2(run * .62, high * .74));
    float tilt = fract(sin(dot(pane, vec2(12.9898, 78.233))) * 43758.5453) - .5;
    vec3 ray = normalize(vPositionW - view_position);
    vec3 bounce = normalize(reflect(ray, normal) + vec3(tilt * .10, abs(tilt) * .12 + .03, -tilt * .08));
    float up = clamp(bounce.y, 0.0, 1.0);
    vec3 sky = mix(mix(uAcHorizon, uAcMid, smoothstep(0.0, .30, up)), uAcZenith, smoothstep(.16, .85, up));
    vec4 heap = texture2DLod(uAcClouds, vec2(atan(-bounce.z, bounce.x) * .15915494 + uAcSkyMix.z, clamp(1.0 - asin(up) * .92415, .01, .99)), 2.0);
    sky = mix(sky, mix(uAcCloudMid, uAcCloudLit, heap.r), smoothstep(.15, .85, heap.a) * (1.0 - uAcSkyMix.x));
    float glance = .30 + .55 * pow(1.0 - clamp(dot(-ray, normal), 0.0, 1.0), 3.0) + tilt * .16;
    color = mix(color, color * .72, smoothstep(.3, .7, brush) * .4);
    acExtraLight = vec3(0.0);
    dEmissionGlass = sky * clamp(glance, .12, .86) * mix(vec3(1.0), color * 2.6, .45);
    // After dark some rooms are lit, brighter towards the ceiling.
    vec2 room = vec2(run * .43, (high - .9) * .41);
    float pick = fract(sin(dot(floor(room), vec2(41.37, 289.11))) * 23758.123);
    vec3 warm = mix(vec3(1.0, .62, .26), vec3(1.0, .82, .55), fract(pick * 17.0));
    dEmissionGlass += warm * step(.68, pick) * (.42 + .50 * fract(room.y)) * uAcLight.z;
    color *= .78;
  } else {
    color *= .93 + (wash - .5) * .12 + (brush - .5) * .05;
    color = mix(color * vec3(.86, .90, .92), color, foot);
    dEmissionGlass = vec3(0.0);
  }
  acOpen = mix(.72, 1.0, foot) * mix(.80, 1.0, smoothstep(-.6, .4, normal.y));
  color *= mix(1.0, .84, uAcWeather.x);
  float settled = smoothstep(.55, .85, normal.y) * smoothstep(.12, .6, uAcWeather.y);
  dAlbedo = acNight(mix(color, vec3(.88, .92, 1.0), settled * .9), 0.0);
}
float acKeyLight(vec3 normal, float facing) { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35); }
float acOtherLight() { return .62; }
`;

const EMISSIVE_GLSL = `
uniform vec3 material_emissive;
uniform float material_emissiveIntensity;
void getEmission() { dEmission = material_emissive * material_emissiveIntensity + dEmissionGlass; }
`;

// The sky reflection above replaces the engine's round lamp highlights on glass.
const NO_SPECULAR_GLSL = `
float getLightSpecular(vec3 h, vec3 reflDir, vec3 worldNormal, vec3 viewDir, vec3 lightDirNorm, float gloss, mat3 tbn) { return 0.0; }
`;

const CHUNKS_GLSL = Object.freeze({
  litUserDeclarationPS: `${DECLARATION_GLSL}\nvec3 dEmissionGlass = vec3(0.0);\n`,
  diffusePS: ALBEDO_GLSL,
  emissivePS: EMISSIVE_GLSL,
  ambientPS: LIT_AMBIENT_GLSL,
  lightDiffuseLambertPS: LIT_DIFFUSE_GLSL,
  lightSpecularBlinnPS: NO_SPECULAR_GLSL,
  lightSpecularGGXPS: NO_SPECULAR_GLSL
});

const ALBEDO_WGSL = `
uniform material_diffuse: vec3f;
fn getAlbedo() {
  acInZone = 1.0;
  let normal = normalize(vNormalW);
  let side = normalize(vec2f(normal.z, -normal.x) + vec2f(1e-5, 0.0));
  let run = dot(vPositionW.xz, side);
  let high = vPositionW.y;
  let brush = textureSample(uAcPaint, uAcPaintSampler, vec2f(run, high) * .16).r;
#ifdef AC_LITE
  let wash = brush;
#else
  let wash = textureSample(uAcPaint, uAcPaintSampler, vec2f(run, high * 1.3) * .045).r;
#endif
  var color = uniform.material_diffuse;
  let foot = smoothstep(0.0, 2.4, high);
  if (uniform.uAcGlass > .5) {
    let pane = floor(vec2f(run * .62, high * .74));
    let tilt = fract(sin(dot(pane, vec2f(12.9898, 78.233))) * 43758.5453) - .5;
    let ray = normalize(vPositionW - uniform.view_position);
    let bounce = normalize(reflect(ray, normal) + vec3f(tilt * .10, abs(tilt) * .12 + .03, -tilt * .08));
    let up = clamp(bounce.y, 0.0, 1.0);
    var sky = mix(mix(uniform.uAcHorizon, uniform.uAcMid, smoothstep(0.0, .30, up)), uniform.uAcZenith, smoothstep(.16, .85, up));
    let heap = textureSampleLevel(uAcClouds, uAcCloudsSampler, vec2f(atan2(-bounce.z, bounce.x) * .15915494 + uniform.uAcSkyMix.z, clamp(1.0 - asin(up) * .92415, .01, .99)), 2.0);
    sky = mix(sky, mix(uniform.uAcCloudMid, uniform.uAcCloudLit, heap.r), smoothstep(.15, .85, heap.a) * (1.0 - uniform.uAcSkyMix.x));
    let glance = .30 + .55 * pow(1.0 - clamp(dot(-ray, normal), 0.0, 1.0), 3.0) + tilt * .16;
    color = mix(color, color * .72, smoothstep(.3, .7, brush) * .4);
    acExtraLight = vec3f(0.0);
    dEmissionGlass = sky * clamp(glance, .12, .86) * mix(vec3f(1.0), color * 2.6, .45);
    let room = vec2f(run * .43, (high - .9) * .41);
    let pick = fract(sin(dot(floor(room), vec2f(41.37, 289.11))) * 23758.123);
    let warm = mix(vec3f(1.0, .62, .26), vec3f(1.0, .82, .55), fract(pick * 17.0));
    dEmissionGlass = dEmissionGlass + warm * step(.68, pick) * (.42 + .50 * fract(room.y)) * uniform.uAcLight.z;
    color = color * .78;
  } else {
    color = color * (.93 + (wash - .5) * .12 + (brush - .5) * .05);
    color = mix(color * vec3f(.86, .90, .92), color, foot);
    dEmissionGlass = vec3f(0.0);
  }
  acOpen = mix(.72, 1.0, foot) * mix(.80, 1.0, smoothstep(-.6, .4, normal.y));
  color = color * mix(1.0, .84, uniform.uAcWeather.x);
  let settled = smoothstep(.55, .85, normal.y) * smoothstep(.12, .6, uniform.uAcWeather.y);
  dAlbedo = acNight(mix(color, vec3f(.88, .92, 1.0), settled * .9), 0.0);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35); }
fn acOtherLight() -> f32 { return .62; }
`;

const EMISSIVE_WGSL = `
uniform material_emissive: vec3f;
uniform material_emissiveIntensity: f32;
fn getEmission() { dEmission = uniform.material_emissive * uniform.material_emissiveIntensity + dEmissionGlass; }
`;

const NO_SPECULAR_WGSL = `
fn getLightSpecular(h: vec3f, reflDir: vec3f, worldNormal: vec3f, viewDir: vec3f, lightDirNorm: vec3f, gloss: f32, tbn: mat3x3f) -> f32 { return 0.0; }
`;

const CHUNKS_WGSL = Object.freeze({
  litUserDeclarationPS: `${LIT_WGSL}
${['uAcZenith', 'uAcMid', 'uAcHorizon', 'uAcCloudLit', 'uAcCloudMid', 'uAcHaze', 'view_position'].map(name => `uniform ${name}: vec3f;`).join('\n')}
uniform uAcSkyMix: vec4f;
uniform uAcGlass: f32;
${wgTexture('uAcClouds')}
var<private> dEmissionGlass: vec3f = vec3f(0.0);
`,
  diffusePS: ALBEDO_WGSL,
  emissivePS: EMISSIVE_WGSL,
  ambientPS: LIT_AMBIENT_WGSL,
  lightDiffuseLambertPS: LIT_DIFFUSE_WGSL,
  lightSpecularBlinnPS: NO_SPECULAR_WGSL,
  lightSpecularGGXPS: NO_SPECULAR_WGSL
});

export const FACADE_CHUNKS = Object.freeze({ glsl: CHUNKS_GLSL, wgsl: CHUNKS_WGSL });
