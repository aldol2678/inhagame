import { ANIME_CANAL_LEAVES as L, ANIME_CANAL_SURFACES as C } from './palette.js';
import { glColor, gl2, glNumber as n, litChunks } from './shader-common.js';

// The land beyond the mapped streets (far-town.js). Its small houses are no
// objects: the mesh lies as high as the tallest of them, and every point of it
// looks on along its ray through the lots below until that meets a wall, a roof or
// the ground between. Which house stands on a lot is made up from its number.

/** The camera sees no farther than its far plane. What lies beyond is drawn just before that, in the right order; its place in the picture stays. */
export const BEYOND = `
uniform mat4 matrix_projection;
vec4 acBeyond(vec4 p) {
  float a = -matrix_projection[2][2];
  float b = matrix_projection[3][2];
  float last = .7 * b / (1.0 - a);
  if (p.w > last) { return vec4(p.xy, p.w * .999999 - last * (.999999 - a) + b, p.w); }
  return p;
}
`;

/** How far the small houses reach above the ground. */
export const FAR_TOP = 6;
// Streets run like 소성로: the directions of the two axes. Four by three lots make a block, and its houses stand closer together than its lots.
const U = gl2(.8729, -.4879), V = gl2(.4879, .8729), LOT = gl2(7.75, 8.3), BLOCK = 'vec2(4.0, 3.0)';
const WALLS = ['#ece8dd', '#d9d3c4', '#d8c19c', '#b7775d'], ROOFS = ['#4287c4', '#cf6a45', '#58a483', '#d5d2c8', '#96948f'], WOOD = ['#35604a', '#7d8f48', '#9a6b43'];
/** One of several colours by a number from 0 to 1. */
const oneOf = (name, colours, parts, by) => colours.slice(0, -1).reduce((text, _, i) => `${text}  if (${by} < ${n(parts[i])}${i ? ` && ${by} >= ${n(parts[i - 1])}` : ''}) { ${name} = ${glColor(colours[i])}; }\n`, `  vec3 ${name} = ${glColor(colours.at(-1))};\n`);

const VARYINGS = `
varying vec4 vAcFar;         // where a ray comes in, as drawn, and how high that is above the ground
varying float vAcKind;       // 1 in the woods, 0 in the town, -1 at sea
`;
export const FAR_CHUNKS = litChunks({
  litUserDeclarationVS: `${VARYINGS}uniform vec4 uAcLift;\n`,
  transformVS: `
attribute vec2 aAcOver;
${BEYOND}
vec3 acDrawn() { return vec3(vertex_position.x, aAcOver.x + uAcLift.x * (vertex_position.y - uAcLift.y), vertex_position.z); }
vec4 getPosition() {
  dModelMatrix = matrix_model;
  dPositionW = vertex_position.xyz;
  return acBeyond(matrix_viewProjection * vec4(acDrawn(), 1.0));
}
vec3 getWorldPosition() { return dPositionW; }
`,
  litUserMainEndVS: `
  vAcFar = vec4(acDrawn(), aAcOver.x);
  vAcKind = aAcOver.y;
`,
  litUserDeclarationPS: VARYINGS,
  diffusePS: `
uniform vec3 material_diffuse;
uniform vec3 view_position;
uniform vec4 uAcSkyLod;
#ifdef AC_LITE
const int acSteps = 7;
#else
const int acSteps = 12;
#endif
float acSun = 0.0;           // how much of the key light a point gets
float acLamp = 0.0;
float acWhite = 1.0;         // how much of it snow covers
float acDice(vec2 cell) { return fract(sin(dot(cell - 97.0 * floor(cell / 97.0), vec2(12.9898, 78.233))) * 43758.5453); }
// Follows a ray from a place, that high above the ground, falling that fast, to what it meets among the lots; a pixel is that wide there.
vec3 acLots(vec2 p, float over, vec3 ray, float fall, float pixel) {
  vec2 way = vec2(ray.x, -ray.z);
  vec2 s = vec2(dot(p, ${U}), dot(p, ${V}));
  vec2 slant = vec2(dot(way, ${U}), dot(way, ${V}));
  vec2 side = step(vec2(0.0), slant) * 2.0 - 1.0;
  vec2 r = side * max(abs(slant), vec2(1e-4));
  float start = 0.0;         // from afar few houses stand out over the others: begin a little lower there
  if (fall < 0.0) { start = max(0.0, (over - mix(${n(FAR_TOP)}, 4.4, smoothstep(.5, 1.6, pixel))) / -fall); }
  vec2 cell = floor((s + r * start) / ${LOT});
  vec2 next = (${LOT} * (cell + step(vec2(0.0), r)) - s) / r;
  vec2 near = vec2(0.0);
  float dice = 0.0;
  float tall = 0.0;
  float enter = 0.0;
  float high = 0.0;
  int hit = 0;               // 1 a house, 2 the ground, 3 the sky
  for (int i = 0; i < acSteps; i++) {
    dice = acDice(cell);
    float grown = fract(dice * 33.3);
    tall = 2.1 + 3.2 * grown + step(.9, grown) * .7;
    vec2 half2 = ${LOT} * (.32 + .10 * fract(dice * 7.7));
    vec2 mid = ${LOT} * (cell + .5) - (cell - ${BLOCK} * floor(cell / ${BLOCK}) - vec2(1.5, 1.0)) * vec2(.9, .8);
    near = (mid - side * half2 - s) / r;
    vec2 far = (mid + side * half2 - s) / r;
    enter = max(max(near.x, near.y), start);
    high = over + fall * enter;
    float leave = min(far.x, far.y);
    float end = over + fall * min(next.x, next.y);
    if (enter < leave && high > 0.0 && min(high, over + fall * leave) < tall) { hit = 1; break; }
    if (end < 0.0) { hit = 2; break; }
    if (end > ${n(FAR_TOP + .1)}) { hit = 3; break; }
    if (next.x < next.y) { next.x += ${n(7.75)} / abs(r.x); cell.x += side.x; } else { next.y += ${n(8.3)} / abs(r.y); cell.y += side.y; }
  }
  if (hit == 3) { discard; }
  if (hit == 2) { acSun *= .4; acOpen = .7; acWhite = .8; return ${glColor('#a5a4a0')}; }
  vec2 at = s + r * enter;
  float along = at.x;
  float facing = -side.y * dot(vec2(uAcKeyDir.x, -uAcKeyDir.z), ${V});
  if (near.x > near.y) { along = at.y; facing = -side.x * dot(vec2(uAcKeyDir.x, -uAcKeyDir.z), ${U}); }
  float roof = .5;
  if (hit == 1) { roof = step(tall, high); }
  float pick = fract(dice * 13.7);
  float top = fract(dice * 5.3);
${oneOf('wall', WALLS, [.5, .7, .85], 'pick')}${oneOf('tile', ROOFS, [.16, .34, .44, .78], 'top')}  vec2 hole = abs(fract(vec2(along / 1.9, high / 1.45)) - .5);
  float soft = pixel * .4;
  float pane = mix(acFall(.29 - soft, .30 + soft, hole.x) * acFall(.24 - soft, .25 + soft, hole.y), .28, smoothstep(.25, .8, pixel));
  float tree = step(.93, dice);
  acLamp = step(.62, fract(dice * 91.7 + floor(high / 1.45) * .37)) * pane * (1.0 - roof) * (1.0 - tree);
  acSun *= mix(smoothstep(-.02, .22, facing), 1.0, roof);
  acOpen = mix(mix(.62, .95, clamp(high / 4.0, 0.0, 1.0)), 1.0, roof);
  acWhite = roof;
  return mix(mix(mix(wall, ${glColor('#45636f')}, pane), tile, roof), mix(${glColor(L.olive)}, ${glColor(L.amber)}, step(.965, dice)), tree);
}
void getAlbedo() {
  vec3 ray = vAcFar.xyz - view_position;
  vec3 up = normalize(vNormalW);
  float away = length(ray);
  float pixel = away * uAcSkyLod.z;
  float fall = dot(up, ray) / (up.y * away);           // how fast the ray nears the ground
  if (vAcFar.w > ${n(FAR_TOP - .1)}) { fall = min(fall, -.004); }
  vec2 p = acPlace(vPositionW);
  float day = smoothstep(-.02, .06, uAcKeyDir.y);
  float wash = texture2DLod(uAcPaint, p * .0031, 0.0).r;
  // Hills are looked at from the campus: their crowns lie side by side around it and one above the other.
  vec2 off = p - vec2(64.0, 32.0);
  vec2 leaf = vec2(atan(off.x, off.y) * 45.2, (vPositionW.y + length(off) * .12) * .05);
  float grove = texture2DLod(uAcPaint, leaf * .21 + .37, log2(max(pixel * 3.2, 1.0))).r;
  float crown = texture2DLod(uAcPaint, leaf + vec2(1.9, -1.1) * grove, log2(max(pixel * 12.8, 1.0))).r;      // pushed about, or the picture would show its repeats
  float plain = smoothstep(1.4, 3.2, pixel);
  vec3 color = ${glColor('#b3aca2')};
  acSun = day;
  if (vAcKind < -.5) { color = ${glColor('#7ea4bd')}; acWhite = 0.0; }
  else if (vAcKind + (crown - .5) * .5 > .5) {
    color = mix(${glColor(WOOD[0])}, ${glColor(WOOD[1])}, smoothstep(.30, .65, crown * .5 + grove * .5));
    color = mix(color, ${glColor(WOOD[2])}, smoothstep(.50, .75, grove * 1.2 - crown * .2) * .8);
    acSun = day * smoothstep(-.1, .7, dot(up, uAcKeyDir)) * smoothstep(.10, .65, crown);
    acOpen = .85;
    acWhite = .5;
  } else {
    if (plain < 1.0) { color = mix(acLots(p, vAcFar.w, ray / away, fall, pixel), color, plain); }
    acSun = mix(acSun, day * .62, plain);
    acOpen = mix(acOpen, .92, plain);
    acWhite = mix(acWhite, .55, plain);
    acLamp = mix(acLamp, .05, plain) * uAcLight.z;
  }
  color *= (.90 + .20 * wash) * mix(1.0, .80, uAcWeather.x);
  dAlbedo = mix(acNight(mix(color, ${glColor(C.snow)}, acWhite * smoothstep(.15, .75, uAcWeather.y) * .85), 0.0), vec3(1.0, .66, .30), acLamp);
  acExtraLight = vec3(acLamp * 1.1);
}
float acKeyLight(vec3 normal, float facing) { return acSun; }
float acOtherLight() { return 0.0; }
` });
