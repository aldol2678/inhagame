import { FACILITIES } from '../campus-facilities.js';
import { sportsFrame } from '../sports-detail-geometry.js';
import { GRASS_CARE } from './ground-kinds.js';
import { ANIME_CANAL_SURFACES as C } from './palette.js';
import { glColor, gl2, glNumber as n, wgColor, wg2 } from './shader-common.js';

// The colour of grass, shared by the ground, the blades on it and the meadows
// around the campus: broad, soft patches from fresh green to straw.

// The sports field is mown across its length, in bands of four units.
const MOWN = (() => {
  const { at } = sportsFrame(FACILITIES.find(({ id }) => id === 'fac_stadium')), a = at(0, 0), b = at(1, 0), long = Math.hypot(b.x - a.x, b.z - a.z) * 8;
  return [(b.x - a.x) / long, (b.z - a.z) / long];
})();
const LAWN_TONE = GRASS_CARE[1][0];

/** `wash` and `patchTone` are the paint at p * .0178 and at acPatch(p); `care` is how sunny, dry and mown the lawn is. */
export const GRASS_GLSL = `
vec2 acPatch(vec2 p) { return vec2(p.x * .0233 + p.y * .0175, p.y * .0233 - p.x * .0175) + vec2(.31, .77); }
vec3 acGrass(vec2 p, float dab, float wash, float patchTone, vec3 care) {
  float tone = .15 + (wash * .55 + patchTone * .45) * .70 + (care.x - ${n(LAWN_TONE)}) * .9;
  vec3 color = mix(${glColor(C.grassDeep)}, ${glColor(C.grassMid)}, smoothstep(.20, .50, tone));
  color = mix(color, ${glColor(C.grassSun)}, smoothstep(.42, .72, tone));
  color = mix(color, ${glColor(C.grassDry)}, smoothstep(.44, .84, patchTone * .6 + wash * .4) * care.y);
  float band = smoothstep(.47, .53, abs(fract(dot(p, ${gl2(...MOWN)})) * 2.0 - 1.0));
  color = mix(color, ${glColor(C.turf)} * (.84 + band * .22 + wash * .12), care.z);
  return color * (.88 + dab * .26);
}
`;

export const GRASS_WGSL = `
fn acPatch(p: vec2f) -> vec2f { return vec2f(p.x * .0233 + p.y * .0175, p.y * .0233 - p.x * .0175) + vec2f(.31, .77); }
fn acGrass(p: vec2f, dab: f32, wash: f32, patchTone: f32, care: vec3f) -> vec3f {
  let tone = .15 + (wash * .55 + patchTone * .45) * .70 + (care.x - ${n(LAWN_TONE)}) * .9;
  var color = mix(${wgColor(C.grassDeep)}, ${wgColor(C.grassMid)}, smoothstep(.20, .50, tone));
  color = mix(color, ${wgColor(C.grassSun)}, smoothstep(.42, .72, tone));
  color = mix(color, ${wgColor(C.grassDry)}, smoothstep(.44, .84, patchTone * .6 + wash * .4) * care.y);
  let band = smoothstep(.47, .53, abs(fract(dot(p, ${wg2(...MOWN)})) * 2.0 - 1.0));
  color = mix(color, ${wgColor(C.turf)} * (.84 + band * .22 + wash * .12), care.z);
  return color * (.88 + dab * .26);
}
`;
