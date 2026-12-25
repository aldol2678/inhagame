// JSL-F · floor numbers, room names and directories drawn as our own text.
//
// One small canvas atlas per room, one mesh and one material, destroyed with the room root. Wording
// and layout are ours: no photographed sign, logo or school typeface is used.

import * as pc from "playcanvas";

const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const STYLE = Object.freeze({
  plate: { back: "#22344a", ink: "#f6f8fb" },
  dark: { back: "#1d2023", ink: "#ffffff" },
  small: { back: "#e9e7de", ink: "#3b4046" },
  header: { back: "#2563a8", ink: "#ffffff" },
  number: { back: "#f2f0e8", ink: "#22344a" },
  directory: { back: "#22344a", ink: "#dfe7ef" },
  pad: { back: "#ffcf6a", ink: "#3a2c08" },
  "pad-here": { back: "#5d666d", ink: "#dfe3e6" }
});
const PX = 150, WIDTH = 1024, GAP = 4;

/** Shelf-pack the plates into one atlas; returns pixel rectangles (engine-free, unit tested). */
export function packSigns(signs, { px = PX, width = WIDTH, gap = GAP } = {}) {
  const cells = signs.map((sign, index) => ({ index, w: Math.min(width - gap, Math.round(sign.size[0] * px)), h: Math.max(24, Math.round(sign.size[1] * px)) }));
  let x = 0, y = 0, row = 0;
  for (const cell of [...cells].sort((a, b) => b.h - a.h || a.index - b.index)) {
    if (x + cell.w + gap > width) { x = 0; y += row + gap; row = 0; }
    cell.x = x; cell.y = y;
    x += cell.w + gap; row = Math.max(row, cell.h);
  }
  return { cells, width, height: Math.max(1, y + row) };
}

// Room roots mirror Z, so the reading direction runs along these local axes (see interior-renderer).
const RIGHT = { "+z": [-1, 0, 0], "-z": [1, 0, 0], "+x": [0, 0, 1], "-x": [0, 0, -1], "+y": [1, 0, 0] };
const NORMAL = { "+z": [0, 0, 1], "-z": [0, 0, -1], "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0] };

/** Corner positions bottom-left, bottom-right, top-right, top-left as the reader sees them. */
export function signCorners({ at, size: [w, h], face }) {
  const r = RIGHT[face], u = face === "+y" ? [0, 0, 1] : [0, 1, 0];
  const corner = (a, c) => at.map((v, i) => v + r[i] * a * w / 2 + u[i] * c * h / 2);
  return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
}

function drawSign(ctx, sign, { x, y, w, h }) {
  const style = STYLE[sign.style] ?? STYLE.plate;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = style.back; ctx.fillRect(x, y, w, h);
  ctx.textBaseline = "middle";
  if (sign.style === "directory") {
    const line = h / sign.lines.length;
    sign.lines.forEach((text, i) => {
      const [floor, subject] = text.split("|"), here = floor.startsWith("▶"), cy = y + line * (i + 0.5);
      if (here) { ctx.fillStyle = "#ffbf47"; ctx.fillRect(x, y + line * i, w, line); }
      ctx.fillStyle = here ? "#22344a" : style.ink;
      ctx.font = `bold ${Math.round(line * 0.72)}px ${FONT}`;
      ctx.textAlign = "left"; ctx.fillText(floor.replace("▶", "").trim(), x + w * 0.05, cy);
      ctx.font = `${here ? "bold " : ""}${Math.round(line * 0.62)}px ${FONT}`;
      ctx.fillText(subject, x + w * 0.25, cy, w * 0.72);
    });
  } else {
    ctx.fillStyle = style.ink; ctx.textAlign = "center";
    const line = h / sign.lines.length;
    ctx.font = `bold ${Math.round(line * 0.68)}px ${FONT}`;
    sign.lines.forEach((text, i) => ctx.fillText(text, x + w / 2, y + line * (i + 0.53), w * 0.92));
  }
  ctx.restore();
}

export function buildFloorSigns(root, signs, name) {
  if (typeof document === "undefined") return null; // Node scene tests have no canvas
  const atlas = packSigns(signs);
  const canvas = document.createElement("canvas");
  canvas.width = atlas.width; canvas.height = atlas.height;
  const ctx = canvas.getContext("2d");
  signs.forEach((sign, i) => drawSign(ctx, sign, atlas.cells[i]));
  const device = pc.Application.getApplication().graphicsDevice;
  const texture = new pc.Texture(device, { width: canvas.width, height: canvas.height, mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
  texture.anisotropy = 4;
  texture.setSource(canvas);
  const material = new pc.StandardMaterial();
  material.name = "jeongseok-floor-signs";
  material.diffuse = new pc.Color(0.2, 0.2, 0.2); material.diffuseMap = texture;
  material.emissive = new pc.Color(0.9, 0.9, 0.9); material.emissiveMap = texture;
  material.update();
  const positions = [], normals = [], uvs = [], indices = [];
  signs.forEach((sign, i) => {
    const c = signCorners(sign), n = NORMAL[sign.face], cell = atlas.cells[i], base = positions.length / 3;
    for (const p of c) { positions.push(...p); normals.push(...n); }
    // Canvas uploads are not flipped, so v grows downwards like the canvas rows: the bottom corners
    // sample the lower edge of the cell.
    const u0 = cell.x / atlas.width, u1 = (cell.x + cell.w) / atlas.width, v0 = (cell.y + cell.h) / atlas.height, v1 = cell.y / atlas.height;
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    // Wind each plate so that its local face normal agrees with the side it is read from.
    const e1 = c[1].map((v, k) => v - c[0][k]), e2 = c[3].map((v, k) => v - c[0][k]);
    const cross = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const front = cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] > 0;
    indices.push(...(front ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(k => base + k));
  });
  const mesh = pc.createMesh(device, positions, { normals, uvs, indices });
  const entity = new pc.Entity(name);
  entity.addComponent("render", { type: "asset", castShadows: false, meshInstances: [new pc.MeshInstance(mesh, material)] });
  root.addChild(entity);
  entity.on("destroy", () => { mesh.destroy(); material.destroy(); texture.destroy(); });
  return entity;
}
