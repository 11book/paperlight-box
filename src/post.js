import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/* 电影感的收尾：一盏灯该有的光晕、边缘的柔化、胶片颗粒、暗角、
   以及极轻的色散。景深用"离焦点越远越虚"的近似，够用且不拖性能。 */

const GRADE_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const GRADE_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform float uTime;
uniform float uFocus;      // 对焦点（画面坐标）
uniform float uAperture;   // 虚化强度
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// ACES 近似（Narkowicz）
vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.003, c));
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - uFocus) * vec2(aspect, 1.0);
  float r = length(p);

  // 离焦点越远越虚；灯箱本体在焦点附近，始终是实的
  float blur = smoothstep(0.42, 1.05, r) * uAperture;

  vec4 base = texture2D(tDiffuse, uv);
  vec3 col = base.rgb;

  if (blur > 0.0008) {
    vec3 acc = col;
    float wsum = 1.0;
    // 一圈 8 个采样点，圆盘分布
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982 + 0.4;
      vec2 off = vec2(cos(a), sin(a)) * blur * 0.0042;
      float w = 1.0 - float(i) / 12.0;
      acc += texture2D(tDiffuse, uv + off).rgb * w;
      wsum += w;
    }
    col = acc / wsum;
  }

  // 极轻的色散，只在边缘
  float ca = smoothstep(0.5, 1.1, r) * 0.0016;
  if (ca > 0.0) {
    col.r = texture2D(tDiffuse, uv + vec2(ca, 0.0)).r;
    col.b = texture2D(tDiffuse, uv - vec2(ca, 0.0)).b;
  }

  // 影调：暗部偏青，亮部偏暖
  col *= mix(vec3(0.94, 1.0, 1.02), vec3(1.04, 1.0, 0.95), smoothstep(0.18, 0.85, dot(col, vec3(0.33))));

  col = aces(col * 1.02);

  // 暗角
  float vig = smoothstep(1.32, 0.32, length((uv - 0.5) * vec2(1.06, 1.0)) * 1.34);
  col *= mix(0.62, 1.0, vig);

  col = toSRGB(col);

  // 胶片颗粒（时间抖动，避免"死板"）
  float g = hash(uv * uRes + fract(uTime) * 91.7) - 0.5;
  col += g * 0.022;

  gl_FragColor = vec4(col, 1.0);
}
`;

class GradePass {
  constructor(renderer) {
    this.enabled = true;
    this.needsSwap = false;
    this.clear = false;
    this.renderToScreen = true;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uFocus: { value: new THREE.Vector2(0.30, 0.48) },
        uAperture: { value: 0.5 },
      },
      vertexShader: GRADE_VERT,
      fragmentShader: GRADE_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const geo = new THREE.PlaneGeometry(2, 2);
    this.quad = new THREE.Mesh(geo, this.material);
    this.quad.frustumCulled = false;
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.renderer = renderer;
  }

  setSize(w, h) {
    this.material.uniforms.uRes.value.set(w, h);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    if (renderer.getRenderTarget() !== null) renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
}

export function createComposer(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight), 0.18, 0.55, 0.93
  );
  composer.addPass(bloom);

  const grade = new GradePass(renderer);
  composer.addPass(grade);

  return { composer, grade, bloom };
}
