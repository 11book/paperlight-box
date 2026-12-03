import * as THREE from "three";

/* 把 Canvas 画出来的剪纸，真的"切"成有厚度的纸：
   读 alpha 通道 → marching squares 找轮廓 → 内外轮廓配对 → 带倒角挤出。
   这样从侧面看，每一层纸都有自己的纸边和倒角高光，不再是贴图。 */

const EDGE_PAIRS = [
  [],                 // 0000
  [[3, 0]],           // 0001 TL
  [[0, 1]],           // 0010 TR
  [[3, 1]],           // 0011 TL+TR
  [[1, 2]],           // 0100 BR
  [[3, 0], [1, 2]],   // 0101 TL+BR
  [[0, 2]],           // 0110 TR+BR
  [[3, 2]],           // 0111 TL+TR+BR
  [[2, 3]],           // 1000 BL
  [[0, 2]],           // 1001 TL+BL
  [[0, 1], [2, 3]],   // 1010 TR+BL
  [[1, 2]],           // 1011 TL+TR+BL
  [[1, 3]],           // 1100 BR+BL
  [[0, 1]],           // 1101 TL+BR+BL
  [[3, 2]],           // 1110 TR+BR+BL
  [],                 // 1111
];

function edgePoint(edge, x, y) {
  // edge: 0=上 1=右 2=下 3=左，取格子边的中点
  if (edge === 0) return [x + 0.5, y];
  if (edge === 1) return [x + 1, y + 0.5];
  if (edge === 2) return [x + 0.5, y + 1];
  return [x, y + 0.5];
}

function key(p) {
  return `${Math.round(p[0] * 1000)}_${Math.round(p[1] * 1000)}`;
}

/* 从 alpha 图里取轮廓（像素坐标） */
function traceContours(mask, w, h) {
  const segs = [];
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : mask[y * w + x]);

  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const idx =
        (at(x, y) ? 8 : 0) |
        (at(x + 1, y) ? 4 : 0) |
        (at(x + 1, y + 1) ? 2 : 0) |
        (at(x, y + 1) ? 1 : 0);
      const pairs = EDGE_PAIRS[idx];
      for (const [e0, e1] of pairs) {
        segs.push([edgePoint(e0, x, y), edgePoint(e1, x, y)]);
      }
    }
  }

  // 把线段接成回路
  const adj = new Map();
  for (const [a, b] of segs) {
    const ka = key(a), kb = key(b);
    if (!adj.has(ka)) adj.set(ka, { p: a, n: [] });
    if (!adj.has(kb)) adj.set(kb, { p: b, n: [] });
    adj.get(ka).n.push(kb);
    adj.get(kb).n.push(ka);
  }

  const used = new Set();
  const loops = [];

  for (const [k0, node] of adj) {
    if (used.has(k0)) continue;
    const loop = [node.p];
    let cur = k0;
    let guard = 0;
    while (guard++ < 200000) {
      used.add(cur);
      const nb = adj.get(cur).n.filter((n) => !used.has(n));
      if (!nb.length) break;
      // 优先走第一条未用的邻边
      const next = nb[0];
      cur = next;
      loop.push(adj.get(cur).p);
      if (cur === k0) break;
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

function area(loop) {
  let s = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

/* 道格拉斯-普克：轮廓抽稀，别把上万个点全塞进几何体 */
function rdp(points, eps) {
  if (points.length < 4) return points;
  const first = points[0], last = points[points.length - 1];
  let maxD = -1, idx = 0;
  const dx = last[0] - first[0], dy = last[1] - first[1];
  const len = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const d = Math.abs(dy * p[0] - dx * p[1] + last[0] * first[1] - last[1] * first[0]) / len;
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps) {
    const l = rdp(points.slice(0, idx + 1), eps);
    const r = rdp(points.slice(idx), eps);
    return l.slice(0, -1).concat(r);
  }
  return [first, last];
}

function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const hit = (yi > pt[1]) !== (yj > pt[1]) &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/* 主函数：返回 { shapes } */
export function paperShapesFromCanvas(canvas, worldW, worldH, { maxW = 420 } = {}) {
  const scale = Math.min(1, maxW / canvas.width);
  const w = Math.max(8, Math.round(canvas.width * scale));
  const h = Math.max(8, Math.round(canvas.height * scale));

  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.drawImage(canvas, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h).data;

  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    mask[i] = img[i * 4 + 3] > 40 ? 1 : 0;
  }

  let loops = traceContours(mask, w, h).map((l) => rdp(l, 0.9));

  // 像素 → 世界坐标
  const toWorld = (p) => [
    (p[0] / w - 0.5) * worldW,
    -(p[1] / h - 0.5) * worldH,
  ];
  loops = loops.map((l) => l.map(toWorld)).filter((l) => l.length >= 3);

  const withArea = loops.map((l) => ({ l, a: area(l) }));
  withArea.sort((x, y) => Math.abs(y.a) - Math.abs(x.a));

  const outers = [];
  const holesOf = new Map();
  for (const item of withArea) {
    let parent = null;
    for (const o of outers) {
      if (Math.abs(o.a) > Math.abs(item.a) && pointInPolygon(item.l[0], o.l)) { parent = o; break; }
    }
    if (parent) {
      if (!holesOf.has(parent)) holesOf.set(parent, []);
      holesOf.get(parent).push(item.l);
    } else {
      outers.push(item);
    }
  }

  const shapes = [];
  for (const o of outers) {
    if (Math.abs(o.a) < 0.00002) continue;
    const shape = new THREE.Shape(o.l.map((p) => new THREE.Vector2(p[0], p[1])));
    const hs = holesOf.get(o) || [];
    for (const hl of hs) {
      if (Math.abs(area(hl)) < 0.00001) continue;
      shape.holes.push(new THREE.Path(hl.map((p) => new THREE.Vector2(p[0], p[1]))));
    }
    shapes.push(shape);
  }
  return shapes;
}

/* 组装成有厚度的一层纸 */
export function buildPaperMesh(canvas, worldW, worldH, {
  thickness = 0.0026,
  paperColor = 0xefe2c8,
  roughness = 0.72,
} = {}) {
  const bev = thickness * 0.32;
  const shapes = paperShapesFromCanvas(canvas, worldW, worldH);
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: paperColor,
    roughness,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  for (const shape of shapes) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: bev,
      bevelSize: bev,
      bevelSegments: 1,
      steps: 1,
      curveSegments: 2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, count: shapes.length, frontZ: thickness / 2 + bev };
}
