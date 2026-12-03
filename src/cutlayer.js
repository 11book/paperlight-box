/* 剪纸图层：用 Canvas 2D 直接"刻"，不用 AI 出图。
   边缘是矢量级干净、只有三个颜色、可逐层调，且没有任何素材授权问题。
   色板：墨青 #13313a · 次墨 #1c424c · 朱砂 #c8452c · 纸口 #f7ecd6 */

const PAL = {
  ink: "#0f2b33",
  inkSoft: "#1a4954",
  inkLight: "#2c6572",
  verm: "#c8452c",
  edge: "#e6d7b8",
};

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas2d(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.lineJoin = "round";
  g.lineCap = "round";
  return { c, g };
}

/* 刻刀口：填充后在轮廓走一道纸色细线（纸被切开露出的白边） */
function carve(g, W, color, lineW = 0.0020) {
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = PAL.edge;
  g.lineWidth = Math.max(1.2, W * lineW);
  g.stroke();
}

/* ---------------- 远山 + 日 ---------------- */
function makeFar(W = 1400, H = 1750) {
  const { c, g } = canvas2d(W, H);
  const r = rng(11);

  // 最远一层：淡墨，山脊细碎
  const base1 = H * 0.40;
  g.beginPath();
  g.moveTo(0, H);
  const n1 = 11;
  for (let i = 0; i <= n1; i++) {
    const x = (W * i) / n1;
    const peak = i % 2 ? H * (0.075 + r() * 0.06) : H * 0.018;
    g.lineTo(x, base1 - peak);
    g.lineTo(x + W / n1 / 2, base1 - peak - H * 0.02 * r());
  }
  g.lineTo(W, H);
  g.closePath();
  carve(g, W, PAL.inkLight);

  // 主山：三座，脊线上带缺口，不画成规矩的三角
  const base2 = H * 0.50;
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, base2);
  const peaks = [0.16, 0.40, 0.63, 0.86];
  for (let i = 0; i < peaks.length; i++) {
    const cx = W * peaks[i];
    const hgt = H * (0.19 + r() * 0.09);
    g.lineTo(cx - W * 0.13, base2);
    g.lineTo(cx - W * 0.055, base2 - hgt * 0.55);
    g.lineTo(cx - W * 0.02, base2 - hgt * 0.9);
    g.lineTo(cx + W * 0.012, base2 - hgt);
    g.lineTo(cx + W * 0.045, base2 - hgt * 0.72);
    g.lineTo(cx + W * 0.09, base2 - hgt * 0.5);
    g.lineTo(cx + W * 0.15, base2);
  }
  g.lineTo(W, base2);
  g.lineTo(W, H);
  g.closePath();
  carve(g, W, PAL.inkSoft);

  // 山里的透光雾带
  g.globalCompositeOperation = "destination-out";
  for (let k = 0; k < 2; k++) {
    const y = H * (0.70 + k * 0.06);
    g.beginPath();
    g.moveTo(W * 0.08, y);
    g.bezierCurveTo(W * 0.36, y - H * 0.018, W * 0.64, y + H * 0.014, W * 0.94, y - H * 0.01);
    g.lineWidth = H * 0.010;
    g.strokeStyle = "#000";
    g.stroke();
  }
  g.globalCompositeOperation = "source-over";

  // 日：实心朱砂 + 一条斜切的透光缝
  const sunX = W * 0.72, sunY = H * 0.22, sunR = W * 0.075;
  g.beginPath();
  g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  carve(g, W, PAL.verm, 0.0035);
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(sunX - sunR * 0.9, sunY + sunR * 0.3);
  g.lineTo(sunX + sunR * 0.9, sunY - sunR * 0.35);
  g.lineWidth = sunR * 0.13;
  g.strokeStyle = "#000";
  g.stroke();
  g.globalCompositeOperation = "source-over";

  // 两只飞鸟：极简的剪刀口
  for (const [bx, by, bs] of [[W * 0.26, H * 0.20, W * 0.035], [W * 0.36, H * 0.16, W * 0.024]]) {
    g.beginPath();
    g.moveTo(bx - bs, by + bs * 0.25);
    g.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.35, bx, by + bs * 0.1);
    g.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.35, bx + bs, by + bs * 0.25);
    g.lineWidth = Math.max(2, W * 0.004);
    g.strokeStyle = PAL.ink;
    g.stroke();
    g.strokeStyle = PAL.edge;
    g.lineWidth = Math.max(1.5, W * 0.002);
    g.stroke();
  }

  return inkGrain(c, 0.15);
}

/* ---------------- 海与栈桥 ---------------- */
function makeSea(W = 1400, H = 1750) {
  const { c, g } = canvas2d(W, H);
  const r = rng(23);

  // 海面：上沿是一串浪头，位置压低，让天留够
  const top = H * 0.52;
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, top + H * 0.02);
  const waves = 6;
  for (let i = 0; i < waves; i++) {
    const x0 = (W * i) / waves;
    const x1 = (W * (i + 1)) / waves;
    const hh = H * (0.016 + r() * 0.028);
    g.quadraticCurveTo((x0 + x1) / 2 - W * 0.04, top - hh, x1, top + H * 0.008);
  }
  g.lineTo(W, H);
  g.closePath();
  carve(g, W, PAL.ink, 0.0045);

  // 浪纹：一圈圈掏空
  g.globalCompositeOperation = "destination-out";
  for (let row = 0; row < 4; row++) {
    const y = H * (0.64 + row * 0.075);
    for (let i = 0; i < 7; i++) {
      const x = W * (0.06 + i * 0.145) + (row % 2) * W * 0.05;
      const rr = W * (0.030 + r() * 0.018);
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        g.arc(x, y + k * H * 0.008, rr + k * W * 0.016, Math.PI * 1.02, Math.PI * 1.66);
        g.lineWidth = W * 0.0058;
        g.strokeStyle = "#000";
        g.stroke();
      }
    }
  }
  g.globalCompositeOperation = "source-over";

  // 栈桥：贴着水面，桥桩插进浪里
  const bx = W * 0.43, deckY = H * 0.525, bw = W * 0.50, bh = H * 0.024;
  g.beginPath();
  g.roundRect(bx, deckY, bw, bh, bh / 2);
  carve(g, W, PAL.verm, 0.0035);

  for (let i = 0; i < 5; i++) {
    const x = bx + W * 0.06 + (i * (bw - W * 0.12)) / 4;
    g.beginPath();
    g.roundRect(x - W * 0.0065, deckY + bh, W * 0.013, H * 0.075, W * 0.004);
    carve(g, W, PAL.verm, 0.003);
  }

  // 栏杆：横梁 + 七根立柱
  const ry = deckY - H * 0.062;
  g.beginPath();
  g.roundRect(bx + W * 0.012, ry, bw - W * 0.024, H * 0.010, H * 0.0045);
  carve(g, W, PAL.verm, 0.003);
  for (let i = 0; i < 7; i++) {
    const x = bx + W * 0.025 + (i * (bw - W * 0.05)) / 6;
    g.beginPath();
    g.roundRect(x - W * 0.0032, ry, W * 0.0064, deckY - ry, W * 0.0026);
    g.fillStyle = PAL.verm;
    g.fill();
  }

  return inkGrain(c, 0.14);
}

/* ---------------- 前景枝叶 ---------------- */
function leafShape(g, x, y, len, wid, ang) {
  g.beginPath();
  g.moveTo(x, y);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const px = -dy, py = dx;
  g.quadraticCurveTo(x + dx * len * 0.45 + px * wid, y + dy * len * 0.45 + py * wid, x + dx * len, y + dy * len);
  g.quadraticCurveTo(x + dx * len * 0.45 - px * wid, y + dy * len * 0.45 - py * wid, x, y);
}

function makeLeaf(W = 1400, H = 1750) {
  const { c, g } = canvas2d(W, H);
  const r = rng(37);

  // 两条主藤只贴着左、右边缘长，绝不横穿画面
  const stems = [
    { x: W * 0.03, y: H * 1.02, dir: 1 },
    { x: W * 0.97, y: H * 1.02, dir: -1 },
  ];
  for (const s of stems) {
    g.beginPath();
    g.moveTo(s.x, s.y);
    g.bezierCurveTo(s.x + s.dir * W * 0.10, H * 0.70, s.x - s.dir * W * 0.04, H * 0.34, s.x + s.dir * W * 0.05, H * 0.02);
    g.strokeStyle = PAL.ink;
    g.lineWidth = W * 0.014;
    g.stroke();
    g.strokeStyle = PAL.edge;
    g.lineWidth = W * 0.0035;
    g.stroke();
  }

  // 叶子只落在左右两条窄带和下方两角
  const spots = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = i / 14;
    const y = H * (0.06 + t * 0.88);
    const x = side < 0 ? W * (0.02 + r() * 0.13) : W * (0.85 + r() * 0.13);
    spots.push([x, y, side]);
  }
  spots.push([W * 0.09, H * 0.95, -1], [W * 0.90, H * 0.96, 1], [W * 0.17, H * 0.99, -1], [W * 0.83, H * 0.99, 1]);

  for (const [x, y, side] of spots) {
    const len = W * (0.085 + r() * 0.055);
    const wid = len * (0.30 + r() * 0.1);
    const ang = (side < 0 ? 0.28 : Math.PI - 0.28) + (r() - 0.5) * 0.55;
    leafShape(g, x, y, len, wid, ang);
    carve(g, W, PAL.ink, 0.0032);

    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len * 0.8, y + Math.sin(ang) * len * 0.8);
    g.lineWidth = W * 0.003;
    g.strokeStyle = "#000";
    g.stroke();
    g.globalCompositeOperation = "source-over";
  }

  // 顶上一条细枝，只在两端垂叶，中间留空
  g.beginPath();
  g.moveTo(W * 0.02, H * 0.03);
  g.bezierCurveTo(W * 0.1, H * 0.13, W * 0.16, H * 0.10, W * 0.20, H * 0.20);
  g.moveTo(W * 0.98, H * 0.03);
  g.bezierCurveTo(W * 0.90, H * 0.13, W * 0.84, H * 0.10, W * 0.80, H * 0.20);
  g.strokeStyle = PAL.ink;
  g.lineWidth = W * 0.010;
  g.stroke();
  g.strokeStyle = PAL.edge;
  g.lineWidth = W * 0.0028;
  g.stroke();

  for (const [x, y] of [[W * 0.16, H * 0.10], [W * 0.84, H * 0.10]]) {
    const len = W * (0.055 + r() * 0.02);
    leafShape(g, x, y, len, len * 0.32, Math.PI * 0.62);
    carve(g, W, PAL.ink, 0.003);
  }

  // 花：五瓣，朱砂，只做点缀
  for (const [fx, fy, fs] of [[W * 0.13, H * 0.36, W * 0.045], [W * 0.87, H * 0.70, W * 0.038]]) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      g.beginPath();
      g.arc(fx + Math.cos(a) * fs * 0.95, fy + Math.sin(a) * fs * 0.95, fs * 0.46, 0, Math.PI * 2);
      carve(g, W, PAL.verm, 0.0026);
    }
    g.beginPath();
    g.arc(fx, fy, fs * 0.26, 0, Math.PI * 2);
    carve(g, W, PAL.ink, 0.002);
  }

  // 前景岸：底部一条，挖几道草口
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, H * 0.925);
  for (let i = 0; i < 14; i++) {
    const x0 = (W * i) / 14, x1 = (W * (i + 1)) / 14;
    g.quadraticCurveTo((x0 + x1) / 2, H * (0.905 + r() * 0.02), x1, H * 0.928);
  }
  g.lineTo(W, H);
  g.closePath();
  carve(g, W, PAL.ink, 0.004);

  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 9; i++) {
    const x = W * (0.04 + i * 0.11);
    g.beginPath();
    g.moveTo(x, H * 0.925);
    g.lineTo(x + W * 0.012, H * 0.955);
    g.lineWidth = W * 0.010;
    g.strokeStyle = "#000";
    g.stroke();
  }
  g.globalCompositeOperation = "source-over";

  return inkGrain(c, 0.12);
}

/* ---------------- 纸偶：小侠 ---------------- */
function makeBoy(W = 900, H = 1300) {
  const { c, g } = canvas2d(W, H);
  const cx = W * 0.5;

  // 腿：两条厚裤腿，中间留一道缝
  for (const dx of [-0.145, 0.015]) {
    g.beginPath();
    g.roundRect(cx + W * dx, H * 0.635, W * 0.125, H * 0.255, W * 0.022);
    carve(g, W, PAL.ink, 0.004);
  }

  // 鞋
  for (const x of [cx - W * 0.165, cx + W * 0.012]) {
    g.beginPath();
    g.roundRect(x, H * 0.875, W * 0.17, H * 0.048, H * 0.024);
    carve(g, W, PAL.ink, 0.004);
  }

  // 上衣：短褂
  g.beginPath();
  g.moveTo(cx - W * 0.18, H * 0.44);
  g.quadraticCurveTo(cx - W * 0.205, H * 0.315, cx - W * 0.13, H * 0.305);
  g.lineTo(cx + W * 0.125, H * 0.305);
  g.quadraticCurveTo(cx + W * 0.20, H * 0.315, cx + W * 0.178, H * 0.44);
  g.lineTo(cx + W * 0.168, H * 0.655);
  g.lineTo(cx - W * 0.168, H * 0.655);
  g.closePath();
  carve(g, W, PAL.verm, 0.0045);

  // 对襟 + 盘扣
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(cx + W * 0.01, H * 0.31);
  g.lineTo(cx + W * 0.01, H * 0.655);
  g.lineWidth = W * 0.007;
  g.strokeStyle = "#000";
  g.stroke();
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(cx + W * 0.01, H * (0.36 + i * 0.072), W * 0.014, 0, Math.PI * 2);
    g.lineWidth = W * 0.0055;
    g.stroke();
  }
  g.globalCompositeOperation = "source-over";

  // 手臂：垂在身侧，略微外张
  g.beginPath();
  g.roundRect(cx - W * 0.225, H * 0.365, W * 0.052, H * 0.245, W * 0.026);
  carve(g, W, PAL.verm, 0.0038);
  g.beginPath();
  g.roundRect(cx + W * 0.172, H * 0.365, W * 0.052, H * 0.245, W * 0.026);
  carve(g, W, PAL.verm, 0.0038);

  // 脖子
  g.beginPath();
  g.roundRect(cx + W * 0.005, H * 0.275, W * 0.07, H * 0.04, W * 0.018);
  carve(g, W, PAL.verm, 0.002);

  // 头：侧脸朝右，椭圆而非正圆
  g.beginPath();
  g.ellipse(cx + W * 0.03, H * 0.185, W * 0.105, H * 0.088, 0.06, 0, Math.PI * 2);
  carve(g, W, PAL.verm, 0.0042);

  // 头发：额前一撇 + 后脑一片
  g.beginPath();
  g.moveTo(cx - W * 0.075, H * 0.155);
  g.quadraticCurveTo(cx - W * 0.06, H * 0.055, cx + W * 0.055, H * 0.075);
  g.quadraticCurveTo(cx + W * 0.105, H * 0.095, cx + W * 0.095, H * 0.135);
  g.lineWidth = 0;
  g.fillStyle = PAL.verm;
  g.fill();
  g.strokeStyle = PAL.edge;
  g.lineWidth = W * 0.0035;
  g.stroke();

  // 耳朵 + 眼睛：只挖两个小口
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(cx - W * 0.045, H * 0.19, W * 0.02, Math.PI * 0.35, Math.PI * 1.65);
  g.lineWidth = W * 0.005;
  g.strokeStyle = "#000";
  g.stroke();
  g.beginPath();
  g.arc(cx + W * 0.075, H * 0.168, W * 0.011, 0, Math.PI * 2);
  g.lineWidth = W * 0.004;
  g.stroke();
  g.globalCompositeOperation = "source-over";

  return inkGrain(c, 0.12);
}

/* 给已经画好的剪纸盖一层极薄的颗粒，色块不再是平的 */
function inkGrain(c, alpha = 0.16) {
  const g = c.getContext("2d");
  const w = c.width, h = c.height;
  const n = document.createElement("canvas");
  n.width = 256; n.height = 256;
  const ng = n.getContext("2d");
  const im = ng.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 255 * 0.6;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  ng.putImageData(im, 0, 0);
  g.save();
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = alpha;
  for (let y = 0; y < h; y += 256) {
    for (let x = 0; x < w; x += 256) g.drawImage(n, x, y);
  }
  g.restore();
  return c;
}

export const LAYER_MAKERS = { far: makeFar, sea: makeSea, leaf: makeLeaf, boy: makeBoy };
export { PAL };
