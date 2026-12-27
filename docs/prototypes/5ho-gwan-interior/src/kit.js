// ================= 내부 구현 공용 도구 (v02.9) =================
// 사진은 형태·색감·배치 참고용이다. 모든 텍스처는 아래 캔버스 함수가 새로 그린다 (사진·로고·실제 공지 문구 없음).

// 같은 모양 여러 개를 드로우콜 1번으로 그린다. items: [{ p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz] }]
function inst(geo, mat, items, info) {
  const m = new InstancedMesh(geo, mat, items.length);
  const d = new Object3D();
  d.rotation.order = 'YXZ';
  items.forEach((it, i) => {
    const r = it.r || [0, 0, 0], s = it.s || [1, 1, 1];
    d.position.set(it.p[0], it.p[1], it.p[2]);
    d.rotation.set(r[0], r[1], r[2]);
    d.scale.set(s[0], s[1], s[2]);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  if (info) { m.userData.info = info; pickables.push(m); }
  scene.add(m);
  return m;
}

// 부품 하나(로컬 좌표)를 여러 자리(ry만 회전)에 놓은 인스턴스 목록으로 바꾼다.
function placeParts(spots, parts) {
  const out = [];
  for (const s of spots) {
    const c = Math.cos(s.ry || 0), n = Math.sin(s.ry || 0);
    for (const q of parts) {
      const [x, y, z] = q.p, r = q.r || [0, 0, 0];
      out.push({ p: [s.x + x * c + z * n, (s.y || 0) + y, s.z - x * n + z * c], r: [r[0], r[1] + (s.ry || 0), r[2]], s: q.s });
    }
  }
  return out;
}

// 재현 가능한 난수 — 새로고침해도 같은 무늬가 나온다.
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  if (repeat) { t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

function speckle(g, w, h, rnd, n, colors, sx, sy) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(rnd() * colors.length) | 0]; g.fillRect(rnd() * w, rnd() * h, sx * (0.4 + rnd()), sy * (0.4 + rnd())); }
}

// 둥근 모서리 판 (XY 평면, 두께 t는 +Z). holes: [[x, y, w, h], ...] — 캡슐 모양 구멍
function roundedPlate(w, h, r, t, holes) {
  const path = (P, x, y, ww, hh, rr) => {
    P.moveTo(x + rr, y); P.lineTo(x + ww - rr, y); P.quadraticCurveTo(x + ww, y, x + ww, y + rr);
    P.lineTo(x + ww, y + hh - rr); P.quadraticCurveTo(x + ww, y + hh, x + ww - rr, y + hh);
    P.lineTo(x + rr, y + hh); P.quadraticCurveTo(x, y + hh, x, y + hh - rr);
    P.lineTo(x, y + rr); P.quadraticCurveTo(x, y, x + rr, y);
    return P;
  };
  const s = path(new Shape(), -w / 2, -h / 2, w, h, r);
  for (const q of holes || []) s.holes.push(path(new Path(), q[0] - q[2] / 2, q[1] - q[3] / 2, q[2], q[3], q[3] / 2));
  return new ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 5 });
}

function tubeThrough(points, radius, segs, radial) {
  return new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.12), segs, radius, radial || 6, false);
}
