import { LAYERS, LIFT_GLSL, LIFT_WGSL, SPREAD } from './lift-shader.js';
import { ANIME_CANAL_SURFACES as C } from './palette.js';
import {
  glColor, LIT_AMBIENT_GLSL, LIT_AMBIENT_WGSL, LIT_DIFFUSE_GLSL, LIT_DIFFUSE_WGSL, LIT_GLSL, LIT_WGSL, wgColor, wgTexture
} from './shader-common.js';

// The walls of the campus. A wall is one flat face; its uprights, the panels
// between them, the depth of the windows, blinds and lit rooms are worked out
// for every pixel from a row of the style table (building-styles.js). So a house
// keeps its windows at any distance and costs a few hundred triangles.
//
// Three planes lie behind each other in every bay: the uprights in the plane of
// the wall, the panel behind them, the glass behind that. Looking at the wall
// from the side shifts the deeper planes (`slope`), the sun shifts their shade
// (`ray`). Every edge is measured as the share of the pixel it covers, and a bay
// smaller than a pixel turns into its mean colour, so nothing flickers far away.

const MAKES = [0, 1, 2, 3, 4, 5];
// Corners lower than this above the floor of their house look up how high the ground lies under them; what stands higher is
// above the layers of the ground in any case (see SPREAD in lift-shader.js).
const LOW = '1.0';

const VERTEX_GLSL = Object.freeze({
  litUserDeclarationVS: `
attribute vec4 aAcCell;     // bays and floors counted from the lower left, and the size of one
attribute vec4 aAcSpan;     // height of what juts out above, how far it does, packed: a number of its own and how far the house stands above its mesh, packed: style, bays, floors
uniform highp sampler2D uAcStyles;
uniform float uAcLevel;
uniform float uAcFollow;    // 1: every corner stands on the ground under it, in place of one floor for all
varying vec4 vAcCell;
varying vec4 vAcSpan;
${MAKES.map(i => `varying vec4 vAcMake${i};`).join('\n')}
${LIFT_GLSL}`,
  transformVS: `
vec4 getPosition() {
  dModelMatrix = getModelMatrix();
  vec3 world = (dModelMatrix * vec4(getLocalPosition(vertex_position.xyz), 1.0)).xyz;
  dPositionW = world;
#ifdef SHADOW_PASS
  return matrix_viewProjection * vec4(world, 1.0);
#else
  float acLevel = uAcLevel + floor((aAcSpan.z + .5) / 64.0) / 64.0, acGround = acLevel;
  if (uAcFollow > .5 || world.y < ${LOW}) { acGround = acHeight(world); }
  if (uAcFollow > .5) { acLevel = acGround; }
  float acSpread = clamp(world.y + acLevel - acGround, 0.0, ${LAYERS}) * ${SPREAD};
  world.y += uAcLift.x * (acLevel - uAcLift.y);
  vec4 acPlace = matrix_viewProjection * vec4(world, 1.0);
  return acPlace + matrix_viewProjection[1] * (uAcLift.x * acSpread * acPlace.w);
#endif
}
vec3 getWorldPosition() { return dPositionW; }
`,
  litUserMainEndVS: `
  float acMany = floor((aAcSpan.w + .5) / 128.0);
  int acStyle = int(aAcSpan.w + .5 - acMany * 128.0);
  vAcCell = aAcCell;
  vAcSpan = vec4(aAcSpan.xyz, acMany);
${MAKES.map(i => `  vAcMake${i} = texelFetch(uAcStyles, ivec2(${i}, acStyle), 0);`).join('\n')}
`
});

const VERTEX_WGSL = Object.freeze({
  litUserDeclarationVS: `
attribute aAcCell: vec4f;
attribute aAcSpan: vec4f;
var uAcStyles: texture_2d<uff>;
uniform uAcLevel: f32;
uniform uAcFollow: f32;
varying vAcCell: vec4f;
varying vAcSpan: vec4f;
${MAKES.map(i => `varying vAcMake${i}: vec4f;`).join('\n')}
${LIFT_WGSL}`,
  transformVS: `
fn getPosition() -> vec4f {
  dModelMatrix = getModelMatrix();
  var world = (dModelMatrix * vec4f(getLocalPosition(vertex_position.xyz), 1.0)).xyz;
  dPositionW = world;
#ifdef SHADOW_PASS
  return uniform.matrix_viewProjection * vec4f(world, 1.0);
#else
  var acLevel = uniform.uAcLevel + floor((aAcSpan.z + .5) / 64.0) / 64.0;
  var acGround = acLevel;
  if (uniform.uAcFollow > .5 || world.y < ${LOW}) { acGround = acHeight(world); }
  if (uniform.uAcFollow > .5) { acLevel = acGround; }
  let acSpread = clamp(world.y + acLevel - acGround, 0.0, ${LAYERS}) * ${SPREAD};
  world.y = world.y + uniform.uAcLift.x * (acLevel - uniform.uAcLift.y);
  let acPlace = uniform.matrix_viewProjection * vec4f(world, 1.0);
  return acPlace + uniform.matrix_viewProjection[1] * (uniform.uAcLift.x * acSpread * acPlace.w);
#endif
}
fn getWorldPosition() -> vec3f { return dPositionW; }
`,
  litUserMainEndVS: `
  let acMany = floor((aAcSpan.w + .5) / 128.0);
  let acStyle = i32(aAcSpan.w + .5 - acMany * 128.0);
  output.vAcCell = aAcCell;
  output.vAcSpan = vec4f(aAcSpan.xyz, acMany);
${MAKES.map(i => `  output.vAcMake${i} = textureLoad(uAcStyles, vec2i(${i}, acStyle), 0);`).join('\n')}
`
});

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
uniform vec4 uAcLift;
uniform float uAcLevel;
varying vec4 vAcCell;
varying vec4 vAcSpan;
${MAKES.map(i => `varying vec4 vAcMake${i};`).join('\n')}
vec3 dEmissionGlass = vec3(0.0);
float acSunny = 1.0;        // how much of the pixel the sun reaches
// The share of a pixel, wide as wide, that lies between two places ...
vec2 acBox(vec2 at, vec2 low, vec2 high, vec2 wide) { return clamp((min(at + wide * .5, high) - max(at - wide * .5, low)) / wide, 0.0, 1.0); }
// ... and the share of the whole once a pixel holds several of them.
vec2 acRow(vec2 at, vec2 low, vec2 high, vec2 wide, vec2 every, vec2 whole) { return mix(acBox(at, low, high, wide), clamp((high - low) / whole, 0.0, 1.0), smoothstep(.45, 1.1, wide / every)); }
vec2 acBars(vec2 at, vec2 every, float half2, vec2 wide) { return acRow(abs(fract(at / every + .5) - .5) * every, vec2(-half2), vec2(half2), wide, every, every); }
float acHash(vec2 at) { return fract(sin(dot(at, vec2(41.37, 289.11))) * 23758.123); }
`;

const ALBEDO_GLSL = `
uniform vec3 material_diffuse;
// What glass shows of the world opposite: the sky, and below it dark trees and ground.
vec3 acMirror(vec3 ray, float wobble) {
  float up = clamp(ray.y, 0.0, 1.0);
  vec3 sky = mix(mix(uAcHorizon, uAcMid, smoothstep(0.0, .30, up)), uAcZenith, smoothstep(.16, .85, up));
#ifndef AC_LITE
  vec4 heap = texture2DLod(uAcClouds, vec2(atan(-ray.z, ray.x) * .15915494 + uAcSkyMix.z, clamp(1.0 - asin(up) * .92415, .01, .99)), 2.0);
  sky = mix(sky, mix(uAcCloudMid, uAcCloudLit, heap.r), smoothstep(.15, .85, heap.a) * (1.0 - uAcSkyMix.x));
#endif
  return mix(uAcHaze * vec3(.27, .42, .40), sky, smoothstep(-.02, .12, ray.y + wobble));
}
void getAlbedo() {
  // Numbers are the same all over a face, but arrive with a little noise.
  float own = floor(vAcSpan.z + .5), raise = floor(own / 64.0), seed = own - raise * 64.0;
  vec3 normal = normalize(vNormalW), away = view_position - vPositionW;
  away.y -= uAcLift.x * (uAcLevel + raise / 64.0 - uAcLift.y);
  float far = length(away), high = vPositionW.y;
  vec3 look = away / far;
  int kind = int(vAcMake0.w + .5);
  float bundle = floor(vAcSpan.w + .5), floors = floor(bundle / 256.0);
  vec2 many = vec2(bundle - floors * 256.0, floors);
  vec2 size = vAcCell.zw, grain = max(fwidth(vAcCell.xy) * size, vec2(1e-4));
  vec2 place = vAcCell.xy * size, dab = normal.y > .7 ? place : vec2(place.x + seed * 3.7, high);
  float brush = texture2D(uAcPaint, dab * .16).r;
#ifdef AC_LITE
  float wash = brush;
#else
  float wash = texture2D(uAcPaint, dab * .041).r;
#endif
  float tone = .95 + (wash - .5) * .08 + (brush - .5) * .03;
  vec3 wall = vVertexColor.rgb * tone, color = wall, pane = vAcMake5.rgb, shine = vec3(0.0);
  float facing = dot(uAcKeyDir, normal), front = max(dot(look, normal), .10), lamp = 0.0;
  vec3 across = vec3(normal.z, 0.0, -normal.x);
  vec2 slope = clamp(vec2(dot(look, across), look.y) / front, -3.5, 3.5);
  vec2 ray = clamp(vec2(dot(uAcKeyDir, across), uAcKeyDir.y) / max(facing, .10), -3.5, 3.5);
  vec2 id = floor(vAcCell.xy);
  id = mix(id, clamp(id, vec2(0.0), max(many - 1.0, vec2(0.0))), step(1.0, many));      // the edge of a face may lie a hair outside
  vec2 dull = smoothstep(.45, 1.1, grain / size);
  float eave = vAcSpan.x - high, jut = vAcSpan.y;
  float sunny = 1.0 - acBox(vec2(eave), vec2(-9.0), vec2(jut * ray.y), grain.yy).x * step(.001, jut);
  if (kind == 1) {
    vec2 p = (vAcCell.xy - id) * size, post = vec2(vAcMake0.x, vAcMake5.w), panes = vAcMake2.xy;
    float back = vAcMake0.y, deep = vAcMake0.z, line = vAcMake2.z, gallery = step(vAcMake2.w, .2);
    // Without an upright or a band the panel simply goes on into the next bay.
    vec2 low = vec2(post.x, 0.0) - 9.0 * step(post, vec2(.0005)), top = size - post + 9.0 * step(post, vec2(.0005));
    vec2 first = vec2(post.x + vAcMake1.x, vAcMake1.y * (1.0 - gallery)), last = size - vec2(post.x + vAcMake1.x, post.y + vAcMake1.z), glass = last - first;
    vec2 open = 9.0 * step(size - glass, vec2(.0005));
    // An open gallery with rooms runs on behind its uprights.
    float rooms = gallery * step(1.5, panes.x);
    open.x += 9.0 * rooms;
    vec2 s = slope * back, e = slope * (deep - back);
    vec2 a = acRow(p, low, top, grain, size, size), b = acRow(p, low + max(s, 0.0), top + min(s, 0.0), grain, size, size);
    vec2 c0 = max(first - open + s, low + max(s, 0.0)), c1 = min(last + open + s, top + min(s, 0.0)), crown = vec2(0.0), lean = vec2(0.0);
    if (vAcMake1.w > .5) {
      vec2 off = (vec2(p.x - s.x, p.x - s.x - e.x) - first.x) / (glass.x * .5) - 1.0, rise = sqrt(max(1.0 - off * off, 0.0));
      crown = (1.0 - rise) * glass.x * .5;
      lean = min(abs(off) / max(rise, .12), 8.0) * grain.x;
    }
    c1.y -= crown.x;
    vec2 d0 = max(c0, first - open + s + e), d1 = min(c1, last + open + s + e - vec2(0.0, crown.y));
    vec2 c = acRow(p, c0, c1, grain + vec2(0.0, lean.x), size, size), d = acRow(p, d0, d1, grain + vec2(0.0, lean.y), size, size);
    float niche = a.x * a.y, panel = b.x * b.y, opening = c.x * c.y, seen = d.x * d.y;
    // Where the sun falls on each plane, past the edges in front of it.
    vec2 q = p - s, w = q - e; w.x = mix(w.x, mod(w.x, size.x), rooms);
    vec2 r = ray * back, t = ray * deep, u = ray * (deep - back), whole = max(top - low, vec2(.01));
    float sunPanel = acRow(q, low - vec2(min(r.x, 0.0), 9.0), top - max(r, 0.0), grain, size, whole).x * acRow(q, low - vec2(0.0, 9.0), top - max(r, 0.0), grain, size, whole + vec2(0.0, 9.0)).y;
    sunPanel *= 1.0 - acBox(vec2(eave), vec2(-9.0), vec2((jut + back) * ray.y), grain.yy).x * step(.001, jut);
    vec2 lit0 = max(low - vec2(min(t.x, 0.0), 9.0), first - open - vec2(min(u.x, 0.0), 9.0)), lit1 = min(top - max(t, 0.0), last + open - vec2(max(u.x, 0.0), max(u.y, 0.0) + crown.y));
    vec2 onGlass = acRow(w, lit0, lit1, grain, size, max(glass, vec2(.01)) + vec2(0.0, 9.0));
    float sunGlass = onGlass.x * onGlass.y * (1.0 - acBox(vec2(eave), vec2(-9.0), vec2((jut + deep) * ray.y), grain.yy).x * step(.001, jut));
    float flank = smoothstep(-.02, .02, ray.x * slope.x), sill = step(0.0, slope.y);
    // Window bars, and behind the glass a room of its own.
    vec2 g = w - first, inside = clamp(g / max(glass, vec2(.01)), 0.0, 1.0), bars = acBars(vec2(g.x, glass.y - g.y), glass / panes, line, grain);
    float frame = max(bars.x, bars.y);
    // Part of a pane at the foot of a window: low lights that stand ajar, with the dark room behind them.
    float part = fract(panes.y + .001), ajar = step(.01, part) * acBox(vec2(g.y), vec2(-9.0), vec2(part * glass.y / panes.y), grain.yy).x;
    if (vAcMake1.w > .5) { frame = max(frame, acBox(vec2(last.y - crown.y - w.y), vec2(-1.0), vec2(line * 2.0 + lean.y), grain.yy + lean.y).x); }
    // Tall glass counts storeys. What an arch has above 1 is their height; then each shows the edge of its floor and blinds of its own.
    float layered = step(1.5, vAcMake1.w), level = g.y / mix(2.6, vAcMake1.w - 1.0, layered), slab = layered * acBox(vec2(fract(level)), vec2(-1.0), vec2(.2), grain.yy).x;
    vec2 room = id + floor(w / size) * step(.0005, open) + vec2(0.0, floor(level) * step(3.4, glass.y) * .37);
    float dice = acHash(room + seed), other = fract(dice * 17.3), mean = max(dull.x, dull.y), blind = vAcMake4.w;
    float cloth = mix(step(dice + .0001, blind) * step(1.0 - .25 - .65 * other, mix(inside.y, fract(level), layered)), blind * .55, mean);
    vec3 fill = vAcMake3.r < 0.0 ? wall : vAcMake3.rgb * tone;
    vec3 body = pane * (.62 + .45 * mix(other, .5, mean)) * mix(1.12, .80, inside.y);
    body = mix(mix(body, mix(vec3(.62, .63, .58), vec3(.44, .31, .18), layered), cloth * .62), vec3(.17, .165, .16), slab * .8) * (1.0 - .62 * ajar);
    float glassy = seen * (1.0 - frame) * (1.0 - gallery);
    if (glassy > .001) {
      float tilt = (dice - .5) * (1.0 - mean);
      vec3 bounce = normalize(reflect(-look, normal) + across * tilt * .10 + vec3(0.0, abs(tilt) * .10, 0.0));
      float streak = fract((g.x + g.y * .6) * .52 + other);
      streak = (smoothstep(.10, .13, streak) - smoothstep(.24, .27, streak) + .7 * (smoothstep(.31, .33, streak) - smoothstep(.36, .38, streak))) * (1.0 - mean);
      float glance = clamp(.30 + .52 * pow(1.0 - front, 3.0) + tilt * .14 + streak * .10 * uAcLight.w, .10, .86) * (1.0 - cloth * .5) * (1.0 - .72 * ajar);
      shine = acMirror(bounce, (brush - .5) * .16) * glance * mix(vec3(1.0), pane * 2.4, .42) * vAcMake2.w * glassy;
      lamp = mix(step(1.0 - vAcMake3.w, fract(dice * 7.7)) * (.52 + .48 * inside.y), vAcMake3.w * .72, mean) * uAcLight.z * glassy;
      shine = mix(shine, mix(vec3(1.0, .66, .30), vec3(.96, .93, .74), step(.62, fract(dice * 31.0))) * .92, lamp);
    }
    body = mix(mix(body, pane * (1.06 - .42 * inside.y), gallery), vAcMake4.rgb * mix(.86, 1.0, sunGlass), frame * (1.0 - gallery));
    float flankX = max(niche - panel, 0.0), plate = max(panel - opening, 0.0), sideX = max(c.x - d.x, 0.0) * c.y, sideY = max(c.y - d.y, 0.0) * d.x;
    color = wall * (1.0 - niche) + wall * flankX * mix(.80, .96, flank) + fill * plate + fill * sideX * mix(.72, .92, flank) + fill * sideY * mix(.60, 1.04, sill) + body * seen;
    sunny = sunny * (1.0 - niche) + flankX * flank * sunny + plate * sunPanel + sideX * flank * sunPanel + sideY * sill * sunPanel + seen * sunGlass * mix(.55, 1.0, max(frame, gallery));
    if (gallery > .5) {
      // The rooms: in every bay a door and a window in the wall at its back.
      vec2 door = acBox(w, vec2(size.x * .16, -1.0), vec2(size.x * .16 + .46, 1.0), grain), light = acBox(w, vec2(size.x * .52, .5), vec2(size.x * .52 + .62, .98), grain);
      color = mix(mix(color, vAcMake4.rgb * .92, seen * rooms * door.x * door.y), vec3(.21, .26, .30), seen * rooms * light.x * light.y);
      float rail = a.x * a.y * max(acBox(p, vec2(-9.0), vec2(vAcMake1.y), grain).y * mix(acBars(p, vec2(.17), .028, grain).x, .33, dull.x), acBox(p, vec2(vAcMake1.y - .05), vec2(vAcMake1.y + .04), grain).y);
      color = mix(color, vAcMake4.rgb, rail);
      sunny = mix(sunny, 1.0, rail);
    }
  } else if (kind == 0) {
    vec2 joint = acBars(place, size, vAcMake2.z, grain) * step(.0005, vAcMake2.z);
    color *= 1.0 + (acHash(id + seed) - .5) * .07 * step(.0005, vAcMake2.z) * (1.0 - max(dull.x, dull.y));
    color = mix(color, vAcMake3.rgb, max(joint.x, joint.y) * .55 * step(0.0, vAcMake3.r));
  } else if (kind == 2) {
    color = vVertexColor.rgb * (.92 + (wash - .5) * .26 + (brush - .5) * .07);
  } else if (kind == 3) {
    float seam = acBars(place, size, vAcMake2.z, grain).x, beside = acBars(place + vec2(vAcMake2.z * 2.0, 0.0), size, vAcMake2.z, grain).x;
    color = color * (1.0 - .30 * seam) + vec3(.10) * beside * (1.0 - seam) * uAcLight.w;
    shine = uAcHorizon * (.03 + .16 * pow(1.0 - front, 3.0));
  } else if (kind == 4) {
    vec2 bars = acBars(place, size, vAcMake2.z, grain);
    color = mix(vVertexColor.rgb * (.86 + .28 * acHash(id + seed)), vAcMake4.rgb, max(bars.x, bars.y));
    shine = acMirror(reflect(-look, normal), 0.0) * (.04 + .34 * pow(1.0 - front, 3.0)) * (1.0 - max(bars.x, bars.y));
  } else {
    float glance = .30 + .52 * pow(1.0 - front, 3.0);
    color = vVertexColor.rgb * .78;
    shine = acMirror(reflect(-look, normal), (brush - .5) * .16) * glance * mix(vec3(1.0), vVertexColor.rgb * 2.4, .42);
    lamp = uAcLight.z * .5;
    shine = mix(shine, vec3(1.0, .72, .40) * .8, lamp);
  }
#ifndef AC_LITE
  float trace = texture2D(uAcPaint, vec2(dab.x * .19, dab.y * .021)).g;
  color *= 1.0 - .035 * smoothstep(.50, .78, trace) * step(normal.y, .5);
#endif
  // Trees in front of a wall shade it where the same ray of light would meet the ground behind it, as high up as trees grow.
  vec2 fall = vec2(-uAcKeyDir.x, uAcKeyDir.z) / max(uAcKeyDir.y, .30);
  float trees = texture2DLod(uAcShadeFar, acPlanUv(acPlace(vPositionW) + fall * max(high, 0.0)), 0.0).r * (1.0 - smoothstep(7.0, 10.0, high));
  sunny *= 1.0 - .88 * trees * (uAcShadeRect.w > 0.0 ? smoothstep(uAcShadeRect.w * .90, uAcShadeRect.w * .99, far) : 1.0);
  float foot = smoothstep(-.2, 2.2, high), settled = smoothstep(.55, .85, normal.y) * smoothstep(.12, .6, uAcWeather.y);
  color = mix(color * vec3(.86, .90, .92), color, foot) * mix(1.0, .84, uAcWeather.x);
  acSunny = sunny;
  // White walls stay white in the warm sun, and in the shade they gather light from the ground and the walls opposite.
  float lit = sunny * smoothstep(-.02, .20, facing) * uAcLight.w;
  // What stands around a coloured wall has mostly its own colour, and that light keeps its shade warm.
  float warm = smoothstep(.16, .36, (color.r - color.b) / max(color.r, .001)) * uAcLight.w;
  color *= mix(mix(vec3(1.0), vec3(1.36, 1.07, .88), warm), vec3(.98, 1.0, 1.07), lit);
  acOpen = vVertexColor.a * mix(.76, 1.0, foot) * mix(.80, 1.0, smoothstep(-.6, .4, normal.y)) * mix(1.30, 1.0, lit);
  dEmissionGlass = mix(shine, vec3(0.0), settled);
  dAlbedo = acNight(mix(color, ${glColor(C.snow)}, settled * .9), lamp);
}
float acKeyLight(vec3 normal, float facing) { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35) * acSunny; }
float acOtherLight() { return .62; }
`;

const EMISSIVE_GLSL = `
uniform vec3 material_emissive;
uniform float material_emissiveIntensity;
void getEmission() { dEmission = material_emissive * material_emissiveIntensity + dEmissionGlass; }
`;

const DECLARATION_WGSL = `${LIT_WGSL}
uniform uAcZenith: vec3f;
uniform uAcMid: vec3f;
uniform uAcHorizon: vec3f;
uniform uAcCloudLit: vec3f;
uniform uAcCloudMid: vec3f;
uniform uAcHaze: vec3f;
uniform uAcSkyMix: vec4f;
${wgTexture('uAcClouds')}
uniform view_position: vec3f;
uniform uAcLift: vec4f;
uniform uAcLevel: f32;
varying vAcCell: vec4f;
varying vAcSpan: vec4f;
${MAKES.map(i => `varying vAcMake${i}: vec4f;`).join('\n')}
var<private> dEmissionGlass: vec3f = vec3f(0.0);
var<private> acSunny: f32 = 1.0;
fn acBox(at: vec2f, low: vec2f, high: vec2f, wide: vec2f) -> vec2f { return clamp((min(at + wide * .5, high) - max(at - wide * .5, low)) / wide, vec2f(0.0), vec2f(1.0)); }
fn acRow(at: vec2f, low: vec2f, high: vec2f, wide: vec2f, every: vec2f, whole: vec2f) -> vec2f { return mix(acBox(at, low, high, wide), clamp((high - low) / whole, vec2f(0.0), vec2f(1.0)), smoothstep(vec2f(.45), vec2f(1.1), wide / every)); }
fn acBars(at: vec2f, every: vec2f, half2: f32, wide: vec2f) -> vec2f { return acRow(abs(fract(at / every + .5) - .5) * every, vec2f(-half2), vec2f(half2), wide, every, every); }
fn acHash(at: vec2f) -> f32 { return fract(sin(dot(at, vec2f(41.37, 289.11))) * 23758.123); }
`;

const ALBEDO_WGSL = `
uniform material_diffuse: vec3f;
fn acMirror(ray: vec3f, wobble: f32) -> vec3f {
  let up = clamp(ray.y, 0.0, 1.0);
  var sky = mix(mix(uniform.uAcHorizon, uniform.uAcMid, smoothstep(0.0, .30, up)), uniform.uAcZenith, smoothstep(.16, .85, up));
#ifndef AC_LITE
  let heap = textureSampleLevel(uAcClouds, uAcCloudsSampler, vec2f(atan2(-ray.z, ray.x) * .15915494 + uniform.uAcSkyMix.z, clamp(1.0 - asin(up) * .92415, .01, .99)), 2.0);
  sky = mix(sky, mix(uniform.uAcCloudMid, uniform.uAcCloudLit, heap.r), smoothstep(.15, .85, heap.a) * (1.0 - uniform.uAcSkyMix.x));
#endif
  return mix(uniform.uAcHaze * vec3f(.27, .42, .40), sky, smoothstep(-.02, .12, ray.y + wobble));
}
fn getAlbedo() {
  let own = floor(vAcSpan.z + .5);
  let raise = floor(own / 64.0);
  let seed = own - raise * 64.0;
  let normal = normalize(vNormalW);
  var away = uniform.view_position - vPositionW;
  away.y = away.y - uniform.uAcLift.x * (uniform.uAcLevel + raise / 64.0 - uniform.uAcLift.y);
  let far = length(away);
  let high = vPositionW.y;
  let look = away / far;
  let kind = i32(vAcMake0.w + .5);
  let bundle = floor(vAcSpan.w + .5);
  let floors = floor(bundle / 256.0);
  let many = vec2f(bundle - floors * 256.0, floors);
  let size = vAcCell.zw;
  let grain = max(fwidth(vAcCell.xy) * size, vec2f(1e-4));
  let place = vAcCell.xy * size;
  let dab = select(vec2f(place.x + seed * 3.7, high), place, normal.y > .7);
  let brush = textureSample(uAcPaint, uAcPaintSampler, dab * .16).r;
#ifdef AC_LITE
  let wash = brush;
#else
  let wash = textureSample(uAcPaint, uAcPaintSampler, dab * .041).r;
  let trace = textureSample(uAcPaint, uAcPaintSampler, vec2f(dab.x * .19, dab.y * .021)).g;
#endif
  let tone = .95 + (wash - .5) * .08 + (brush - .5) * .03;
  let wall = vVertexColor.rgb * tone;
  var color = wall;
  let pane = vAcMake5.rgb;
  var shine = vec3f(0.0);
  let facing = dot(uniform.uAcKeyDir, normal);
  let front = max(dot(look, normal), .10);
  var lamp = 0.0;
  let across = vec3f(normal.z, 0.0, -normal.x);
  let slope = clamp(vec2f(dot(look, across), look.y) / front, vec2f(-3.5), vec2f(3.5));
  let ray = clamp(vec2f(dot(uniform.uAcKeyDir, across), uniform.uAcKeyDir.y) / max(facing, .10), vec2f(-3.5), vec2f(3.5));
  var id = floor(vAcCell.xy);
  id = mix(id, clamp(id, vec2f(0.0), max(many - 1.0, vec2f(0.0))), step(vec2f(1.0), many));
  let dull = smoothstep(vec2f(.45), vec2f(1.1), grain / size);
  let eave = vAcSpan.x - high;
  let jut = vAcSpan.y;
  var sunny = 1.0 - acBox(vec2f(eave), vec2f(-9.0), vec2f(jut * ray.y), grain.yy).x * step(.001, jut);
  if (kind == 1) {
    let p = (vAcCell.xy - id) * size;
    let post = vec2f(vAcMake0.x, vAcMake5.w);
    let panes = vAcMake2.xy;
    let back = vAcMake0.y;
    let deep = vAcMake0.z;
    let line = vAcMake2.z;
    let gallery = step(vAcMake2.w, .2);
    let low = vec2f(post.x, 0.0) - 9.0 * step(post, vec2f(.0005));
    let top = size - post + 9.0 * step(post, vec2f(.0005));
    let first = vec2f(post.x + vAcMake1.x, vAcMake1.y * (1.0 - gallery));
    let last = size - vec2f(post.x + vAcMake1.x, post.y + vAcMake1.z);
    let glass = last - first;
    var open = 9.0 * step(size - glass, vec2f(.0005));
    // An open gallery with rooms runs on behind its uprights.
    let rooms = gallery * step(1.5, panes.x);
    open.x = open.x + 9.0 * rooms;
    let s = slope * back;
    let e = slope * (deep - back);
    let a = acRow(p, low, top, grain, size, size);
    let b = acRow(p, low + max(s, vec2f(0.0)), top + min(s, vec2f(0.0)), grain, size, size);
    let c0 = max(first - open + s, low + max(s, vec2f(0.0)));
    var c1 = min(last + open + s, top + min(s, vec2f(0.0)));
    var crown = vec2f(0.0);
    var lean = vec2f(0.0);
    if (vAcMake1.w > .5) {
      let off = (vec2f(p.x - s.x, p.x - s.x - e.x) - first.x) / (glass.x * .5) - 1.0;
      let rise = sqrt(max(1.0 - off * off, vec2f(0.0)));
      crown = (1.0 - rise) * glass.x * .5;
      lean = min(abs(off) / max(rise, vec2f(.12)), vec2f(8.0)) * grain.x;
    }
    c1.y = c1.y - crown.x;
    let d0 = max(c0, first - open + s + e);
    let d1 = min(c1, last + open + s + e - vec2f(0.0, crown.y));
    let c = acRow(p, c0, c1, grain + vec2f(0.0, lean.x), size, size);
    let d = acRow(p, d0, d1, grain + vec2f(0.0, lean.y), size, size);
    let niche = a.x * a.y;
    let panel = b.x * b.y;
    let opening = c.x * c.y;
    let seen = d.x * d.y;
    let q = p - s;
    var w = q - e;
    w.x = mix(w.x, w.x - size.x * floor(w.x / size.x), rooms);
    let r = ray * back;
    let t = ray * deep;
    let u = ray * (deep - back);
    let whole = max(top - low, vec2f(.01));
    var sunPanel = acRow(q, low - vec2f(min(r.x, 0.0), 9.0), top - max(r, vec2f(0.0)), grain, size, whole).x * acRow(q, low - vec2f(0.0, 9.0), top - max(r, vec2f(0.0)), grain, size, whole + vec2f(0.0, 9.0)).y;
    sunPanel = sunPanel * (1.0 - acBox(vec2f(eave), vec2f(-9.0), vec2f((jut + back) * ray.y), grain.yy).x * step(.001, jut));
    let lit0 = max(low - vec2f(min(t.x, 0.0), 9.0), first - open - vec2f(min(u.x, 0.0), 9.0));
    let lit1 = min(top - max(t, vec2f(0.0)), last + open - vec2f(max(u.x, 0.0), max(u.y, 0.0) + crown.y));
    let onGlass = acRow(w, lit0, lit1, grain, size, max(glass, vec2f(.01)) + vec2f(0.0, 9.0));
    let sunGlass = onGlass.x * onGlass.y * (1.0 - acBox(vec2f(eave), vec2f(-9.0), vec2f((jut + deep) * ray.y), grain.yy).x * step(.001, jut));
    let flank = smoothstep(-.02, .02, ray.x * slope.x);
    let sill = step(0.0, slope.y);
    let g = w - first;
    let inside = clamp(g / max(glass, vec2f(.01)), vec2f(0.0), vec2f(1.0));
    let bars = acBars(vec2f(g.x, glass.y - g.y), glass / panes, line, grain);
    var frame = max(bars.x, bars.y);
    let part = fract(panes.y + .001);
    let ajar = step(.01, part) * acBox(vec2f(g.y), vec2f(-9.0), vec2f(part * glass.y / panes.y), grain.yy).x;
    if (vAcMake1.w > .5) { frame = max(frame, acBox(vec2f(last.y - crown.y - w.y), vec2f(-1.0), vec2f(line * 2.0 + lean.y), grain.yy + lean.y).x); }
    let layered = step(1.5, vAcMake1.w);
    let level = g.y / mix(2.6, vAcMake1.w - 1.0, layered);
    let slab = layered * acBox(vec2f(fract(level)), vec2f(-1.0), vec2f(.2), grain.yy).x;
    let room = id + floor(w / size) * step(vec2f(.0005), open) + vec2f(0.0, floor(level) * step(3.4, glass.y) * .37);
    let dice = acHash(room + seed);
    let other = fract(dice * 17.3);
    let mean = max(dull.x, dull.y);
    let blind = vAcMake4.w;
    let cloth = mix(step(dice + .0001, blind) * step(1.0 - .25 - .65 * other, mix(inside.y, fract(level), layered)), blind * .55, mean);
    let fill = select(vAcMake3.rgb * tone, wall, vAcMake3.r < 0.0);
    var body = pane * (.62 + .45 * mix(other, .5, mean)) * mix(1.12, .80, inside.y);
    body = mix(mix(body, mix(vec3f(.62, .63, .58), vec3f(.44, .31, .18), layered), cloth * .62), vec3f(.17, .165, .16), slab * .8) * (1.0 - .62 * ajar);
    let glassy = seen * (1.0 - frame) * (1.0 - gallery);
    if (glassy > .001) {
      let tilt = (dice - .5) * (1.0 - mean);
      let bounce = normalize(reflect(-look, normal) + across * tilt * .10 + vec3f(0.0, abs(tilt) * .10, 0.0));
      var streak = fract((g.x + g.y * .6) * .52 + other);
      streak = (smoothstep(.10, .13, streak) - smoothstep(.24, .27, streak) + .7 * (smoothstep(.31, .33, streak) - smoothstep(.36, .38, streak))) * (1.0 - mean);
      let glance = clamp(.30 + .52 * pow(1.0 - front, 3.0) + tilt * .14 + streak * .10 * uniform.uAcLight.w, .10, .86) * (1.0 - cloth * .5) * (1.0 - .72 * ajar);
      shine = acMirror(bounce, (brush - .5) * .16) * glance * mix(vec3f(1.0), pane * 2.4, .42) * vAcMake2.w * glassy;
      lamp = mix(step(1.0 - vAcMake3.w, fract(dice * 7.7)) * (.52 + .48 * inside.y), vAcMake3.w * .72, mean) * uniform.uAcLight.z * glassy;
      shine = mix(shine, mix(vec3f(1.0, .66, .30), vec3f(.96, .93, .74), step(.62, fract(dice * 31.0))) * .92, lamp);
    }
    body = mix(mix(body, pane * (1.06 - .42 * inside.y), gallery), vAcMake4.rgb * mix(.86, 1.0, sunGlass), frame * (1.0 - gallery));
    let flankX = max(niche - panel, 0.0);
    let plate = max(panel - opening, 0.0);
    let sideX = max(c.x - d.x, 0.0) * c.y;
    let sideY = max(c.y - d.y, 0.0) * d.x;
    color = wall * (1.0 - niche) + wall * flankX * mix(.80, .96, flank) + fill * plate + fill * sideX * mix(.72, .92, flank) + fill * sideY * mix(.60, 1.04, sill) + body * seen;
    sunny = sunny * (1.0 - niche) + flankX * flank * sunny + plate * sunPanel + sideX * flank * sunPanel + sideY * sill * sunPanel + seen * sunGlass * mix(.55, 1.0, max(frame, gallery));
    if (gallery > .5) {
      // The rooms: in every bay a door and a window in the wall at its back.
      let door = acBox(w, vec2f(size.x * .16, -1.0), vec2f(size.x * .16 + .46, 1.0), grain);
      let light = acBox(w, vec2f(size.x * .52, .5), vec2f(size.x * .52 + .62, .98), grain);
      color = mix(mix(color, vAcMake4.rgb * .92, seen * rooms * door.x * door.y), vec3f(.21, .26, .30), seen * rooms * light.x * light.y);
      let rail = a.x * a.y * max(acBox(p, vec2f(-9.0), vec2f(vAcMake1.y), grain).y * mix(acBars(p, vec2f(.17), .028, grain).x, .33, dull.x), acBox(p, vec2f(vAcMake1.y - .05), vec2f(vAcMake1.y + .04), grain).y);
      color = mix(color, vAcMake4.rgb, rail);
      sunny = mix(sunny, 1.0, rail);
    }
  } else if (kind == 0) {
    let joint = acBars(place, size, vAcMake2.z, grain) * step(.0005, vAcMake2.z);
    color = color * (1.0 + (acHash(id + seed) - .5) * .07 * step(.0005, vAcMake2.z) * (1.0 - max(dull.x, dull.y)));
    color = mix(color, vAcMake3.rgb, max(joint.x, joint.y) * .55 * step(0.0, vAcMake3.r));
  } else if (kind == 2) {
    color = vVertexColor.rgb * (.92 + (wash - .5) * .26 + (brush - .5) * .07);
  } else if (kind == 3) {
    let seam = acBars(place, size, vAcMake2.z, grain).x;
    let beside = acBars(place + vec2f(vAcMake2.z * 2.0, 0.0), size, vAcMake2.z, grain).x;
    color = color * (1.0 - .30 * seam) + vec3f(.10) * beside * (1.0 - seam) * uniform.uAcLight.w;
    shine = uniform.uAcHorizon * (.03 + .16 * pow(1.0 - front, 3.0));
  } else if (kind == 4) {
    let bars = acBars(place, size, vAcMake2.z, grain);
    color = mix(vVertexColor.rgb * (.86 + .28 * acHash(id + seed)), vAcMake4.rgb, max(bars.x, bars.y));
    shine = acMirror(reflect(-look, normal), 0.0) * (.04 + .34 * pow(1.0 - front, 3.0)) * (1.0 - max(bars.x, bars.y));
  } else {
    let glance = .30 + .52 * pow(1.0 - front, 3.0);
    color = vVertexColor.rgb * .78;
    shine = acMirror(reflect(-look, normal), (brush - .5) * .16) * glance * mix(vec3f(1.0), vVertexColor.rgb * 2.4, .42);
    lamp = uniform.uAcLight.z * .5;
    shine = mix(shine, vec3f(1.0, .72, .40) * .8, lamp);
  }
#ifndef AC_LITE
  color = color * (1.0 - .035 * smoothstep(.50, .78, trace) * step(normal.y, .5));
#endif
  let fall = vec2f(-uniform.uAcKeyDir.x, uniform.uAcKeyDir.z) / max(uniform.uAcKeyDir.y, .30);
  let trees = textureSampleLevel(uAcShadeFar, uAcShadeFarSampler, acPlanUv(acPlace(vPositionW) + fall * max(high, 0.0)), 0.0).r * (1.0 - smoothstep(7.0, 10.0, high));
  sunny = sunny * (1.0 - .88 * trees * select(1.0, smoothstep(uniform.uAcShadeRect.w * .90, uniform.uAcShadeRect.w * .99, far), uniform.uAcShadeRect.w > 0.0));
  let foot = smoothstep(-.2, 2.2, high);
  let settled = smoothstep(.55, .85, normal.y) * smoothstep(.12, .6, uniform.uAcWeather.y);
  color = mix(color * vec3f(.86, .90, .92), color, foot) * mix(1.0, .84, uniform.uAcWeather.x);
  acSunny = sunny;
  let lit = sunny * smoothstep(-.02, .20, facing) * uniform.uAcLight.w;
  let warm = smoothstep(.16, .36, (color.r - color.b) / max(color.r, .001)) * uniform.uAcLight.w;
  color = color * mix(mix(vec3f(1.0), vec3f(1.36, 1.07, .88), warm), vec3f(.98, 1.0, 1.07), lit);
  acOpen = vVertexColor.a * mix(.76, 1.0, foot) * mix(.80, 1.0, smoothstep(-.6, .4, normal.y)) * mix(1.30, 1.0, lit);
  dEmissionGlass = mix(shine, vec3f(0.0), settled);
  dAlbedo = acNight(mix(color, ${wgColor(C.snow)}, settled * .9), lamp);
}
fn acKeyLight(normal: vec3f, facing: f32) -> f32 { return mix(smoothstep(-.02, .20, facing), max(facing, 0.0) * 1.15, .35) * acSunny; }
fn acOtherLight() -> f32 { return .62; }
`;

const EMISSIVE_WGSL = `
uniform material_emissive: vec3f;
uniform material_emissiveIntensity: f32;
fn getEmission() { dEmission = uniform.material_emissive * uniform.material_emissiveIntensity + dEmissionGlass; }
`;

export const BUILDING_CHUNKS = Object.freeze({
  glsl: {
    ...VERTEX_GLSL, litUserDeclarationPS: DECLARATION_GLSL, diffusePS: ALBEDO_GLSL, emissivePS: EMISSIVE_GLSL,
    ambientPS: LIT_AMBIENT_GLSL, lightDiffuseLambertPS: LIT_DIFFUSE_GLSL
  },
  wgsl: {
    ...VERTEX_WGSL, litUserDeclarationPS: DECLARATION_WGSL, diffusePS: ALBEDO_WGSL, emissivePS: EMISSIVE_WGSL,
    ambientPS: LIT_AMBIENT_WGSL, lightDiffuseLambertPS: LIT_DIFFUSE_WGSL
  }
});
