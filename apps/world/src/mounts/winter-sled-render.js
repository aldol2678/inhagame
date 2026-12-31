import * as pc from 'playcanvas';
import { roadviewGroundHeight as height } from '../roadview-layout.js';
import { PLAYER_ORIGIN_Y } from '../player-dimensions.js';
import { VehicleShape, both } from './vehicle-shape.js';
import { addVehicleMesh } from './vehicle-mesh.js';

const INK = '#254567', GOLD = '#ffb22e';

// Shared runners and seat. The race draws its own rider, the campus seats the real avatar.
export function drawSledFrame(s, tint) {
  both(side => {
    const x = side * .39;
    s.tube([[x, .13, .83], [x, .13, -.59], [x, .22, -.85], [x, .44, -.96]], .078, INK);
    s.tube([[x, .42, -.96], [x, .49, -.77]], .071, GOLD);
  });
  s.block([0, .23, .02], [1.03, .17, 1.5], tint, .072);
  for (let i = -2; i <= 2; i++) s.block([0, .33, i * .28], [.93, .1, .23], '#b8734a', .03);
}

// The deck is .175 above the snow. The avatar's belly sits on it, feet stretched forward.
function riderFit(root, player) {
  const seat = [0, .125, -.105], feet = [[-.096, .18, .17], [.096, .18, .17]];
  let lastX = Infinity, lastZ = Infinity, lastYaw = Infinity;
  const pitch = (x, z, dx, dz) => {
    const grade = (height(x + dx, z + dz) - height(x - dx, z - dz)) / .7;
    return Math.abs(grade) <= .32 ? grade : 0;
  };
  return {
    seat, feet: () => feet,
    wings: [[-23, 12, -15], [-23, -12, 15]],
    wingShift: [.01, -.06, .27],
    // Align runners to the ordinary ground. Anime's extra lift is already applied per vertex.
    align() {
      const { x, z } = player.getLocalPosition(), q = player.getLocalRotation();
      const yaw = 2 * Math.atan2(q.y, q.w);
      if (Math.abs(lastX - x) + Math.abs(lastZ - z) < .06 && Math.abs(lastYaw - yaw) < .06) return;
      lastX = x; lastZ = z; lastYaw = yaw;
      const dx = Math.sin(yaw) * .35, dz = Math.cos(yaw) * .35;
      const along = pitch(x, z, dx, dz), across = pitch(x, z, dz, -dx);
      root.setLocalEulerAngles(-Math.atan(along) * 180 / Math.PI, 0, Math.atan(across) * 180 / Math.PI);
      seat[1] = .125 + seat[2] * along;
      for (const foot of feet) foot[1] = .18 + foot[2] * along + foot[0] * across;
    }
  };
}

function sledShape() {
  const shape = new VehicleShape();
  drawSledFrame(shape, '#ed4954');
  both(side => {
    shape.tube([[side * .39, .46, -.875], [side * .27, .72, -.185]], .027, INK);
    shape.tube([[side * .32, .72, -.185], [side * .14, .72, -.185]], .045, GOLD);
  });
  return shape;
}

export function createWinterSled(parent) {
  const root = new pc.Entity('Rider_WinterSled');
  parent.addChild(root);
  root.setLocalPosition(0, -PLAYER_ORIGIN_Y, 0);
  const frame = addVehicleMesh(root, 'winter_sled', sledShape);
  // Race runners point down -Z, campus avatars face +Z.
  frame.setLocalEulerAngles(0, 180, 0);
  frame.setLocalScale(.53, .53, .53);
  frame.setLocalPosition(0, -.026, 0);
  root.riderFit = riderFit(root, parent);
  return root;
}
