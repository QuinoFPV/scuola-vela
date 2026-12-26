// Il bosco: ogni albero e' un cartoncino che guarda la telecamera, con sopra una chioma disegnata a ciuffi. L'immagine
// non contiene un colore ma la direzione di ogni ciuffo, cosi' la luce del sole la illumina come una chioma vera.
import * as THREE from './vendor/three.module.min.js';
import { Rng, clamp, dirVec } from './physics.js';

const N = 128, COLS = 4, ROWS = 2;               // sei latifoglie e due conifere

/** Chiome: r, g = verso del ciuffo (sinistra-destra, basso-alto), b = chiaroscuro, a = sagoma. */
function crownTexture() {
  const W = N * COLS, H = N * ROWS, data = new Uint8Array(W * H * 4), rng = new Rng(41);
  const speck = Float32Array.from({ length: N * N }, () => rng.unit());
  for (let t = 0; t < COLS * ROWS; t++) {
    const conifer = t >= 6, blobs = [];
    if (conifer) {
      // palchi di rami che si allargano verso il basso
      for (let i = 0; i < 95; i++) {
        const f = i / 95, y = 0.95 - f * 0.86, w = (0.03 + 0.25 * f) * (0.75 + 0.25 * Math.sin(f * 40 + t)), a = rng.unit() * 2 * Math.PI;
        blobs.push({ x: 0.5 + Math.sin(a) * w, y: y - 0.03 * Math.abs(Math.sin(a)), z: Math.cos(a) * w, r: 0.028 + 0.034 * f });
      }
    } else {
      const lobes = Array.from({ length: 4 + t % 3 }, (_, i) => ({
        x: 0.5 + (i ? rng.range(-0.17, 0.17) : 0), y: i ? rng.range(0.38, 0.72) : 0.6, r: i ? rng.range(0.17, 0.25) : 0.27,
      }));
      for (let i = 0; i < 170; i++) {
        const l = lobes[i % lobes.length], a = rng.unit() * 2 * Math.PI, c = rng.range(-1, 1), s = Math.sqrt(1 - c * c), k = l.r * rng.range(0.72, 1);
        blobs.push({ x: l.x + Math.cos(a) * s * k, y: l.y + c * k * 0.95, z: Math.sin(a) * s * k, r: rng.range(0.035, 0.075) });
      }
    }
    const ox = (t % COLS) * N, oy = ((t / COLS) | 0) * N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N, y = (j + 0.5) / N, o = ((oy + j) * W + ox + i) * 4, n = speck[j * N + i];
      let best = -9, b = null, bx = 0, by = 0;
      for (const q of blobs) {
        const dx = x - q.x, dy = y - q.y, d2 = (dx * dx + dy * dy) / (q.r * q.r) * (0.8 + 0.55 * n);
        if (d2 >= 1) continue;
        const z = q.z + q.r * Math.sqrt(1 - d2);
        if (z > best) { best = z; b = q; bx = dx / q.r; by = dy / q.r; }
      }
      let nx = 0, ny = 0.2, v = 0.35, a = 0;
      if (b) {
        const cx = (x - 0.5) / 0.4, cy = (y - 0.5) / 0.45;
        nx = clamp(cx * 0.62 + bx * 0.45, -1, 1); ny = clamp(cy * 0.62 + by * 0.45 + 0.1, -1, 1);
        // i ciuffi in fondo e in basso stanno all'ombra degli altri
        v = clamp(0.42 + 0.55 * y + 0.9 * best + (n - 0.5) * 0.22 - 0.15, 0.12, 1); a = 1;
      } else if (!conifer && Math.abs(x - 0.5) < 0.018 + 0.012 * (1 - y) && y < 0.4) { v = 0.14; a = 1; ny = 0; }
      data[o] = (nx * 0.5 + 0.5) * 255; data[o + 1] = (ny * 0.5 + 0.5) * 255; data[o + 2] = v * 255; data[o + 3] = a * 255;
    }
  }
  const t = new THREE.DataTexture(data, W, H);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const VERT = /* glsl */`
attribute vec4 place;                // x, y, z della base; w = altezza
attribute vec4 look;                 // colore; w = quale chioma
attribute vec2 slope;                // pendenza del terreno (est, sud)
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vR, vU, vD, vCol;
varying float vDist, vLit;
void main() {
  // il versante in ombra lo e' anche per i suoi alberi
  vLit = clamp(dot(normalize(vec3(-slope.x, 1.0, -slope.y)), sunDir) * 2.2 + 0.05, 0.0, 1.0);
  vec3 toCam = cameraPosition - place.xyz;
  vDist = length(toCam);
  vD = toCam / vDist;
  vR = normalize(vec3(vD.z, 0.0, -vD.x) + vec3(1e-4, 0.0, 0.0));
  // dritto in piedi; solo visto molto dall'alto si piega verso la telecamera, altrimenti sparirebbe
  vU = normalize(mix(vec3(0.0, 1.0, 0.0), cross(vD, vR), smoothstep(0.45, 0.9, vD.y)));
  float cell = floor(look.w), flip = fract(look.w) > 0.25 ? -1.0 : 1.0;
  vec2 c = vec2(position.x * flip, position.y);
  vUv = (vec2(mod(cell, ${COLS}.0), floor(cell / ${COLS}.0)) + clamp(vec2(c.x + 0.5, c.y), 0.012, 0.988)) / vec2(${COLS}.0, ${ROWS}.0);
  vR *= flip;
  vCol = look.rgb;
  gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + (vR * c.x * 1.18 + vU * (c.y - 0.05)) * place.w, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D map;
uniform vec3 sunDir, fogColor;
uniform float fogNear, fogFar;
varying vec2 vUv;
varying vec3 vR, vU, vD, vCol;
varying float vDist, vLit;
void main() {
  vec4 t = texture2D(map, vUv);
  // rimpicciolita, la sagoma si mangia: si compensa, cosi' il bosco lontano non si dirada
  vec2 px = fwidth(vUv) * vec2(${COLS * N}.0, ${ROWS * N}.0);
  float lod = max(0.0, log2(max(px.x, px.y)));
  float a = clamp((t.a * (1.0 + lod * 0.22) - 0.5) / max(fwidth(t.a), 0.08) + 0.5, 0.0, 1.0);
  if (a < 0.05) discard;
  vec2 n2 = t.xy * 2.0 - 1.0;
  vec3 n = normalize(vR * n2.x + vU * n2.y + vD * sqrt(max(0.08, 1.0 - dot(n2, n2))));
  float sun = clamp((dot(n, sunDir) + 0.25) / 1.25, 0.0, 1.0);
  float back = pow(max(dot(-vD, sunDir), 0.0), 4.0) * 0.3;                   // controluce le foglie si accendono
  vec3 light = vec3(0.17, 0.22, 0.27) * (0.6 + 0.4 * n.y) + vec3(1.0, 0.93, 0.80) * 0.92 * vLit * (sun * sun * 0.4 + sun * 0.6 + back);
  vec3 col = vCol * light * (0.25 + 0.95 * t.b);
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, vDist));
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Gli alberi della foto satellitare, infittiti vicino alla base. u: uniform dell'acqua (sole e foschia). light: telefoni. */
export function buildForest(lake, u, light) {
  const rng = new Rng(77), out = [];
  // dove ci sono case niente alberi aggiunti
  const cell = (x, y) => Math.floor(x / 9) * 100003 + Math.floor(y / 9), taken = new Set();
  const block = (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) taken.add(cell(x + i * 9, y + j * 9)); };
  for (const h of lake.houses()) {
    let cx = 0, cy = 0;
    for (const p of h.ring) { block(p.x, p.y); cx += p.x / h.ring.length; cy += p.y / h.ring.length; }
    block(cx, cy);
  }
  const put = (x, y, h, size, conifer, v) => {
    const kind = conifer ? 6 + Math.floor(v * 1.99) : Math.floor(v * 5.99);
    // macchie di bosco piu' chiare e piu' scure, e ogni pianta un po' diversa
    const m = 0.5 + 0.25 * Math.sin(x * 0.011 + Math.sin(y * 0.007) * 2) + 0.25 * Math.sin(y * 0.013 - x * 0.004), k = rng.range(0.78, 1.2);
    const r = conifer ? 0.050 : 0.085 + 0.060 * m, g = conifer ? 0.098 : 0.150 + 0.050 * m, b = conifer ? 0.048 : 0.040 + 0.012 * m;
    const e = 12, h0 = lake.height(x, y);
    out.push(x, h, -y, size, r * k * rng.range(0.9, 1.15), g * k, b * k, kind + (rng.unit() < 0.5 ? 0.5 : 0),
      (lake.height(x + e, y) - h0) / e, (lake.height(x, y - e) - h0) / e);
  };
  const reach = light ? 900 : 2300;
  for (const t of lake.trees()) {
    if (lake.noTrees(t.x, t.y)) continue;
    put(t.x, t.y, t.h - lake.lowered(t.x, t.y), t.size, t.conifer, t.variant);
    const d = Math.hypot(t.x, t.y);
    if (d > reach) continue;
    const extra = light ? (d < 500 ? 3 : 1) : d < 700 ? 6 : d < 1500 ? 3 : 1;      // vicino alla barca il bosco e' chiuso
    for (let i = 0; i < extra; i++) {
      const x = t.x + rng.range(-8, 8), y = t.y + rng.range(-8, 8), v = rng.unit(), s = rng.range(0.55, 1);
      if (taken.has(cell(x, y)) || lake.noTrees(x, y)) continue;
      const h = lake.height(x, y);
      if (h > 1.5) put(x, y, h, t.size * s, t.conifer || rng.unit() < 0.05, v);
    }
  }
  // gli alberi della pianta della base; il pioppo e' una pila di chiome strette
  for (const t of lake.base.trees) {
    const h = Math.max(0.6, lake.standing(t.x, t.y)), v = rng.unit();
    if (!t.poplar) { put(t.x, t.y, h, t.size, false, v); continue; }
    for (const [up, k] of [[0, 0.42], [0.2, 0.40], [0.4, 0.36], [0.6, 0.30], [0.76, 0.24]]) put(t.x, t.y, h + up * t.size, t.size * k, false, v);
  }
  // cespugli e alberi intorno al tempietto di Piona o alla madonnina di Toline: x lungo la riva, z verso l'acqua, quota dei piedi, altezza
  if (lake.shrine) {
    const o = dirVec(lake.shrine.out);
    for (const [x, z, h, size] of lake.shrine.trees) {
      const px = lake.shrine.x + o.x * z - o.y * x, py = lake.shrine.y + o.y * z + o.x * x;
      put(px, py, Math.max(size < 3 ? h - size * 0.3 : h, lake.height(px, py)), size, false, rng.unit());
    }
    // il bosco del promontorio scende fitto fin dietro gli scogli
    for (let i = 0; i < (lake.shrine.kind === 'chapel' ? 420 : 0); i++) {
      const x = rng.range(-75, 75), z = -rng.range(9, 80), px = lake.shrine.x + o.x * z - o.y * x, py = lake.shrine.y + o.y * z + o.x * x, h = lake.height(px, py);
      if (taken.has(cell(px, py)) || h < 0.5) continue;
      put(px, py, h, rng.range(4, 9), rng.unit() < 0.06, rng.unit());
    }
  }
  const inst = new THREE.InstancedInterleavedBuffer(new Float32Array(out), 10);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('place', new THREE.InterleavedBufferAttribute(inst, 4, 0));
  g.setAttribute('look', new THREE.InterleavedBufferAttribute(inst, 4, 4));
  g.setAttribute('slope', new THREE.InterleavedBufferAttribute(inst, 2, 8));
  g.instanceCount = out.length / 10;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { map: { value: crownTexture() }, sunDir: u.sunDir, fogColor: u.fogColor, fogNear: u.fogNear, fogFar: u.fogFar },
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true,
  }));
  m.frustumCulled = false;
  return m;
}
