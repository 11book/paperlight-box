import * as THREE from "three";

/* 程序化材质：木纹、纸纤维、亚麻、光晕 —— 全部用 Canvas 现画，零素材、零授权。
   目标是让画面有"手作实物"的质感：木头有年轮和纹理、纸有纤维、铜有高光。 */

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return { c, g: c.getContext("2d") };
}

function toTex(c, { srgb = false, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

/* ---------- 木：深青漆木，带竖向年轮 ---------- */
export function woodTextures() {
  const S = 1024;
  const { c, g } = makeCanvas(S, S);

  g.fillStyle = "#31565d";
  g.fillRect(0, 0, S, S);

  // 竖向色带：木材开料的方向
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * S;
    const w = 4 + Math.random() * 34;
    const a = 0.02 + Math.random() * 0.06;
    g.fillStyle = Math.random() > 0.55
      ? `rgba(16,40,46,${a})`
      : `rgba(96,148,156,${a})`;
    g.fillRect(x, 0, w, S);
  }

  // 年轮：稀薄的竖向曲线
  g.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x0 = Math.random() * S;
    g.strokeStyle = `rgba(9,24,28,${0.04 + Math.random() * 0.1})`;
    g.beginPath();
    g.moveTo(x0, 0);
    let x = x0;
    for (let y = 0; y <= S; y += 48) {
      x += (Math.random() - 0.5) * 14;
      g.lineTo(x, y);
    }
    g.stroke();
  }

  // 木孔
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    g.fillStyle = `rgba(6,18,21,${Math.random() * 0.25})`;
    g.beginPath();
    g.ellipse(x, y, 1 + Math.random() * 2.4, 0.8 + Math.random() * 1.4, 0, 0, Math.PI * 2);
    g.fill();
  }

  // 漆面微光斑驳
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const r = 20 + Math.random() * 120;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(96,140,146,${Math.random() * 0.05})`);
    rg.addColorStop(1, "rgba(96,140,146,0)");
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 凹凸图：同一张画，去色压反差
  const bump = document.createElement("canvas");
  bump.width = S; bump.height = S;
  const bg = bump.getContext("2d");
  bg.drawImage(c, 0, 0);
  const d = bg.getImageData(0, 0, S, S);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11);
    const v = 128 + (l - 60) * 1.1;
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  bg.putImageData(d, 0, 0);

  return {
    map: toTex(c, { srgb: true, repeat: 2 }),
    bump: toTex(bump, { repeat: 2 }),
  };
}

/* ---------- 纸：细纤维 + 帘纹 ---------- */
export function paperFiberTexture(base = 240) {
  const S = 512;
  const { c, g } = makeCanvas(S, S);
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, S, S);

  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const v = base - 12 + Math.random() * 20;
    g.fillStyle = `rgba(${v},${v},${v},${0.25 + Math.random() * 0.5})`;
    g.fillRect(x, y, 1 + Math.random(), 1);
  }
  // 纤维拉丝
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const len = 6 + Math.random() * 26;
    const a = Math.random() * Math.PI;
    g.strokeStyle = `rgba(${base - 30},${base - 26},${base - 34},${0.12 + Math.random() * 0.2})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // 帘纹（宣纸抄纸留下的横纹）
  for (let y = 0; y < S; y += 9) {
    g.fillStyle = "rgba(210,198,176,0.06)";
    g.fillRect(0, y, S, 1);
  }
  return toTex(c);
}

/* ---------- 亚麻（内衬衬板） ---------- */
export function linenTexture() {
  const S = 512;
  const { c, g } = makeCanvas(S, S);
  g.fillStyle = "#1b2f34";
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 6) {
    for (let x = 0; x < S; x += 6) {
      const on = ((x / 6) + (y / 6)) % 2 === 0;
      g.fillStyle = on ? "rgba(58,92,98,0.30)" : "rgba(8,20,24,0.30)";
      g.fillRect(x, y, 6, 6);
    }
  }
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(120,160,160,${Math.random() * 0.04})`;
    g.fillRect(Math.random() * S, Math.random() * S, 1, 1);
  }
  return toTex(c, { srgb: true, repeat: 3 });
}

/* ---------- 箱内背光：暖灯 + 布纹 ---------- */
export function backLightTexture(w = 1024, h = 1280) {
  const { c, g } = makeCanvas(w, h);
  const rg = g.createRadialGradient(w * 0.5, h * 0.42, w * 0.05, w * 0.5, h * 0.5, w * 0.82);
  rg.addColorStop(0, "#fffefb");
  rg.addColorStop(0.30, "#fdf6e8");
  rg.addColorStop(0.62, "#f6e8d0");
  rg.addColorStop(0.86, "#e9d6b8");
  rg.addColorStop(1, "#dcc7a8");
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);

  // 灯泡热斑（略偏上，灯在箱顶）
  const hot = g.createRadialGradient(w * 0.5, h * 0.31, 6, w * 0.5, h * 0.33, w * 0.32);
  hot.addColorStop(0, "rgba(255,255,252,0.62)");
  hot.addColorStop(0.55, "rgba(255,244,214,0.34)");
  hot.addColorStop(1, "rgba(255,235,200,0)");
  g.fillStyle = hot;
  g.fillRect(0, 0, w, h);

  // 布纹 + 颗粒
  for (let y = 0; y < h; y += 4) {
    g.fillStyle = "rgba(150,120,84,0.035)";
    g.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(146,116,78,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- 软阴影底片：让灯箱"贴在墙上" ---------- */
export function contactShadowTexture() {
  const S = 512;
  const { c, g } = makeCanvas(S, S);
  g.clearRect(0, 0, S, S);
  g.save();
  g.translate(S / 2, S / 2);
  g.scale(1, 1.28);
  const rg = g.createRadialGradient(0, 0, S * 0.16, 0, 0, S * 0.5);
  rg.addColorStop(0, "rgba(4,10,12,0.85)");
  rg.addColorStop(0.55, "rgba(4,10,12,0.45)");
  rg.addColorStop(1, "rgba(4,10,12,0)");
  g.fillStyle = rg;
  g.fillRect(-S / 2, -S / 2, S, S);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  return t;
}

/* ---------- 玻璃上的一道反光 ---------- */
export function glassStreakTexture(w = 1024, h = 1280) {
  const { c, g } = makeCanvas(w, h);
  g.clearRect(0, 0, w, h);
  const band = g.createLinearGradient(0, h * 0.12, w, h * 0.62);
  band.addColorStop(0, "rgba(255,255,255,0)");
  band.addColorStop(0.42, "rgba(255,255,255,0.30)");
  band.addColorStop(0.5, "rgba(255,255,255,0.55)");
  band.addColorStop(0.58, "rgba(255,255,255,0.26)");
  band.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = band;
  g.beginPath();
  g.moveTo(w * 0.02, h * 0.02);
  g.lineTo(w * 0.62, h * 0.02);
  g.lineTo(w * 0.96, h * 0.86);
  g.lineTo(w * 0.44, h * 0.98);
  g.closePath();
  g.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- 铜牌上的刻字 ---------- */
export function brassPlateTexture(lines = [["小侠工坊", "NO.01"]]) {
  const w = 1024, h = 256;
  const { c, g } = makeCanvas(w, h);
  const lg = g.createLinearGradient(0, 0, 0, h);
  lg.addColorStop(0, "#d2a866");
  lg.addColorStop(0.45, "#b98a4a");
  lg.addColorStop(1, "#8d6430");
  g.fillStyle = lg;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(90,60,24,${Math.random() * 0.10})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
  }
  g.strokeStyle = "rgba(60,40,12,0.55)";
  g.lineWidth = 6;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = "#2c1d09";
  const [a, b] = lines[0] || ["", ""];
  g.font = "600 84px 'Songti SC', serif";
  g.textAlign = "center";
  g.fillText(a, w / 2, h * 0.56);
  g.font = "400 40px 'Songti SC', serif";
  g.fillStyle = "rgba(44,29,9,0.8)";
  g.fillText(b, w / 2, h * 0.82);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
