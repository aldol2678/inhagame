// Which instanced objects the camera can see, and which are near enough to
// deserve the full shape. Plain numbers in, plain index lists out.

const LEVEL = () => 0;

/** Reads the camera once per frame. `aspect` is width / height; `raise(x, z)` is how much higher the ground is drawn there. */
export function viewOf(camera, aspect, raise = LEVEL) {
  const lens = camera.camera, half = Math.tan(lens.fov * Math.PI / 360);
  const horizontal = lens.horizontalFov === true;
  return {
    eye: camera.getPosition(), forward: camera.forward, right: camera.right, up: camera.up,
    tanX: horizontal ? half : half * aspect, tanY: horizontal ? half / aspect : half, raise
  };
}

/**
 * @param {{x:number,y:number,z:number,radius:number}[]} spheres render-space bounds
 * @returns {{ near: number[], far: number[], key: string }}
 */
export function pickVisible(spheres, { eye, forward, right, up, tanX, tanY, raise = LEVEL }, farDistance = Infinity) {
  const near = [], far = [], sideX = Math.hypot(1, tanX), sideY = Math.hypot(1, tanY);
  spheres.forEach(({ x, y, z, radius }, i) => {
    const dx = x - eye.x, dy = y + raise(x, -z) - eye.y, dz = z - eye.z;
    const depth = dx * forward.x + dy * forward.y + dz * forward.z;
    if (depth < -radius) return;
    if (Math.abs(dx * right.x + dy * right.y + dz * right.z) > depth * tanX + radius * sideX) return;
    if (Math.abs(dx * up.x + dy * up.y + dz * up.z) > depth * tanY + radius * sideY) return;
    (depth > farDistance ? far : near).push(i);
  });
  return { near, far, key: `${near.join()}|${far.join()}` };
}
