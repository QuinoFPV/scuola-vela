// Il tempietto col crocifisso sugli scogli di Piona (Lago di Como), rifatto da una foto presa dalla barca: edicola in
// pietra e intonaco, arco, tetto di piode, croce di legno. Non e' annunciato da nessuna parte: si trova andandoci.
// Misure in metri nel riferimento locale: X lungo la riva, Y quota sul lago, Z verso l'acqua.
import * as THREE from './vendor/three.module.min.js';
import { Rng } from './physics.js';
import { canvasTex } from './land.js';
import { buildMadonnina } from './toline.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o });
const TOP = 5.5;                                                  // quota del basamento
const W = 2.2, D = 1.5, EAVE = 2.75, RIDGE = 3.55;                // il tempietto

/** Gli scogli: [x, z del centro, quota del centro, semiassi x, y, z]. Il primo porta il tempietto, il secondo lo lega al pendio. */
const ROCKS = [
  [0, -5, -0.6, 10.5, 6.3, 12], [1, -17, 0, 14, 7.5, 12],
  [-6, 3, -0.6, 4.6, 4.6, 6.5], [0.5, 5, -0.8, 5.2, 4.4, 5.6], [7, 4, -0.6, 5.2, 3.3, 5.4], [-11, 0, -0.5, 4, 2.6, 5], [12.5, 1.5, -0.5, 4, 2.2, 4.5],
  [16.5, 2, -0.2, 1.6, 0.9, 1.4], [15, 6, -0.3, 1.1, 0.8, 1.2], [-15, 3.5, -0.3, 1.5, 0.9, 1.3], [4, 11, -0.4, 1.3, 0.8, 1],
];

const wave = (x, y, z) => Math.sin(x * 0.9 + 2.1 * Math.sin(z * 0.37 + y * 0.5)) * Math.sin(z * 0.8 + 1.7 * Math.sin(y * 0.9 - x * 0.31));

/** pale: calcare grigio senza venature (Toline), invece della roccia a strati di Piona. */
export function rocks(list = ROCKS, top = TOP, pale = false) {
  const pos = [], col = [], uv = [], idx = [], c = new THREE.Color(), q = new THREE.Color();
  const n = 72, m = 40, cut = new Rng(17);
  list.forEach(([cx, cz, cy, rx, ry, rz], r) => {
    const base = pos.length / 3, amp = Math.min(rx, ry, rz) * 0.07;
    // tagli piani, inclinati come gli strati: danno facce e spigoli da roccia invece di una palla
    const planes = Array.from({ length: r < 2 ? 9 : 8 }, () => {
      const a = cut.range(0, Math.PI * 2), h = cut.range(-0.05, 0.75), l = Math.sqrt(1 - h * h);
      return [Math.cos(a) * l, h, Math.sin(a) * l, cut.range(0.66, 0.88)];
    });
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const a = (i % n) / n * Math.PI * 2, e = j / m * Math.PI * 0.62;     // la calotta di sopra e un po' sott'acqua
      // fianchi piu' ripidi di un ellissoide, come lastroni
      const s = Math.pow(Math.sin(Math.min(e, Math.PI / 2)), 0.8), ux = Math.cos(a) * s, uz = Math.sin(a) * s, uy = Math.cos(e);
      let sc = 1;
      for (const [a0, b0, c0, off] of planes) { const p = ux * a0 + uy * b0 + uz * c0; if (p > 0) sc = Math.min(sc, off / p); }
      const x = cx + ux * rx * sc, y = cy + uy * ry * (r < 2 ? Math.max(sc, 0.9) : sc), z = cz + uz * rz * sc;
      // strati inclinati e gobbe
      const layer = Math.abs(Math.sin(x * 0.75 + y * 1.5 + z * 0.35 + r)), k = amp * (wave(x + r * 7, y, z) * 1.3 + layer * 1.1 - 0.5 + 0.35 * wave(x * 3.1, y * 3, z * 2.9));
      let px = x + ux * k, py = y + uy * k * 0.8, pz = z + uz * k;
      // sotto al tempietto il masso e' spianato
      const t = Math.min(1, Math.max(0, (Math.hypot(px, pz) - 1.7) / 1.6));
      if (r < 2 && py > top * 0.55) py = (top - 0.02) * (1 - t) + py * t;
      pos.push(px, py, pz); uv.push((px * 0.8 + pz * 0.6) / 5, py / 5);
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const a = base + j * (n + 1) + i, b = a + 1, d = a + n + 1;
      idx.push(a, b, d, b, d + 1, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], up = N.getY(i / 3), v = 0.5 + 0.5 * wave(x * 1.7, y * 1.9, z * 1.6);
    c.set(pale ? '#b4b0a5' : '#b39c84').lerp(q.set(pale ? '#77756d' : '#7a6858'), v * 0.8);
    const grass = Math.min(1, Math.max(0, (up - 0.72) * 6)) * Math.min(1, Math.max(0, (y - 2.2) / 1.2)) * (0.45 + 0.55 * v);
    c.lerp(q.set(v > 0.55 ? '#8f8a48' : '#66743a'), grass);
    if (y < 0.45) c.multiplyScalar(0.5 + 0.5 * Math.max(0, y / 0.45));     // il bordo bagnato e' piu' scuro
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const rng = new Rng(31);
  const map = canvasTex(512, 512, (k) => {
    k.fillStyle = '#d8d4ce'; k.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2200; i++) {
      const x = rng.range(-60, 512), y = rng.range(-40, 512), l = rng.range(4, 60);
      k.strokeStyle = rng.unit() < 0.6 ? 'rgba(70,58,50,0.20)' : 'rgba(255,250,240,0.22)'; k.lineWidth = rng.range(0.5, 2);
      if (pale) { k.fillStyle = i % 2 ? 'rgba(80,78,72,0.09)' : 'rgba(255,253,246,0.12)'; k.beginPath(); k.ellipse(x, y, l * 0.3, l * 0.2, x + y, 0, 7); k.fill(); continue; }
      k.beginPath(); k.moveTo(x, y); k.lineTo(x + l * 0.75, y + l * 0.55); k.stroke();
    }
  }, true);
  return new THREE.Mesh(g, std({ map, vertexColors: true, side: THREE.DoubleSide }));
}

/** Intonaco sopra e corsi di pietra sotto, su w x h metri. */
function wallTex(w, h, courses) {
  const rng = new Rng(9), k = 150;
  return canvasTex(Math.round(w * k), Math.round(h * k), (g, cw, ch) => {
    g.fillStyle = '#c9c7c0'; g.fillRect(0, 0, cw, ch);
    const top = ch - courses * k;
    g.fillStyle = '#b5aa9b'; g.fillRect(0, top, cw, ch);
    for (let y = top, i = 0; y < ch; y += 0.2 * k, i++) {
      g.fillStyle = `rgba(${rng.unit() < 0.5 ? '90,80,70' : '225,215,200'},${rng.range(0.05, 0.22)})`; g.fillRect(0, y, cw, 0.2 * k);
      g.fillStyle = 'rgba(70,62,55,0.75)'; g.fillRect(0, y, cw, 2.5);
    }
    // colature e muffe
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(80,84,84,${rng.range(0.02, 0.1)})`; g.fillRect(rng.range(0, cw), rng.range(0, ch), rng.range(2, 14), rng.range(10, 90)); }
  });
}

function chapel() {
  const root = new THREE.Group();
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const plaster = std({ color: 0xc4c2bb }), stone = std({ color: 0x8f8a82 }), slab = std({ color: 0x77777a }), slab2 = std({ color: 0x8b8b8c });
  add(new THREE.BoxGeometry(W + 0.5, 0.6, D + 0.6), stone, 0, -0.18, 0.05);
  // facciata con l'arco, spessa quanto la nicchia, e il muro di fondo
  const f = new THREE.Shape(), a = 0.68, spring = 1.85, y0 = 0.1;
  f.moveTo(-W / 2, y0); f.lineTo(-a, y0); f.lineTo(-a, spring); f.absarc(0, spring, a, Math.PI, 0, true); f.lineTo(a, y0); f.lineTo(W / 2, y0);
  f.lineTo(W / 2, EAVE); f.lineTo(0, RIDGE); f.lineTo(-W / 2, EAVE); f.closePath();
  const face = wallTex(W, RIDGE, 1.95);
  face.wrapS = face.wrapT = THREE.RepeatWrapping; face.repeat.set(1 / W, 1 / RIDGE); face.offset.set(0.5, 0);
  add(new THREE.ExtrudeGeometry(f, { depth: D - 0.25, bevelEnabled: false, curveSegments: 20 }), [std({ map: face }), plaster], 0, 0, -D / 2 + 0.25);
  add(new THREE.BoxGeometry(W - 0.02, EAVE - y0, 0.24), plaster, 0, (EAVE + y0) / 2, -D / 2 + 0.13);
  const side = std({ map: wallTex(D, EAVE, 1.95) });
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(D, EAVE - y0), side, s * (W / 2 + 0.006), (EAVE + y0) / 2, 0).rotation.y = s * Math.PI / 2;
  // tetto di piode: file di lastre sovrapposte, il colmo tondo di pietra
  const tilt = Math.atan2(RIDGE - EAVE, W / 2), len = Math.hypot(RIDGE - EAVE, W / 2) + 0.36, rows = 5, rng = new Rng(5);
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const along = (i + 0.5) * len / rows, o = add(new THREE.BoxGeometry(len / rows + 0.12, 0.055, D + 0.5 + rng.range(-0.05, 0.05)), i % 2 ? slab : slab2,
      s * along * Math.cos(tilt), RIDGE + 0.07 - along * Math.sin(tilt) + (rows - i) * 0.006, 0);
    o.rotation.z = -s * (tilt - 0.06);
  }
  add(new THREE.CylinderGeometry(0.13, 0.13, D + 0.3, 14), std({ color: 0xb4b2ac }), 0, RIDGE + 0.13, 0).rotation.x = Math.PI / 2;

  // la croce, in piedi davanti alla nicchia, e il Cristo
  const wood = std({ color: 0x2e211a, roughness: 0.85 }), body = std({ color: 0x8a6048, roughness: 0.7 }), cloth = std({ color: 0xb8a88c });
  const z = D / 2 + 0.1;
  add(new THREE.BoxGeometry(0.16, 2.55, 0.12), wood, 0, 1.3, z);
  add(new THREE.BoxGeometry(1.75, 0.16, 0.12), wood, 0, 2.1, z);
  const limb = (x0, y1, z0, x1, y2, z1, r0, r1, m = body) => {
    const p = new THREE.Vector3(x0, y1, z0), d = new THREE.Vector3(x1, y2, z1).sub(p);
    const o = add(new THREE.CylinderGeometry(r1, r0, d.length(), 10), m);
    o.position.copy(p).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const b = z + 0.12;
  limb(0, 1.42, b, 0, 1.86, b + 0.03, 0.075, 0.11);                                  // busto
  limb(0, 1.3, b, 0, 1.47, b, 0.095, 0.085, cloth);
  for (const s of [-1, 1]) {
    limb(s * 0.09, 1.83, b, s * 0.6, 2.09, z + 0.08, 0.04, 0.026);                   // braccia
    limb(s * 0.045, 1.34, b, s * 0.04, 1.02, b + 0.07, 0.052, 0.042);                // gambe
    limb(s * 0.04, 1.02, b + 0.07, s * 0.012, 0.7, b - 0.02, 0.042, 0.028);
  }
  add(new THREE.SphereGeometry(0.078, 14, 12), body, 0.045, 1.97, b + 0.06).scale.set(0.9, 1.2, 1);
  return root;
}

export function buildShrine(lake) {
  const S = lake.shrine, root = new THREE.Group();
  if (!S) return root;
  const a = S.out * Math.PI / 180, toline = S.kind === 'madonnina', c = toline ? buildMadonnina() : chapel();
  root.position.set(S.x, 0, -S.y);
  root.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a));                           // Z locale verso l'acqua
  if (!toline) { c.position.y = TOP; c.rotation.y = -0.2; root.add(rocks()); }
  root.add(c);
  root.updateMatrixWorld(true);
  return root;
}
