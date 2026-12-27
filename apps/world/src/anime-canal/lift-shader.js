import * as pc from 'playcanvas';

// The campus is walked on a flat plane: feet, walls, routes, saves and other
// players all agree on it. The look keeps that plane and raises the picture
// instead. Every vertex is drawn higher or lower by the height of the ground
// under it, measured from where the player stands, so the player and the camera
// stay put and the hills move past them. Lights, shadows and painted maps are
// still worked out on the plane and travel with the surface.

/** One height per campus unit. Between the points the ground is made of flat triangles. */
export const LIFT_GRID = Object.freeze({ minX: -192, minZ: -192, columns: 513, rows: 449 });

const { minX, minZ, columns, rows } = LIFT_GRID;

// The same triangles as heightAt() in lift-field.js: split from the low corner to the high one.
// Shaders with a vertex transform of their own put these in and raise themselves.
export const LIFT_GLSL = `
uniform highp sampler2D uAcHeight;
uniform vec4 uAcLift;
float acHeight(vec3 world) {
  vec2 p = clamp(vec2(world.x - (${minX}.0), -world.z - (${minZ}.0)), vec2(0.0), vec2(${columns - 1}.0, ${rows - 1}.0));
  ivec2 i = min(ivec2(p), ivec2(${columns - 2}, ${rows - 2}));
  vec2 f = p - vec2(i);
  bool wide = f.x > f.y;
  float low = texelFetch(uAcHeight, i, 0).r, high = texelFetch(uAcHeight, i + ivec2(1), 0).r;
  float side = texelFetch(uAcHeight, i + (wide ? ivec2(1, 0) : ivec2(0, 1)), 0).r;
  return low + max(f.x, f.y) * (side - low) + min(f.x, f.y) * (high - side);
}
`;

export const LIFT_WGSL = `
var uAcHeight: texture_2d<uff>;
uniform uAcLift: vec4f;
fn acHeight(world: vec3f) -> f32 {
  let p = clamp(vec2f(world.x - (${minX}.0), -world.z - (${minZ}.0)), vec2f(0.0), vec2f(${columns - 1}.0, ${rows - 1}.0));
  let i = min(vec2i(p), vec2i(${columns - 2}, ${rows - 2}));
  let f = p - vec2f(i);
  let low = textureLoad(uAcHeight, i, 0).r;
  let high = textureLoad(uAcHeight, i + vec2i(1), 0).r;
  let side = textureLoad(uAcHeight, i + select(vec2i(0, 1), vec2i(1, 0), f.x > f.y), 0).r;
  return low + max(f.x, f.y) * (side - low) + min(f.x, f.y) * (high - side);
}
`;

// Paint, paving and lawns lie only 2 mm to 6 cm above each other. That is enough
// on two huge flat triangles; on hills made of many small ones a far-away road
// would flicker through its own markings. So the thin layers spread out a little
// with their distance: four times as far apart at a hundred units. What stands
// higher moves up as far as the uppermost layer. Houses do the same in their own
// shader: a paved floor would part from the top of the steps before it otherwise.
export const LAYERS = .06, SPREAD = .04;

// The engine's own line that turns a place in the world into a place on the
// screen, and ours. Shadow maps are drawn from the light on the flat plane.
//
// Whoever moves on bones is raised as a whole, by the ground under the feet:
// people stand upright on a slope. Raising every point of them by the ground
// below it would push their heads out of line with their shoes.
const HOOKS = {
  [pc.SHADERLANGUAGE_GLSL]: {
    functions: LIFT_GLSL,
    line: 'screenPos = matrix_viewProjection * posW;',
    lifted: `#ifdef SKIN
vec3 acFoot = matrix_model[3].xyz;
#else
vec3 acFoot = posW.xyz;
#endif
screenPos = matrix_viewProjection * vec4(posW.x, posW.y + uAcLift.x * (acHeight(acFoot) - uAcLift.y), posW.zw);
screenPos += matrix_viewProjection[1] * (uAcLift.x * clamp(posW.y, 0.0, ${LAYERS}) * ${SPREAD} * screenPos.w);`
  },
  [pc.SHADERLANGUAGE_WGSL]: {
    functions: LIFT_WGSL,
    line: 'screenPos = uniform.matrix_viewProjection * posW;',
    lifted: `#ifdef SKIN
let acFoot = uniform.matrix_model[3].xyz;
#else
let acFoot = posW.xyz;
#endif
screenPos = uniform.matrix_viewProjection * vec4f(posW.x, posW.y + uniform.uAcLift.x * (acHeight(acFoot) - uniform.uAcLift.y), posW.zw);
screenPos += uniform.matrix_viewProjection[1] * (uniform.uAcLift.x * clamp(posW.y, 0.0, ${LAYERS}) * ${SPREAD} * screenPos.w);`
  }
};

/** The engine's vertex transform with the lift worked in, or null if the engine has changed. */
export function liftedTransform(source, language) {
  const { functions, line, lifted } = HOOKS[language];
  if (source?.split(line).length !== 2) return null;
  const chosen = `\n#ifdef SHADOW_PASS\n${line}\n#else\n${lifted}\n#endif\n`;
  return `#ifndef SHADOW_PASS\n${functions}\n#endif\n${source.replace(line, () => chosen)}`;
}

/**
 * A program is built with fog or without. Today's clear days have none and the
 * look always has some haze, so changing over would build every program of the
 * campus again. From the first picture on, "no fog" is fog that begins beyond
 * the end of the world: the same picture, and one kind of program.
 */
export const NO_FOG = Object.freeze({ start: 2400, end: 9600 });
function keepOneKindOfFog({ fog }) {
  if (fog.type !== pc.FOG_NONE) return;
  fog.type = pc.FOG_LINEAR;
  Object.assign(fog, NO_FOG);
}

let installed = null, installationDevice = null;

function safely(work) {
  try { work(); } catch (error) { console.warn('Anime lift cleanup:', error); }
}

/**
 * Must run before the first picture: a shader keeps the text it was built from.
 * If setup fails, restore exactly what this installation changed. Once programs
 * have been compiled, retirement leaves a zero-gain height texture for those
 * programs until app destruction rather than disposing a texture still sampled.
 */
export function installLift(device, app = pc.Application.getApplication()) {
  if (installationDevice === device) return installed?.retired ? null : installed;
  const language = device.isWebGPU ? pc.SHADERLANGUAGE_WGSL : pc.SHADERLANGUAGE_GLSL;
  const chunks = pc.ShaderChunks.get(device, language);
  const originalTransform = chunks.get('transformVS');
  const lifted = liftedTransform(originalTransform, language);
  if (!lifted) return null; // No shader, texture, fog or scope side effects.

  const amount = device.scope.resolve('uAcLift'), height = device.scope.resolve('uAcHeight');
  const oldAmount = amount.value, oldHeight = height.value;
  let texture, ownedAmount, fogBefore = null, retired = false, disposed = false;
  const setLift = (gain, base) => {
    ownedAmount = [gain, base, 0, 0];
    amount.setValue(ownedAmount);
  };
  const fogHook = () => {
    const fog = app.scene?.fog;
    if (fog?.type !== pc.FOG_NONE) return;
    fogBefore = { type: fog.type, start: fog.start, end: fog.end };
    keepOneKindOfFog(app.scene);
  };
  const restoreFog = () => {
    const fog = app?.scene?.fog;
    // Do not replace weather or another owner's later fog.
    if (fogBefore && fog?.type === pc.FOG_LINEAR && fog.start === NO_FOG.start && fog.end === NO_FOG.end) {
      Object.assign(fog, fogBefore);
    }
    fogBefore = null;
  };
  const retire = () => {
    if (retired || disposed) return;
    retired = true;
    safely(() => { if (amount.value === ownedAmount) setLift(0, 0); });
    safely(() => app?.off('prerender', fogHook));
    safely(restoreFog);
  };
  // Also used before the first picture on a partially failed setup.
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    safely(() => app?.off('prerender', fogHook));
    safely(() => app?.off('destroy', dispose));
    safely(restoreFog);
    safely(() => { if (chunks.get('transformVS') === lifted) chunks.set('transformVS', originalTransform); });
    safely(() => { if (amount.value === ownedAmount) amount.setValue(oldAmount); });
    safely(() => { if (height.value === texture) height.setValue(oldHeight); });
    safely(() => texture?.destroy());
    if (installationDevice === device) { installed = null; installationDevice = null; }
  };

  try {
    texture = new pc.Texture(device, {
      name: 'AnimeLiftHeights', width: columns, height: rows, format: pc.PIXELFORMAT_R32F, mipmaps: false,
      minFilter: pc.FILTER_NEAREST, magFilter: pc.FILTER_NEAREST,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
      levels: [new Float32Array(columns * rows)]
    });
    height.setValue(texture);
    setLift(0, 0);
    chunks.set('transformVS', lifted);
    app?.on('prerender', fogHook);
    app?.on('destroy', dispose);
    const handle = Object.freeze({
      setHeights(heights) { if (!retired && !disposed) { texture.lock().set(heights); texture.unlock(); } },
      /** Gain 0 draws the flat campus, 1 its full height. */
      setLift(gain, base) { if (!retired && !disposed) setLift(gain, base); },
      retire,
      get retired() { return retired || disposed; }
    });
    installationDevice = device;
    installed = handle;
    return handle;
  } catch (error) {
    dispose();
    throw error;
  }
}

/** A retired shader remains bound neutrally for cached programs, but cannot start a new look. */
export const installedLift = () => installed?.retired ? null : installed;
