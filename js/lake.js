// Il lago intorno alla base della scuola (Iseo: spiaggia Sportaction di Castro; Como: centro Marvelia di Dongo):
// quote, profondita', contorni, alberi e case. Origine = punto di partenza; x = est, y = nord (metri).
import { clamp, dirVec, norm360, add, mul, Rng } from './physics.js';
import { PLACES } from './places.js';
import { SITES } from './sites.js';
import { pierLanes } from './pier.js';

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Profili della riva, dal largo verso terra: [distanza dalla riva (+ = in acqua), quota]. */
export const RIVA = {
  quay: [[0, -1.6], [0, 1.15], [-0.5, 1.3], [-9, 1.62], [-15, 1.3]],
  beach: [[7, -1.4], [2, -0.12], [-2, 0.55], [-9, 1.62], [-15, 1.3]],
  bank: [[3, -1.4], [0.6, 0.1], [-1.5, 0.95], [-9, 1.62], [-15, 1.3]],
};

/** Punto dentro un poligono [[x, y], ...]. */
export function inside(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

class Grid {
  constructor(n, half, h) { this.n = n; this.half = half; this.h = h; }
  value(x, y) {
    const n = this.n, s = (n - 1) / (2 * this.half);
    const fx = clamp((x + this.half) * s, 0, n - 1.001), fy = clamp((y + this.half) * s, 0, n - 1.001);
    const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j;
    const h = this.h;
    const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
    return ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty) / 10;
  }
}

export class Lake {
  /** load(name) deve restituire un ArrayBuffer (o del testo per info.json); place: il lago, da places.js. */
  static async load(fetchBuffer, place = PLACES.iseo) {
    const lake = new Lake();
    lake.place = place;
    lake.winds = place.winds;
    const t = new DataView(await fetchBuffer('terrain.bin'));
    let off = 4;
    lake.grids = [];
    for (let k = 0; k < 2; k++) {
      const n = t.getInt32(off, true), half = t.getFloat32(off + 4, true);
      off += 8;
      lake.grids.push(new Grid(n, half, new Int16Array(t.buffer.slice(t.byteOffset + off, t.byteOffset + off + n * n * 2))));
      off += n * n * 2;
    }
    [lake.outer, lake.inner] = lake.grids;
    const r = new DataView(await fetchBuffer('lake.bin'));
    lake.rings = [];
    off = 0;
    const count = r.getInt32(off, true); off += 4;
    for (let k = 0; k < count; k++) {
      const n = r.getInt32(off, true); off += 4;
      const ring = [];
      for (let i = 0; i < n; i++) { ring.push({ x: r.getFloat32(off, true), y: r.getFloat32(off + 4, true) }); off += 8; }
      lake.rings.push(ring);
    }
    const info = JSON.parse(new TextDecoder().decode(await fetchBuffer('info.json')));
    lake.axis = info.axis;
    lake.shoreOut = norm360(info.axis + 90);
    // verso il largo: dalla base l'acqua profonda e' da una parte dell'asse (a Castro e a Dongo a est, sulla riva ovest)
    if (lake.depth(mul(dirVec(lake.shoreOut), 300)) < lake.depth(mul(dirVec(lake.shoreOut + 180), 300))) lake.shoreOut = norm360(lake.shoreOut + 180);
    const out = dirVec(lake.shoreOut);
    // il campo un po' piu' al largo, dove c'e' spazio per un percorso di 600 m
    lake.center = { x: info.center[0] + out.x * 250, y: info.center[1] + out.y * 250 };
    lake.level = info.lakeLevel;
    // montagne lontane: per ogni direzione (0 = nord, in senso orario) le quote da 10 a 60 km
    const f = await fetchBuffer('horizon.bin'), fv = new DataView(f);
    lake.far = { na: fv.getInt32(0, true), nr: fv.getInt32(4, true), far: fv.getFloat32(8, true), h: new Int16Array(f.slice(12)) };
    lake.treesData = new DataView(await fetchBuffer('trees.bin'));
    lake.housesData = new DataView(await fetchBuffer('houses.bin'));
    lake.prepareBase();
    // libere le rotte dell'esercizio del pontile: chi ci sta sopra non viene messo all'ormeggio
    const lanes = pierLanes(lake), near = (m, p, q) => {
      const dx = q.x - p.x, dy = q.y - p.y, k = clamp(((m.x - p.x) * dx + (m.y - p.y) * dy) / (dx * dx + dy * dy), 0, 1);
      return Math.hypot(m.x - p.x - dx * k, m.y - p.y - dy * k) < 21;
    };
    lake.base.moorings = lake.base.moorings.filter((m) => !lanes.some((l) => l.some((q, i) => i && near(m, l[i - 1], q))));
    return lake;
  }

  // --- la base Sportaction ------------------------------------------------------------------
  // Il modello del terreno (quote ogni 30 m) vede una parete ripida fino all'acqua; in realta' tra il
  // lago e la statale SS469 c'e' una striscia piana con il prato, gli ombrelloni e il punto ristoro.
  // Qui si ricava la riva vera dal contorno del lago, si spiana la striscia e si dispongono strada,
  // ombrelloni, edifici, pontile e barche all'ormeggio, come nelle foto aeree.

  prepareBase() {
    const ring = this.rings[0];
    let best = 0, bestD = 1e9;
    ring.forEach((p, i) => { const d = Math.hypot(p.x, p.y); if (d < bestD) { bestD = d; best = i; } });
    // riva come linea continua, ~800 m per parte, ordinata da sud a nord
    const walk = (step) => {
      const out = []; let i = best, L = 0;
      while (L < 800) {
        const j = (i + step + ring.length) % ring.length;
        L += Math.hypot(ring[j].x - ring[i].x, ring[j].y - ring[i].y);
        out.push(ring[j]); i = j;
      }
      return out;
    };
    let line = [...walk(-1).reverse(), ring[best], ...walk(1)];
    const ax = dirVec(this.axis);
    const first = line[0], lastP = line[line.length - 1];
    if ((lastP.x - first.x) * ax.x + (lastP.y - first.y) * ax.y < 0) line.reverse();
    // ricampiona ogni 5 m, con s = 0 nel punto piu' vicino alla base
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
    let s0 = 0, dmin = 1e9;
    line.forEach((p, i) => { const d = Math.hypot(p.x, p.y); if (d < dmin) { dmin = d; s0 = cum[i]; } });
    const at = (L) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < L) i++;
      const k = clamp((L - cum[i - 1]) / Math.max(0.01, cum[i] - cum[i - 1]), 0, 1);
      return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * k, y: line[i - 1].y + (line[i].y - line[i - 1].y) * k };
    };
    const shore = [];
    for (let s = -700; s <= 700; s += 5) shore.push({ s, ...at(s0 + s) });
    // direzione verso l'acqua (media su ±20 m, per non seguire ogni dentello del contorno)
    shore.forEach((p, i) => {
      const a = shore[Math.max(0, i - 4)], b = shore[Math.min(shore.length - 1, i + 4)];
      let tx = b.x - a.x, ty = b.y - a.y; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      let nx = ty, ny = -tx;
      if (this.height(p.x + nx * 25, p.y + ny * 25) > this.height(p.x - nx * 25, p.y - ny * 25)) { nx = -nx; ny = -ny; }
      Object.assign(p, { tx, ty, nx, ny });
    });
    this.shore = shore;
    this.site = SITES[this.place.base];
    this.shrine = this.site.shrine ?? null;
    this.station = this.site.station?.map(([x, y]) => ({ x, y })) ?? null;
    if (this.shrine?.kind === 'chapel') this.sinkShelf(this.shrine);
    if (this.place.base === 'dongo') {
      // a Dongo il modello del terreno vede la riva 10 m sopra il lago; tutto il delta del centro e' invece piano e basso
      this.roadIn = () => 85;                                         // fin dove arriva il piano
      this.stripS = 280;
      this.flattenStrip(300, 200);
      this.layoutDongo();
      return;
    }
    // distanza della statale dalla riva, dal suo tracciato vero
    const road = this.site.road.map(([x, y]) => this.shorePos(x, y)).sort((a, b) => a.s - b.s);
    this.roadIn = (s) => {
      let i = 1;
      while (i < road.length - 1 && road[i].s < s) i++;
      const a = road[i - 1], b = road[i], k = clamp((s - a.s) / Math.max(1, b.s - a.s), 0, 1);
      return clamp(a.inland + (b.inland - a.inland) * k, 13, 45);
    };
    this.stripS = 520;
    this.flattenStrip(560, 380);
    this.layoutBase();
  }

  /** Spiana la striscia tra il lago e la strada (roadIn) sulla griglia fine, tutta fino a s1 lungo la riva e sfumando
   *  fino a s0; dietro la strada il terreno risale a quello vero. dropped: di quanto si e' abbassato, per case e alberi. */
  flattenStrip(s0, s1) {
    const g = this.inner, n = g.n, half = g.half;
    this.dropped = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -half + 2 * half * i / (n - 1), y = -half + 2 * half * j / (n - 1);
      if (Math.abs(x) > 1100 || Math.abs(y) > 1100) continue;
      const h = g.h[j * n + i] / 10;
      const q = this.shorePos(x, y);
      if (!q || q.inland > 130) continue;
      // acqua vera solo oltre la riva di OpenStreetMap: le celle da 10 m la sbordavano a terra
      if (h <= 0 && q.inland < 1.5) continue;
      const w = smooth(s0, s1, Math.abs(q.s));
      if (w <= 0) continue;
      const road = this.roadIn(q.s);
      let target;
      const level = Math.max(3.6, 1.2 + (road - 4) * 0.035);          // quota della strada, o del fondo del prato
      // vicino all'acqua sta sotto alla riva disegnata (land.js), che altrimenti ne verrebbe bucata
      if (q.inland < 9) target = -0.35 + q.inland * 0.19;
      else if (q.inland < road - 4) target = 1.2 + q.inland * 0.035;
      else if (q.inland < road + 9) target = level;
      else target = level + 0.2 + (Math.max(h, level + 0.2) - level - 0.2) * smooth(road + 9, road + 45, q.inland);
      g.h[j * n + i] = Math.round((h + (target - h) * w) * 10);
      this.dropped[j * n + i] = h - g.h[j * n + i] / 10;
    }
  }
  /** Di quanti metri e' stato abbassato il terreno spianando la base (positivo = piu' basso di prima). */
  lowered(x, y) {
    const g = this.inner;
    if (!this.dropped || Math.abs(x) >= g.half || Math.abs(y) >= g.half) return 0;
    this.droppedGrid ??= new Grid(g.n, g.half, this.dropped);
    return this.droppedGrid.value(x, y) * 10;                       // Grid conta in decimetri
  }

  /** Posizione rispetto alla riva della base: s lungo la riva (nord +), inland = distanza da riva. */
  shorePos(x, y) {
    let best = null, bd = 1e9;
    for (const p of this.shore) {
      const d = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    const dx = x - best.x, dy = y - best.y;
    return { s: best.s + dx * best.tx + dy * best.ty, inland: -(dx * best.nx + dy * best.ny), p: best };
  }
  /** Punto a distanza s lungo la riva e d verso il largo (d negativo = a terra). */
  basePoint(s, d) {
    const i = clamp(Math.round((s + 700) / 5), 0, this.shore.length - 1), p = this.shore[i];
    const k = s - p.s;
    return { x: p.x + p.tx * k + p.nx * d, y: p.y + p.ty * k + p.ny * d, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny };
  }
  /** Centro di una barca all'ormeggio: sottovento alla sua boa, di mezza lunghezza piu' la cima. */
  mooredCenter(m, windDir) {
    const d = dirVec(windDir + 180);
    return { x: m.x + d.x * (m.len / 2 + 2.5), y: m.y + d.y * (m.len / 2 + 2.5) };
  }

  /** Dove si parte: 45 m oltre i 3 m di fondo davanti alla base e 10 m a nord (a sinistra uscendo), con la prua
   *  verso il largo. Davanti c'e' il corridoio lasciato libero dalle barche all'ormeggio. */
  startPoint() {
    const out = dirVec(this.shoreOut);
    let d = 0;
    while (d < 400 && this.depth(mul(out, d)) < 3) d += 2;
    return add(mul(out, d + 45), mul(dirVec(this.shoreOut - 90), 10));
  }

  /** Quota di quello che si vede: il terreno, o la riva disegnata nei primi metri dall'acqua (profili in RIVA). */
  standing(x, y) {
    const h = this.height(x, y);
    if (!this.site || Math.hypot(x, y) > 420) return h;
    const q = this.shorePos(x, y), e = this.site.edges.find(([a, b]) => q.s >= a && q.s <= b);
    if (!e || q.inland < 0 || q.inland > 15) return h;
    const prof = RIVA[e[2]];
    for (let i = 1; i < prof.length; i++) {
      const [d0, h0] = prof[i - 1], [d1, h1] = prof[i];
      if (-q.inland <= d0 && -q.inland >= d1 && d0 > d1) return Math.max(h, h0 + (h1 - h0) * (d0 + q.inland) / (d0 - d1));
    }
    return h;
  }

  /** Davanti agli scogli del tempietto il modello del terreno ha un gradino piatto a pelo d'acqua che dal vero non c'e':
   *  si abbassa sotto il lago, cosi' la roccia scende in acqua. Sfuma ai lati. */
  sinkShelf(c) {
    const g = this.inner, step = 2 * g.half / (g.n - 1), o = dirVec(c.out);
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
      const x = i * step - g.half - c.x, y = j * step - g.half - c.y;
      if (Math.hypot(x, y) > 70) continue;
      const d = x * o.x + y * o.y, side = Math.max(0, Math.abs(x * o.y - y * o.x) - 45) / 25;
      if (d > -14 && side < 1) g.h[j * g.n + i] = Math.min(g.h[j * g.n + i], (-1.2 - Math.max(0, d - 14) * 0.12) * 10 * (1 - side) + 12 * side);
    }
  }

  /** Vero dove la pianta della base non vuole gli alberi della foto: cava, piazzali, strada, spiaggia. */
  noTrees(x, y) {
    const c = this.shrine;
    if (c && Math.hypot(x - c.x, y - c.y) < 30) {                     // il tempietto si vede dal lago: dietro, il bosco resta
      const o = dirVec(c.out), d = (x - c.x) * o.x + (y - c.y) * o.y, s = Math.abs((x - c.x) * o.y - (y - c.y) * o.x);
      if (d > -7 && s < 19) return true;
    }
    if (Math.hypot(x, y) > 800) return false;
    if (this.site.clear.some((ring) => inside(ring, x, y))) return true;
    if (this.place.base === 'castro') return this.inBaseStrip(x, y);
    const q = this.shorePos(x, y);
    return Math.abs(q.s) < 270 && q.inland < (q.s > -125 ? 57 : 5);
  }

  /** Vero se il punto e' sulla striscia spianata. */
  inBaseStrip(x, y) {
    if (Math.hypot(x, y) > 800) return false;
    const q = this.shorePos(x, y);
    return q !== null && Math.abs(q.s) < this.stripS && q.inland > -5 && q.inland < this.roadIn(q.s) + 12;
  }

  /** Quello che serve alla simulazione e al disegno, dalla pianta in sites.js. */
  fromSite(B, rng) {
    const S = this.site;
    // i pontili fermano la barca (sim.js), quindi stanno qui e non solo nel disegno
    B.docks = [...S.docks, ...(S.solid ?? [])];
    B.berths = (S.berths ?? []).map(([x, y, heading, len, motor]) => ({ x, y, heading, len, motor: !!motor }));
    B.umbrellas = S.umbrellas.flatMap(([a, b, n]) => Array.from({ length: n }, (_, i) => ({ x: a[0] + (b[0] - a[0]) * i / (n - 1), y: a[1] + (b[1] - a[1]) * i / (n - 1) })));
    B.dinghies = S.dinghyRows.flatMap(([a, b, n, ang, len]) => Array.from({ length: n }, (_, i) => ({
      x: a[0] + (b[0] - a[0]) * i / (n - 1), y: a[1] + (b[1] - a[1]) * i / (n - 1), ang: ang + rng.range(-6, 6), len: len * rng.range(0.92, 1.08),
    })));
    // facing: ogni bandiera e' messa di taglio rispetto alla riva, come prima
    const near = ([x, y]) => { const p = this.shorePos(x, y).p; return { x, y, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny }; };
    B.flags = S.flags.map(near);
    B.sock = near(S.sock);
    B.trees = S.trees.map(([x, y, size]) => ({ x, y, size }));
    for (const g of S.groves) for (let s = g.s[0]; s < g.s[1]; s += g.step) for (let k = 0; k < 2; k++) {
      const p = this.basePoint(s + rng.range(-2, 2), -rng.range(...g.inland));
      if (this.shorePos(p.x, p.y).inland < this.roadIn(s) - 5) B.trees.push({ x: p.x, y: p.y, size: rng.range(...g.size) });
    }
    for (const [x, y, h] of S.poplars ?? []) B.trees.push({ x, y, size: h, poplar: true });
    B.trees = B.trees.filter((t) => this.standing(t.x, t.y) > 0.4);      // nessuno coi piedi nell'acqua
  }

  layoutBase() {
    const rng = new Rng(2025);
    const B = { moorings: [], road: true, flagText: 'SPORTACTION' };
    this.placeMoorings(B, rng, 22, -170, 280);
    this.fromSite(B, rng);
    // gavitello della scuola, fuori dal campo d'ormeggio a sud del pontile: sottovento, sia con l'Ora sia col Sover,
    // c'e' acqua libera per risalire di bolina e arrivarci prua al vento senza passare tra le barche
    const g = this.basePoint(-75, 215);
    B.gav = { x: g.x, y: g.y };
    this.base = B;
  }

  /** Il centro Marvelia a Dongo (loc. Bersaglio): area piana sul delta, col centro a tre ali, il parco delle derive, la
   *  passeggiata, la spiaggia di ghiaia e il porticciolo davanti. */
  layoutDongo() {
    const rng = new Rng(2026);
    const B = { moorings: [], road: false, flagText: 'MARVÈLIA', flagColor: '#222e54' };
    this.placeMoorings(B, rng, 10, -200, 200);
    this.fromSite(B, rng);
    const g = this.basePoint(-75, 215);
    B.gav = { x: g.x, y: g.y };
    this.base = B;
  }

  /** Barche all'ormeggio davanti alla base, tra s0 e s1 lungo la riva, lasciando libero il corridoio d'uscita lungo la
   *  rotta di partenza: la boa a piu' di 24 m dalla rotta, cosi' anche la barca girata col vento (fino a 10 m dalla
   *  boa) resta a 14 m. */
  placeMoorings(B, rng, count, s0, s1) {
    const start = this.startPoint(), out = dirVec(this.shoreOut), left = dirVec(this.shoreOut - 90);
    let tries = 0;
    while (B.moorings.length < count && tries++ < 600) {
      const s = rng.range(s0, s1), d = rng.range(28, 165);
      const p = this.basePoint(s, d), rx = p.x - start.x, ry = p.y - start.y;
      if (rx * out.x + ry * out.y > -60 && rx * out.x + ry * out.y < 260 && Math.abs(rx * left.x + ry * left.y) < 24) continue;
      if (this.depth(p) < 4) continue;
      const k = this.site.keepOff;                                    // il porto resta libero
      if (k && Math.hypot(p.x - k[0], p.y - k[1]) < k[2]) continue;
      if (B.moorings.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < 22)) continue;
      const motor = rng.unit() < 0.3;
      B.moorings.push({ x: p.x, y: p.y, motor, len: motor ? rng.range(5, 7) : rng.range(6.5, 9), turn: rng.range(-14, 14) });
    }
  }

  /** Quota del terreno (m sul lago); sott'acqua e' negativa (profondita'). */
  height(x, y) {
    const ih = this.inner.half, oh = this.outer.half;
    if (Math.abs(x) <= ih && Math.abs(y) <= ih) return this.inner.value(x, y);
    if (Math.abs(x) >= oh || Math.abs(y) >= oh) return 30;
    return this.outer.value(x, y);
  }
  depth(p) { return -this.height(p.x, p.y); }

  /** Alberi: {x, y, h, size, conifer, variant}. */
  *trees() {
    const d = this.treesData, n = d.getInt32(4, true);
    for (let i = 0, o = 8; i < n; i++, o += 8) {
      const k = d.getUint8(o + 7);
      yield { x: d.getInt16(o, true) / 4, y: d.getInt16(o + 2, true) / 4, h: d.getInt16(o + 4, true) / 10,
              size: d.getUint8(o + 6) / 10, conifer: (k & 128) !== 0, variant: (k & 127) / 127 };
    }
  }

  /** Case: {ring: [{x, y}], wall, roof, bottom, top, roofH}. */
  *houses() {
    const d = this.housesData, n = d.getInt32(4, true);
    let o = 8;
    for (let i = 0; i < n; i++) {
      const nv = d.getUint8(o), color = d.getUint8(o + 1);
      const bottom = d.getInt16(o + 2, true) / 10, top = d.getInt16(o + 4, true) / 10, roofH = d.getUint8(o + 6) / 20;
      o += 7;
      const ring = [];
      for (let k = 0; k < nv; k++) { ring.push({ x: d.getInt16(o, true) / 4, y: d.getInt16(o + 2, true) / 4 }); o += 4; }
      yield { ring, wall: color & 15, roof: color >> 4, bottom, top, roofH };
    }
  }
}
