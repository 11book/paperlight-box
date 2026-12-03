import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { prepareArt } from "./art.js";
import {
  woodTextures, paperFiberTexture, linenTexture, backLightTexture,
  contactShadowTexture, glassStreakTexture, brassPlateTexture,
} from "./materials.js";
import { createComposer } from "./post.js";
import { buildPaperMesh } from "./paper3d.js";

/* 纸影灯箱 · P2（实物版）
   这一版的目标不是"画面好看"，而是"这东西像真的存在"：
   - 框是带倒角的漆木，铜角有环境反射；
   - 纸有纤维凹凸，正面被一盏斜光刮过，能看见纸面的起伏；
   - 背面一盏灯把纸片咬透，前面那片接住后面那片的影子；
   - 箱口一层薄玻璃，斜着挂一道反光；
   - 最后过一道电影调色：光晕、景深、暗角、胶片颗粒。 */

const INNER_W = 0.62;
const INNER_H = 0.775;
const FRAME_T = 0.052;
const FRAME_D = 0.255;
const BEV = 0.010;

const stage = document.getElementById("stage");

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;   // 调色在 post.js 的 grade pass 里做
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

/* 横构图：灯箱占左侧，右留给台词 */
const camera = new THREE.PerspectiveCamera(31, window.innerWidth / window.innerHeight, 0.05, 30);
const TARGET = new THREE.Vector3(0.17, 0.012, 0);
const BASE_YAW = 0.120;   // 固定 3/4 机位：露出框厚和纸片层间隔
const BASE_PITCH = 0.035;
const BASE_RADIUS = 1.86;

/* 环境反射：让铜、玻璃有东西可"反" */
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.30;

/* ---------------- 材质 ---------------- */
const wood = woodTextures();
const fiber = paperFiberTexture();

const matWood = new THREE.MeshStandardMaterial({
  map: wood.map, bumpMap: wood.bump, bumpScale: 0.06,
  roughness: 0.44, metalness: 0.10, color: 0xe2f0f0,
});
const matWoodEdge = new THREE.MeshStandardMaterial({
  map: wood.map, roughness: 0.55, metalness: 0.06, color: 0x6e8a8a,
});
const matInner = new THREE.MeshStandardMaterial({ color: 0x0b1619, roughness: 0.95, metalness: 0.02 });
const matLinen = new THREE.MeshStandardMaterial({
  map: linenTexture(), roughness: 0.92, metalness: 0.0, color: 0x8fa2a2,
});
const matBrass = new THREE.MeshStandardMaterial({
  color: 0xc39a5c, roughness: 0.28, metalness: 0.92, envMapIntensity: 1.5,
});

/* ---------------- 箱体 ---------------- */
const box = new THREE.Group();
scene.add(box);

const outerW = INNER_W + FRAME_T * 2;
const outerH = INNER_H + FRAME_T * 2;

function rbox(w, h, d, x, y, z, mat, r = 0.0045) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  box.add(m);
  return m;
}

/* 主体四边（带圆角倒角，边缘能接住高光） */
rbox(outerW, FRAME_T, FRAME_D, 0, INNER_H / 2 + FRAME_T / 2, 0, matWood);
rbox(outerW, FRAME_T, FRAME_D, 0, -(INNER_H / 2 + FRAME_T / 2), 0, matWood);
rbox(FRAME_T, INNER_H, FRAME_D, -(INNER_W / 2 + FRAME_T / 2), 0, 0, matWood);
rbox(FRAME_T, INNER_H, FRAME_D, INNER_W / 2 + FRAME_T / 2, 0, 0, matWood);

/* 外圈线脚：一圈比主体窄、比主体薄、往前凸一点的"压边" */
const LIP = 0.020;
rbox(outerW, LIP, 0.012, 0, INNER_H / 2 + FRAME_T - LIP / 2, FRAME_D / 2 + 0.005, matWoodEdge, 0.003);
rbox(outerW, LIP, 0.012, 0, -(INNER_H / 2 + FRAME_T - LIP / 2), FRAME_D / 2 + 0.005, matWoodEdge, 0.003);
rbox(LIP, INNER_H + FRAME_T * 2, 0.012, -(INNER_W / 2 + FRAME_T - LIP / 2), 0, FRAME_D / 2 + 0.005, matWoodEdge, 0.003);
rbox(LIP, INNER_H + FRAME_T * 2, 0.012, INNER_W / 2 + FRAME_T - LIP / 2, 0, FRAME_D / 2 + 0.005, matWoodEdge, 0.003);

/* 内沿：一圈斜切挡光唇，只挡光不压画面 */
rbox(INNER_W + BEV * 2, BEV, 0.026, 0, INNER_H / 2 + BEV / 2, FRAME_D / 2 - 0.016, matInner, 0.002);
rbox(INNER_W + BEV * 2, BEV, 0.026, 0, -(INNER_H / 2 + BEV / 2), FRAME_D / 2 - 0.016, matInner, 0.002);
rbox(BEV, INNER_H, 0.026, -(INNER_W / 2 + BEV / 2), 0, FRAME_D / 2 - 0.016, matInner, 0.002);
rbox(BEV, INNER_H, 0.026, INNER_W / 2 + BEV / 2, 0, FRAME_D / 2 - 0.016, matInner, 0.002);

/* 框下铜牌（3D 实体，不是 HTML） */
{
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(0.27, 0.048, 0.005, 3, 0.0022),
    new THREE.MeshStandardMaterial({
      map: brassPlateTexture([["小侠工坊 · 纸影灯箱", "NO.01 · 手作"] ]),
      roughness: 0.30, metalness: 0.9, envMapIntensity: 1.4,
    })
  );
  plate.position.set(0, -(INNER_H / 2 + FRAME_T / 2), FRAME_D / 2 + 0.0035);
  plate.rotation.x = -0.02;
  box.add(plate);
}

/* 铜旋钮（右侧，装饰 + 后面接调光） */
for (const yy of [0.12, -0.12]) {
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.016, 32), matBrass);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(INNER_W / 2 + FRAME_T / 2, yy, FRAME_D / 2 + 0.010);
  knob.castShadow = true;
  box.add(knob);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 12), matBrass);
  cap.scale.set(1, 1, 0.35);
  cap.position.set(INNER_W / 2 + FRAME_T / 2, yy, FRAME_D / 2 + 0.019);
  box.add(cap);
}

/* 内衬亚麻板 */
{
  const liner = new THREE.Mesh(new THREE.PlaneGeometry(INNER_W + 0.02, INNER_H + 0.02), matLinen);
  liner.position.z = -0.118;
  liner.receiveShadow = true;
  box.add(liner);
}

/* 背光底片 */
const backPlate = new THREE.Mesh(
  new THREE.PlaneGeometry(INNER_W - 0.004, INNER_H - 0.004),
  new THREE.MeshBasicMaterial({ map: backLightTexture(), color: 0xc9bea8, transparent: true, opacity: 1, toneMapped: false })
);
backPlate.position.z = -0.112;
box.add(backPlate);

/* ---------------- 剪纸层（素材是我们自己出的剪纸插画） ---------------- */
const ART = {
  far: "./assets/art/far.png",
  sea: "./assets/art/sea.png",
  leaf: "./assets/art/leaf.png",
  boy: "./assets/art/boy.png",
  night: "./assets/art/night.png",
};
const artCache = {};
const paperMats = [];
const heroes = {};

function texFrom(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

async function loadArt(key) {
  if (!artCache[key]) artCache[key] = await prepareArt(ART[key], { maxW: 1000 });
  return artCache[key];
}

/* 一张剪纸：实体挤出 + 正面印画 */
function addPaper(canvas, { wW, wH, z, thickness = 0.0018, lift = 0.05 }) {
  const tex = texFrom(canvas);
  const { group, frontZ } = buildPaperMesh(canvas, wW, wH, { thickness });
  group.position.z = z;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.30,
    roughness: 0.93,
    metalness: 0,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0xffe8c6),
    emissiveMap: tex,
    emissiveIntensity: lift,
  });
  const print = new THREE.Mesh(new THREE.PlaneGeometry(wW, wH), mat);
  print.position.z = frontZ + 0.0006;
  print.receiveShadow = true;
  paperMats.push(mat);

  const holder = new THREE.Group();
  holder.add(group);
  holder.add(print);
  holder.userData.mat = mat;
  return holder;
}

let wantedHero = "far";
let boyHolder = null;

async function buildHero(key, z, scale, yOff = 0) {
  const { canvas } = await loadArt(key);
  // 夜海这类"上重下空"的图：按内容框裁掉底部空白后，按宽铺满、底边贴齐
  let holder;
  if (key === "night") {
    const w = canvas.width, h = canvas.height;
    const c2 = document.createElement("canvas");
    c2.width = w; c2.height = Math.round(h * 0.64);
    c2.getContext("2d").drawImage(canvas, 0, 0, w, c2.height, 0, 0, w, c2.height);
    const hh = INNER_W * (c2.height / c2.width);
    holder = addPaper(c2, { wW: INNER_W, wH: hh, z, lift: 0.035 });
    holder.position.y = INNER_H / 2 - hh / 2;   // 顶边贴框，下方留给背光透出的"浪"
  } else {
    holder = addPaper(canvas, { wW: INNER_W * scale, wH: INNER_H * scale, z, lift: 0.035 });
    holder.position.y = yOff;
  }
  box.add(holder);
  heroes[key] = holder;
  holder.visible = (key === wantedHero);
  return holder;
}

(async () => {
  const leaf = await loadArt("leaf");
  const leafHolder = addPaper(leaf.canvas, { wW: INNER_W * 1.06, wH: INNER_H * 1.06, z: 0.088, lift: 0.05, thickness: 0.0021 });
  box.add(leafHolder);

  const boyArt = await loadArt("boy");
  const bh = 0.255 * INNER_H;
  const bw = bh * boyArt.aspect;
  const boy = addPaper(boyArt.canvas, { wW: bw, wH: bh, z: 0.030, lift: 0.06, thickness: 0.0020 });
  boy.position.set(-0.018, -INNER_H / 2 + 0.052 + bh / 2, 0);
  box.add(boy);
  boyHolder = boy;
  boy.visible = (actIdx === 0);

  await buildHero("far", -0.070, 1.00);
  await buildHero("sea", -0.070, 1.00);
  await buildHero("night", -0.070, 1.00, 0.0);
  document.body.dataset.plxReady = "1";   // 纸片全部建完才算就绪
})();

function showHero(key, showBoy) {
  wantedHero = key;
  Object.entries(heroes).forEach(([k, h]) => { h.visible = (k === key); });
  if (boyHolder) boyHolder.visible = !!showBoy;
}

/* 箱口的"深腔"：边缘一圈暗，制造纵深 */
{
  const c = document.createElement("canvas");
  c.width = 512; c.height = 640;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(c.width / 2, c.height / 2, c.width * 0.30, c.width / 2, c.height / 2, c.width * 0.95);
  rg.addColorStop(0, "rgba(0,0,0,0)");
  rg.addColorStop(0.65, "rgba(0,0,0,0.16)");
  rg.addColorStop(1, "rgba(0,0,0,0.52)");
  g.fillStyle = rg;
  g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(INNER_W + 0.005, INNER_H + 0.005),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })
  );
  plane.position.z = 0.113;
  box.add(plane);
}

/* 玻璃：真正的一层，斜光在它上面过一道 */
{
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(INNER_W + 0.002, INNER_H + 0.002),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe0e0, transparent: true, opacity: 0.035,
      roughness: 0.05, metalness: 0, envMapIntensity: 1.0,
      depthWrite: false, side: THREE.DoubleSide,
    })
  );
  glass.position.z = 0.128;
  box.add(glass);

  const streak = new THREE.Mesh(
    new THREE.PlaneGeometry(INNER_W, INNER_H),
    new THREE.MeshBasicMaterial({
      map: glassStreakTexture(), transparent: true, opacity: 0.035,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    })
  );
  streak.position.z = 0.129;
  streak.rotation.z = -0.03;
  box.add(streak);
}

/* 贴墙的那点阴影（不用真实阴影，避免出现硬边） */
{
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.55),
    new THREE.MeshBasicMaterial({
      map: contactShadowTexture(), transparent: true, opacity: 0.55,
      depthWrite: false, toneMapped: false,
    })
  );
  shadow.position.set(0.055, -0.02, -FRAME_D / 2 - 0.06);
  scene.add(shadow);
}

/* ---------------- 尘埃 ---------------- */
const DUST = 220;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST * 3);
const dustSeed = new Float32Array(DUST);
for (let i = 0; i < DUST; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * INNER_W * 1.1;
  dustPos[i * 3 + 1] = (Math.random() - 0.5) * INNER_H * 1.1;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.26;
  dustSeed[i] = Math.random();
}
dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
const dustMat = new THREE.PointsMaterial({
  color: 0xffd9a4, size: 0.0026, transparent: true, opacity: 0.30,
  blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
});
const dust = new THREE.Points(dustGeo, dustMat);
box.add(dust);

/* ---------------- 光 ---------------- */
scene.add(new THREE.AmbientLight(0xdcecff, 0.12));

// 主光：左上斜下来，刮过木框和纸面，把纸的凹凸照出来
const key = new THREE.SpotLight(0xfff0d6, 2.1, 6.0, 0.72, 1.0, 1.25);
key.position.set(-1.35, 1.25, 1.55);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.002;
key.shadow.radius = 5;
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 5;
scene.add(key);
const keyTarget = new THREE.Object3D();
keyTarget.position.set(-0.02, 0, 0.02);
scene.add(keyTarget);
key.target = keyTarget;

// 侧逆：冷光，勾出框边和铜角的轮廓
const rim = new THREE.DirectionalLight(0x9fd9de, 0.32);
rim.position.set(1.5, 0.6, -1.1);
scene.add(rim);

// 补光：只提亮右侧暗部，避免死黑
const fill = new THREE.DirectionalLight(0xffd9b0, 0.10);
fill.position.set(1.1, -0.9, 1.2);
scene.add(fill);

// 箱内那盏灯：从背后打，纸片互相投影
const backLight = new THREE.SpotLight(0xffe0af, 2.1, 3.2, 1.05, 0.85, 1.1);
backLight.position.set(0.02, 0.05, -0.60);
backLight.castShadow = true;
backLight.shadow.mapSize.set(2048, 2048);
backLight.shadow.camera.near = 0.08;
backLight.shadow.camera.far = 2.0;
backLight.shadow.bias = -0.0005;
backLight.shadow.normalBias = 0.0015;
backLight.shadow.radius = 4;
scene.add(backLight);
const backTarget = new THREE.Object3D();
backTarget.position.set(0, 0, 0.12);
scene.add(backTarget);
backLight.target = backTarget;

// 手提灯：跟手走，扫过纸面，也在纸面上投影
const lamp = new THREE.SpotLight(0xffdca8, 0.75, 2.6, 0.52, 0.8, 1.3);
lamp.position.set(0.1, 0.05, 0.62);
lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024);
lamp.shadow.bias = -0.0004;
lamp.shadow.normalBias = 0.002;
scene.add(lamp);
const lampTarget = new THREE.Object3D();
lampTarget.position.set(0, 0, 0);
scene.add(lampTarget);
lamp.target = lampTarget;

/* ---------------- 交互 ---------------- */
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener("pointermove", (e) => {
  pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
});
window.addEventListener("pointerleave", () => { pointer.tx = 0; pointer.ty = 0; });

const ACTS = [{ no: "第一幕", line: "风很软，海很亮", radius: BASE_RADIUS }];
let actIdx = 0;
let shutter = 0;
let radiusCur = BASE_RADIUS;
const plaqueAct = document.getElementById("act");
const plaqueLine = document.getElementById("caption");

function applyAct(i, instant = false) {
  actIdx = ((i % ACTS.length) + ACTS.length) % ACTS.length;
  const a = ACTS[actIdx];
  if (plaqueAct) plaqueAct.textContent = a.no;
  if (plaqueLine) plaqueLine.textContent = a.line;
  const chapterLine = document.getElementById("chapterLine");
  if (chapterLine) chapterLine.textContent = a.line;
  showHero(a.hero || "far", !!a.boy);
  if (!instant) shutter = 1;
  document.querySelectorAll("#rail button").forEach((b) =>
    b.setAttribute("aria-current", String(Number(b.dataset.act) === actIdx)));
  document.body.dataset.act = String(actIdx);
}

const CN_NUM = ["一", "二", "三", "四", "五", "六", "七", "八"];
fetch("./src/story.json").then((r) => r.json()).then((d) => {
  if (Array.isArray(d.acts) && d.acts.length) {
    ACTS.length = 0;
    d.acts.forEach((a) => ACTS.push(a));
    const railEl = document.getElementById("rail");
    if (railEl) {
      railEl.innerHTML = "";
      ACTS.forEach((a, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.act = String(i); b.textContent = CN_NUM[i] || String(i + 1);
        b.addEventListener("click", () => applyAct(i));
        railEl.appendChild(b);
      });
    }
  }
  const q = new URLSearchParams(location.search).get("act");
  const start = Number(q || 0);
  applyAct(Number.isFinite(start) ? start : 0, true);
}).catch(() => {});

function nextAct(step = 1) {
  if (ACTS.length < 2) return;
  applyAct(actIdx + step);
}

document.querySelectorAll("#rail button").forEach((b) =>
  b.addEventListener("click", () => applyAct(Number(b.dataset.act))));

window.addEventListener("click", (e) => {
  if (e.target.closest("a, button, nav, .plaque")) return;
  nextAct(1);
});
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === " ") nextAct(1);
  if (e.key === "ArrowLeft") nextAct(-1);
});
let wheelLock = 0;
window.addEventListener("wheel", (e) => {
  const now = performance.now();
  if (now - wheelLock < 900) return;
  wheelLock = now;
  nextAct(e.deltaY > 0 ? 1 : -1);
}, { passive: true });

/* ---------------- 后期 ---------------- */
const { composer, grade } = createComposer(renderer, scene, camera);

/* ---------------- 循环 ---------------- */
const clock = new THREE.Clock();
let t = 0;

function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  t += dt;

  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 6);
  pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 6);

  shutter = Math.max(0, shutter - dt * 2.2);
  const shutK = 1 - 0.75 * Math.pow(shutter, 1.5);
  radiusCur += (((ACTS[actIdx]?.radius) || BASE_RADIUS) - radiusCur) * Math.min(1, dt * 2.6);

  const yaw = BASE_YAW + pointer.x * 0.05;
  const pitch = BASE_PITCH + pointer.y * 0.028;
  camera.position.set(
    TARGET.x + Math.sin(yaw) * radiusCur,
    TARGET.y + Math.sin(pitch) * radiusCur,
    TARGET.z + Math.cos(yaw) * radiusCur
  );
  camera.lookAt(TARGET);

  lamp.position.set(pointer.x * 0.52 + 0.08, pointer.y * 0.40 + 0.10, 0.60);
  lampTarget.position.set(pointer.x * 0.10, pointer.y * 0.06, 0.02);

  const arr = dustGeo.attributes.position.array;
  for (let i = 0; i < DUST; i++) {
    arr[i * 3] += Math.sin(t * 0.35 + dustSeed[i] * 6) * 0.00007;
    arr[i * 3 + 1] += 0.00010 * (0.4 + dustSeed[i]);
    if (arr[i * 3 + 1] > INNER_H * 0.55) arr[i * 3 + 1] = -INNER_H * 0.55;
  }
  dustGeo.attributes.position.needsUpdate = true;

  const flick = 1 + Math.sin(t * 2.0) * 0.006 + Math.sin(t * 6.7) * 0.003;
  const dim = (ACTS[actIdx]?.dim ?? 1);
  backLight.intensity = 2.1 * flick * shutK * dim;
  backPlate.material.color.setScalar(0.25 + 0.75 * dim);
  backPlate.material.opacity = 0.55 + 0.45 * dim;
  lamp.intensity = 0.75 * (1 + Math.sin(t * 1.7) * 0.03) * shutK * (0.6 + 0.4 * dim);
  dustMat.opacity = 0.30 * shutK;

  grade.material.uniforms.uTime.value = t;
  composer.render();
  requestAnimationFrame(frame);
}
frame();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  grade.setSize(window.innerWidth, window.innerHeight);
});


