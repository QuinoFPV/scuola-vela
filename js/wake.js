// Schiuma: scia di poppa, onde a V che si aprono dalla prua, baffo di prua. Solo disegno, la fisica non c'entra.
// Le strisce hanno coordinate del mondo e salgono e scendono con la stessa formula dell'acqua (WAVE_HEIGHT), nello
// shader: cosi' stanno sempre sulla superficie. Il pizzo di schiuma e' fermo nell'acqua e la barca gli passa sopra.
import * as THREE from './vendor/three.module.min.js';
import { WAVE_HEIGHT } from './water.js';
import { HL, LOA, tAt, waterlineHalf } from './boat.js';
import { clamp, dirVec, flight, Spec } from './physics.js';

const VERT = /* glsl */`
uniform float simTime, waveAmp, waveDir;
uniform vec2 origin;
attribute vec4 data;                 // x = di traverso (-1...1), y = forza, z = eta' (0 nuova, 1 sparita), w = tipo
varying vec4 vD;
varying vec2 vP;
${WAVE_HEIGHT}
void main() {
  vD = data;
  vP = position.xz;
  float h = waveHeight(position.xz, length(position.xz - origin));
  gl_Position = projectionMatrix * viewMatrix * vec4(position.x, position.y + h, position.z, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D noiseMap;
varying vec4 vD;
varying vec2 vP;
void main() {
  float u = abs(vD.x), k = vD.y, age = vD.z;
  float l1 = texture2D(noiseMap, vP / 3.1).y;
  float l2 = texture2D(noiseMap, vec2(vP.y, -vP.x) / 1.15 + 0.3).y;
  float soft = texture2D(noiseMap, vP / 9.0).x;
  float lace = 0.55 * l1 + 0.45 * l2;
  vec3 foamCol = vec3(0.74, 0.81, 0.84), tint = vec3(0.045, 0.21, 0.23);
  float foam = 0.0, t = 0.0;
  if (vD.w < 0.5) {
    // scia: bordi irregolari; invecchiando la schiuma non sbiadisce soltanto, si buca e si rompe in chiazze
    float edge = 1.0 - smoothstep(0.55, 1.0, u + (soft - 0.5) * 0.7);
    float rails = exp(-pow((u - 0.62) / 0.2, 2.0));
    float d = k * edge * (0.72 + 0.35 * rails) * pow(1.0 - age, 1.6);
    foam = smoothstep(1.0 - d, 1.45 - d, lace + 0.12) * smoothstep(0.0, 0.15, d);
    t = 0.75 * min(k, 0.8) * edge * pow(1.0 - age, 1.2);           // acqua mossa e piena d'aria: piu' chiara e verde
  } else if (vD.w < 1.5) {
    // onde a V: una faccia chiara e una scura, spezzate
    float a = k * (1.0 - age) * (1.0 - u * u) * smoothstep(0.30, 0.70, soft);
    tint = vD.x > 0.0 ? vec3(0.20, 0.36, 0.42) : vec3(0.004, 0.030, 0.045);
    t = 0.42 * a;
    foam = smoothstep(1.0, 1.35, lace + k * 0.75 - age * 3.0 - u * 0.5) * 0.8;
  } else {
    // baffo di prua: pieno sulla cresta, sfrangiato in fuori e verso poppa
    float d = k * (1.0 - age) * (1.0 - smoothstep(0.45, 1.0, u + (l2 - 0.5) * 0.5));
    foam = smoothstep(0.95 - d, 1.35 - d, lace + 0.1) * smoothstep(0.0, 0.12, d);
    t = 0.6 * d;
  }
  float a = foam + t * (1.0 - foam);
  if (a < 0.004) discard;
  gl_FragColor = vec4((foamCol * foam + tint * t * (1.0 - foam)) / a, a * 0.94);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** water: il materiale dell'acqua, di cui si usano onde, tempo e rumore. */
function foamMaterial(water) {
  const w = water.uniforms;
  return new THREE.ShaderMaterial({
    uniforms: { simTime: w.simTime, waveAmp: w.waveAmp, waveDir: w.waveDir, origin: w.origin, noiseMap: w.noiseMap },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

/** Strisce di `cols` vertici per riga, in memoria riservata una volta sola. */
class Ribbon {
  constructor(material, rows, order) {
    this.max = rows; this.pos = new Float32Array(rows * 15); this.data = new Float32Array(rows * 20); this.idx = new Uint16Array(rows * 24);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('data', new THREE.BufferAttribute(this.data, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.begin();
  }
  begin() { this.rows = 0; this.n = 0; }
  /** Una riga di cinque vertici: put(c) rende [x, y, z, traverso, forza, eta', tipo]. join: unita alla riga prima. */
  row(put, join) {
    if (this.rows >= this.max) return;
    const r = this.rows++, o = r * 5;
    for (let c = 0; c < 5; c++) {
      const v = put(c);
      this.pos.set([v[0], v[1], v[2]], (o + c) * 3);
      this.data.set([v[3], v[4], v[5], v[6]], (o + c) * 4);
      if (join && r > 0 && c < 4) {
        const a = o - 5 + c, b = o + c;
        this.idx.set([a, b, a + 1, a + 1, b, b + 1], this.n); this.n += 6;
      }
    }
  }
  end() {
    this.geo.setDrawRange(0, this.n);
    this.mesh.visible = this.n > 0;
    for (const a of [this.geo.attributes.position, this.geo.attributes.data, this.geo.index]) a.needsUpdate = true;
  }
}

/** Scia di poppa e onde a V. half: mezza larghezza alla poppa; bow: metri dalla poppa alla prua (0 = niente V). */
export class Wake {
  constructor(water, { half = 0.95, bow = LOA } = {}) {
    this.dense = 1;      // sotto 1: scia piu' sfrangiata, che nasce stretta e sfumata alla poppa (49er)
    this.half = half; this.bow = bow; this.life = 30; this.points = []; this.run = 0;
    this.ribbon = new Ribbon(foamMaterial(water), 900, 5);
    this.mesh = this.ribbon.mesh;
  }
  reset() { this.points = []; this.run = 0; }
  /** p = poppa, side = dritta, fwd = prua (x = est, y = sud); speed in m/s; vee: quanto si vedono le onde a V (0 in volo). */
  update(p, side, fwd, speed, time, vee = 1) {
    const P = this.points, last = P[P.length - 1], prev = P[P.length - 2];
    // la barca e' stata spostata (lezione, ripartenza) o il tempo e' tornato indietro: scia nuova
    if (last && (Math.hypot(last.p.x - p.x, last.p.y - p.y) > 12 || time < last.t)) this.reset();
    const from = prev && this.points.length ? prev : null, step = from ? Math.hypot(from.p.x - p.x, from.p.y - p.y) : 1;
    const q = { p, side, t: time, speed, vee, s: from ? from.s + step : 0 };
    if (!from || step >= 0.8) this.points.push(q); else this.points[this.points.length - 1] = q;
    const L = this.points, R = this.ribbon;
    while (L.length && time - L[0].t > this.life) L.shift();
    if (L.length > 280) L.shift();
    R.begin();
    const here = q.s, born = (a) => clamp(a.s / 9, 0, 1);         // nasce sfumata, mai tagliata di netto
    L.forEach((a, i) => {
      const age = time - a.t, life = clamp(age / Math.min(this.life - 1, 6 + a.speed * 5.5), 0, 1);
      const w = this.half * (0.85 + a.speed * 0.03) + 0.35 * Math.sqrt(age) + age * 0.03, near = this.dense < 1 ? clamp((here - a.s) / 2.5, 0, 1) : 1;
      const k = clamp((a.speed - 0.6) / 5.2, 0, 1) * born(a) * this.dense * (0.25 + 0.75 * near);      // a 6 nodi chiazze, piena solo planando
      R.row((c) => { const u = c / 2 - 1; return [a.p.x + a.side.x * w * u * (0.7 + 0.3 * near), 0.03, a.p.y + a.side.y * w * u * (0.7 + 0.3 * near), u, k, life, 0]; }, i > 0);
    });
    if (this.bow > 0) for (const sd of [-1, 1]) {
      // le creste si aprono di 19,5 gradi (Kelvin), meno quando la barca plana
      const arm = (x, y, sx, sy, D, v, k, join) => {
        const lat = 0.12 + 0.10 * Math.sin(here - D) + D * 0.354 * Math.min(1, 3.4 / Math.max(v, 0.1)), w = 0.30 + D * 0.022;
        R.row((c) => { const u = c / 2 - 1, l = sd * (lat + w * u); return [x + sx * l, 0.02, y + sy * l, u, k, clamp(D / (14 + v * 7), 0, 1), 1]; }, join);
      };
      const force = (v) => clamp((v - 0.9) / 2.4, 0, 1);
      let first = true;
      for (const a of L) {
        const D = this.bow + here - a.s;
        if (D > 14 + a.speed * 7) continue;
        arm(a.p.x, a.p.y, a.side.x, a.side.y, D, a.speed, force(a.speed) * born(a) * a.vee, !first); first = false;
      }
      for (let i = 1; i <= 8; i++) {
        const d = this.bow * i / 8;
        arm(p.x + fwd.x * d, p.y + fwd.y * d, side.x, side.y, this.bow - d, speed, force(speed) * vee, true);
      }
    }
    R.end();
  }
}

/** Il baffo: l'acqua che la prua alza e rovescia in fuori sui due lati, piu' grande sottovento. */
export class BowWave {
  constructor(water) {
    this.ribbon = new Ribbon(foamMaterial(water), 60, 6);
    this.mesh = this.ribbon.mesh;
  }
  update(s, time) {
    const R = this.ribbon, kn = s.u / 0.514444, k = clamp((kn - 1.5) / 4.8, 0, 1) * (1 - flight(s)), N = 22, slim = Spec.solo ? 0.45 : 1;     // in volo niente baffo
    R.begin();
    if (k > 0.01) {
      const x = s.pos.x, z = -s.pos.y, f = dirVec(s.heading), r = dirVec(s.heading + 90);
      const plane = clamp((kn - 8) / 4, 0, 1), z0 = -HL + 0.12 + plane * 1.3;       // planando la prua esce: il baffo arretra
      for (const sd of [-1, 1]) {
        const lee = 1 + 0.45 * clamp(s.heel * sd / 18, -0.8, 1);
        for (let i = 0; i <= N; i++) {
          const q = i / N, zl = z0 + q * (HL - z0 - 0.05), inner = Math.max(0, waterlineHalf(tAt(zl)) - 0.12);
          const rise = Math.min(1, q / 0.10) * Math.exp(-q * 3.4);
          const H = slim * (0.05 + 0.44 * k * k + 0.22 * plane) * lee * rise * (1 + 0.12 * Math.sin(time * 7 + q * 9 + sd));
          const W = slim * (0.20 + 0.15 * plane + (0.35 + 0.85 * k + 0.3 * plane) * Math.pow(q, 0.7)) * lee;
          const age = clamp(q * (1.25 - 0.45 * k), 0, 1);
          R.row((c) => {
            // da dentro lo scafo alla cresta, poi giu' fino all'acqua
            const o = c / 4, y = 0.03 + H * [0.75, 1, 0.72, 0.28, 0][c], l = sd * (inner + W * o);
            return [x - f.x * zl + r.x * l, y, z + f.y * zl - r.y * l, o, (0.45 + 0.85 * k) * Math.min(1.1, lee), age, 2];
          }, i > 0);
        }
      }
    }
    R.end();
  }
}
