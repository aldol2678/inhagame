import * as pc from 'playcanvas';

/**
 * The engine decides what the camera can see, and where a name tag belongs on
 * the screen, from positions on the flat plane. This puts both in step with the
 * raised picture. Shadow cameras are other cameras and stay on the plane.
 */
export function createLiftView({ camera, field, amount }) {
  const lens = camera.camera, { frustum } = lens.camera;
  const seesBox = frustum.containsAabb, seesBall = frustum.containsSphere, toScreen = lens.worldToScreen;
  const box = new pc.BoundingBox(), ball = new pc.BoundingSphere(), place = new pc.Vec3(), range = [0, 0];

  // `amount` is live: gain and base change from frame to frame.
  const middle = (x0, z0, x1, z1) => {
    field.rangeOver(x0, z0, x1, z1, range);
    return amount.gain * ((range[0] + range[1]) / 2 - amount.base);
  };
  function containsAabb(aabb) {
    if (!amount.gain) return seesBox.call(frustum, aabb);
    const { center: c, halfExtents: h } = aabb, up = middle(c.x - h.x, -c.z - h.z, c.x + h.x, -c.z + h.z);
    box.center.set(c.x, c.y + up, c.z);
    box.halfExtents.set(h.x, h.y + amount.gain * (range[1] - range[0]) / 2, h.z);
    return seesBox.call(frustum, box);
  }
  function containsSphere(sphere) {
    if (!amount.gain) return seesBall.call(frustum, sphere);
    const { center: c, radius: r } = sphere, up = middle(c.x - r, -c.z - r, c.x + r, -c.z + r);
    ball.center.set(c.x, c.y + up, c.z);
    ball.radius = r + amount.gain * (range[1] - range[0]) / 2;
    return seesBall.call(frustum, ball);
  }
  function worldToScreen(world, out) {
    if (!amount.gain) return toScreen.call(lens, world, out);
    place.set(world.x, world.y + amount.gain * (field.heightAt(world.x, -world.z) - amount.base), world.z);
    return toScreen.call(lens, place, out);
  }
  return {
    attach() { Object.assign(frustum, { containsAabb, containsSphere }); lens.worldToScreen = worldToScreen; },
    // The class's own methods show through again.
    detach() { delete frustum.containsAabb; delete frustum.containsSphere; delete lens.worldToScreen; }
  };
}
