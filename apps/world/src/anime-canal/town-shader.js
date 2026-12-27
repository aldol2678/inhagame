import { ANIME_CANAL_SURFACES as C } from './palette.js';
import { glColor, gl2, glNumber as n, litChunks } from './shader-common.js';
import { BEYOND } from './far-shader.js';
import { GRASS_GLSL, GRASS_WGSL } from './grass-shader.js';
import { GRASS_CARE } from './ground-kinds.js';
import { TOWN_MAP } from './town-map.js';

// The land right around the campus: a mesh that carries the streets, yards and
// greens of the real map (town-map.js), and the houses on it. What lies farther
// out is far-shader.js; the tall houses there are drawn with these.

const FLOOR = '#c5c0b3', STREET = '#a5a4a0', WALK = '#cdcbc3';
const CARE = GRASS_CARE[0].map(n).join(', ');        // as wild as the banks around the campus
const MAP_SIZE = [TOWN_MAP.columns * TOWN_MAP.step, TOWN_MAP.rows * TOWN_MAP.step];

export const LAND_CHUNKS = litChunks({ diffusePS: `
uniform vec3 material_diffuse;
uniform sampler2D uAcTown;   // distance from the asphalt, green, distance from the pavement, shade at the houses
void getAlbedo() {
  vec2 p = acPlace(vPositionW);
  vec2 step2 = fwidth(p);
  float foot = max(step2.x, step2.y);
  vec4 town = texture2DLod(uAcTown, (p - ${gl2(TOWN_MAP.minX, TOWN_MAP.minZ)}) / ${gl2(...MAP_SIZE)}, log2(max(foot * ${n(1 / TOWN_MAP.step)}, 1.0)));
  float drive = (town.r - .5) * ${n(TOWN_MAP.range * 2)};
  float side = (town.b - .5) * ${n(TOWN_MAP.range * 2)};
  float soft = max(foot, .24) * .5;
  float wash = texture2DLod(uAcPaint, p * .0178, log2(max(foot * 9.0, 1.0))).r;
  float dab = texture2DLod(uAcPaint, p * .27, log2(max(foot * 138.0, 1.0))).g;
  float tone = texture2DLod(uAcPaint, acPatch(p), log2(max(foot * 15.0, 1.0))).r;
  vec3 color = ${glColor(FLOOR)} * (.93 + wash * .12 + (dab - .5) * .04);
  color = mix(color, acGrass(p, dab, wash, tone, vec3(${CARE})), smoothstep(.34, .52, town.g + (dab - .5) * .16 + (tone - .5) * .16));
  color = mix(color, ${glColor(WALK)} * (.90 + wash * .14), acFall(-soft, soft, side));
  color = mix(color, ${glColor(C.curb)} * 1.10, acFall(.16, .16 + soft * 2.0, abs(drive - .12)) * acFall(.3, 1.2, foot));
  color = mix(color, ${glColor(STREET)} * (.86 + smoothstep(.10, .90, wash * .6 + tone * .4) * .16), acFall(-soft, soft, drive));
  acOpen = 1.0 - town.a * .5;
  color *= mix(1.0, .70, uAcWeather.x);
  dAlbedo = acNight(mix(color, ${glColor(C.snow)}, smoothstep(.15, .75, uAcWeather.y) * .85), 0.0);
}
float acKeyLight(vec3 normal, float facing) { return smoothstep(-.02, .06, uAcKeyDir.y); }
float acOtherLight() { return .28; }
` }, { glsl: GRASS_GLSL, wgsl: GRASS_WGSL });

// One box or one gabled box per kind, stretched per instance. The free numbers
// of an instance are its wall and roof colour, how its windows lie with a number
// of its own behind the point, and the height of the land under it.

const VARYINGS = `
varying vec4 vAcSpot;        // along the wall and up it, or across the roof; how much roof: .5 where it leans, 1 where it is flat; how deep the roof is
varying vec4 vAcWall;        // colour, and how wide the roof is
varying vec4 vAcRoof;        // colour, and the windows with a number of its own
`;
export const HOUSE_CHUNKS = litChunks({
  litUserDeclarationVS: `${VARYINGS}uniform vec4 uAcLift;\n`,
  transformInstancingVS: `
attribute vec4 instance_line1;
attribute vec4 instance_line2;
attribute vec4 instance_line3;
attribute vec4 instance_line4;
mat4 getModelMatrix() {
  return matrix_model * mat4(vec4(instance_line1.xyz, 0.0), vec4(instance_line2.xyz, 0.0), vec4(instance_line3.xyz, 0.0), vec4(instance_line4.xyz, 1.0));
}
`,
  transformVS: `${BEYOND}
vec4 getPosition() {
  dModelMatrix = getModelMatrix();
  vec3 world = (dModelMatrix * vec4(getLocalPosition(vertex_position.xyz), 1.0)).xyz;
  world.y -= max(vertex_position.y - 1.0, 0.0) * max(length(instance_line2.xyz) - 18.0, 0.0);    // the head of the stairs grows with a house, but not with a tower
  dPositionW = world;
#ifndef SHADOW_PASS
  world.y += uAcLift.x * (instance_line4.w - uAcLift.y);
#endif
  return acBeyond(matrix_viewProjection * vec4(world, 1.0));
}
vec3 getWorldPosition() { return dPositionW; }
vec3 acUnpack(float code) {
  vec3 bytes = vec3(code / 65536.0, code / 256.0, code);
  return pow(floor(bytes - 256.0 * floor(bytes / 256.0)) / 255.0, vec3(2.2));
}
`,
  litUserMainEndVS: `
  float across = step(.5, abs(vertex_normal.x));
  float level = step(.95, vertex_normal.y);
  float wide = length(instance_line1.xyz);
  float deep = length(instance_line3.xyz);
  float run = mix((vertex_position.x + .5) * wide, (vertex_position.z + .5) * deep, across);
  vAcSpot = vec4(run, mix(vertex_position.y * length(instance_line2.xyz), (vertex_position.z + .5) * deep, level), (step(.3, vertex_normal.y) + level) * .5, deep);
  vAcWall = vec4(acUnpack(instance_line1.w), wide);
  vAcRoof = vec4(acUnpack(instance_line2.w), instance_line3.w);
`,
  litUserDeclarationPS: VARYINGS,
  diffusePS: `
uniform vec3 material_diffuse;
void getAlbedo() {
  float front = floor(vAcRoof.w);
  float own = floor(fract(vAcRoof.w) * 64.0 + .5);     // the same number all over a house
  float roof = step(.25, vAcSpot.z);
  float level = step(.75, vAcSpot.z);
  float bands = step(.5, front) * step(front, 1.5);
  vec2 cell = vAcSpot.xy / vec2(2.0 + .9 * bands, 1.5);
  vec2 step2 = fwidth(cell);
  vec2 inner = abs(fract(cell) - .5);
  float plain = smoothstep(.25, .9, max(step2.x, step2.y));
  float soft = max(step2.x, step2.y) * .5;
  vec2 half2 = mix(vec2(.30, .24), vec2(.40, .12 + .15 * bands), step(.5, front));
  float pane = acFall(half2.x - soft, half2.x + soft + .01, inner.x) * acFall(half2.y - soft, half2.y + soft + .01, inner.y);
  float dice = fract(sin(dot(floor(cell) + own * .47, vec2(41.37, 289.11))) * 23758.123);
  vec3 wall = vAcWall.rgb * mix(.88, 1.0, smoothstep(0.0, 2.0, vAcSpot.y));
  wall *= 1.0 - .10 * bands * step(.5, fract(cell.y + .27));      // balconies cast a line of shade under every floor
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
` });
