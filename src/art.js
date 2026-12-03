/* 素材加载：读图 → 去掉白底（沿边泛洪，不误伤人物肤色）→ 羽化 → 裁到内容框。
   返回的 canvas 的 alpha 通道同时用来挤出真实纸厚。 */

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function hexToRGBA() {}

/* 边泛洪去白底 */
function removeWhiteBackground(g, w, h) {
  const data = g.getImageData(0, 0, w, h).data;
  const a = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4], gg = data[i * 4 + 1], b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * gg + 0.114 * b;
    const sat = Math.max(r, gg, b) - Math.min(r, gg, b);
    a[i] = data[i * 4 + 3];
    // "接近白且几乎无彩"才算底
    if (lum > 246 && sat < 10) isBg[i] = 1;
  }

  const q = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (isBg[i] && !(a[i] === 0)) { a[i] = 0; q.push(i); }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

  while (q.length) {
    const i = q.pop();
    const x = i % w, y = (i - x) / w;
    push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
  }

  // 半透明边缘羽化（1 像素）
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (a[i] === 0) { out[i] = 0; continue; }
      let sum = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          sum += a[yy * w + xx]; n++;
        }
      }
      out[i] = Math.round(sum / n);
    }
  }
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = out[i];
  g.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
}

function alphaBBox(g, w, h) {
  const d = g.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w, h };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/* 主入口：返回 { canvas, aspect } ，aspect = 宽/高 */
export async function prepareArt(url, { crop = true, maxW = 1000 } = {}) {
  const img = await loadImage(url);
  const scale = Math.min(1, maxW / img.naturalWidth);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);

  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);

  // 四角是否已经是透明的？是就跳过白底处理
  const corner = g.getImageData(0, 0, 1, 1).data;
  if (corner[3] > 24) removeWhiteBackground(g, w, h);

  let box = { x: 0, y: 0, w, h };
  if (crop) box = alphaBBox(g, w, h);
  if (box.w < 4 || box.h < 4) box = { x: 0, y: 0, w, h };

  const out = document.createElement("canvas");
  out.width = box.w; out.height = box.h;
  const og = out.getContext("2d");
  og.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);

  return { canvas: out, aspect: box.w / box.h };
}
