// La superficie del lago: onde (le stesse di Waves in sim.js, su cui galleggia la barca), increspature fini, riflessi,
// luccichio del sole, raffiche che scuriscono l'acqua e creste bianche. Qui c'e' solo il disegno: la fisica non cambia.
import * as THREE from './vendor/three.module.min.js';

const WAVES = /* glsl */`
const float LAM[5] = float[5](34.0, 21.0, 13.0, 8.0, 5.0);
const float AMK[5] = float[5](0.36, 0.26, 0.18, 0.12, 0.08);
const float OFF[5] = float[5](0.0, 0.45, -0.5, 0.9, -1.1);
const float PHS[5] = float[5](0.0, 1.7, 4.1, 2.3, 5.5);`;

/** Altezza dell'acqua in un punto del mondo, a dist metri dalla barca: la usano l'acqua e la schiuma (wake.js). */
export const WAVE_HEIGHT = /* glsl */`
${WAVES}
float waveHeight(vec2 p, float dist) {
  float h = 0.0;
  for (int i = 0; i < 5; i++) {
    float a = waveDir + OFF[i];
    vec2 d = vec2(sin(a), -cos(a));
    float k = 6.2831853 / LAM[i];
    float fade = clamp(2.0 - dist / (6.0 * LAM[i]), 0.0, 1.0);
    h += waveAmp * AMK[i] * fade * sin(k * dot(d, p) - sqrt(9.81 * k) * simTime + PHS[i]);
  }
  return h;
}`;

const VERT = /* glsl */`
uniform float simTime, waveAmp, waveDir;
uniform vec2 origin;
varying vec3 vWorld;
${WAVE_HEIGHT}
void main() {
  float h = waveHeight(position.xz + origin, length(position.xz));
  vec4 w = modelMatrix * vec4(position.x, position.y + h, position.z, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
uniform float simTime, waveAmp, waveDir, windMs;
uniform vec4 puffs[6];
uniform samplerCube envMap;
uniform sampler2D ripples, noiseMap;
uniform vec3 sunDir, sunColor, fogColor;
uniform float fogNear, fogFar;
varying vec3 vWorld;
${WAVES}

// Uno strato d'increspature: tile = lato in metri, rot = rotazione rispetto al vento, c = velocita' (m/s).
// Rende la pendenza che si vede e, in z, quella che a questa distanza e' piu' piccola di un pixel (la "ruvidezza").
vec3 layer(vec2 q, float tile, float rot, float c) {
  float cr = cos(rot), sr = sin(rot);
  vec2 u = vec2(cr * q.x + sr * q.y, -sr * q.x + cr * q.y);
  vec4 s = texture2D(ripples, (u - vec2(0.0, c * simTime)) / tile);
  return vec3(cr * s.x - sr * s.y, sr * s.x + cr * s.y, max(0.0, s.w - dot(s.xy, s.xy)));
}

void main() {
  vec2 p = vWorld.xz;
  float vd = length(cameraPosition - vWorld);
  vec3 v = (cameraPosition - vWorld) / vd;
  float h = 0.0, var = 0.0004;
  vec2 g = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    float a = waveDir + OFF[i];
    vec2 d = vec2(sin(a), -cos(a));
    float k = 6.2831853 / LAM[i];
    float A = waveAmp * AMK[i], see = clamp(1.0 - vd / (60.0 * LAM[i]), 0.0, 1.0);
    float th = k * dot(d, p) - sqrt(9.81 * k) * simTime + PHS[i];
    h += A * sin(th);
    g += A * k * cos(th) * d * see;
    var += 0.5 * A * A * k * k * (1.0 - see * see);
  }
  // assi del vento: q.y corre sottovento. Si usa la direzione di base, che non ruota coi salti di vento:
  // altrimenti lontano dall'origine tutto il disegno scivolerebbe di lato.
  vec2 down = vec2(sin(waveDir), -cos(waveDir)), side = vec2(cos(waveDir), sin(waveDir));
  vec2 q = vec2(dot(p, side), dot(p, down));

  // raffiche (increspate e scure) e buchi di vento (lisci e chiari), coi bordi sfrangiati
  vec4 na = texture2D(noiseMap, (q - vec2(0.0, 1.6 * simTime)) / vec2(95.0, 170.0));
  vec2 warp = (na.xy - 0.5) * 70.0;
  float gust = 0.0;
  for (int i = 0; i < 6; i++) {
    vec2 e = p + warp - puffs[i].xy;
    gust += puffs[i].w * exp(-dot(e, e) / (puffs[i].z * puffs[i].z * 0.6));
  }
  gust = clamp(gust * (0.55 + 0.9 * na.x), -0.9, 1.4);

  // pendenza media dell'acqua secondo il vento (Cox e Munk), qui e ora
  float U = windMs * max(0.12, 1.0 + 1.1 * gust);
  float mss = 0.0015 + 0.0046 * U;
  vec2 rs = vec2(0.0);
  float ru = 0.0;
#ifdef LIGHT
  vec3 l1 = layer(q, 23.0, 0.22, 2.4), l2 = layer(q, 6.3, -0.31, 1.3);
  rs = l1.xy * 0.62 + l2.xy * 0.78;
  ru = l1.z * 0.38 + l2.z * 0.61;
#else
  vec3 l1 = layer(q, 37.0, 0.22, 3.0), l2 = layer(q, 11.3, -0.31, 1.7), l3 = layer(q, 3.7, 0.12, 1.0);
  rs = l1.xy * 0.50 + l2.xy * 0.62 + l3.xy * 0.60;
  ru = l1.z * 0.25 + l2.z * 0.38 + l3.z * 0.36;
#endif
  float sl = sqrt(mss * 0.5);
  g += (side * rs.x + down * rs.y) * sl;
  var += mss * 0.5 * ru + mss * 0.08;

  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float nv = dot(n, v);
  if (nv < 0.04) { n = normalize(n + v * (0.04 - nv)); nv = 0.04; }      // le facce nascoste non si vedono
  float sig = sqrt(var);
  // riflesso medio di una superficie ruvida: radente all'acqua specchia meno di un lago liscio
  float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0 * exp(-2.69 * sig)) / (1.0 + 22.7 * pow(sig, 1.5));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + sig * 0.9 * (1.0 - v.y);                              // di lontano si vedono le facce rivolte a noi
  vec3 refl = textureCube(envMap, r, log2(1.0 + sig * 16.0)).rgb;

  float crest = clamp(h / max(waveAmp, 0.05) * 0.5 + 0.5, 0.0, 1.0);
  vec3 body = mix(vec3(0.008, 0.048, 0.066), vec3(0.016, 0.105, 0.115), crest * 0.7) * (1.0 - 0.30 * gust);
  body += vec3(0.018, 0.055, 0.062) * max(dot(n, sunDir), 0.0);
  // controluce il sole passa attraverso le creste
  body += vec3(0.01, 0.10, 0.085) * pow(max(dot(-v, sunDir), 0.0), 3.0) * crest * clamp(waveAmp * 1.6, 0.0, 1.0);
  vec3 col = mix(body, refl, fres);
  // la raffica si legge da lontano: chiazza scura che avanza; il buco di vento resta liscio e chiaro
  col *= gust > 0.0 ? 1.0 - 0.42 * min(gust, 1.0) : 1.0 - 0.30 * gust;

  // luccichio: quante faccette, in questo pixel, sono girate giuste per mandarci il sole
  vec3 hv = normalize(sunDir + v);
  vec2 e = -hv.xz / max(hv.y, 0.05) - g;
  float vs = max(var, 0.0012), hy2 = hv.y * hv.y;
  float spark = exp(-dot(e, e) / (2.0 * vs)) / (6.2831853 * vs) * (0.02 + 0.98 * pow(1.0 - max(dot(hv, v), 0.0), 5.0))
              / (4.0 * max(v.y, 0.08) * hy2 * hy2);
  col += sunColor * min(spark * 1.6, 5.0);

  // creste bianche: compaiono verso i 12 nodi e crescono col vento, raffiche comprese; nascono e muoiono sulle onde
  float kn = windMs * (1.0 + 0.5 * gust) * 1.944, wc = clamp((kn - 11.5) / 18.0, 0.0, 1.2);
  if (wc > 0.0) {
    float n1 = texture2D(noiseMap, (q - vec2(0.0, 3.2 * simTime)) / vec2(17.0, 8.5)).x;
    float n2 = texture2D(noiseMap, (q - vec2(0.6, 1.1) * simTime) / vec2(29.0, 21.0) + 0.37).x;
    float lace = texture2D(noiseMap, (q - vec2(0.0, 0.8 * simTime)) / vec2(2.6, 3.4)).y;
    float th = mix(0.92, 0.66, sqrt(min(wc, 1.0)));
    float cap = smoothstep(th, th + 0.13, (n1 + n2) * 0.5 + (crest - 0.5) * 0.30);
    float foam = cap * smoothstep(0.75 - cap * 0.6, 0.95 - cap * 0.35, lace);
    // strisce di schiuma allungate dal vento, oltre i 20 nodi
    float str = texture2D(noiseMap, (q + vec2((na.y - 0.5) * 5.0, -0.5 * simTime)) / vec2(9.0, 48.0)).x * (0.6 + 0.8 * n2);
    foam += smoothstep(0.55, 0.90, str) * lace * clamp((kn - 19.0) / 14.0, 0.0, 1.0) * 0.30;
    col = mix(col, vec3(0.78, 0.84, 0.87), clamp(foam, 0.0, 0.92));
  }
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, vd));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Generatore a seme fisso: il lago e' uguale a ogni apertura. */
function random(seed) {
  let s = seed;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** Increspature che si ripetono senza giunte: x, y = pendenza (varianza 1 per asse), z libera, w = pendenza al quadrato.
 *  Rimpicciolendole si fa la media di tutte e quattro: la differenza fra w e x*x + y*y dice quanta increspatura e'
 *  andata persa, e l'acqua lontana resta ruvida invece di diventare uno specchio che sfarfalla. */
function rippleTexture(N = 256) {
  const rnd = random(7), sx = new Float32Array(N * N), sy = new Float32Array(N * N);
  for (let w = 0; w < 110; w++) {
    const k = 2.2 * Math.pow(17, rnd());
    let a = 0;                                   // direzione intorno al vento, con qualche onda molto di lato
    do { a = (rnd() - 0.5) * Math.PI; } while (rnd() > Math.pow(Math.cos(a), 1.5));
    const kx = Math.round(k * Math.sin(a)), ky = Math.max(kx ? 0 : 1, Math.round(k * Math.cos(a)));
    const kk = Math.hypot(kx, ky), ph = rnd() * 2 * Math.PI, ux = kx / kk, uy = ky / kk;
    const st = 2 * Math.PI * kx / N, cs = Math.cos(st), sn = Math.sin(st);
    for (let j = 0; j < N; j++) {
      const t0 = 2 * Math.PI * ky * j / N + ph;
      let c = Math.cos(t0), s = Math.sin(t0);
      for (let i = 0; i < N; i++) {
        const o = j * N + i;
        sx[o] += ux * c; sy[o] += uy * c;
        const c1 = c * cs - s * sn; s = s * cs + c * sn; c = c1;
      }
    }
  }
  let e = 0;
  for (let i = 0; i < N * N; i++) e += sx[i] * sx[i] + sy[i] * sy[i];
  const f = Math.sqrt(2 * N * N / e);
  let level = new Float32Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const x = sx[i] * f, y = sy[i] * f;
    level.set([x, y, 0, x * x + y * y], i * 4);
  }
  const half = (a) => Uint16Array.from(a, (x) => THREE.DataUtils.toHalfFloat(x));
  const mipmaps = [{ data: half(level), width: N, height: N }];
  for (let n = N / 2; n >= 1; n /= 2) {
    const up = level, m = n * 2;
    level = new Float32Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) {
      const o = (2 * j * m + 2 * i) * 4 + c;
      level[(j * n + i) * 4 + c] = (up[o] + up[o + 4] + up[o + m * 4] + up[o + m * 4 + 4]) / 4;
    }
    mipmaps.push({ data: half(level), width: n, height: n });
  }
  const t = new THREE.DataTexture(mipmaps[0].data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mipmaps = mipmaps;
  t.generateMipmaps = false;
  return t;
}

/** Rumore senza giunte: x = macchie morbide (raffiche, creste), y = pizzo di schiuma. */
function noiseTexture(N = 256) {
  const rnd = random(23), data = new Uint8Array(N * N * 4);
  const field = (f0, octaves, ridged) => {
    const out = new Float32Array(N * N);
    let amp = 1, tot = 0;
    for (let o = 0, f = f0; o < octaves; o++, f *= 2, amp *= 0.5) {
      const grid = Float32Array.from({ length: f * f }, rnd);
      tot += amp;
      for (let j = 0; j < N; j++) {
        const y = j / N * f, yi = Math.floor(y), fy = y - yi, v = fy * fy * (3 - 2 * fy), a = yi * f, b = (yi + 1) % f * f;
        for (let i = 0; i < N; i++) {
          const x = i / N * f, xi = Math.floor(x), fx = x - xi, u = fx * fx * (3 - 2 * fx), xj = (xi + 1) % f;
          const n = (grid[a + xi] * (1 - u) + grid[a + xj] * u) * (1 - v) + (grid[b + xi] * (1 - u) + grid[b + xj] * u) * v;
          out[j * N + i] += amp * (ridged ? 1 - Math.abs(2 * n - 1) : n);
        }
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const x of out) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    return out.map((x) => (x - lo) / (hi - lo));
  };
  const soft = field(4, 5, false), lace = field(8, 4, true);
  for (let i = 0; i < N * N; i++) { data[i * 4] = soft[i] * 255; data[i * 4 + 1] = lace[i] * 255; data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N);
  t.generateMipmaps = true;
  return t;
}

/** Il materiale dell'acqua. light: telefoni e tablet, uno strato d'increspature in meno. */
export function waterMaterial(light) {
  const repeat = (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = light ? 4 : 8;
    t.needsUpdate = true;
    return t;
  };
  return new THREE.ShaderMaterial({
    defines: light ? { LIGHT: 1 } : {},
    uniforms: {
      simTime: { value: 0 }, waveAmp: { value: 0.2 }, waveDir: { value: Math.PI }, origin: { value: new THREE.Vector2() },
      windMs: { value: 5 }, ripples: { value: repeat(rippleTexture()) }, noiseMap: { value: repeat(noiseTexture()) },
      puffs: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) },
      envMap: { value: null }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(1, 0.95, 0.85) },
      fogColor: { value: new THREE.Color(0xb3c9db) }, fogNear: { value: 900 }, fogFar: { value: 22000 },
    },
    vertexShader: VERT, fragmentShader: FRAG,
  });
}

/** Specchio d'acqua: griglia fitta vicino alla barca, larga fino a 15 km. */
export function waterGeometry(n = 300) {
  const s = (t) => 120 * t + 14880 * Math.pow(Math.abs(t), 7) * Math.sign(t);
  const pos = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(s(i / n * 2 - 1), 0, s(j / n * 2 - 1));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
