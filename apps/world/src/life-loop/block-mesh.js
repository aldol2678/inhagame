// Many small coloured shapes as one mesh, so that a whole plant or workbench costs a single draw call.
// The first half is plain arithmetic; only blockEntity() and blockMaterial() touch the engine.
import * as pc from "playcanvas";

const RAD = Math.PI / 180;
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

/** Turns a point of a part by roll, then pitch, then yaw (degrees), about the middle of its foot. */
function turner({ yaw = 0, pitch = 0, roll = 0 }) {
  const [sy, cy, sp, cp, sr, cr] = [Math.sin(yaw * RAD), Math.cos(yaw * RAD), Math.sin(pitch * RAD), Math.cos(pitch * RAD), Math.sin(roll * RAD), Math.cos(roll * RAD)];
  return ([x, y, z]) => {
    const x1 = x * cr - y * sr, y1 = x * sr + y * cr, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
    return [x1 * cy + z2 * sy, y2, z2 * cy - x1 * sy];
  };
}
const ring = (sides, radius, y, turn = 0) => Array.from({ length: sides }, (_, i) => {
  const a = (i / sides) * Math.PI * 2 + turn;
  return [Math.sin(a) * radius, y, Math.cos(a) * radius];
});

/** Flat faces of a part, each a list of corners seen counter-clockwise from outside. */
function facesOf(part) {
  const [w, h, d] = part.size;
  if (part.shape === "prism") {
    // size: [radius at the foot, height, radius at the top]; `open` leaves the top out and shows the inside.
    const sides = part.sides ?? 8, foot = ring(sides, w, 0), top = ring(sides, d, h), faces = [];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, wall = [foot[i], foot[j], top[j], top[i]];
      faces.push(wall);
      if (part.open) faces.push([...wall].reverse());
    }
    faces.push([...foot].reverse());
    faces.push(part.open ? foot : top);
    return faces;
  }
  if (part.shape === "leaf") {
    // A pointed leaf, its two halves lifted by `h` from the rib in the middle. Seen from both sides.
    const tip = [0, h * .5, d / 2], stem = [0, 0, -d / 2], half = side => [[side * w / 2, h, d * .08], [side * w * .37, h * .8, -d * .24]];
    const [right, rightLow] = half(1), [left, leftLow] = half(-1), upper = [[tip, right, rightLow, stem], [tip, stem, leftLow, left]];
    return [...upper, ...upper.map(face => [...face].reverse())];
  }
  const taper = part.taper ?? 1, [x, z] = [w / 2, d / 2], [tx, tz] = Array.isArray(taper) ? [x * taper[0], z * taper[1]] : [x * taper, z * taper];
  const a = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]], b = [[-tx, h, tz], [tx, h, tz], [tx, h, -tz], [-tx, h, -tz]];
  return [[a[0], a[1], b[1], b[0]], [a[1], a[2], b[2], b[1]], [a[2], a[3], b[3], b[2]], [a[3], a[0], b[0], b[3]], b, [...a].reverse()];
}

/** A filled cushion: square in outline, thin at the seam. Smooth, so it carries its own normals. */
function pillow({ size: [w, h, d], sides = 28, rows = 8 }) {
  const power = (value, e) => Math.sign(value) * Math.abs(value) ** e, points = [], normals = [], triangles = [];
  for (let r = 0; r <= rows; r++) for (let s = 0; s < sides; s++) {
    const v = (r / rows - .5) * Math.PI, u = (s / sides) * Math.PI * 2, out = Math.cos(v) ** .55, ex = power(Math.sin(u), .45), ez = power(Math.cos(u), .45);
    points.push([w / 2 * out * ex, h / 2 + h / 2 * Math.sin(v), d / 2 * out * ez]);
    const n = [ex * Math.cos(v) * h, Math.sin(v) * (w + d) / 2, ez * Math.cos(v) * h], length = Math.hypot(...n) || 1;
    normals.push(n.map(value => value / length));
  }
  for (let r = 0; r < rows; r++) for (let s = 0; s < sides; s++) {
    const a = r * sides + s, b = r * sides + (s + 1) % sides, c = a + sides, e = b + sides;
    triangles.push([a, b, e], [a, e, c]);
  }
  return { points, normals, triangles };
}

/** One set of buffers for all parts. A part is { shape?, at, size, color, yaw?, pitch?, roll?, taper?, … }; `at` is the middle of its foot. */
export function blockGeometry(parts) {
  const positions = [], normals = [], colors = [], indices = [];
  for (const part of parts) {
    const turn = turner(part), [ox, oy, oz] = part.at, color = rgb(part.color);
    const put = (point, normal) => { positions.push(point[0] + ox, point[1] + oy, point[2] + oz); normals.push(...normal); colors.push(...color, 255); };
    if (part.shape === "pillow") {
      const { points, normals: directions, triangles } = pillow(part), first = positions.length / 3;
      points.forEach((point, i) => put(turn(point), turn(directions[i])));
      for (const triangle of triangles) indices.push(...triangle.map(i => first + i));
      continue;
    }
    for (const face of facesOf(part)) {
      const corners = face.map(turn), first = positions.length / 3;
      // Newell's sum: also right for a face whose first corners fall together, as at the tip of a blade.
      const n = [0, 0, 0];
      corners.forEach((p, i) => { const q = corners[(i + 1) % corners.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); });
      const length = Math.hypot(...n);
      if (length < 1e-9) continue;
      const normal = n.map(value => value / length);
      for (const corner of corners) put(corner, normal);
      for (let i = 1; i < corners.length - 1; i++) indices.push(first, first + i, first + i + 1);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), colors: new Uint8Array(colors), indices: new Uint16Array(indices) };
}

/** Its colours come from the mesh. `glow` lights a shape up by itself, for windows and markers. */
export function blockMaterial(name, { glow = 0 } = {}) {
  const material = new pc.StandardMaterial();
  material.name = name;
  material.diffuseVertexColor = true;
  material.vertexColorGamma = true;
  material.specular.set(0, 0, 0);
  material.gloss = .1;
  if (glow) { material.emissive.set(1, 1, 1); material.emissiveVertexColor = true; material.emissiveIntensity = glow; }
  material.update();
  return material;
}

/** The caller owns the material; the mesh goes with the entity. */
export function blockEntity({ app, name, parts, material, castShadows = false }) {
  const { positions, normals, colors, indices } = blockGeometry(parts), mesh = new pc.Mesh(app.graphicsDevice);
  mesh.setPositions(positions); mesh.setNormals(normals); mesh.setColors32(colors); mesh.setIndices(indices); mesh.update(pc.PRIMITIVE_TRIANGLES);
  const entity = new pc.Entity(name, app);
  entity.addComponent("render", { type: "asset", meshInstances: [new pc.MeshInstance(mesh, material)], castShadows, receiveShadows: true });
  return entity;
}
