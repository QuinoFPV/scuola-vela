// La terra intorno alle basi, dalla pianta in sites.js: il suolo dipinto (strade, prati, cava, ghiaia), la riva, gli
// edifici, i pontili, le auto e le derive. Tutto disegnato qui; ogni materiale e' una sola mesh, per restare leggeri.
import * as THREE from './vendor/three.module.min.js';
import { Rng, rad, clamp } from './physics.js';
import { inside, RIVA } from './lake.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// --- il suolo dipinto ---------------------------------------------------------------------------------------
/** Colore di fondo, macchioline [colore, quante per m2, lato in m] e bordo sfumato (m) di ogni superficie. */
const SURF = {
  grass: ['#5c7036', [['#4b602c', 0.5, 0.7], ['#74854a', 0.4, 0.5]], 2],
  grass2: ['#667a3e', [['#4f6630', 0.8, 0.5]], 1],
  field: ['#5f7d3a', [['#547234', 0.3, 1.4], ['#71894a', 0.2, 1]], 2],
  garden: ['#4d6a33', [['#3a5428', 1.2, 0.8], ['#8d8a5a', 0.4, 0.5]], 0.5],
  mat: ['#3f7d4d', [['#387145', 0.6, 0.5]], 0],
  deck: ['#9a8468', [['#87725a', 0.6, 0.5]], 0],
  asphalt: ['#5b5c5d', [['#505152', 0.8, 0.5], ['#696a6a', 0.6, 0.4]], 0.4],
  concrete: ['#a5a197', [['#98948a', 0.6, 0.6], ['#b3afa5', 0.4, 0.5]], 0.2],
  gravel: ['#ab9d87', [['#8d8372', 1.2, 0.45], ['#b9af9d', 1, 0.4]], 0.8],
  path: ['#b7ac98', [['#a59a86', 0.8, 0.35]], 0.4],
  track: ['#b3a18a', [['#a08e77', 0.6, 0.6]], 1.4],
  rubble: ['#b09a7e', [['#8c7a61', 0.9, 0.9], ['#d0bfa4', 0.8, 0.8], ['#756650', 0.25, 1], ['#dfd2bb', 0.2, 1.1]], 2.5],
  shoregravel: ['#a39a89', [['#867d6e', 1.6, 0.4], ['#c0b8a8', 1.4, 0.35]], 1.2],
  kart: ['#d9d8d0', [], 0],
};

/** Dipinge la pianta su un quadro steso sul terreno: map i colori, mask dove valgono (fuori resta la foto del satellite). */
export function paintGround(lake, size) {
  const S = lake.site, [x0, y0, x1, y1] = S.rect, k = size / (x1 - x0), rng = new Rng(11);
  const X = (x) => (x - x0) * k, Y = (y) => (y1 - y) * k;
  const shoreLine = (s0, s1, d, step = 5) => { const o = []; for (let s = s0; s <= s1; s += step) { const p = lake.basePoint(s, d); o.push([p.x, p.y]); } return o; };
  const trace = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); if (close) g.closePath(); };
  const map = canvasTex(size, size, (g) => {
    g.lineJoin = g.lineCap = 'round';
    g.fillStyle = SURF.grass[0]; g.fillRect(0, 0, size, size);
    const speckle = (type, pts, width) => {
      let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
      for (const [x, y] of pts) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); }
      const w = width ? width / 2 : 0;
      a0 = Math.max(a0 - w, x0); b0 = Math.max(b0 - w, y0); a1 = Math.min(a1 + w, x1); b1 = Math.min(b1 + w, y1);
      const dot = (x, y, side) => { const q = side * rng.range(0.5, 1.3) * k; g.fillRect(X(x) - q / 2, Y(y) - q / 2, q, q * rng.range(0.6, 1.1)); };
      for (const [color, dens, side] of SURF[type][1]) {
        g.fillStyle = color; g.globalAlpha = 0.55;
        if (width && pts.length > 1) {
          // lungo una striscia: punti a caso di qua e di la' della mezzeria
          for (let i = 1; i < pts.length; i++) {
            const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay) || 1;
            for (let n = Math.min(4000, L * width * dens); n > 0; n--) {
              const t = rng.unit(), o = rng.range(-0.47, 0.47) * width;
              dot(ax + (bx - ax) * t - (by - ay) / L * o, ay + (by - ay) * t + (bx - ax) / L * o, side);
            }
          }
        } else {
          for (let n = Math.min(22000, (a1 - a0) * (b1 - b0) * dens); n > 0; n--) {
            const x = rng.range(a0, a1), y = rng.range(b0, b1);
            if (pts.length < 3 || inside(pts, x, y)) dot(x, y, side);
          }
        }
        g.globalAlpha = 1;
      }
    };
    const area = (type, pts) => {
      const [color, , soft] = SURF[type];
      trace(g, pts, true);
      if (soft) { g.strokeStyle = color; g.globalAlpha = 0.35; for (const w of [2, 1]) { g.lineWidth = soft * w * k; g.stroke(); } g.globalAlpha = 1; }
      g.fillStyle = color; g.fill();
      speckle(type, pts, 0);
    };
    const strip = (type, pts, width) => {
      const [color, , soft] = SURF[type];
      if (pts.length === 1) { g.beginPath(); g.arc(X(pts[0][0]), Y(pts[0][1]), width * k, 0, 7); g.fillStyle = color; g.fill(); return; }
      trace(g, pts, false);
      g.strokeStyle = color;
      if (soft) { g.globalAlpha = 0.4; g.lineWidth = (width + soft * 2) * k; g.stroke(); g.globalAlpha = 1; }
      g.lineWidth = width * k; g.stroke();
      speckle(type, pts, width);
    };
    speckle('grass', [[x0, y0], [x1, y1]], 0.01);
    // bordo dell'acqua: sassi e ghiaia dove la riva non e' un muro
    for (const [s0, s1, kind] of S.edges) if (kind !== 'quay') strip('shoregravel', shoreLine(s0, s1, 1), kind === 'beach' ? 9 : 6);
    for (const [type, where, width] of S.paint) {
      if (where === 'clear') S.clear.forEach((ring) => area(type, ring));
      else if (typeof where[0] === 'number') strip(type, shoreLine(where[0], where[1], type === 'shoregravel' ? 0 : -width / 2), width);
      else if (width) strip(type, where === 'road' ? S.road : where, width);
      else area(type, where);
    }
    // ombra morbida ai piedi di alberi ed edifici (le ombre vere seguono solo la barca)
    for (const t of lake.base.trees) {
      const r = Math.min(t.size, 9) * 0.5 * k, q = g.createRadialGradient(X(t.x), Y(t.y), 0, X(t.x), Y(t.y), r);
      q.addColorStop(0, 'rgba(15,25,10,0.55)'); q.addColorStop(1, 'rgba(15,25,10,0)');
      g.fillStyle = q; g.fillRect(X(t.x) - r, Y(t.y) - r, 2 * r, 2 * r);
    }
    for (const b of S.buildings) {
      g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(-rad(b.ang)); g.fillStyle = 'rgba(15,15,12,0.16)';
      for (const e of [0.6, 1.4, 2.4]) g.fillRect(-(b.l / 2 + e) * k, -(b.w / 2 + e) * k, (b.l + 2 * e) * k, (b.w + 2 * e) * k);
      g.restore();
    }
  });
  // maschera: la fascia tra la riva e l'interno, piu' le aree senza alberi
  const ms = 256, mk = ms / size;
  const mask = canvasTex(ms, ms, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, ms, ms);
    g.scale(mk, mk); g.lineJoin = 'round'; g.fillStyle = '#fff';
    const [s0, s1] = S.cover.s, ring = [...shoreLine(s0, s1, 14, 10), ...shoreLine(s0, s1, -S.cover.inland, 20).reverse()];
    for (const pts of [ring, ...S.clear]) {
      trace(g, pts, true);
      for (const [w, a] of [[9, 0.25], [5, 0.4]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w * k; g.stroke(); }
      g.fill();
    }
    // sfuma verso i margini del quadro
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = '#000'; g.lineWidth = 8; g.strokeRect(0, 0, ms, ms);
  });
  mask.colorSpace = THREE.NoColorSpace;
  return { map, mask, rect: new THREE.Vector4(x0, y0, x1 - x0, y1 - y0), uv: (x, y) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)] };
}

// --- mesh a pezzi -----------------------------------------------------------------------------------------------
const WHITE = [1, 1, 1];
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/** Raccoglie facce per materiale; alla fine ne fa una mesh ciascuno. */
class Batch {
  constructor() { this.parts = {}; }
  part(key) { return this.parts[key] ??= { p: [], u: [], c: [] }; }
  tri(key, a, b, c, col = WHITE, uv = [0, 0, 1, 0, 0.5, 1]) {
    const o = this.part(key);
    o.p.push(...a, ...b, ...c); o.u.push(...uv); o.c.push(...col, ...col, ...col);
  }
  quad(key, a, b, c, d, col = WHITE, w = 1, h = 1) {
    this.tri(key, a, b, c, col, [0, 0, w, 0, w, h]);
    this.tri(key, a, c, d, col, [0, 0, w, h, 0, h]);
  }
  /** Scatola nel riferimento f (vedi frame): x lungo, y di fianco, da h0 a h1. walls/top: materiali; m: metri per ripetizione. */
  box(f, x, y, h0, h1, l, w, col, walls = 'plain', top = walls, bay = 1, tall = 1) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * l / 2, y + b * w / 2]);
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4], n = Math.max(1, Math.round((i % 2 ? w : l) / bay));
      this.quad(walls, f(ax, ay, h0), f(bx, by, h0), f(bx, by, h1), f(ax, ay, h1), col, bay === 1 ? 1 : n, tall);
    }
    if (top) this.quad(top, f(...q[0], h1), f(...q[1], h1), f(...q[2], h1), f(...q[3], h1), col, l / 2, w / 2);
  }
  /** Tetto a due falde o a padiglione, col colmo lungo x. */
  roof(f, l, w, h, rise, hip, col, wallCol, over = 0.5) {
    const L = l / 2 + over, W = w / 2 + over, r = hip ? Math.max(0, L - W) : L, z = h - 0.15, t = h + rise, s = Math.hypot(W, rise);
    this.quad('tile', f(-L, -W, z), f(L, -W, z), f(r, 0, t), f(-r, 0, t), col, l / 2, s / 2);
    this.quad('tile', f(L, W, z), f(-L, W, z), f(-r, 0, t), f(r, 0, t), col, l / 2, s / 2);
    for (const e of [-1, 1]) {
      if (hip) this.tri('tile', f(e * L, -W, z), f(e * L, W, z), f(e * r, 0, t), col, [0, 0, w / 2, 0, w / 4, s / 2]);
      else this.tri('plain', f(e * l / 2, -w / 2, h - 0.2), f(e * l / 2, w / 2, h - 0.2), f(e * l / 2, 0, t - 0.15), wallCol);
    }
  }
  /** Trave da a a b (punti gia' nel mondo), a sezione quadrata. */
  bar(key, a, b, r, col) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const p = u.clone().cross(d).normalize().multiplyScalar(r), q = d.clone().cross(p).normalize().multiplyScalar(r);
    const c = (o, i, j) => o.clone().addScaledVector(p, i).addScaledVector(q, j).toArray(), k = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) this.quad(key, c(A, ...k[i]), c(A, ...k[(i + 1) % 4]), c(B, ...k[(i + 1) % 4]), c(B, ...k[i]), col);
  }
  build(mats) {
    const root = new THREE.Group();
    for (const [key, o] of Object.entries(this.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mats[key]);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
    return root;
  }
}

/** Riferimento locale: punto (x lungo ang, y a sinistra, h sopra z) -> mondo di three.js. */
const frame = (cx, cy, z, ang) => {
  const c = Math.cos(rad(ang)), s = Math.sin(rad(ang));
  return (x, y, h) => [cx + x * c - y * s, z + h, -(cy + x * s + y * c)];
};

function materials(ground) {
  const mat = (map, rough = 0.85, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: rough, vertexColors: true, side: THREE.DoubleSide, ...o });
  const speck = (g, w, h, n, a, s = 3) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
  return {
    plain: mat(null),
    paint: mat(null, 0.35),                                        // carrozzerie e scafi
    ground: mat(ground.map, 0.95),
    wood: mat(canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#a58a68'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) { g.fillStyle = `rgba(60,40,20,${0.1 + 0.15 * Math.random()})`; g.fillRect(x, 0, 7, h); g.fillStyle = '#4b3a28'; g.fillRect(x + 7, 0, 1, h); }
    }, true)),
    tile: mat(canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) {
        const v = 175 + Math.random() * 80 | 0;
        g.fillStyle = `rgb(${v},${v - 8},${v - 14})`; g.fillRect(x, y, 16, 16);
        g.fillStyle = 'rgba(30,10,0,0.45)'; g.fillRect(x, y, 4, 16);        // tra un coppo e l'altro
        g.fillStyle = 'rgba(30,10,0,0.25)'; g.fillRect(x, y, 16, 3);
      }
    }, true)),
    // una campata di 3 x 3 m: finestra con persiane verdi e davanzale
    facade: mat(canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speck(g, w, h, 500, 0.05);
      g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, h - 3, w, 3);
      g.fillStyle = '#2a3238'; g.fillRect(46, 36, 36, 58);
      g.fillStyle = '#5d717d'; g.fillRect(48, 38, 15, 26); g.fillRect(65, 38, 15, 26);
      g.fillStyle = '#4f6650'; g.fillRect(27, 34, 18, 62); g.fillRect(83, 34, 18, 62);
      g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 38; y < 94; y += 5) { g.fillRect(29, y, 14, 1); g.fillRect(85, y, 14, 1); }
      g.fillStyle = '#c9c4b8'; g.fillRect(42, 95, 44, 5);
    }, true)),
    // un modulo di 6 x 9 m del capannone: pilastro scuro, fasce di cemento, pannelli ingialliti
    factory: mat(canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#a39f92'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b1a987'; g.fillRect(10, 24, w - 10, 74);
      g.fillStyle = '#9a968b'; g.fillRect(10, 108, w - 10, 104);
      g.fillStyle = '#3a3f42'; for (let x = 28; x < w - 30; x += 56) g.fillRect(x, 34, 40, 46);   // finestroni
      g.fillStyle = 'rgba(255,255,255,0.14)'; for (let x = 28; x < w - 30; x += 56) { g.fillRect(x, 56, 40, 2); g.fillRect(x + 19, 34, 2, 46); }
      g.fillStyle = '#6f6c63'; g.fillRect(0, 98, w, 9); g.fillRect(0, 214, w, 42);
      g.fillStyle = '#575349'; g.fillRect(0, 0, 11, h); g.fillRect(0, 0, w, 8);
      for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * 120; g.fillStyle = 'rgba(40,36,28,0.10)'; g.fillRect(x, y, 3 + Math.random() * 8, 40 + Math.random() * 110); }
      speck(g, w, h, 1500, 0.07);
    }, true)),
    stone: mat(canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#6a665d'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 21) for (let x = -(y % 2) * 14; x < w;) {
        const l = 20 + Math.random() * 28, v = 125 + Math.random() * 60 | 0;
        g.fillStyle = `rgb(${v},${v - 5},${v - 16})`; g.fillRect(x + 1.5, y + 1.5, l - 3, 18); x += l;
      }
      speck(g, w, h, 900, 0.1);
    }, true)),
    leaf: mat(canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#2f4a22'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) { g.fillStyle = `hsl(${88 + Math.random() * 22},${35 + Math.random() * 18}%,${13 + Math.random() * 21}%)`; g.fillRect(Math.random() * w, Math.random() * h, 5, 4); }
    }, true), 1),
  };
}

const CAR = [0xe9eaeb, 0xc9ccd0, 0x26282b, 0x7d8288, 0x274a7a, 0x9c2222, 0xe9eaeb, 0x3a3d42];
const TILE = 0xb5623f, DARK_TILE = 0x7a4a3c;

/** Tutto quello che sta fermo a terra e i pontili. sign(testo): insegna, da base.js. */
export function buildLand(lake, ground, { light = false, sign } = {}) {
  const S = lake.site, B = new Batch(), root = new THREE.Group(), rng = new Rng(5);
  const at = (x, y) => Math.max(0.3, lake.standing(x, y)), F = (x, y, ang) => frame(x, y, at(x, y), ang);

  // --- la riva: muro di sasso, spiaggia o scarpata; copre i gradoni del terreno (quote ogni 10 m) ---
  const gp = B.part('ground');
  for (const [s0, s1, kind] of S.edges) {
    const prof = RIVA[kind];
    let last = null;
    for (let s = s0; s <= s1; s = s < s1 ? Math.min(s1, s + 5) : s1 + 1) {
      const row = prof.map(([d, h]) => { const p = lake.basePoint(s, d); return [p.x, h, -p.y]; });
      if (last) for (let i = 1; i < row.length; i++) {
        const [a, b, c, d] = [last[i - 1], row[i - 1], row[i], last[i]];
        if (kind === 'quay' && i <= 2) { B.quad('stone', a, b, c, d, WHITE, 1.2, i === 1 ? 1 : 0.2); continue; }
        for (const v of [a, b, c, a, c, d]) { gp.p.push(...v); gp.u.push(...ground.uv(v[0], -v[2])); gp.c.push(1, 1, 1); }
      }
      last = row;
    }
  }

  // --- edifici ---
  const front = [];
  for (const b of S.buildings) {
    const f = F(b.x, b.y, b.ang), wall = rgb(b.wall ?? 0xffffff), tile = rgb(b.dark ? DARK_TILE : TILE), { l, w, h } = b;
    if (b.roof === 'tent') {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(f, x * l * 0.48, y * w * 0.48, -0.5, h, 0.12, 0.12, WHITE);
      B.roof(f, l, w, h, 1.1, false, rgb(0xf6f6f2), rgb(0xf0f0ec), 0.2);
      continue;
    }
    if (b.roof === 'shed') {
      for (let x = -l / 2 + 0.4; x <= l / 2; x += (l - 0.8) / 4) for (const y of [-1, 1]) B.box(f, x, y * w * 0.45, -1, h, 0.25, 0.25, rgb(0x777570));
      B.box(f, 0, 0, h, h + 0.25, l, w, rgb(0x6d5548));
      continue;
    }
    if (b.roof === 'beams') {
      // capannone senza copertura piena: fondo in ombra, travi longitudinali e portali ogni 6 m
      B.box(f, 0, 0, -1.5, h, l, w, WHITE, 'factory', null, 6, 1);
      B.quad('plain', f(-l / 2, -w / 2, h - 1.1), f(l / 2, -w / 2, h - 1.1), f(l / 2, w / 2, h - 1.1), f(-l / 2, w / 2, h - 1.1), rgb(0x3c3a35));
      for (const y of [-w / 2, -w / 4, 0, w / 4, w / 2]) B.box(f, 0, y, h - 0.7, h + 0.25, l + 0.5, 0.9, rgb(0x8d887c));
      for (let x = -l / 2; x <= l / 2 + 0.1; x += l / 15) B.box(f, x, 0, h - 0.5, h + 0.05, 0.6, w, rgb(0x7b766b));
      for (let i = 0; i < 26; i++) B.box(f, rng.range(-l / 2 + 4, l / 2 - 4), (rng.int?.(4) ?? Math.floor(rng.unit() * 4)) * w / 4 - w * 3 / 8, h - 0.9, h - 0.35, rng.range(3, 6), w / 4 - 1, rgb(0x9b978c));
      continue;
    }
    const fl = b.floors;
    B.box(f, 0, 0, -1.2, fl ? 0.2 : h, l, w, fl ? wall.map((v) => v * 0.62) : wall, 'plain', null);
    if (fl) B.box(f, 0, 0, 0.2, h, l, w, wall, 'facade', null, 3, fl);
    if (b.roof === 'flat') B.box(f, 0, 0, h - 0.1, h + 0.25, l + 0.5, w + 0.5, rgb(0x8c8f90));
    else {
      B.roof(f, l, w, h, b.rise, b.roof === 'hip', tile, wall);
      if (h > 6) for (const x of [-l / 5, l / 6]) { B.box(f, x, w / 6, h + 0.4, h + b.rise + 0.5, 0.8, 0.8, rgb(0xb9a58c)); B.box(f, x, w / 6, h + b.rise + 0.5, h + b.rise + 0.7, 1.1, 1.1, tile); }
      // balconi sulla facciata verso il lago
      if (h > 6) for (let k = 1; k < fl; k++) B.box(f, 0, -w / 2 - 0.6, k * h / fl - 0.05, k * h / fl + 0.1, l * 0.45, 1.2, rgb(0xb8b2a4));
    }
    if (b.sign) {
      const sl = Math.min(l * 0.6, 13), sh = b.roof === 'flat' ? 2 : 1.3;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sh * 6.4, sh), new THREE.MeshStandardMaterial({ map: sign(b.sign), roughness: 0.6, side: THREE.DoubleSide }));
      const mid = V(...f(b.roof === 'flat' ? -l / 2 + sl / 2 : 0, b.signSide * (w / 2 + (b.roof === 'flat' ? 0.3 : 0.56)), b.roof === 'flat' ? h - 0.4 : h + 0.55));
      m.position.copy(mid); m.rotation.y = rad(b.ang) + (b.signSide < 0 ? 0 : Math.PI);
      front.push(m);
    }
  }
  root.add(...front);

  // --- siepi, auto, camper, pullman ---
  for (const [a, b, h] of S.hedges) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, n = Math.ceil(L / 3);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, f = F(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ang);
      B.box(f, 0, 0, -0.4, h * rng.range(0.93, 1.07), L / n + 0.05, rng.range(0.85, 1.1), WHITE, 'leaf', 'leaf', 1.5, h / 1.5);
    }
  }
  S.cars.forEach(([x, y, ang], i) => {
    const f = F(x, y, ang + rng.range(-3, 3)), c = rgb(CAR[(i * 5 + 3) % CAR.length]), glass = rgb(0x15191d);
    B.box(f, 0, 0, 0.05, 0.35, 3.4, 1.62, rgb(0x141414));
    B.box(f, 0, 0, 0.3, 0.86, 4.1, 1.72, c, 'paint');
    B.box(f, -0.25, 0, 0.86, 1.36, 2.2, 1.5, glass, 'paint');
    B.box(f, -0.25, 0, 1.36, 1.44, 2.0, 1.42, c, 'paint');
  });
  const van = (x, y, ang, l, w, h, col, band) => {
    const f = F(x, y, ang);
    B.box(f, 0, 0, 0.1, 0.5, l * 0.85, w * 0.92, rgb(0x161616));
    B.box(f, 0, 0, 0.45, h, l, w, rgb(col), 'paint');
    B.box(f, 0, 0, h * 0.5, h * 0.78, l * 0.86, w + 0.04, rgb(0x1b2126), 'paint', null);
    if (band) B.box(f, 0, 0, h * 0.24, h * 0.36, l + 0.03, w + 0.03, rgb(band), 'paint', null);
  };
  if (S.campers) for (let i = 0, { from: a, to: b, n, ang } = S.campers; i < n; i++) {
    van(a[0] + (b[0] - a[0]) * i / (n - 1), a[1] + (b[1] - a[1]) * i / (n - 1), ang + rng.range(-4, 4), rng.range(5.2, 6.6), 2.2, 2.7, 0xf0efea, i % 3 ? 0 : 0x8aa3b8);
  }
  for (const [x, y, ang] of S.buses ?? []) van(x, y, ang, 11.5, 2.5, 3.2, 0xe4e8ec, 0x2f6fae);

  // --- tavole e canoe gialle sul prato, tavolini del bar ---
  S.boards.forEach(([x, y, ang], i) => {
    const f = F(x, y, ang), c = rgb([0xf1c40f, 0xf1c40f, 0xf4f4f0, 0xf39c12, 0x2f86c5][i % 5]);
    B.box(f, 0, 0, 0.25, 0.42, 2.6, 0.75, c, 'paint'); B.box(f, 1.6, 0, 0.25, 0.42, 0.7, 0.45, c, 'paint'); B.box(f, -1.5, 0, 0.25, 0.42, 0.6, 0.5, c, 'paint');
  });
  for (const u of lake.base.umbrellas) for (const e of [-1, 1]) B.box(F(u.x + e * 0.8, u.y - 0.4, 90), 0, 0, 0.18, 0.34, 1.8, 0.55, rgb(0xeeeae0));

  // --- pontili con i pali ---
  const deck = (a, b, w, h = 0.55) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    const f = frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, ang);
    B.box(f, 0, 0, h - 0.28, h, L + w * 0.9, w, WHITE, 'wood', 'wood', 1.5);
    for (let k = -L / 2 + 1; k <= L / 2; k += 6) for (const e of [-1, 1]) B.bar('plain', f(k, e * (w / 2 + 0.05), -2.5), f(k, e * (w / 2 + 0.05), h + 0.9), 0.1, rgb(0x6b5a45));
  };
  for (const d of S.docks) for (let i = 1; i < d.pts.length; i++) deck(d.pts[i - 1], d.pts[i], d.w);
  if (S.platform) B.box(frame(...S.platform, 0, 0), 0, 0, 0.1, 0.58, 7, 5.5, WHITE, 'wood', 'wood', 1.5);

  // --- la gru della cava: braccio a traliccio appoggiato al pendio ---
  if (S.crane) {
    const [x, y] = S.crane, z = at(x, y), green = rgb(0x4d8a63), foot = V(x, z, -y), top = V(x - 5, z + 21, -(y + 9)), side = V(0.5, 0, 0.35);
    const pts = (t, i) => foot.clone().lerp(top, t).add(side.clone().multiplyScalar(i === 1 ? 1 : i === 2 ? -1 : 0)).add(V(0, i ? 0 : 0.9, 0)).toArray();
    for (let i = 0; i < 3; i++) B.bar('plain', pts(0, i), pts(1, i), 0.09, green);
    for (let k = 0; k < 14; k++) for (let i = 0; i < 3; i++) B.bar('plain', pts(k / 14, i), pts((k + 1) / 14, (i + 1) % 3), 0.045, green);
    const mast = [x - 7, z + 23, -(y + 2)];
    B.bar('plain', [x - 7, z - 1, -(y + 2)], mast, 0.22, green);
    B.bar('plain', mast, top.toArray(), 0.04, rgb(0x333333));
    for (const [dx, dy] of [[-18, 14], [-20, -12], [6, -16]]) B.bar('plain', mast, [x + dx, at(x + dx, y + dy), -(y + dy)], 0.03, rgb(0x333333));
  }

  // --- derive nel parco: scafi con il telo, alcune con l'albero su ---
  const dn = lake.base.dinghies;
  if (dn.length) {
    const hulls = new THREE.InstancedMesh(dinghyHull(), new THREE.MeshStandardMaterial({ roughness: 0.45, side: THREE.DoubleSide }), dn.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color(), tint = [0xf4f5f5, 0xf4f5f5, 0xe9e6da, 0x8a96a3, 0x4a6794, 0xf4f5f5, 0xc9ced2];
    dn.forEach((d, i) => {
      const z = at(d.x, d.y) + 0.35;
      Q.setFromAxisAngle(V(0, 1, 0), rad(d.ang));
      hulls.setMatrixAt(i, M.compose(V(d.x, z, -d.y), Q, V(d.len, d.len * 0.9, d.len * 0.9)));
      hulls.setColorAt(i, C.setHex(tint[(i * 3 + (i >> 2)) % tint.length]));
      const f = frame(d.x, d.y, z, d.ang);
      if (S.masts && i % 5 < 3) {
        B.bar('plain', f(d.len * 0.16, 0, 0.3), f(d.len * 0.14, 0, d.len * 1.32), 0.035, rgb(0xd4d7d9));
        B.bar('plain', f(d.len * 0.14, 0, 0.85), f(-d.len * 0.4, 0, 0.8), 0.07, rgb([0x35548a, 0xe8e8e4, 0x8a96a3][i % 3]));
      }
      B.box(f, -0.2, 0, -0.45, -0.05, 0.12, 1.1, rgb(0x222222));          // carrello
    });
    root.add(hulls);
  }

  // --- massi: sparsi nella cava e in fila lungo la strada ---
  if (S.boulders) {
    const list = [], n = light ? S.boulders.n / 2.5 : S.boulders.n;
    const [a, b] = [S.clear[0], S.clear[1]];
    for (let tries = 0; list.length < n && tries < n * 12; tries++) {
      const ring = tries % 3 ? a : b, x = rng.range(-104, -22), y = rng.range(-200, -9);
      if (inside(ring, x, y)) list.push([x, y, 0.3 + 1.1 * rng.unit() ** 3]);
    }
    const L = S.boulders.line;
    for (let i = 1; i < L.length; i++) {
      const [p, q] = [L[i - 1], L[i]], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let t = 0; t < d; t += 2.2) list.push([p[0] + (q[0] - p[0]) * t / d, p[1] + (q[1] - p[1]) * t / d, rng.range(0.55, 0.85)]);
    }
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), list.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
    list.forEach(([x, y, r], i) => {
      Q.setFromEuler(E.set(rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)));
      rocks.setMatrixAt(i, M.compose(V(x, lake.height(x, y) + r * 0.25, -y), Q, V(r, r * rng.range(0.6, 0.9), r * rng.range(0.7, 1.1))));
      const v = rng.range(0.20, 0.42); rocks.setColorAt(i, C.setRGB(v, v * 0.86, v * 0.68));
    });
    root.add(rocks);
  }

  root.add(B.build(materials(ground)));
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return root;
}

/** Scafo di deriva lungo 1 m, prua verso +x, chiuso sopra dal telo. */
function dinghyHull() {
  const p = [], idx = [], N = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N, b = 0.185 * Math.pow(clamp(1 - Math.pow(Math.max(0, t - 0.25) / 0.75, 2.3), 0.002, 1), 0.7), x = t - 0.5;
    p.push(x, 0.12, -b, x, 0.03, -b * 0.8, x, -0.02 + 0.05 * t * t, 0, x, 0.03, b * 0.8, x, 0.12, b, x, 0.165, 0);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 6; k++) { const a = i * 6 + k, b = i * 6 + (k + 1) % 6; idx.push(a, b, a + 6, b, b + 6, a + 6); }
  idx.push(0, 1, 5, 1, 4, 5, 1, 3, 4, 1, 2, 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
