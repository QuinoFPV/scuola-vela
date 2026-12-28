// Il pontile: attracco e partenza a vela, senza motore. Si arriva sempre dal lato sottovento, col vento in prua, per
// abbrivio. Come ci si mette dipende da come il vento prende il pontile: se gli corre quasi lungo si attracca di
// fianco (Dongo, il braccio esterno del porticciolo), se lo prende di traverso si arriva di prua (Castro).
import { norm180, norm360, dirVec, len, sub, add, mul, bearing, clamp, speedKn, twaOf, KNOT, Spec } from './physics.js';
import { gavStop } from './sim.js';

/** Velocita' massima (nodi) a cui si passa la cima a terra; fin dove arriva chi la passa (m); sotto quanti m/s contro il
 *  pontile bastano i parabordi; per quanti secondi l'equipaggio spinge la barca in partenza (di fianco, di prua); a
 *  quanti metri la partenza e' finita. */
export const PIER = { slow: 1.3, reach: 2, soft: 0.6, push: [5, 3], clear: 30 };

/** Dove cominciare l'orzata, in metri dal posto d'ormeggio (misurate col pilota delle prove), per il vento che c'e'. */
export function pierLuff(tws) {
  const LUFF = Spec.pierLuff;
  let i = 1;
  while (i < LUFF.length - 1 && LUFF[i][0] < tws) i++;
  const [a, b] = [LUFF[i - 1], LUFF[i]];
  return Math.round(a[1] + (b[1] - a[1]) * clamp((tws - a[0]) / (b[0] - a[0]), 0, 1));
}

/** La manovra per il vento windDir: side (di fianco o di prua), heading la prua da ormeggiati, spot il centro della barca
 *  ormeggiata, aim dove puntare arrivando, n dal pontile verso la barca, cleats le bitte, from/leave le mure con cui si
 *  arriva dal largo e quelle con cui si riparte verso il largo (1 = mure a dritta). */
export function pierPlan(lake, windDir) {
  const L = lake.site.landing, a = { x: L.a[0], y: L.a[1] }, b = { x: L.b[0], y: L.b[1] };
  const mid = mul(add(a, b), 0.5), size = len(sub(b, a)), t = mul(sub(b, a), 1 / size), axis = bearing(sub(b, a)), out = dirVec(lake.shoreOut);
  const off = norm180(windDir - axis), side = Math.min(Math.abs(off), 180 - Math.abs(off)) < 35, up = dirVec(windDir);
  const nn = dirVec(axis + 90), dot = (p, q) => p.x * q.x + p.y * q.y;
  // di fianco si sta dalla parte del lago; di prua dalla parte sottovento
  const n = mul(nn, dot(nn, side ? out : mul(up, -1)) > 0 ? 1 : -1);
  const heading = side ? norm360(Math.abs(off) < 90 ? axis : axis + 180) : norm360(windDir), h = dirVec(heading);
  const edge = add(mid, mul(n, L.w / 2));
  const at = (gap) => side ? add(edge, mul(n, gap + Spec.halfBeam)) : sub(edge, mul(h, gap + Spec.bowAt));
  const best = (f) => (f(1) > f(-1) ? 1 : -1);
  const cleat = (k) => add(sub(edge, mul(n, 0.3)), mul(t, k));
  const fore = dot(t, h) >= 0 ? 1 : -1;
  return {
    side, heading, n, t, mid, size, w: L.w, spot: at(0.35), aim: at(side ? (Spec.solo ? 1.15 : 1.3) : 0.35),
    cleats: side ? [cleat(3.8 * fore), cleat(-3.8 * fore)] : [cleat(-0.8), cleat(0.8)],
    from: best((s) => -dot(dirVec(windDir - s * 45), out)), leave: best((s) => dot(dirVec(windDir - s * 90), out)),
  };
}

/** Le barche all'ormeggio lasciano libere le rotte per arrivare al pontile e per ripartirne, con tutti e due i venti. */
export function pierLanes(lake) {
  return lake.winds.map(([, , a]) => {
    const W = norm360(lake.axis + a), p = pierPlan(lake, W), low = sub(p.aim, mul(dirVec(p.heading), 26));
    return [add(p.spot, mul(dirVec(W - p.leave * 80), 60)), p.spot, low, sub(low, mul(dirVec(W - p.from * 50), 75))];
  });
}

/** Lo scafo contro un pontile: il punto che entra di piu', o null. Ritorna { n verso l'acqua, pen, along, across }. */
const outlines = new Map();
function outline() {
  const B = Spec.bowAt, H = Spec.halfBeam;
  if (outlines.has(B)) return outlines.get(B);
  const list = [];
  for (let i = 0; i <= 15; i++) {
    const a = 0.15 - B + i * (2 * B - 0.15) / 15, w = a > 0.5 ? H * (B - a) / (B - 0.5) : H * (1 + Math.min(0, a) * 0.04);
    list.push([a, w], [a, -w]);
  }
  outlines.set(B, list);
  return list;
}
export function hullTouch(b, docks) {
  const f = dirVec(b.heading), s = dirVec(b.heading + 90);
  let hit = null;
  for (const d of docks) for (let i = 1; i < d.pts.length; i++) {
    const p = { x: d.pts[i - 1][0], y: d.pts[i - 1][1] }, q = { x: d.pts[i][0] - p.x, y: d.pts[i][1] - p.y }, l2 = q.x * q.x + q.y * q.y;
    if (len(sub(b.pos, add(p, mul(q, 0.5)))) > Math.sqrt(l2) / 2 + 7) continue;
    for (const [along, across] of outline()) {
      const c = add(b.pos, add(mul(f, along), mul(s, across))), r = sub(c, p), k = clamp((r.x * q.x + r.y * q.y) / l2, 0, 1);
      const away = sub(r, mul(q, k)), dist = len(away), pen = d.w / 2 + 0.12 - dist;
      if (pen > 0 && dist > 1e-6 && (!hit || pen > hit.pen)) hit = { n: mul(away, 1 / dist), pen, along, across };
    }
  }
  return hit;
}

/** Dove sta la barca rispetto al posto: gap (m) tra scafo e pontile, over di quanto e' fuori dal tratto buono, turn quanto
 *  e' storta, ahead i metri che mancano lungo la rotta d'arrivo, lat quanto e' di lato (positivo: il posto e' a dritta). */
export function pierFix(s, p) {
  const f = dirVec(s.heading), end = p.side ? s.pos : add(s.pos, mul(f, Spec.bowAt)), r = sub(end, p.mid), h = dirVec(p.heading), rel = sub(p.aim, s.pos);
  return {
    gap: r.x * p.n.x + r.y * p.n.y - p.w / 2 - (p.side ? Spec.halfBeam : 0), over: Math.abs(r.x * p.t.x + r.y * p.t.y) - p.size / 2 + (p.side ? 2 : 0),
    turn: Math.abs(norm180(s.heading - p.heading)), ahead: rel.x * h.x + rel.y * h.y, lat: rel.x * h.y - rel.y * h.x,
  };
}
/** Si puo' passare la cima: scafo vicino, davanti al tratto buono, messo per il verso giusto. */
// sul Moth si passa la cima stando sull'ala, che sporge: si arriva mezzo metro piu' in la'
export const pierReach = (s, p) => { const q = pierFix(s, p); return q.gap < PIER.reach + (Spec.solo ? 0.5 : 0) && q.gap > -0.6 && q.over < 0 && q.turn < (p.side ? 25 : 45); };

const SIDE = (k) => (k > 0 ? 'dritta' : 'sinistra');

/** L'istruttore, dall'avvicinamento alla ripartenza. */
export function pierTip(s, pier) {
  const p = pier.plan, kn = Math.abs(speedKn(s)), twa = Math.abs(twaOf(s));
  if (pier.phase === 'moored') return ['Ormeggiati al pontile, col vento in prua e le scotte libere. Per ripartire molla le cime (.)', 'good'];
  if (pier.phase === 'out') {
    const bow = SIDE(-p.leave);                                        // da che parte deve cadere la prua
    if (pier.push > 0) return [p.side ? `L'equipaggio spinge fuori la prua: deve cadere a ${bow}, verso il largo` : "L'equipaggio spinge: la barca va indietro, tieni la barra al centro", 'info'];
    if (s.bando) return ['Riprendi le scotte (SPAZIO): senza vele la barca scade sul pontile', 'warn'];
    if (twa < 40) return [s.u < 0 ? `Vai indietro e il timone lavora al contrario: timone a ${SIDE(p.leave)} e la prua cade a ${bow}, col fiocco a collo` : `Timone a ${bow}: fai cadere la prua verso il largo`, 'info'];
    if (twaOf(s) * p.leave < 0) return ['La prua è caduta dalla parte della riva: riportala verso il largo', 'warn'];
    return ['Le vele portano: prendi velocità al traverso e allontanati dal pontile', 'good'];
  }
  if (s.spi) return ['Al pontile non si arriva con lo spi: ammainalo (E)', 'warn'];
  const q = pierFix(s, p), luff = pierLuff(s.tws), lat = Math.abs(q.lat), d = len(sub(p.aim, s.pos));
  if (Spec.foil && d < 70) {
    // in volo si arriverebbe a 12 nodi e piu': prima si scende con le scotte libere, poi si riprendono e ci si avvicina piano
    if (s.fly > 0.3 && !s.bando && q.ahead > luff + 10) return ['Scendi dai foil: scotte libere (SPAZIO). Al pontile si arriva piano, con lo scafo in acqua', 'warn'];
    if (s.bando && kn < 4 && (q.ahead > luff + 10 || (lat > 8 && q.ahead > 4))) return ['Bene, scafo in acqua: riprendi le scotte (SPAZIO) e avvicinati piano', 'info'];
  }
  if (d > 300) return ['Attracco al pontile: torna verso la base, il freccione lo indica', 'info'];
  if (pierReach(s, p)) return kn > PIER.slow ? ['Troppo veloce per passare la cima: scotte libere, e non puntare il pontile', 'bad'] : ['Ci sei: chi è a prua passa la cima a terra', 'good'];
  if (twa < 32 && q.ahead > -3 && q.ahead < luff + 12 && lat < 9) {
    // prua al vento, per abbrivio: quanto manca e quanto scorre ancora la barca, con le scotte come sono e libere
    const stop = gavStop(s), loose = s.bando ? stop : gavStop({ ...s, bando: true });
    if (kn < 0.4 && q.ahead > 3) return ['Fermi prima del pontile: lascia cadere la prua verso il largo, allontanati e riprova orzando più vicino', 'warn'];
    if (loose > q.ahead + 4 && q.ahead < 8) return ['Arrivi troppo forte: poggia verso il largo, allontanati e riprova orzando più lontano', 'bad'];
    if (stop < q.ahead - 4 && q.ahead > 7) return ['Così ti fermi prima del pontile: poggia, allontanati e riprova orzando più vicino', 'warn'];
    if (!s.bando && stop > q.ahead + 1.5 && loose >= q.ahead - 1 && loose <= q.ahead + 1.5) return ['Ora lascia andare le scotte (SPAZIO): così ti fermi al pontile', 'warn'];
    if (lat > 1.5) return [p.side ? `Finché hai abbrivio accosta: porta la barca a un metro dal pontile, parallela` : 'Finché hai abbrivio porta la prua sulle due bitte', 'info'];
    return [p.side ? 'Arrivi per abbrivio, parallelo al pontile: tieni la prua ferma' : 'Prua al vento verso le bitte: arrivi per abbrivio', 'good'];
  }
  if (q.ahead < 4) return [`Sei troppo sopravento: scendi sottovento al pontile, almeno ${luff + 15} m sotto, e poi risali`, 'info'];
  if (lat < 6 && q.ahead < luff - 6 && kn > 1.6) return [`Troppo vicino per fermarti: poggia verso il largo e riprova da almeno ${luff + 15} m sotto`, 'warn'];
  if (lat < (p.side ? 5.5 : 4.5) + (Spec.solo ? 3 : 0) && q.ahead <= luff + 5) return [p.side ? 'Ora orza, col vento in prua, parallelo al pontile: arrivi per abbrivio' : 'Ora orza prua al vento, verso le bitte: arrivi per abbrivio', 'warn'];
  if (q.ahead < luff - 3) return [`Stai arrivando alto: poggia un poco, devi passare ${luff} m sotto al pontile`, 'warn'];
  return [`Vai a passare ${luff} m sottovento al pontile; quando il posto è dritto davanti al vento, orza`, 'good'];
}

// --- la simulazione: queste funzioni lavorano su sim.pier = { plan, phase: 'in' | 'moored' | 'out', ... } ---------------

/** Il pontile non si attraversa: lo scafo ci si appoggia (piano, sui parabordi) o ci picchia. */
export function touchDocks(sim) {
  const b = sim.boat;
  for (let k = 0; k < 3; k++) {
    const t = hullTouch(b, sim.lake.base.docks);
    if (!t) return;
    b.pos = add(b.pos, mul(t.n, t.pen));
    const f = dirVec(b.heading), s = dirVec(b.heading + 90), nf = t.n.x * f.x + t.n.y * f.y, ns = t.n.x * s.x + t.n.y * s.y, into = -(b.u * nf + b.v * ns);
    if (into <= 0) continue;
    b.u += nf * into; b.v += ns * into;
    b.r += clamp(t.along * ns - t.across * nf, -3, 3) * into * 4;      // la spinta fuori centro fa girare la barca
    if (into < PIER.soft || sim.time - sim.buoyTouch <= 5) continue;
    sim.buoyTouch = sim.time;
    b.u *= 0.4;
    sim.say('HAI URTATO IL PONTILE! ARRIVA PIANO', 'bad', true);
    sim.stats.dockHits++;
    sim.events.push({ type: 'ground' });
  }
}

const mmss = (t) => `${(t / 60) | 0}:${String((t | 0) % 60).padStart(2, '0')}`;

/** Il tasto: comincia l'attracco; di nuovo lo annulla; da ormeggiati molla le cime. */
export function pierCommand(sim) {
  if (sim.replay !== null) return;
  const b = sim.boat, P = sim.pier;
  if (P?.phase === 'moored') {
    Object.assign(P, { phase: 'out', push: PIER.push[P.plan.side ? 0 : 1], t0: sim.time });
    if (sim.autoTrim) b.bando = false;                                 // l'equipaggio riprende in mano le scotte
    sim.pierLeft = false;
    sim.talk('prodiere', 'Cime mollate!');
    sim.say(`CIME MOLLATE: FAI CADERE LA PRUA A ${SIDE(-P.plan.leave).toUpperCase()}, VERSO IL LARGO`, 'info');
    return;
  }
  if (P) { sim.pier = null; sim.say('ESERCIZIO DEL PONTILE ANNULLATO', 'info'); return; }
  sim.mob = null; sim.gav = null;
  const plan = pierPlan(sim.lake, sim.wind.baseDir);
  sim.pier = { plan, phase: 'in', t0: sim.time, miss: -100, push: 0 };
  sim.pierLeft = false;
  sim.say(plan.side ? 'ATTRACCO: DI FIANCO AL PONTILE, COL VENTO IN PRUA' : 'ATTRACCO: DI PRUA AL PONTILE, DAL LATO SOTTOVENTO', 'info', true);
}

/** A ogni passo della fisica: le cime tengono la barca al suo posto; in partenza l'equipaggio la spinge. */
export function pierHold(sim, dt) {
  const P = sim.pier, b = sim.boat, p = P.plan;
  if (P.phase === 'moored') {
    const k = Math.min(1, dt * 0.9);
    b.pos = add(b.pos, mul(sub(p.spot, b.pos), k));
    b.heading = norm360(b.heading + norm180(p.heading - b.heading) * k);
    b.u = b.v = b.r = 0;
  } else if (P.push > 0) {
    P.push -= dt;
    const f = dirVec(b.heading), s = dirVec(b.heading + 90);
    // di fianco si spinge fuori la prua e poi tutta la barca; di prua si spinge indietro
    const v = p.side ? mul(p.n, 0.45) : mul(dirVec(p.heading), -0.8);
    b.u = v.x * f.x + v.y * f.y; b.v = v.x * s.x + v.y * s.y;
    b.r = -p.leave * (p.side ? 8 : 2);
  }
}

export function checkPier(sim) {
  const P = sim.pier, b = sim.boat;
  if (!P || P.phase === 'moored') return;
  const kn = Math.hypot(b.u, b.v) / KNOT;
  if (P.phase === 'out') {
    if (len(sub(b.pos, P.plan.spot)) < PIER.clear || Math.abs(twaOf(b)) < 50 || kn < 2) return;
    sim.pier = null; sim.pierLeft = true;
    sim.say(`PARTENZA RIUSCITA IN ${mmss(sim.time - P.t0)}: SEI FUORI DAL PONTILE`, 'good', true);
    return;
  }
  if (!pierReach(b, P.plan)) return;
  if (kn > PIER.slow) {
    if (sim.time - P.miss > 6 && sim.time - sim.buoyTouch > 3) { P.miss = sim.time; sim.say('TROPPO VELOCE: LA CIMA SI PASSA CON LA BARCA QUASI FERMA', 'warn', true); }
    return;
  }
  P.phase = 'moored'; b.bando = true;
  sim.lastPier = sim.time - P.t0;
  sim.talk('prodiere', 'Cima a terra!');
  sim.say(`ATTRACCATI IN ${mmss(sim.lastPier)} · CIME A TERRA, SCOTTE LIBERE`, 'good', true);
}
