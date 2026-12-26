// Le montagne lontane, da 10 a 60 km: quote vere (tools/prepara_sfondo.py) su una raggiera intorno alla base. Chiudono
// l'orizzonte in fondo al lago, dove il terreno grande finisce.
import * as THREE from './vendor/three.module.min.js';
import { clamp } from './physics.js';

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// colori (lineari) che salgono con la quota: fondovalle, bosco, pascoli, roccia, neve
const VALLEY = [0.120, 0.150, 0.070], WOOD = [0.045, 0.080, 0.030], GRASS = [0.150, 0.155, 0.070], ROCK = [0.250, 0.240, 0.215], SNOW = [0.75, 0.78, 0.82];
const LAKE = [0.10, 0.17, 0.22];
const EDGE = 9900;                                // come in prepara_sfondo.py

export function buildHorizon(lake, noiseMap, light) {
  const { na, nr, far, h } = lake.far, stepA = light ? 2 : 1, n = na / stepA, pos = [], col = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * stepA, az = a / na * 2 * Math.PI, sx = Math.sin(az), sy = Math.cos(az), r0 = EDGE / Math.max(Math.abs(sx), Math.abs(sy));
    for (let k = 0; k < nr; k++) {
      const r = r0 * Math.pow(far / r0, k / (nr - 1)), q = h[a * nr + k], water = q < 0;
      // la Terra e' tonda: a 40 km le montagne calano di un centinaio di metri; il primo giro sta appena sotto al terreno grande
      const drop = Math.max(0, r * r - 1e8) * 6.83e-8 + (k === 0 ? 25 : 0);
      pos.push(r * sx, water ? -4 : q - drop, -r * sy);
      const next = h[a * nr + Math.min(nr - 1, k + 1)], side = h[((a + stepA) % na) * nr + k];
      const slope = Math.hypot((next - q) / (r * 0.026), (side - q) / (r * 2 * Math.PI * stepA / na));
      const alt = q + lake.level + 160 * Math.sin(az * 31 + k) * Math.sin(k * 0.9 + az * 13);
      let c = mix(VALLEY, WOOD, smooth(0.08, 0.25, slope));
      c = mix(c, GRASS, smooth(1500, 1950, alt));
      c = mix(c, ROCK, Math.max(smooth(2150, 2600, alt), smooth(0.75, 1.15, slope) * smooth(900, 1700, alt)));
      c = mix(c, SNOW, smooth(2950, 3250, alt) * 0.85);
      // i punti d'acqua accanto alla riva prendono il colore del bosco, altrimenti il piede dei monti diventa azzurro
      const shore = water && [[k + 1, 0], [k - 1, 0], [k, stepA], [k, na - stepA]].some(([j, d]) => j >= 0 && j < nr && h[((a + d) % na) * nr + j] >= 0);
      col.push(...(shore ? WOOD : water ? LAKE : c));
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < nr - 1; k++) {
    const a = i * nr + k, b = ((i + 1) % n) * nr + k;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.noiseMap = noiseMap;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFar; uniform sampler2D noiseMap;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gr = texture2D(noiseMap, vFar.xz / 2600.0).x + texture2D(noiseMap, (vFar.xz + vFar.y) / 700.0).y;
        diffuseColor.rgb *= 0.55 + 0.45 * gr;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.0; reflectedLight.indirectSpecular *= 0.0;')
      // foschia: a 10 km uguale a quella del terreno grande, poi cresce e schiarisce senza mai cancellare le cime
      .replace('#include <fog_fragment>', `
        float dist = length(vViewPosition);
        vec3 haze = mix(vec3(0.45, 0.58, 0.71), vec3(0.60, 0.72, 0.83), smoothstep(11000.0, 45000.0, dist));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, 1.0 - exp(-dist / 19500.0));`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
