// Prove automatiche della fisica e della simulazione (come --selftest della versione Mac).
// Uso: node test/selftest.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Wind, newBoat, step, idealSheets, norm180, norm360, clamp, speedKn, twaOf, dirVec, len, sub, add, mul, bearing, SAIL_PLANS, byLee, Spec, useSpec, leeway, leeHeel, kiteText } from '../js/physics.js';
import { pierFix, pierLuff, hullTouch } from '../js/pier.js';
import { Lake } from '../js/lake.js';
import { Simulation, Coach, COURSE, WINDS, MOB, mobPlan, GAV, gavPlan, CALL } from '../js/sim.js';
import { speechText, Voice } from '../js/voice.js';
import { heardCommands, Ear } from '../js/listen.js';
import { LESSONS, offered, LessonRun, placeForLesson, lessonWindIndex } from '../js/lessons.js';
import { PLACES, currentPlace } from '../js/places.js';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
let failures = 0;
// `node test/selftest.mjs j70` (o d470, l4000, s49, moth, iqfoil) rifa' tutte le manovre, gli esercizi e le lezioni con quella barca (le polari le
// guarda la prova normale)
const BOAT = process.argv[2] ?? 'protagonist', J70 = BOAT === 'j70', S49 = BOAT === 's49', WIND = BOAT === 'iqfoil', MOTH = BOAT === 'moth' || WIND, L4000 = BOAT === 'l4000' || S49 || MOTH, D470 = BOAT === 'd470' || L4000, OTHER = J70 || D470;      // D470: una deriva
// uomo a mare: a quanti metri si da' l'ultima orzata (il Laser 4000, piu' veloce, la anticipa se arriva ancora forte)
const last = (kn) => L4000 && kn > 4 ? 8 : D470 ? 5 : 10;
let polars = true;
const check = (ok, what) => { if (OTHER && polars) return; console.log((ok ? '  ok   ' : '  ERRORE ') + what); if (!ok) failures++; };
// quello che riguarda fiocco, spi, deriva mobile ed equipaggio non vale per il Moth, che ha una vela e una persona
const crewed = (ok, what) => { if (!MOTH) check(ok, what); };
// angolo a cui il pilota risale: il Moth, che dopo la virata riparte da fermo, va tenuto piu' poggiato
const closeTo = (kn) => MOTH && kn > 12 ? 48 : 42;
// il windsurf non ha boma da scontrare, ormeggi, e chiamate: quelle prove per lui non valgono
const moored = (ok, what) => { if (!WIND) check(ok, what); };
// ... e tutto quello che gli si dice non deve parlare di barra, scotte e randa
const spoken = new Set();
if (WIND) {
  const say = Simulation.prototype.say, tips = Coach.tips;
  Simulation.prototype.say = function (...a) { say.apply(this, a); if (Spec.windsurf) spoken.add(this.message); };
  Coach.tips = (...a) => { const out = tips(...a); if (Spec.windsurf) for (const [x] of out) spoken.add(x); return out; };
}
const f1 = (x) => x.toFixed(1), f0 = (x) => x.toFixed(0);

const steady = (kn) => { const w = new Wind(kn, 0); w.shifts = false; return w; };
const hold = (s, twa) => { s.rudder = clamp(norm180(twaOf(s) - twa) * 1.2 - s.r * 0.8, -25, 25); };
function run(s, w, secs, trim = true, f = null) {
  const ev = [];
  for (let i = 0; i < secs * 120; i++) {
    if (f) f(s);
    if (trim) { const id = idealSheets(s); s.mainSheet = id.main; s.jibSheet = id.jib; }
    ev.push(...step(s, w, 1 / 120));
  }
  return ev;
}
function speed(tws, twa) {
  const w = steady(tws), s = newBoat();
  s.heading = norm360(-twa);
  run(s, w, 70, true, (b) => hold(b, twa));
  let acc = 0, heel = 0, n = 0;
  run(s, w, 20, true, (b) => { hold(b, twa); acc += speedKn(b); heel += Math.abs(b.heel); n++; });
  return { kn: acc / n, heel: heel / n };
}

console.log('Polare con vele regolate (nodi / sbandamento):');
for (const tws of [6, 10, 15, 20]) {
  console.log(`  ${tws} kn: ` + [45, 60, 90, 120, 150, 180].map((a) => { const r = speed(tws, a); return `${a}°=${f1(r.kn)}/${f0(r.heel)}°`; }).join('  '));
}
// confronto con la polare ORC della Protagonist 7.50 (mediana di 16 certificati): dalla bolina al traverso
const near = (x, ref, tol) => Math.abs(x - ref) / ref <= tol;
let beat10 = { vmg: 0 };
for (let a = 34; a <= 46; a += 2) { const r = speed(10, a), v = r.kn * Math.cos(a * Math.PI / 180); if (v > beat10.vmg) beat10 = { a, vmg: v }; }
check(near(beat10.vmg, 4.44, 0.07) && Math.abs(beat10.a - 37.8) <= 4, `bolina 10 nodi: VMG ${beat10.vmg.toFixed(2)} a ${beat10.a}° (ORC 4.44 a 37.8°)`);
for (const [tws, twa, ref] of [[6, 60, 5.65], [10, 60, 6.45], [10, 90, 6.83], [16, 75, 7.29]]) {
  const r = speed(tws, twa);
  check(near(r.kn, ref, 0.07), `${tws} nodi a ${twa}°: ${r.kn.toFixed(2)} kn (ORC ${ref})`);
}
// con lo spinnaker: lasco e poppa
const vmgBest = (from, to, st, f) => { let b = { vmg: 0 }; for (let a = from; a <= to; a += st) { const v = Math.abs(f(a) * Math.cos(a * Math.PI / 180)); if (v > b.vmg) b = { a, vmg: v }; } return b; };
const spiAt = (tws, twa) => {
  const w = steady(tws), b = newBoat(); b.heading = norm360(-twa); b.u = 3.5;
  Object.assign(b, { spi: 1, spiUp: 1, jibFurl: 1, spiSide: 1 });
  let acc = 0, n = 0;
  run(b, w, 40, true, (x) => hold(x, twa));
  run(b, w, 10, true, (x) => { hold(x, twa); acc += speedKn(x); n++; });
  return acc / n;
};
for (const [tws, twa, ref] of [[10, 120, 7.03], [14, 150, 7.41], [14, 120, 8.2]]) {
  const kn = spiAt(tws, twa);
  check(near(kn, ref, 0.07), `con lo spi, ${tws} nodi a ${twa}°: ${kn.toFixed(2)} kn (ORC ${ref})`);
}
let run10 = { vmg: 0 };
for (let a = 140; a <= 178; a += 6) { const v = -spiAt(10, a) * Math.cos(a * Math.PI / 180); if (v > run10.vmg) run10 = { a, vmg: v }; }
check(near(run10.vmg, 5.25, 0.07) && run10.a < 172, `poppa con lo spi, 10 nodi: VMG ${run10.vmg.toFixed(2)} a ${run10.a}° (ORC 5.25 a 154.6°)`);
check(speed(6, 45).heel < speed(15, 45).heel, "piu' vento, piu' sbandamento");

// J/70: polare del certificato ORC One Design di classe (2021), col gennaker dal lasco in giu'
{
  const school = JSON.stringify(Spec), p105 = speed(10, 60).kn;
  useSpec('j70');
  for (const [tws, ang, ref] of [[6, 42.8, 3.04], [10, 40.1, 4.2], [14, 37.5, 4.58]]) {
    const b = vmgBest(34, 46, 2, (a) => speed(tws, a).kn);
    check(near(b.vmg, ref, 0.07) && Math.abs(b.a - ang) <= 4, `J/70 di bolina, ${tws} nodi: VMG ${b.vmg.toFixed(2)} a ${b.a}° (ORC ${ref} a ${ang}°)`);
  }
  for (const [tws, twa, ref] of [[6, 60, 4.95], [10, 60, 6.19], [10, 75, 6.35], [16, 52, 6.51], [16, 75, 7.61]]) {
    const r = speed(tws, twa);
    check(near(r.kn, ref, 0.07), `J/70, ${tws} nodi a ${twa}°: ${r.kn.toFixed(2)} kn (ORC ${ref})`);
  }
  for (const [tws, twa, ref] of [[6, 120, 5.4], [10, 110, 7.1], [10, 135, 6.5], [14, 120, 8.81], [16, 135, 9.2], [20, 135, 12.86]]) {
    const kn = spiAt(tws, twa);
    check(near(kn, ref, 0.07), `J/70 col gennaker, ${tws} nodi a ${twa}°: ${kn.toFixed(2)} kn (ORC ${ref})`);
  }
  const d = vmgBest(136, 176, 5, (a) => spiAt(10, a));
  check(near(d.vmg, 5.14, 0.07) && d.a <= 161, `J/70 in poppa col gennaker, 10 nodi: VMG ${d.vmg.toFixed(2)} a ${d.a}° (ORC 5.14 a 150.8°): non si scende in poppa piena`);
  check(spiAt(10, 176) < spiAt(10, 150) * 0.85, 'J/70: in poppa piena il gennaker, coperto dalla randa, rallenta');
  useSpec('protagonist');
  check(JSON.stringify(Spec) === school && speed(10, 60).kn === p105, 'tornando alla Protagonist i numeri sono quelli di prima');
}
// 470: Masuyama e Ogihara, «The Science of the 470 Sailing Performance» (2020), polare calcolata e provata in acqua
{
  useSpec('d470');
  for (const [tws, twa, ref] of [[9.7, 45, 5.4], [11.7, 45, 5.7], [13.6, 45, 5.9], [9.7, 60, 6.1], [11.7, 75, 7.5], [13.6, 90, 9.4], [15.5, 75, 10.2]]) {
    const r = speed(tws, twa);
    check(near(r.kn, ref, 0.1) && r.heel < 16, `470, ${tws} nodi a ${twa}°: ${r.kn.toFixed(2)} kn, sbandata ${f0(r.heel)}° (studio ${ref})`);
  }
  for (const [tws, twa, ref] of [[9.7, 110, 6.8], [11.7, 120, 7.8], [13.6, 120, 9], [11.7, 150, 6.2], [13.6, 175, 6.1]]) {
    const kn = spiAt(tws, twa);
    check(near(kn, ref, 0.1), `470 con lo spi, ${tws} nodi a ${twa}°: ${kn.toFixed(2)} kn (studio ${ref})`);
  }
  // l'equipaggio: con 6 nodi quasi al centro, con 15 tutto fuori sopravento, senza dondolare
  const crewAt = (tws) => { const b = newBoat(), ww = steady(tws); b.heading = 315; b.u = 2; run(b, ww, 30, true, (x) => hold(x, 45)); let lo = 99, hi = -99; run(b, ww, 10, true, (x) => { hold(x, 45); lo = Math.min(lo, x.heel); hi = Math.max(hi, x.heel); }); return { out: b.crew * -Math.sign(b.heel), swing: hi - lo }; };
  const c6 = crewAt(6), c15 = crewAt(15);
  check(c6.out > 0.1 && c6.out < 0.5 && c15.out > 0.95 && c6.swing < 1 && c15.swing < 1, `470: di bolina peso fuori ${f0(c6.out * 100)}% con 6 nodi, ${f0(c15.out * 100)}% con 15 (al trapezio), senza dondolare`);
  useSpec('protagonist');
}
// Laser 4000: una polare pubblicata non c'e'. I compensi inglesi (Portsmouth Yardstick) lo danno dal 5 al 7% piu' veloce del 470
// su un percorso: qui 45% di bolina, 40% in poppa e 15% al lasco, in distanza
{
  const lap = (id, tws) => {
    useSpec(id);
    const up = vmgBest(40, 52, 2, (a) => speed(tws, a).kn), down = vmgBest(126, 176, 5, (a) => spiAt(tws, a));
    return { up, down, t: 0.45 / up.vmg + 0.4 / down.vmg + 0.15 / spiAt(tws, 120) };
  };
  for (const [tws, lo, hi] of [[6, 4, 9], [10, 4, 9], [15, 8, 16]]) {
    const a = lap('d470', tws), b = lap('l4000', tws), gain = (a.t / b.t - 1) * 100;
    check(gain > lo && gain < hi && b.up.vmg > a.up.vmg && b.down.a >= 130 && b.down.a <= 150,
      `Laser 4000, ${tws} nodi: ${f1(gain)}% piu' veloce del 470; bolina VMG ${b.up.vmg.toFixed(2)} (470 ${a.up.vmg.toFixed(2)}), poppa ${b.down.vmg.toFixed(2)} a ${b.down.a}° (470 ${a.down.vmg.toFixed(2)} a ${a.down.a}°)`);
  }
  const r = speed(15, 45), plane = spiAt(15, 138);
  check(r.heel < 14 && plane > 9.5 && plane < 13, `Laser 4000, 15 nodi: di bolina sbandata ${f0(r.heel)}°, col gennaker a 138° plana a ${f1(plane)} kn`);
  useSpec('protagonist');
}
// 49er: la classe pubblica i minuti per miglio con cui i comitati misurano i percorsi (bolina 15, 11, 9 e 8; poppa 11, 6-7, 5-6 e 4-5
// con 5-8, 8-12, 12-15 e oltre 15 nodi). Qui la velocita' verso la boa e' un 4% in piu', perche' li' dentro ci sono anche le manovre
{
  useSpec('s49');
  // di bolina si misura la strada fatta davvero contro vento, scarroccio compreso
  const beat = (tws, twa) => { const b = newBoat(), ww = steady(tws); b.heading = norm360(-twa); b.u = 3; run(b, ww, 40, true, (x) => hold(x, twa)); const y = b.pos.y; run(b, ww, 15, true, (x) => hold(x, twa)); return { a: twa, vmg: (b.pos.y - y) / 15 / 0.5144, kn: speedKn(b), heel: Math.abs(b.heel) }; };
  for (const [tws, up, down] of [[6.5, 4.15, 5.7], [10, 5.65, 9.3], [13.5, 6.95, 11.3], [17, 7.7, 13]]) {
    const u = [42, 45, 48, 51].map((a) => beat(tws, a)).reduce((a, b) => (b.vmg > a.vmg ? b : a)), d = vmgBest(126, 166, 5, (a) => spiAt(tws, a));
    check(near(u.vmg, up, 0.06) && near(d.vmg, down, 0.1) && d.a >= 130 && d.a <= 150 && u.heel < 12,
      `49er, ${tws} nodi: bolina VMG ${u.vmg.toFixed(2)} (classe ${up}) a ${f1(u.kn)} kn, sbandata ${f0(u.heel)}°; poppa ${d.vmg.toFixed(2)} (classe ${down}) a ${d.a}° e ${f1(spiAt(tws, d.a))} kn`);
  }
  useSpec('protagonist');
}
// Moth: misure GPS e calcolo di Hull (Australian Maritime College) e racconti di chi ci va; le barche di oggi sono un po' piu' svelte.
// Con 6 nodi resta in acqua, da 8 vola; in volo sta sbandato sopravento e la quota non dondola
{
  useSpec('moth');
  const at = (tws, twa) => { const b = newBoat(), ww = steady(tws); b.heading = norm360(-twa); b.u = 3; b.mainSide = -1; run(b, ww, 45, true, (x) => hold(x, twa)); let lo = 9, hi = -9, sum = 0, n = 0; run(b, ww, 15, true, (x) => { hold(x, twa); lo = Math.min(lo, x.fly); hi = Math.max(hi, x.fly); sum += speedKn(x); n++; }); return { kn: sum / n, lo, hi, lee: leeHeel(b) }; };
  const calm = at(6, 90), eight = at(8, 90);
  check(calm.hi < 0.15 && calm.kn < 6.5 && eight.lo > 0.5 && eight.kn > 12, `Moth: con 6 nodi di vento in acqua a ${f1(calm.kn)} kn, con 8 vola a ${f1(eight.kn)} kn`);
  for (const [tws, twa, lo, hi] of [[12.5, 47, 11, 16], [11.7, 95, 15, 21], [22.6, 143, 19, 30], [22.6, 47, 11, 16]]) {
    const r = at(tws, twa);
    check(r.kn > lo && r.kn < hi && r.lo > 0.45 && r.hi - r.lo < 0.15 && r.lee < -5, `Moth, ${tws} nodi a ${twa}°: ${f1(r.kn)} kn (fra ${lo} e ${hi}), scafo a ${f0(r.lo * 100)} cm, sbandata sopravento ${f0(-r.lee)}°`);
  }
  // abbattuta in volo con 15 nodi: resta sui foil; virata: scende e riparte
  const turn = (from, to) => { const b = newBoat(), ww = steady(15); b.heading = norm360(-from); b.u = 3; b.mainSide = -1; run(b, ww, 40, true, (x) => hold(x, from)); let low = 9; run(b, ww, 25, true, (x) => { hold(x, to); low = Math.min(low, x.fly); }); return { low, end: b.fly, cap: b.cap }; };
  const gybe = turn(135, -135), tack = turn(50, -70);
  check(gybe.low > 0.3 && !gybe.cap && tack.low < 0.2 && tack.end > 0.4 && !tack.cap, `Moth, 15 nodi: l'abbattuta resta in volo (minimo ${f0(gybe.low * 100)} cm), la virata scende in acqua e poi riparte`);
  useSpec('protagonist');
}
// Windsurf iQFOiL: in acqua con 6 nodi, in volo da 8; velocita' stimate, non ci sono misure pubblicate. Virata e abbattuta non fanno cadere
{
  useSpec('iqfoil');
  const at = (tws, twa) => { const b = newBoat(), ww = steady(tws); b.heading = norm360(-twa); b.u = 3; b.mainSide = -1; run(b, ww, 45, true, (x) => hold(x, twa)); let lo = 9, hi = -9, sum = 0, n = 0; run(b, ww, 15, true, (x) => { hold(x, twa); lo = Math.min(lo, x.fly); hi = Math.max(hi, x.fly); sum += speedKn(x); n++; }); return { kn: sum / n, lo, hi, lee: leeHeel(b) }; };
  const calm = at(6, 90), eight = at(8, 90);
  check(calm.hi < 0.15 && calm.kn < 6.5 && eight.lo > 0.4 && eight.kn > 11, `iQFOiL: con 6 nodi di vento in acqua a ${f1(calm.kn)} kn, con 8 vola a ${f1(eight.kn)} kn`);
  for (const [tws, twa, lo, hi] of [[12, 48, 11, 16], [12, 90, 16, 23], [15, 120, 19, 27], [20, 135, 20, 30], [20, 48, 11, 16]]) {
    const q = at(tws, twa);
    check(q.kn > lo && q.kn < hi && q.lo > 0.35 && q.hi - q.lo < 0.15 && q.lee < 2, `iQFOiL, ${tws} nodi a ${twa}°: ${f1(q.kn)} kn (fra ${lo} e ${hi}), tavola a ${f0(q.lo * 100)} cm, sbandata sopravento ${f0(-q.lee)}°`);
  }
  const turn = (from, to) => { const b = newBoat(), ww = steady(15); b.heading = norm360(-from); b.u = 3; b.mainSide = -1; run(b, ww, 40, true, (x) => hold(x, from)); let low = 9; run(b, ww, 25, true, (x) => { hold(x, to); low = Math.min(low, x.fly); }); return { low, end: b.fly, cap: b.cap }; };
  const gybe = turn(135, -135), tack = turn(50, -70);
  check(gybe.low > 0.3 && !gybe.cap && tack.low < 0.2 && tack.end > 0.4 && !tack.cap, `iQFOiL, 15 nodi: l'abbattuta resta in volo (minimo ${f0(gybe.low * 100)} cm), la virata scende in acqua e poi riparte`);
  useSpec('protagonist');
}
polars = false;
if (OTHER) useSpec(BOAT);

const w = steady(10);
// virata
let s = newBoat(); s.heading = 315;
run(s, w, 50, true, (b) => hold(b, 45));
const before = speedKn(s);
let minSpd = 99;
const ev = run(s, w, 30, true, (b) => {
  b.rudder = twaOf(b) > -38 ? 25 : clamp(norm180(twaOf(b) + 45) * 1.2 - b.r * 0.8, -25, 25);
  minSpd = Math.min(minSpd, speedKn(b));
});
check(twaOf(s) < -35 && twaOf(s) > -60, `virata riuscita, ora mure a sinistra (twa ${f0(twaOf(s))})`);
check(ev.some((e) => e.type === 'tack'), 'evento virata');
check(minSpd < before * 0.8 && minSpd > 1, `in virata la barca rallenta (${f1(before)} → min ${f1(minSpd)} kn)`);
check(speedKn(s) > before * 0.75, `dopo 30 s ha ripreso velocità (${f1(speedKn(s))} kn)`);
// prua al vento
s = newBoat(); s.heading = 315;
run(s, w, 30, true, (b) => hold(b, 45));
// (il 470, leggero, dopo una ventina di secondi in retromarcia cade di lato e riparte: si guarda prima)
run(s, w, D470 ? 12 : 40, false, (b) => { b.mainSheet = 1; b.jibSheet = 1; hold(b, 0); });
check(speedKn(s) < 0.5 && speedKn(s) > -1.5 && s.mainLuff > 0.5, `prua al vento non si va avanti e le vele sbattono (${f1(speedKn(s))} kn)`);
// scotte lascate al traverso
s = newBoat(); s.heading = 270;
run(s, w, 40);
const good = speedKn(s);
run(s, w, 30, false, (b) => { b.mainSheet = 1; b.jibSheet = 1; hold(b, 90); });
check(s.mainLuff > (D470 ? 0.4 : 0.5) && speedKn(s) < good * 0.5, `scotte lascate: vele che sbattono, ${f1(good)} → ${f1(speedKn(s))} kn`);
// abbattuta involontaria e controllata
s = newBoat(); Object.assign(s, { heading: 190, u: 2, mainSide: 1, jibSide: 1, mainAngle: 80 });
run(s, w, 40, true, (b) => hold(b, -165));
let gy = run(s, w, 20, true, (b) => hold(b, 160));
moored(gy.some((e) => e.type === 'gybe' && e.violent) && s.mainSide < 0, 'al lee con la randa lascata il boma passa di colpo');
s = newBoat(); Object.assign(s, { heading: 190, u: 2, mainSide: 1, mainAngle: 80 });
run(s, w, 40, true, (b) => hold(b, -165));
gy = run(s, w, 20, false, (b) => { b.mainSheet = 0.05; hold(b, 160); });
check(gy.some((e) => e.type === 'gybe' && !e.violent), 'abbattuta controllata con la randa cazzata');
// bilanciamento
const drift = [true, false].map((mainOnly) => {
  const b0 = newBoat(); b0.heading = 270; b0.u = 2.5;
  run(b0, w, 12, false, (b) => { const i = idealSheets(b); b.mainSheet = mainOnly ? i.main : 1; b.jibSheet = mainOnly ? 1 : i.jib; b.rudder = 0; });
  return twaOf(b0);
});
crewed(drift[0] < 85 && drift[1] > drift[0] + 8, `solo randa orza (90° → ${f0(drift[0])}°), solo fiocco poggia (→ ${f0(drift[1])}°)`);
// vento forte
s = newBoat(); s.heading = 300; s.u = 2;
let maxHeel = 0;
run(s, steady(22), 25, false, (b) => { b.mainSheet = 0; b.jibSheet = 0; b.rudder = 0; maxHeel = Math.max(maxHeel, Math.abs(b.heel)); });
crewed(maxHeel > 30 && (S49 || Math.abs(twaOf(s)) < 40), `22 nodi, tutto cazzato: sbanda ${f0(maxHeel)}° e va all'orza`);
// retromarcia
s = newBoat(); Object.assign(s, { heading: 0, u: -0.8, mainSheet: 1, jibSheet: 1 });
run(s, w, 4, false, (b) => { b.rudder = 25; b.mainSheet = 1; b.jibSheet = 1; });
check(norm180(s.heading) < 0, "all'indietro con la barra a dritta la prua va a sinistra");

// terzaroli: con vento forte la barca sbanda meno
const heelWith = (reefs, kn = 20) => {
  const ww = steady(kn), b = newBoat(); b.heading = norm360(-55); b.reef = reefs;
  run(b, ww, 60, true, (x) => hold(x, 55));
  let h = 0, k = 0, n = 0;
  run(b, ww, 15, true, (x) => { hold(x, 55); h += Math.abs(x.heel); k += speedKn(x); n++; });
  return { heel: h / n, kn: k / n };
};
if (!D470) {
const r0 = heelWith(0), r2 = heelWith(2);
check(r2.heel < r0.heel - 3 && r2.kn > r0.kn * 0.8, `20 nodi: piena ${f0(r0.heel)}° ${f1(r0.kn)} kn, due mani ${f0(r2.heel)}° ${f1(r2.kn)} kn`);
const at30 = [0, 1, 2, 3].map((r) => heelWith(r, 30));
console.log('  30 nodi di bolina larga: ' + at30.map((x, i) => `${SAIL_PLANS[i]} ${f0(x.heel)}° ${f1(x.kn)} kn`).join(' · '));
check(at30[3].heel < at30[2].heel && at30[2].heel < at30[0].heel && at30[3].heel < 30 && at30[3].kn > 4,
  `30 nodi: con due mani e tormentina la barca resta governabile (${f0(at30[3].heel)}°, ${f1(at30[3].kn)} kn)`);
} else {
  const h = heelWith(2, 14), h0 = heelWith(0, 14);
  check(h.heel === h0.heel && h.heel < 14, `il 470 non ha terzaroli e con 14 nodi si tiene piatto (${f0(h.heel)}°, ${f1(h.kn)} kn)`);
}

// lago
const lake = await Lake.load(async (name) => { const b = readFileSync(dataDir + name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); });
// il Lago di Como, col centro Marvelia di Dongo (prove in fondo)
const lakeD = await Lake.load(async (name) => { const b = readFileSync(dataDir + 'dongo/' + name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, PLACES.dongo);
check(lake.rings.length > 10 && lake.rings[0].length > 500, `contorno del lago (${lake.rings[0].length} punti, ${lake.rings.length - 1} isole)`);
const behind = mul(dirVec(lake.shoreOut + 180), 30);
check(lake.height(behind.x, behind.y) > 0, `alle spalle della base c'è la spiaggia (${f1(lake.height(behind.x, behind.y))} m)`);
check(lake.depth(lake.center) > 40, `centro del campo in acqua profonda (${f0(lake.depth(lake.center))} m)`);
let trees = 0; for (const _ of lake.trees()) trees++;
let houses = 0; for (const _ of lake.houses()) houses++;
check(trees > 50000 && houses > 2000, `${trees} alberi e ${houses} case`);
const sim = new Simulation(lake);
check(lake.depth(sim.boat.pos) > 3 && sim.marks.every((m) => lake.depth(m) > 15), 'si parte in acqua davanti alla base, boe in acqua libera');
// secca
const simG = new Simulation(lake);
simG.boat.heading = norm360(lake.shoreOut + 180); simG.boat.u = 2.5;
let grounded = false;
for (let i = 0; i < 90 * 30; i++) {
  simG.update(1 / 30, { tillerTarget: clamp(-norm180(simG.boat.heading - norm360(lake.shoreOut + 180)) * 1.2, -25, 25) });
  if (simG.events.some((e) => e.type === 'ground')) grounded = true;
}
check(grounded, 'puntando la riva la barca va in secca e si ferma');
// giro delle boe: la barca passa intorno a ogni boa a 15 m, in senso antiorario (o orario per sbagliare)
const around = (sm, mark, from, to, leave = true) => {
  for (let i = 0; i <= 60; i++) {
    const a = (from + (to - from) * i / 60) * Math.PI / 180;
    sm.boat.pos = { x: mark.x + 15 * Math.cos(a), y: mark.y + 15 * Math.sin(a) };
    sm.update(1 / 10, {});
  }
  if (leave) { sm.boat.pos = { ...lake.center }; sm.update(1 / 10, {}); }
};
const simC = new Simulation(lake);
const order = [];
for (let k = 0; k < 4; k++) {
  order.push(simC.nextMark);
  for (let i = 0; i < 20 * 10; i++) simC.update(1 / 10, {});         // il giro dura un po'
  around(simC, simC.marks[COURSE[k % 3]], -60, 120);
}
check(order.join() === '0,2,1,0' && simC.lastLap !== null, `giro delle boe in senso antiorario, in ordine (${simC.lastLap | 0} s)`);
const simW = new Simulation(lake);
around(simW, simW.marks[0], 120, -60, false);
check(simW.nextMark === 0 && simW.wrongWay, 'girata in senso orario la boa non vale');
const turn = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
check(turn(simW.marks[0], simW.marks[2], simW.marks[1]) > 0, 'bolina, traverso e poppa formano un triangolo antiorario');
// tre minuti con raffiche
const simL = new Simulation(lake);
simL.settings.windIndex = 2; simL.reset(); simL.boat.pos = { ...lake.center }; simL.autoTrim = true;
let path = 0, finite = true;
for (let i = 0; i < 180 * 60; i++) {
  const target = i < 5000 ? 60 : -140, p0 = { ...simL.boat.pos };
  simL.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(simL.boat) - target) * 1.2 - simL.boat.r * 0.8, -25, 25) });
  path += len(sub(simL.boat.pos, p0));
  if (!Number.isFinite(simL.boat.pos.x) || !Number.isFinite(simL.boat.heel)) { finite = false; break; }
}
check(finite && path > 400, `3 minuti con raffiche: tutto regolare (${f0(path)} m)`);
simL.startReplay(); simL.update(1, {});
check(simL.replay !== null && Math.abs(simL.shown.time - (simL.time - 19.5)) < 1, 'moviola');
check(Coach.tips(sim.boat, lake).length > 0 && Coach.pointOfSail(90) === 'TRAVERSO', 'consigli e andature');
if (!D470) {
const simR = new Simulation(lake);
simR.reef(1); simR.update(1, {});
check(simR.boat.reef === 1 && simR.boat.mainLuff > 0.5, 'mentre si prende la mano la randa sbatte');
const simT = new Simulation(lake);
simT.boat.reef = 2; simT.reef(1); simT.update(1, {});
check(simT.boat.reef === 3 && simT.boat.jibLuff > 0.5 && simT.boat.mainLuff < 0.5, 'issando la tormentina sbatte il fiocco, non la randa');
}
const lawn = lake.basePoint(-60, -12);
check(lake.height(lawn.x, lawn.y) > 0.5 && lake.height(lawn.x, lawn.y) < 3 && lake.base.moorings.length >= 18, `prato della base a ${f1(lake.height(lawn.x, lawn.y))} m, ${lake.base.moorings.length} barche all'ormeggio`);
const simM = new Simulation(lake), m0 = lake.base.moorings[0];
simM.boat.pos = add(lake.mooredCenter(m0, simM.wind.direction), { x: 0, y: 1 }); simM.boat.u = 2.5;
simM.update(1 / 30, {});
check(simM.boat.u < 1 && simM.message.includes('ORMEGGIO'), "urtando una barca all'ormeggio ci si ferma");
// pontili solidi: ci si arriva contro da nord e non si passa dall'altra parte; la statale segue il tracciato vero
{
  const sp = new Simulation(lake), [p0, p1] = lake.base.docks[0].pts, mid = { x: (p0[0] + p1[0]) / 2 + 5, y: p0[1] + 6 };
  sp.boat.pos = { ...mid }; let south = 1e9;
  for (let i = 0; i < 20 * 30; i++) { sp.boat.heading = 180; sp.boat.u = Math.max(sp.boat.u, 1); sp.update(1 / 30, {}); south = Math.min(south, sp.boat.pos.y - p0[1]); if (sp.boat.pos.x < p0[0] || sp.boat.pos.x > p1[0]) break; }
  check(south > 1.5 && sp.stats.dockHits > 0, `il pontile ferma la barca (minimo ${f1(south)} m dall'asse)`);
  const off = Math.max(...lake.site.road.slice(1, -1).map(([x, y]) => { const q = lake.shorePos(x, y); return Math.abs(q.inland - lake.roadIn(q.s)); }));
  check(off < 1 && lake.base.trees.length > 60 && lake.base.trees.every((t) => lake.standing(t.x, t.y) > 0.4), `statale sul tracciato vero (scarto ${f1(off)} m), ${lake.base.trees.length} alberi della base, tutti all'asciutto`);
}
// vele in bando al traverso: le scotte corrono fuori e la barca rallenta; riprese, riparte
const simB = new Simulation(lake);
simB.settings.gusts = false; simB.reset(); simB.wind.shifts = false;          // vento fermo: la prova non dipende dal caso
simB.boat.pos = add(lake.center, mul(dirVec(simB.wind.baseDir + 180), 120)); simB.autoTrim = true;     // lontano dalle boe
const steer = (sm) => ({ tillerTarget: clamp(norm180(twaOf(sm.boat) - 90) * 1.2 - sm.boat.r * 0.8, -25, 25) });
for (let i = 0; i < 40 * 60; i++) simB.update(1 / 60, steer(simB));
const bandoFrom = speedKn(simB.boat);
simB.toggleBando();
for (let i = 0; i < 25 * 60; i++) simB.update(1 / 60, steer(simB));
const bandoSpd = speedKn(simB.boat);
check(simB.boat.mainSheet === 1 && simB.boat.jibSheet === 1 && bandoSpd < bandoFrom * 0.5,
  `vele in bando: scotte tutte fuori, la barca rallenta (${f1(bandoFrom)} → ${f1(bandoSpd)} kn)`);
check(Coach.tips(simB.boat, lake).some(([t]) => t.includes(WIND ? 'Vela aperta' : 'bando')), "l'istruttore spiega il bando");
simB.toggleBando();
for (let i = 0; i < 30 * 60; i++) simB.update(1 / 60, steer(simB));
check(!simB.boat.bando && speedKn(simB.boat) > bandoFrom * 0.85, `riprese le scotte riparte (${f1(speedKn(simB.boat))} kn)`);
simB.toggleBando(); simB.autoTrim = false;
simB.update(0.1, { main: 1 });
check(!simB.boat.bando, 'cazzando la randa si esce dal bando');
// al lasco e in poppa: il fiocco in bando vola in avanti e sbatte, la randa resta sulle sartie e la barca rallenta poco
for (const a of [130, 165]) {
  const sm = new Simulation(lake);
  sm.settings.gusts = false; sm.reset(); sm.wind.shifts = false; sm.autoTrim = true;
  sm.boat.pos = add(lake.center, mul(dirVec(sm.wind.baseDir), 300)); sm.boat.heading = sm.wind.baseDir - a;
  const st = () => ({ tillerTarget: clamp(norm180(twaOf(sm.boat) - a) * 1.2 - sm.boat.r * 0.8, -25, 25) });
  for (let i = 0; i < 25 * 60; i++) sm.update(1 / 60, st());
  const before = speedKn(sm.boat);
  sm.toggleBando();
  for (let i = 0; i < 6 * 60; i++) sm.update(1 / 60, st());
  crewed(sm.boat.jibLuff > 0.9 && speedKn(sm.boat) < before && sm.message.includes('ORZA PER FERMARTI'), `vele in bando a ${a}°: il fiocco sbatte (${f1(before)} → ${f1(speedKn(sm.boat))} kn)`);
}
{
  // senza indicazioni si apre Iseo, anche se l'ultima volta si era a Dongo
  globalThis.localStorage = { getItem: () => 'dongo', setItem() {} };
  globalThis.location = { search: '' }; const home = currentPlace().id;
  globalThis.location = { search: '?lago=dongo' }; const como = currentPlace().id;
  delete globalThis.localStorage; delete globalThis.location;
  check(home === 'iseo' && como === 'dongo', `si parte da Iseo, Dongo solo se richiesto (${home}, ${como})`);
}
// randa scontrata: da fermi prua al vento, vento costante, lontano dalle boe
if (!WIND) {
const irons = (kn) => {
  const sm = new Simulation(lake);
  sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false;
  sm.boat.pos = add(lake.center, mul(dirVec(sm.wind.baseDir + 180), 120));
  Object.assign(sm.boat, { heading: norm360(sm.wind.baseDir + 3), u: 0, v: 0, r: 0, heel: 0, heelRate: 0, rudder: 0 });
  sm.autoTrim = true;
  return sm;
};
const secs = (sm, t, rudder = 0) => { for (let i = 0; i < t * 60; i++) sm.update(1 / 60, { tillerTarget: rudder }); };
const turned = (sm, h0) => norm180(sm.boat.heading - h0);
const adrift = irons(10); secs(adrift, 6);
const back = irons(10), h0 = back.boat.heading;
back.toggleBackMain(1); secs(back, 4);
const backedNow = back.boat.mainBacked;
secs(back, 2);
// (scadendo l'equipaggio delle vele automatiche molla le scotte, quindi anche cosi' si va un po' indietro)
check(backedNow && back.boat.u < adrift.boat.u * (S49 ? 1.3 : 1.5) && back.boat.u < -0.5 && turned(back, h0) > (OTHER ? 15 : 20),
  `randa scontrata a dritta: indietro a ${f1(-back.boat.u / 0.5144)} kn (scadendo ${f1(-adrift.boat.u / 0.5144)}), la prua cade a dritta di ${f0(turned(back, h0))}°`);
const astern = irons(10), h1 = astern.boat.heading;
// in retromarcia correzioni dolci: con 20° la pala tiene, con 30° stalla e la barca gira
astern.toggleBackMain(1); secs(astern, 16, D470 ? 10 : 20);            // il 470, leggero, gira di piu': basta meno barra
check(astern.boat.u < -0.5 && Math.abs(turned(astern, h1)) < (OTHER ? 45 : 35), `col timone al contrario si va indietro quasi dritti (${f0(turned(astern, h1))}° in 16 s)`);
while (Math.abs(twaOf(back.boat)) < 65) secs(back, 0.5);
back.toggleBackMain(0);
let tacked = false;
for (let i = 0; i < 25 * 60; i++) { back.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(back.boat) + 80) * 1.2 - back.boat.r * 0.8, -25, 25) }); if (back.events.some((e) => e.type === 'tack' || e.type === 'gybe')) tacked = true; }
check(!tacked && speedKn(back.boat) > 3 && back.boat.mainSide === 1, `mollato il boma si riparte mure a sinistra (${f1(speedKn(back.boat))} kn), senza contare una virata`);
const strong = irons(20); strong.toggleBackMain(-1);
let fastest = 0, held = 90;
for (let i = 0; i < 10 * 60; i++) {
  strong.update(1 / 60, { tillerTarget: 0 });
  fastest = Math.min(fastest, strong.boat.u);
  if (strong.boat.mainBacked && i > 60) held = Math.min(held, strong.boat.backAng);
}
check(held < 40 && fastest > -1.8, `con 20 nodi chi spinge il boma cede (tenuto a ${f0(held)}°) e la retromarcia resta sotto i 3,5 nodi (${f1(-fastest / 0.5144)})`);
}
// fermi prua al vento, barra tutta da una parte: l'equipaggio delle vele automatiche molla le scotte e tiene il fiocco a
// collo, la barca va indietro e la prua cade; ripartita, il timoniere tiene 50° dal vento
{
  const outOf = (kn, rudder = 35) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false; sm.autoTrim = true;
    const b = sm.boat, W = sm.wind.baseDir;
    Object.assign(b, { pos: { ...lake.center }, heading: norm360(W - 3), u: 0, v: 0, r: 0, twd: W, tws: kn });
    for (let t = 0; t < 60; t += 1 / 60) {
      const fwd = b.u > 0.3 && Math.abs(twaOf(b)) > 30, side = Math.sign(twaOf(b)) || 1;
      sm.update(1 / 60, { tillerTarget: fwd ? clamp(norm180(twaOf(b) - side * 50) * 1.2 - b.r * 0.8, -25, 25) : rudder });
      if (Math.abs(twaOf(b)) > 35 && speedKn(b) > 1.5) return t;
    }
    return null;
  };
  const times = [6, 10, 15].map((kn) => outOf(kn));
  check(times.every((t) => t !== null && t < (OTHER ? 25 : 20)) && outOf(10, 0) === null,
    `fermi prua al vento, con la barra si riparte in ${times.map((t) => (t === null ? 'MAI' : f0(t))).join(', ')} s con 6, 10, 15 nodi (con la barra al centro si resta fermi)`);
}
// andatura a farfalla: in poppa piena il fiocco coperto dalla randa rende poco, a farfalla prende vento pulito
{
  const runAt = (twa, wing) => {
    const w = steady(10), b = newBoat(); b.heading = norm360(-twa); b.farfalla = wing;
    let acc = 0, n = 0;
    run(b, w, 70, true, (x) => hold(x, twa));
    run(b, w, 20, true, (x) => { hold(x, twa); acc += speedKn(x); n++; });
    return { kn: acc / n, b };
  };
  const dead = runAt(178, false), wing = runAt(178, true), broad = runAt(150, false), broadWing = runAt(150, true);
  crewed(dead.b.jibBlanket > 0.8 && wing.b.jibSide === -wing.b.mainSide && wing.kn > dead.kn * (S49 ? 1.03 : 1.05),
    `in poppa piena a farfalla si va più forte (${f1(dead.kn)} → ${f1(wing.kn)} kn), il fiocco non è più coperto`);
  crewed(broad.kn > broadWing.kn, `al gran lasco conviene il fiocco dalla parte della randa (${f1(broad.kn)} contro ${f1(broadWing.kn)} kn)`);
  const sm = new Simulation(lake);
  sm.toggleFarfalla();
  crewed(!sm.boat.farfalla && sm.message.includes('POPPA'), 'al traverso la farfalla non si può fare');
  const b = wing.b, w = steady(10);
  const ev = run(b, w, 25, true, (x) => hold(x, 115));
  crewed(!b.farfalla && ev.some((e) => e.type === 'wingEnd') && b.jibSide === b.mainSide, 'orzando oltre i 140° il fiocco si chiude e torna sottovento');
}
// false mure: in poppa con la randa dalla parte del vento; poggiando ancora il boma passa da solo
{
  const w = steady(10), b = newBoat();
  b.heading = norm360(-172);
  run(b, w, 40, true, (x) => hold(x, 172));
  check(byLee(b) === 0 && !Coach.tips(b, lake).some(([t]) => t.includes('False mure')), `in poppa con la randa sottovento le mure sono giuste (${f0(twaOf(b))}°)`);
  const side = b.mainSide;
  run(b, w, 12, true, (x) => hold(x, -174));
  moored(b.mainSide === side && byLee(b) > 2 && Coach.tips(b, lake).some(([t]) => t.includes('False mure')),
    `passato il vento in poppa, randa ancora dalla stessa parte: false mure di ${f0(byLee(b))}° e l'istruttore lo dice`);
  const ev = run(b, w, 12, true, (x) => hold(x, -150));
  moored(ev.some((e) => e.type === 'gybe') && byLee(b) === 0, 'poggiando ancora il boma passa da solo (abbattuta involontaria) e le mure tornano giuste');
}
// spinnaker: issata e ammainata, fiocco avvolto, si chiude orzando, abbattuta col tangone, straorzata
{
  const make = (kn, twa) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false;
    sm.boat.pos = add(lake.center, mul(dirVec(sm.wind.baseDir), 150));          // sopravento, con spazio per scendere
    Object.assign(sm.boat, { heading: norm360(sm.wind.baseDir - twa), u: 3, v: 0, r: 0, heel: 0 });
    sm.autoTrim = true;
    sm.update(1 / 60, {});                                    // un passo: la barca "sente" il vento
    return sm;
  };
  const sail = (sm, twa, t) => { const ev = [];
    for (let i = 0; i < t * 60; i++) { sm.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(sm.boat) - twa) * 1.2 - sm.boat.r * 0.8, -25, 25) }); ev.push(...sm.events); }
    return ev; };
  const up = make(10, 45); up.toggleSpi();
  crewed(!up.boat.spi && up.message.includes('POGGIA'), 'di bolina lo spi non si issa');
  const a = make(10, 135), b = make(10, 135);
  sail(a, 135, 25); b.toggleSpi(); sail(b, 135, 25);
  crewed(b.boat.spiUp === 1 && b.boat.jibFurl === 1 && speedKn(b.boat) > speedKn(a.boat) * (D470 ? 1.05 : 1.1),
    `con lo spi il fiocco si avvolge e si va più forte (${f1(speedKn(a.boat))} → ${f1(speedKn(b.boat))} kn a 135°)`);
  sail(b, 55, 15);
  crewed(b.boat.spiLuff > 0.5 && Coach.tips(b.boat, lake).some(([t]) => /(spi|gennaker) si chiude/.test(t)), "orzando troppo lo spi si chiude e l'istruttore lo dice");
  const g = make(10, 150); g.toggleSpi(); sail(g, 150, 15);
  const ev = sail(g, -150, 20);
  crewed(ev.some((e) => e.type === 'spiGybe') && g.boat.spiSide === (g.boat.awa >= 0 ? 1 : -1), 'abbattendo con lo spi si passa il tangone dall\'altra parte');
  const br = make(30, 95); br.toggleSpi();
  const evb = sail(br, 95, 20);
  crewed(evb.some((e) => e.type === 'broach'), 'con 30 nodi al traverso con lo spi si straorza');
  b.toggleSpi(); sail(b, 135, 8);
  crewed(b.boat.spiUp === 0 && b.boat.jibFurl === 0, 'ammainato lo spi il fiocco si srotola');
}
// fiocco in cappa: l'allievo lasca la randa e mette il timone all'orza, la barca si ferma e scarroccia
{
  const make = (kn, twa) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false;
    sm.boat.pos = add(lake.center, mul(dirVec(sm.wind.baseDir + 180), 150));
    Object.assign(sm.boat, { heading: norm360(sm.wind.baseDir - twa), u: 2.5, v: 0, r: 0, heel: 0 });
    sm.autoTrim = true;
    for (let i = 0; i < 15 * 60; i++) sm.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(sm.boat) - twa) * 1.2 - sm.boat.r * 0.8, -25, 25) });
    return sm;
  };
  const run = make(10, 150); run.toggleCappa();
  crewed(!run.boat.cappa && run.message.includes('ORZA'), 'in poppa la cappa non si fa');
  for (const kn of [10, 20]) {
    const h = make(kn, 55); h.toggleCappa();
    const ws = h.boat.cappa;
    h.autoTrim = false; h.boat.mainSheet = 0.55;                       // l'allievo lasca la randa...
    let ev = [];
    for (let i = 0; i < 60 * 60; i++) { h.update(1 / 60, { tillerTarget: (S49 ? 6 : 12) * ws }); ev.push(...h.events); }   // ...e mette il timone all'orza (il 49er, col fiocco piccolo, a mezza barra)
    const b = h.boat, fwd = b.u / 0.5144, drift = Math.abs(b.v) / 0.5144;
    crewed(b.cappa === ws && b.jibBacked && fwd > 0.2 && fwd < 2 && drift > 0.2 && Math.abs(twaOf(b)) > 45 && Math.abs(twaOf(b)) < 80
      && Coach.tips(b, lake).some(([t]) => t.includes('Barca in cappa')),
      `${kn} nodi in cappa: avanza a ${f1(fwd)} kn, scarroccia di ${f1(drift)}, a ${f0(Math.abs(twaOf(b)))}° dal vento`);
  }
  const auto = make(10, 55); auto.toggleCappa(); auto.update(1 / 60, {});
  crewed(auto.message.includes('VELE MANUALI') && Coach.tips(auto.boat, lake).some(([t]) => t.includes('randa va lascata')), "con le vele automatiche l'istruttore dice di lascare la randa");
  // col fiocco a collo la barca fatica a passare il vento; se ci riesce (qui la si mette sull'altro bordo) la cappa e' finita
  const tk = make(10, 55); tk.toggleCappa();
  tk.boat.heading = norm360(2 * tk.boat.twd - tk.boat.heading);
  let ended = false;
  for (let i = 0; i < 60; i++) { tk.update(1 / 60, {}); if (tk.events.some((e) => e.type === 'cappaEnd')) ended = true; }
  crewed(ended && !tk.boat.cappa && tk.message.includes('VIRATO'), 'se la barca vira il fiocco non è più in cappa');
  const go = make(10, 55); go.toggleCappa(); go.autoTrim = false; go.boat.mainSheet = 0.55;
  for (let i = 0; i < 30 * 60; i++) go.update(1 / 60, { tillerTarget: (S49 ? 6 : 12) * go.boat.cappa });
  go.toggleCappa(); go.autoTrim = true;
  for (let i = 0; i < 30 * 60; i++) go.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(go.boat) - 60 * Math.sign(twaOf(go.boat))) * 1.2 - go.boat.r * 0.8, -25, 25) });
  crewed(!go.boat.cappa && speedKn(go.boat) > 4, `liberato il fiocco si riparte (${f1(speedKn(go.boat))} kn)`);
}

// uomo a mare: il salvagente vola dalla poppa, scarroccia col vento e si afferra solo arrivando quasi fermi
{
  const make = (kn = 10) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false;
    sm.boat.pos = add(lake.center, mul(dirVec(sm.wind.baseDir + 180), 60));
    Object.assign(sm.boat, { heading: norm360(sm.wind.baseDir - 50), u: 3, v: 0, r: 0, heel: 0, twd: sm.wind.baseDir, tws: kn });
    sm.autoTrim = true;
    return sm;
  };
  const side = WIND ? 2.2 : 2.5;                 // di lato, a portata di braccio: la tavola e' piu' stretta
  const near = (sm, along, across, u) => {
    const b = sm.boat, f = dirVec(b.heading), st = dirVec(b.heading + 90);
    Object.assign(b, { u, v: 0, r: 0 });
    sm.mob.fly = 0; sm.mob.pos = add(b.pos, add(mul(f, along), mul(st, across)));
  };
  const sm = make();
  sm.manOverboard();
  const throwAt = { ...sm.boat.pos };
  check(sm.mob && sm.message.includes('UOMO A MARE') && Coach.tips(sm.boat, lake, sm.mob).some(([x]) => x.includes('allontanati')), "uomo a mare: salvagente lanciato, l'istruttore dice di allontanarsi");
  for (let i = 0; i < 60; i++) sm.update(1 / 60, {});
  const landed = { ...sm.mob.pos };
  check(sm.mob.fly === 0 && len(sub(landed, throwAt)) < 9, `il salvagente cade a poppa (${f1(len(sub(landed, throwAt)))} m dal lancio)`);
  sm.boat.pos = add(sm.boat.pos, mul(dirVec(sm.wind.baseDir), 300));          // la barca si toglie di mezzo
  for (let i = 0; i < 60 * 60; i++) sm.update(1 / 60, {});
  const moved = sub(sm.mob.pos, landed), down = dirVec(sm.wind.baseDir + 180), along = moved.x * down.x + moved.y * down.y;
  check(along > 6 && along < 14 && along > len(moved) * 0.95, `scarroccia sottovento (${f1(along)} m in un minuto con 10 nodi)`);
  const fast = make(); fast.manOverboard(); near(fast, 0, -side, 2.6); fast.update(1 / 60, {});
  check(fast.mob && fast.message.includes('TROPPO VELOCE'), 'a 5 nodi non lo si afferra');
  const hit = make(); hit.manOverboard(); near(hit, Spec.bowAt - 0.75, 0, 2.6); hit.update(1 / 60, {});
  const hrel = sub(hit.mob.pos, hit.boat.pos), hacross = Math.abs(hrel.x * dirVec(hit.boat.heading + 90).x + hrel.y * dirVec(hit.boat.heading + 90).y);
  check(hit.mob && hit.message.includes('INVESTITO') && hacross > 0.5, `preso di prua: investito e scostato dallo scafo (${f1(hacross)} m di lato)`);
  // twa > 0: vento da dritta, sottovento e' a sinistra (across < 0)
  const lee = make(); lee.manOverboard(); near(lee, 0.5, -side, 0.4); lee.update(1 / 60, {});
  check(!lee.mob && lee.lastMob !== null && lee.message.includes('RECUPERATO') && lee.message.includes('SOTTOVENTO') && lee.tone === 'good', 'quasi fermo, sottovento alle sartie: recuperato');
  const wnd = make(); wnd.manOverboard(); near(wnd, 0.5, side, 0.4);
  const wtip = Coach.mobTip(wnd.boat, wnd.mob)[0];
  wnd.update(1 / 60, {});
  check(!wnd.mob && wnd.message.includes('SOPRAVENTO') && wnd.tone === 'good' && wtip.includes('scarroccia via'), "anche sopravento va bene: l'istruttore avvisa che la barca scarroccia via");
  const [p6, p10, p20] = [6, 10, 20].map(mobPlan);
  check((MOTH ? p6.stop < p10.stop : p6.stop > p10.stop && p10.stop > p20.stop) && p10.away > p10.start && p10.start > p10.stop,
    `vele in bando a ${p6.stop} m con 6 nodi, ${p10.stop} con 10, ${p20.stop} con 20; con 10 nodi ci si allontana di ${p10.away} m e si risale da ${p10.start} m`);
  const off = make(); off.manOverboard(); off.manOverboard();
  check(!off.mob && off.message.includes('ANNULLATO'), 'di nuovo per annullare');
  // manovra completa con le distanze dell'istruttore: traverso, virata, gran lasco sotto al salvagente, bolina larga, bando
  for (const from of [90, 140]) {
    const wide = WIND ? 14 : 25;                 // in volo si gira largo, se no il foil molla e si cade
    const fm = make(10), to = (twa) => ({ tillerTarget: clamp(norm180(twaOf(fm.boat) - twa) * 1.2 - fm.boat.r * 0.8, -wide, wide) });
    fm.boat.pos = add(lake.center, mul(dirVec(fm.wind.baseDir + 180), 150));
    Object.assign(fm.boat, { heading: norm360(fm.wind.baseDir + from) });
    for (let i = 0; i < 20 * 60; i++) fm.update(1 / 60, to(-from));
    fm.manOverboard();
    const plan = mobPlan(10);
    let side = Math.sign(twaOf(fm.boat)), phase = 'via', t = 0, short = false;
    while (fm.mob && t < 240) {
      const b = fm.boat, rel = sub(fm.mob.pos, b.pos), d = len(rel), up = dirVec(b.twd);
      const above = rel.x * up.x + rel.y * up.y, off = norm180(bearing(rel) - b.twd);
      let c;
      if (phase === 'via') { c = to(90 * side); if (d >= plan.away) { phase = 'virata'; side = -side; } }
      else if (phase === 'virata') { c = to(45 * side); if (Math.sign(twaOf(b)) === side && Math.abs(twaOf(b)) > 35) phase = 'giu'; }
      else if (phase === 'giu') { c = to(150 * side); if (above > 10 && -off * side >= 55) phase = 'su'; }
      else {
        const aim = add(fm.mob.pos, mul(up, d > 15 ? 2 : 1));
        c = { tillerTarget: clamp(norm180(bearing(sub(aim, b.pos)) - b.heading) * 1.2 - b.r * 0.8, -wide, wide) };
        if (!b.bando && (short ? speedKn(b) > 2.2 || d < 3 : d < plan.stop)) fm.toggleBando();
        else if (WIND && b.bando && speedKn(b) < 0.8 && d > 3) { fm.toggleBando(); short = true; }      // ferma prima: richiude un attimo la vela
        if (d < last(speedKn(b)) && speedKn(b) > 2) c = to(30 * Math.sign(twaOf(b)));
      }
      fm.update(1 / 60, c); t += 1 / 60;
    }
    check(!fm.mob && fm.message.includes('RECUPERATO'), `manovra completa con 10 nodi partendo a ${from}°: via ${plan.away} m, vele in bando a ${plan.stop} m, recuperato in ${f0(t)} s`);
  }
  // avvicinamento vero: 90 m sottovento, di bolina larga verso il salvagente, vele in bando dove dice l'istruttore
  for (const kn of [10, 20]) {
    const ap = make(kn), ring = add(lake.center, mul(dirVec(ap.wind.baseDir + 180), 60)), from = norm360(ap.wind.baseDir + 180 + 58);     // da sottovento, 58° dal vento
    ap.boat.pos = add(ring, mul(dirVec(from), 90));
    Object.assign(ap.boat, { heading: norm360(from + 180), u: 3 });
    ap.manOverboard(); ap.mob.pos = ring; ap.mob.fly = 0;
    let t = 0, said = '', advised = false, again = false;
    while (ap.mob && t < 150) {
      const b = ap.boat, rel = sub(ap.mob.pos, b.pos), d = len(rel), up = dirVec(b.twd);
      const tip = Coach.tips(b, lake, ap.mob).map(([x]) => x).join(' ');
      const m = /a (\d+) m (?:metti le vele in bando|apri la vela)/.exec(tip);
      if (m) { said = m[1]; advised = true; }
      if (said && !b.bando && (again ? speedKn(b) > 2.2 || d < 3 : d < +said)) ap.toggleBando();
      else if (WIND && b.bando && speedKn(b) < 0.8 && d > 3) { ap.toggleBando(); again = true; }
      const aim = add(ap.mob.pos, mul(up, d > 15 ? 2 : 1));
      let c = { tillerTarget: clamp(norm180(bearing(sub(aim, b.pos)) - b.heading) * 1.2 - b.r * 0.8, -25, 25) };
      if (d < last(speedKn(b)) && speedKn(b) > 2) c = { tillerTarget: clamp(norm180(twaOf(b) - 30 * Math.sign(twaOf(b))) * 1.2 - b.r * 0.8, -25, 25) };   // all'ultimo orza
      ap.update(1 / 60, c); t += 1 / 60;
    }
    check(advised && !ap.mob && ap.message.includes('RECUPERATO'), `${kn} nodi: di bolina larga, vele in bando a ${said} m, recuperato in ${f0(t)} s`);
  }
}

// gavitello: si risale di bolina, si orza prua al vento dove dice l'istruttore, si arriva per abbrivio e lo si prende a prua
if (!WIND) {
  const g0 = lake.base.gav, st = lake.startPoint(), out = dirVec(lake.shoreOut), r0 = sub(g0, st);
  const fromStart = Math.abs(r0.x * out.y - r0.y * out.x);
  const moored = Math.min(...lake.base.moorings.map((m) => len(sub(m, g0))));
  check(lake.depth(g0) > 8 && fromStart > 40 && moored > 60, `gavitello in acqua libera: ${f0(lake.depth(g0))} m di fondo, ${f0(fromStart)} m dalla rotta di uscita, barca all'ormeggio più vicina a ${f0(moored)} m`);
  const make = (kn = 10, reef = 0) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false;
    sm.autoTrim = true; sm.boat.reef = reef;
    sm.mooring();
    return sm;
  };
  // mette la barca vicino al gavitello: along metri avanti, across di lato (positivo a dritta), velocita' u
  const near = (sm, along, across, u, twa = 20) => {
    const b = sm.boat, W = sm.wind.baseDir;
    Object.assign(b, { heading: norm360(W - twa), u, v: 0, r: 0, twd: W, tws: sm.windKn });
    const f = dirVec(b.heading), s9 = dirVec(b.heading + 90);
    b.pos = sub(sm.gavPos, add(mul(f, along), mul(s9, across)));
  };
  const fast = make(); near(fast, Spec.bowAt + 0.75, 0.6, 1.6); fast.update(1 / 60, {});
  check(!fast.gav.moored && fast.message.includes('TROPPO VELOCE'), 'a 3 nodi chi è a prua non riesce a prenderlo');
  const aft = make(); near(aft, -1, Spec.halfBeam + 1.15, 0.3); aft.update(1 / 60, {});
  check(!aft.gav.moored && aft.message.includes('A PRUA'), 'di fianco a poppa non si prende: si prende a prua');
  const off = make(); off.mooring();
  check(!off.gav && off.message.includes('ANNULLATO'), 'di nuovo per annullare');
  // il pilota fa come dice l'istruttore: bolina stretta fino alla linea del vento del gavitello (virando se la incrocia
  // troppo sotto), orza quando lo dice e libera le scotte quando lo dice
  const approach = (sm, side) => {
    const g = sm.gavPos, W = sm.wind.baseDir, plan = gavPlan(sm.windKn);
    sm.boat.pos = add(sub(g, mul(dirVec(W), plan.luff + 70)), mul(dirVec(W + 90), side * 45));
    let twa0 = side * closeTo(sm.windKn), phase = 'bolina', tTack = -100, t = 0, luffAt = null, released = false;
    Object.assign(sm.boat, { heading: norm360(W - twa0), u: 2.5, mainSide: -side, jibSide: -side });
    sm.update(1 / 30, { tillerTarget: 0 });
    while (!sm.gav.moored && t < 150) {
      const b = sm.boat, U = dirVec(b.twd), P = dirVec(b.twd + 90), rel = sub(g, b.pos);
      const above = rel.x * U.x + rel.y * U.y, lat = rel.x * P.x + rel.y * P.y, coming = twa0 > 0 ? lat < 0 : lat > 0;
      const tip = Coach.gavTip(b, sm.gav)[0];
      if (phase === 'bolina' && t - tTack > (S49 ? 4 : 8)) {
        if (tip.startsWith('Ora orza') && (coming || (L4000 && Math.abs(lat) < 2)) && Math.abs(lat) < 3.5) { phase = 'orza'; luffAt = len(rel); }
        else if (!coming && Math.abs(lat) > Math.max(6, (above - plan.luff) / (MOTH ? 1.6 : 1.9))) { twa0 = -twa0; tTack = t; }
      }
      if (phase === 'orza' && tip.includes('lascia andare le scotte') && !b.bando) { sm.toggleBando(); released = true; }
      const hd = phase === 'orza' ? b.twd + clamp(norm180(bearing(rel) - b.twd), -15, 15) : b.twd - twa0;
      sm.update(1 / 30, { tillerTarget: clamp(norm180(hd - b.heading) * 1.2 - b.r * 0.8, -25, 25) });
      t += 1 / 30;
    }
    return { luffAt, released, t };
  };
  for (const [kn, reef] of [[6, 0], [10, 0], [15, 1], [20, 1]]) {
    const res = [-1, 1].map((side) => { const sm = make(kn, reef); return { ...approach(sm, side), sm }; });
    const ok = res.every((r) => r.sm.gav.moored && r.sm.message.includes('GAVITELLO PRESO'));
    check(ok, `${kn} nodi${reef ? ' con una mano' : ''}: orza a ${res.map((r) => f0(r.luffAt ?? 0)).join(' e ')} m (piano ${gavPlan(kn).luff}), ${res.some((r) => r.released) ? 'scotte libere quando lo dice, ' : ''}preso in ${res.map((r) => f0(r.t)).join(' e ')} s`);
  }
  // ormeggiati: la cima tiene la prua e la barca si mette prua al vento; mollato il gavitello la barca scade
  const mo = make(10); near(mo, Spec.bowAt + 0.45, 0.4, 0.4, 25); mo.update(1 / 60, {});
  const tookIt = mo.gav.moored && mo.boat.bando;
  for (let i = 0; i < 60 * 30; i++) mo.update(1 / 30, {});
  const bowGap = len(sub(add(mo.boat.pos, mul(dirVec(mo.boat.heading), Spec.bowAt - 0.15)), mo.gavPos));
  check(tookIt && bowGap < GAV.line + 0.3 && Math.abs(twaOf(mo.boat)) < 25 && Math.abs(speedKn(mo.boat)) < 0.5 && Coach.tips(mo.boat, lake, null, mo.gav)[0][0].includes('Ormeggiati'),
    `ormeggiati: dopo un minuto la prua è a ${f1(bowGap)} m dal gavitello, ${f0(Math.abs(twaOf(mo.boat)))}° dal vento`);
  mo.mooring();
  for (let i = 0; i < 15 * 30; i++) mo.update(1 / 30, {});
  const gone = len(sub(add(mo.boat.pos, mul(dirVec(mo.boat.heading), Spec.bowAt - 0.15)), mo.gavPos));
  check(!mo.gav && mo.message.includes('MOLLATO') && gone > GAV.line + 1, `mollato il gavitello la barca scade (${f1(gone)} m dopo 15 s)`);
}

// chiamate della manovra: "pronti a virare?", "pronti!", "viro!". Senza avvisare l'equipaggio protesta; in abbattuta
// chiamata, con le vele automatiche, al "pronti!" la randa si cazza al centro e il boma passa piano
{
  const make = (twa) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = 1; sm.reset(); sm.wind.shifts = false; sm.autoTrim = true;
    const b = sm.boat;
    Object.assign(b, { pos: { ...lake.center }, heading: norm360(sm.wind.baseDir - twa), u: 2.5, mainSide: twa > 0 ? -1 : 1, jibSide: twa > 0 ? -1 : 1 });
    return sm;
  };
  // naviga a twa gradi dal vento; in said le frasi dette a bordo e le manovre, nell'ordine
  const sail = (sm, secs, twa, said = []) => {
    for (let i = 0; i < secs * 60; i++) {
      sm.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(sm.boat) - twa) * 1.2 - sm.boat.r * 0.8, -25, 25) });
      for (const e of sm.events) if (e.type === 'tack' || e.type === 'gybe') said.push(e.violent ? 'BOMA DI COLPO' : e.type === 'tack' ? 'VIRATA' : 'ABBATTUTA');
      said.push(...sm.lines.splice(0).map((l) => l.text));
    }
    return said;
  };
  const inOrder = (said, ...want) => { let i = 0; for (const t of said) if (t === want[i]) i++; return i === want.length; };
  const called = (from, to) => { const sm = make(from); sail(sm, 15, from); sm.announce(); return { sm, said: sail(sm, 2, from, [sm.lines.pop()?.text ?? '']).concat(sail(sm, 12, to)) }; };
  const tk = called(42, -42);
  crewed(inOrder(tk.said, 'Pronti a virare?', 'Pronti!', 'Viro!', 'VIRATA') && !tk.said.some((t) => t.includes('vvisa')) && !tk.sm.call,
    `virata chiamata: ${tk.said.filter((t) => !t.includes(' NODI')).join(' → ')}`);
  const tk0 = make(42); sail(tk0, 15, 42); const said0 = sail(tk0, 12, -42);
  crewed(said0.includes('Ehi, avvisa quando viri!') && tk0.message.includes('SENZA AVVISARE'), 'virata senza avvisare: "Ehi, avvisa quando viri!"');
  // virata prima della risposta: la barca passa il vento subito dopo la chiamata
  const tk1 = make(42); sail(tk1, 15, 42); tk1.announce(); tk1.boat.heading = norm360(2 * tk1.boat.twd - tk1.boat.heading);
  const said1 = sail(tk1, 0.5, -42);
  crewed(said1.includes('Aspetta, non eravamo pronti!'), `virata prima del «pronti!» (${CALL.answer} s): "Aspetta, non eravamo pronti!"`);
  const gy = called(150, -150);
  crewed(inOrder(gy.said, 'Pronti ad abbattere?', 'Pronti!', 'Abbatto!', 'ABBATTUTA') && !gy.said.includes('BOMA DI COLPO'),
    `abbattuta chiamata, vele automatiche: randa cazzata al centro, il boma passa piano (${gy.said.filter((t) => !t.includes(' NODI')).join(' → ')})`);
  const gy0 = make(150); sail(gy0, 15, 150); const said2 = sail(gy0, 15, -150);
  crewed(said2.includes('BOMA DI COLPO') && said2.includes('Attenti al boma!'), 'abbattuta senza avvisare: il boma passa di colpo, "Attenti al boma!"');
  // chiamata la virata, fatta l'abbattuta (e viceversa): l'equipaggio se ne accorge
  const wr = make(150); sail(wr, 15, 150); wr.announce('tack'); const said4 = sail(wr, 2, 150).concat(sail(wr, 15, -150));
  const wr2 = make(42); sail(wr2, 15, 42); wr2.announce('gybe'); const said5 = sail(wr2, 2, 42).concat(sail(wr2, 12, -42));
  crewed(said4.includes('Ma non si virava?') && said5.includes('Ma non si abbatteva?') && wr.message.includes('MA HAI ABBATTUTO'),
    'chiamata una manovra e fatta l\'altra: "Ma non si virava?", "Ma non si abbatteva?"');
  // modalita' vocale spenta: niente chiamate ne' proteste, i messaggi di sempre
  const off = make(42); off.settings.voices = 2; sail(off, 15, 42); off.announce('tack');
  const saidOff = sail(off, 12, -42);
  check(!off.call && !saidOff.some((t) => /[a-z]/.test(t) && !t.includes(' NODI')) && saidOff.includes('VIRATA') && off.message.startsWith('VIRATA: ORA'),
    `modalità vocale spenta: nessuna chiamata, nessuna protesta (${saidOff.filter((t) => !t.includes(' NODI')).join(' → ')}, "${off.message}")`);
  // ma l'8 resta "randa al centro", senza parole: con le vele automatiche il boma passa piano
  const q = make(150); q.settings.voices = 2; sail(q, 15, 150); q.announce('gybe');
  const saidQ = sail(q, 4, 150), readyQ = q.call?.ready && q.message.includes('ORA ABBATTI'); sail(q, 12, -150, saidQ);
  const q0 = make(150); q0.settings.voices = 2; sail(q0, 15, 150); const saidQ0 = sail(q0, 15, -150);
  const qm = make(150); qm.settings.voices = 2; qm.autoTrim = false; sail(qm, 2, 150); qm.announce('gybe');
  const qs = make(150); qs.settings.voices = 2; sail(qs, 2, 150); qs.announce('gybe'); qs.settings.voices = 0; sail(qs, 0.1, 150);
  crewed(readyQ && saidQ.includes('ABBATTUTA') && !saidQ.includes('BOMA DI COLPO') && !saidQ.some((t) => /[a-z]/.test(t) && !t.includes(' NODI'))
    && saidQ0.includes('BOMA DI COLPO') && qm.message.includes('CAZZA LA RANDA') && !qs.call,
    'modalità vocale spenta: con l\'8 la randa va al centro e il boma passa piano, senza l\'8 passa di colpo');
  const ex = make(42); sail(ex, 5, 42); ex.announce(); const said3 = sail(ex, CALL.wait + 2, 42);
  check(!ex.call && !said3.includes('Viro!'), `senza manovra la chiamata scade dopo ${CALL.wait} s`);
  // per la voce: minuscole, niente tasti, minuti e metri per esteso
  const sp = [
    ['GAVITELLO PRESO IN 1:25 · ORMEGGIATI: SCOTTE LIBERE', 'Gavitello preso in 1 minuto e 25 secondi, ormeggiati: scotte libere'],
    ["HAI TOCCATO LA BOA! IN REGATA SAREBBE UN GIRO DI PENALITA'", 'Hai toccato la boa! in regata sarebbe un giro di penalità'],
    ['Ora lascia andare le scotte (SPAZIO): così ti fermi sul gavitello', 'Ora lascia andare le scotte: così ti fermi sul gavitello'],
    ['VIRATA SENZA AVVISARE: PRIMA SI CHIAMA «PRONTI A VIRARE?» (9)', 'Virata senza avvisare: prima si chiama pronti a virare?'],
    ['Risali di bolina stretta: quando il gavitello è dritto sopravento a te, a circa 24 m, orza prua al vento', 'Risali di bolina stretta: quando il gavitello è dritto sopravento a te, a circa 24 metri, orza prua al vento'],
  ];
  const bad = sp.filter(([a, b]) => speechText(a) !== b);
  check(!bad.length, 'testi per la voce' + bad.map(([a]) => `\n      "${speechText(a)}"`).join(''));
}

// voci: un pilota che obbedisce solo a cio' che sente dire dall'istruttore (con mezzo secondo di reazione) prende il
// gavitello come quello che legge i consigli; l'equipaggio passa davanti all'istruttore
if (!WIND) {
  let T = 0, cur = null;
  const heard = [], realPerf = globalThis.performance;
  Object.defineProperty(globalThis, 'performance', { value: { now: () => T * 1000 }, configurable: true, writable: true });
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.speechSynthesis = {
    getVoices: () => [{ name: 'Alice', lang: 'it-IT', localService: true }], resume() {},
    cancel() { cur = null; },
    speak(u) { if (u.text.trim()) { heard.push({ t: T, text: u.text }); cur = { u, end: T + 0.3 + u.text.length * 0.07 / u.rate }; } },
  };
  const tick = (sm, voice) => { if (cur && T >= cur.end) { const u = cur.u; cur = null; u.onend?.(); } voice.update(sm, true, false); };
  const byEar = (kn, reef, side) => {
    T = 0; cur = null; heard.length = 0;
    const sm = new Simulation(lake), voice = new Voice();
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false;
    sm.autoTrim = true; sm.boat.reef = reef; sm.mooring();
    const g = sm.gavPos, W = sm.wind.baseDir, plan = gavPlan(kn), ear = (w) => heard.some((h) => h.text.includes(w) && T - h.t > 0.5);
    sm.boat.pos = add(sub(g, mul(dirVec(W), plan.luff + 70)), mul(dirVec(W + 90), side * 45));
    let twa0 = side * closeTo(sm.windKn), phase = 'bolina', tTack = -100, luffAt = 0;
    Object.assign(sm.boat, { heading: norm360(W - twa0), u: 2.5, mainSide: -side, jibSide: -side });
    while (!sm.gav.moored && T < 150) {
      const b = sm.boat, U = dirVec(b.twd), P = dirVec(b.twd + 90), rel = sub(g, b.pos);
      const above = rel.x * U.x + rel.y * U.y, lat = rel.x * P.x + rel.y * P.y, coming = twa0 > 0 ? lat < 0 : lat > 0;
      if (phase === 'bolina' && T - tTack > (S49 ? 4 : 8) && T > 1) {
        // (sul 470 in mezzo secondo di reazione si passa gia' un metro oltre l'asse del vento)
        if (ear('Ora orza') && (coming || (D470 && Math.abs(lat) < 2)) && Math.abs(lat) < 3.5) { phase = 'orza'; luffAt = len(rel); }
        else if (!coming && Math.abs(lat) > Math.max(6, (above - plan.luff) / (MOTH ? 1.6 : 1.9))) { twa0 = -twa0; tTack = T; sm.announce(); }
      }
      if (phase === 'orza' && ear('lascia andare') && !b.bando) sm.toggleBando();
      const hd = phase === 'orza' ? b.twd + clamp(norm180(bearing(rel) - b.twd), -15, 15) : b.twd - twa0;
      sm.update(1 / 30, { tillerTarget: clamp(norm180(hd - b.heading) * 1.2 - b.r * 0.8, -25, 25) });
      T += 1 / 30; tick(sm, voice);
    }
    return { ok: sm.gav.moored, luffAt, t: T };
  };
  const runs = [[10, 0, 1], [20, 1, -1]].map(([kn, reef, side]) => ({ kn, ...byEar(kn, reef, side) }));
  check(runs.every((r) => r.ok), 'a orecchio: ' + runs.map((r) => `${r.kn} nodi orza a ${f0(r.luffAt)} m, preso in ${f0(r.t)} s`).join(' · ')
    + `; "${heard.find((h) => h.text.includes('lascia andare'))?.text ?? 'nessun lascia andare'}"`);
  // la chiamata interrompe un consiglio lungo dell'istruttore
  T = 0; cur = null; heard.length = 0;
  const sm = new Simulation(lake), voice = new Voice();
  sm.lines.length = 0; sm.talk('istruttore', 'Bolina larga verso il salvagente, puntandolo un paio di metri di lato'); tick(sm, voice);
  T += 0.5; sm.announce(); tick(sm, voice);
  const order = heard.map((h) => h.text).join(' | ');
  crewed(/^Bolina larga[^|]* \| Pronti (a virare|ad abbattere)\?$/.test(order), `la chiamata del timoniere interrompe l'istruttore (${order})`);
  Object.defineProperty(globalThis, 'performance', { value: realPerf, configurable: true, writable: true });
}

// scuffia del 470: con le vele regolate non succede fino a 25 nodi, con un'abbattuta di colpo si'; si raddrizza, si puo'
// spegnere dal menu, e le barche con la chiglia non scuffiano
{
  const sail = (kn, twa, act = null, on = true, secs = 30) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.capsize = on; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false; sm.autoTrim = true;
    Object.assign(sm.boat, { heading: norm360(sm.wind.baseDir - twa), u: 2.5, mainSide: -Math.sign(twa), jibSide: -Math.sign(twa) });
    for (let t = 0; t < secs && !sm.boat.cap; t += 1 / 30) { sm.boat.pos = { ...lake.center }; sm.update(1 / 30, { tillerTarget: clamp(norm180(twaOf(sm.boat) - (act?.(sm, t) ?? twa)) * 1.2 - sm.boat.r * 0.8, -25, 25) }); }
    return sm;
  };
  const crash = (sm, t) => { if (t < 8) return 150; sm.autoTrim = false; sm.boat.mainSheet = 0.9; return -140; };
  if (WIND) {
    check([15, 20, 30].every((kn) => [45, 90, 150].every((a) => !sail(kn, a).boat.cap)), 'windsurf: andando dritti non si cade, neanche con 30 nodi');
    // ogni errore ha la sua caduta: curva stretta, abbattuta da lenti, fermi a meta' virata, virata troppo larga, vela tenuta chiusa
    const slow = (sm, t) => { sm.boat.bando = t > 8; return t < 14 ? 100 : -150; };
    const shut = (sm, t) => { if (t > 8) { sm.autoTrim = false; sm.boat.mainSheet = 0; } return 90; };
    const errors = { turn: [20, 140, (sm, t) => t < 12 ? 140 : -100], gybe: [20, 100, slow], stall: [15, 50, (sm, t) => t < 12 ? 50 : -8], snap: [15, 50, (sm, t) => t < 12 ? 50 : -125], over: [15, 90, shut] };
    for (const why in errors) {
      const [kn, twa, act] = errors[why], sm = sail(kn, twa, act), off = sail(kn, twa, act, false);
      check(sm.boat.cap === 1 && sm.boat.fall === why && !off.boat.cap && /CADUTA/.test(sm.message), `caduta «${why}»: ${sm.message || '-'} (${sm.boat.fall || 'nessuna'})`);
    }
    const wrong = [-60, -88, -90, -91, -95, -120].map((twa) => { const s = newBoat(), w = steady(15); Object.assign(s, { heading: norm360(-twa), u: 2.5, mainSide: -1, capOn: true }); step(s, w, 1 / 120); return s.cap || s.mainSide !== 1; });
    check(!wrong.some(Boolean), 'partendo con la vela dal lato sbagliato si gira da sola, senza cadere');
    // si riparte: con vento la vela tira su, con poco la si recupera con la cima
    for (const kn of [6, 10, 15, 30]) {
      const sm = sail(kn, 90, (s, t) => { if (t > 5) s.boat.slip = 1; return 90; }), b = sm.boat, go = (secs, f = () => 0) => { let t = 0; for (; t < secs && !f(); t += 1 / 30) { sm.update(1 / 30, { tillerTarget: b.cap ? 0 : clamp(norm180(twaOf(b) - 90 * Math.sign(twaOf(b))) * 1.2 - b.r * 0.8, -25, 25) }); Coach.tips(b, lake); } return t; };
      go(1); sm.toggleBando(); const early = b.cap === 1; go(10); sm.trimBy('main', 0.1); sm.toggleBando();
      const t = go(40, () => !b.cap); go(20);
      check(early && b.wstart === (kn > 11) && t < 14 && !b.cap && speedKn(b) > (kn < 8 ? 2 : 8), `in acqua con ${kn} nodi: ${b.wstart ? "partenza dall'acqua" : 'recupero con la cima'} in ${f0(t)} s, dopo altri 20 s ${f1(speedKn(b))} kn`);
    }
  }
  else if (D470) {
    check([10, 20, 25].every((kn) => [42, 60, 90, 130, 165].every((a) => !sail(kn, a).boat.cap)), 'vele regolate: con 10, 20 e 25 nodi il 470 non scuffia a nessuna andatura');
    check(!sail(10, 150, crash).boat.cap && sail(25, 150, crash).boat.cap === 1, 'abbattuta di colpo: con 10 nodi si resta dritti, con 25 si scuffia');
    check(!sail(25, 150, crash, false).boat.cap, 'scuffia spenta nel menu: la barca non si rovescia');
    const go = (sm, secs, stop = () => false) => { let t = 0; for (; t < secs && !stop(sm.boat); t += 1 / 30) sm.update(1 / 30, { tillerTarget: 0 }); return t; };
    const sm = sail(25, 150, crash); go(sm, 5);
    const lying = Math.abs(sm.boat.heel); sm.toggleSpi(); sm.toggleBando();
    const refused = sm.boat.bando && !sm.boat.spi && sm.boat.cap === 1 && Coach.tips(sm.boat, lake)[0][0].includes('raddrizzala');
    sm.announce('tack');
    check(/TUTTI E DUE/.test(sm.message) === !!Spec.rightTwo, `raddrizzamento: ${sm.message}`);
    const t = go(sm, 60, (b) => !b.cap);
    check(lying > 85 && lying < 100 && refused && t < 25 && sm.stats.capsizes === 1 && sm.message.includes('BARCA DRITTA'), `scuffiati: albero in acqua (${f0(lying)}°), si raddrizza in ${f0(t)} s`);
    go(sm, 5); sm.autoTrim = true; sm.toggleBando(); sm.settings.windIndex = 1; sm.applyWind();
    for (let i = 0; i < 20 * 30; i++) sm.update(1 / 30, { tillerTarget: clamp(norm180(twaOf(sm.boat) - 70 * Math.sign(twaOf(sm.boat))) * 1.2 - sm.boat.r * 0.8, -25, 25) });
    check(!sm.boat.cap && speedKn(sm.boat) > 3.5 && sm.boat.water < 0.3, `riprese le scotte riparte (${f1(speedKn(sm.boat))} kn) e l'acqua esce`);
    const late = sail(25, 150, crash); go(late, 60);
    const turtle = Math.abs(late.boat.heel); late.right(); const t2 = go(late, 60, (b) => !b.cap);
    check(turtle > 160 && !late.boat.cap && t2 > t, `aspettando si rovescia del tutto (${f0(turtle)}°): si raddrizza in ${f0(t2)} s`);
  } else check(!sail(30, 150, crash).boat.cap && !sail(30, 60).boat.cap, 'con la chiglia non si scuffia');
}

// deriva mobile del 470: di bolina serve tutta giu', in poppa a meta' si va un filo di piu', in abbattuta la barca inciampa
// meno; pesca meno con la deriva su; da scuffiati con la deriva su la si tira fuori e ci vuole di piu'; le altre hanno la chiglia
{
  const run = (cb, twa, secs = 40, kn = 15) => {
    const sm = new Simulation(lake);
    sm.settings.gusts = false; sm.settings.windIndex = WINDS.findIndex((x) => x[1] === kn); sm.reset(); sm.wind.shifts = false; sm.autoTrim = true;
    Object.assign(sm.boat, { heading: norm360(sm.wind.baseDir - twa), u: 4, mainSide: -1, jibSide: -1, cb, cbSet: cb });
    for (let t = 0; t < secs; t += 1 / 30) { sm.boat.pos = { ...lake.center }; sm.update(1 / 30, { tillerTarget: clamp(norm180(twaOf(sm.boat) - twa) * 1.2 - sm.boat.r * 0.8, -25, 25) }); }
    return sm;
  };
  const vmgOf = (sm) => speedKn(sm.boat) * Math.cos((Math.abs(twaOf(sm.boat)) + Math.abs(leeway(sm.boat))) * Math.PI / 180);
  const has = (sm, re) => Coach.tips(sm.boat, lake).some(([t]) => re.test(t));
  if (D470) {
    const [d0, d5, d1] = [0, 0.5, 1].map((c) => run(c, 45)), [p0, p5] = [0, 0.5].map((c) => run(c, 165));
    crewed(vmgOf(d0) > vmgOf(d5) && vmgOf(d5) > vmgOf(d1) * 1.4 && Math.abs(leeway(d1.boat)) > 20, `di bolina la deriva serve: VMG ${f1(vmgOf(d0))} giù, ${f1(vmgOf(d5))} a metà, ${f1(vmgOf(d1))} tutta su (scarroccio ${f0(Math.abs(leeway(d1.boat)))}°)`);
    crewed(speedKn(p5.boat) > speedKn(p0.boat) && speedKn(p5.boat) < speedKn(p0.boat) * 1.05, `in poppa con la deriva a metà ${speedKn(p5.boat).toFixed(2)} kn invece di ${speedKn(p0.boat).toFixed(2)}`);
    crewed(has(d5, /tutta giù/) && !has(d0, /deriva va tutta/) && has(p0, /deriva a metà/) && !has(p5, /deriva a metà/), "l'istruttore dice quando alzarla e quando abbassarla");
    const sm = run(0, 90, 1);
    sm.centreboard(1); const half = sm.boat.cbSet; sm.centreboard(1); sm.centreboard(1); const stop = sm.message; for (let i = 0; i < 90; i++) sm.update(1 / 30, {});
    crewed(half === 0.5 && sm.boat.cb === 1 && /GIÀ/.test(stop), 'due tocchi per alzarla tutta, in meno di 3 secondi');
    // in due profondita': con un metro di fondo si passa solo con la deriva su
    const shallow = (cb) => { const q = run(cb, 90, 1), real = q.lake; q.lake = Object.create(real, { depth: { value: () => 1 } }); q.checkGround(); q.lake = real; return q.stats.aground; };
    crewed(shallow(0) === 1 && shallow(1) === 0, 'con un metro di fondo la deriva giù tocca, tutta su no');
    const right = (cb) => { const q = run(cb, 90, 1); q.settings.capsize = true; q.boat.heelRate = 250; let t = 0; for (; t < 60 && !(t > 1 && !q.boat.cap); t += 1 / 30) { if (q.boat.cap === 1 && q.boat.capT > 4) q.right(); q.update(1 / 30, {}); } return [t, q.boat.cb]; };
    const [a, b] = [right(0), right(1)];
    crewed(b[0] > a[0] + 2 && b[0] < a[0] + 10 && b[1] === 0, `scuffiati con la deriva su si tira fuori prima di salirci: ${f0(b[0])} s invece di ${f0(a[0])}`);
  } else {
    const sm = run(0, 60, 1); sm.centreboard(1);
    check(sm.boat.cbSet === 0 && /CHIGLIA/.test(sm.message), 'con la chiglia non si alza niente');
  }
}

// microfono: i comandi capiti nelle frasi, anche mentre arrivano a pezzi; l'eco delle voci del gioco non comanda;
// detta a voce la chiamata non la ripete il timoniere; le scotte a voce
{
  const cases = [
    ['Pronti a virare?', 'tack'], ['pronti ad virare', 'tack'], ['pronti a girare', 'tack'], ['Pronti a strambare', 'gybe'],
    ['pronti a vira', 'tack'], ['viro', 'goTack'], ['Virò!', 'goTack'], ['abbatto', 'goGybe'], ['pronti', ''], ['vira la barca', 'goTack'],
    ['ora vado a virare', ''], ['pronti astrambare', 'gybe'], ['pronti a stambare', 'gybe'], ['Pronti ad abbattere?', 'gybe'], ['pronti a battere', 'gybe'], ['pronti all\'abbattuta', 'gybe'], ['abbatto', 'goGybe'], ['Abbatti!', 'goGybe'], ['Pronti alla strambata', 'gybe'],
    ['pronti avvirare', 'tack'], ['pronti a sdrambare', 'gybe'], ['Strambò', 'goGybe'],
    ['Vele in bando!', 'bandoOn'], ['lascia andare le scotte', 'bandoOn'], ['molla tutto', 'bandoOn'], ['riprendi le scotte', 'bandoOff'],
    ['issa lo spi', 'spiUp'], ['ammaina lo spinnaker', 'spiDown'], ['farfalla', 'wingOn'], ['togli la farfalla', 'wingOff'],
    ['scontra la randa', 'backOn'], ['molla il boma', 'backOff'], ['fiocco in cappa', 'cappaOn'], ['libera il fiocco', 'cappaOff'],
    ['Uomo a mare!', 'mob'], ['prendi il gavitello', 'gav'], ['molla il gavitello', 'gavOff'],
    ['prendi una mano di terzaroli', 'reefIn'], ['raddrizza la barca', 'right'], ['raddrizziamo', 'right'], ['alza la deriva', 'boardUp'], ['deriva a metà', 'boardHalf'], ['giù la deriva', 'boardDown'], ['abbassa la deriva', 'boardDown'], ['riduci la tela', 'reefIn'], ['sciogli i terzaroli', 'reefOut'],
    ['vele manuali', 'manual'], ['vele automatiche', 'auto'],
    ['cazza la randa', 'sheet:main:-0.15'], ["lasca un po' il fiocco", 'sheet:jib:0.07'], ['cazza tutto', 'sheet:both:-1'],
    ['cazza la randa a ferro', 'sheet:main:-1'], ['molla la randa', 'sheet:main:0.3'], ['lascia', ''], ['il vento sta calando', ''],
    ['pronti a virare vele in bando cazza il fiocco', 'tack,bandoOn,sheet:jib:-0.15'],
  ];
  const bad = cases.filter(([t, k]) => heardCommands(t).join() !== k);
  check(!bad.length, `${cases.length} frasi capite: chiamate, scotte, manovre, esercizi` + bad.map(([t]) => `\n      "${t}" → ${heardCommands(t).join() || 'niente'}`).join(''));
  // Safari: una frase sola che cresce e si corregge; Chrome: una frase per ogni pezzo detto
  let got = [], said = [];
  const ear = new Ear((k) => got.push(k), () => {}, () => {}, () => said);
  for (const t of ['pronti a vira', 'pronti a virare', 'pronti a virare viro', 'pronti a virare viro']) ear.result({ resultIndex: 0, results: [[{ transcript: t }]] });
  ear.result({ resultIndex: 1, results: [[{ transcript: 'pronti a virare viro' }], [{ transcript: 'pronti a strambare' }]] });
  check(got.join(' ') === 'tack goTack gybe', `una frase che cresce conta una volta: ${got.join(' ')}`);
  // eco: l'istruttore dice "ora frena: vele in bando" e il microfono lo sente; l'allievo che lo ripete dopo, si'
  const now = performance.now() / 1000;
  said = [{ text: 'Ora frena: vele in bando, arrivi per abbrivio', start: now - 2, end: now - 0.2 }];
  got = []; ear.result({ resultIndex: 2, results: [[], [], [{ transcript: 'ora frena vele in bando arrivi per abbrivio' }]] });
  ear.result({ resultIndex: 3, results: [[], [], [], [{ transcript: 'vele in bando' }]] });
  const echo1 = got.join();
  said = [{ text: 'Ora frena: vele in bando, arrivi per abbrivio', start: now - 3, end: now - 1.5 }];
  got = []; ear.result({ resultIndex: 4, results: [[], [], [], [], [{ transcript: 'vele in bando' }]] });
  check(echo1 === '' && got.join() === 'bandoOn', `l'eco dell'istruttore non comanda, l'allievo che ripete dopo sì (${echo1 || 'niente'} / ${got.join()})`);
  // Safari: rifiutato da solo (senza un tocco) si aspetta un tocco; rifiutato dopo un tocco e' il permesso negato
  const sr = new Ear(() => {}, () => {}, () => {});
  let last = null;
  Object.assign(sr, { supported: true, wanted: true, SR: class { constructor() { last = this; } start() {} abort() {} } });
  sr.start(); last.onerror({ error: 'not-allowed' }); sr.rec = null;
  const waits = sr.blocked && sr.wanted && !sr.denied;
  sr.start(); const quiet = sr.rec === null;
  sr.start(true); last.onerror({ error: 'not-allowed' });
  check(waits && quiet && sr.denied && !sr.wanted, 'microfono rifiutato senza tocco: aspetta un tocco; rifiutato dopo un tocco: permesso negato');
  const sm = new Simulation(lake);
  sm.settings.gusts = false; sm.reset(); sm.wind.shifts = false; sm.autoTrim = true;
  Object.assign(sm.boat, { pos: { ...lake.center }, heading: norm360(sm.wind.baseDir - 42), u: 2.5, mainSide: -1, jibSide: -1 });
  sm.lines.length = 0;
  sm.announce('tack', true); sm.helmGo('tack');
  const early = sm.message;
  for (let i = 0; i < 90; i++) sm.update(1 / 60, { tillerTarget: clamp(norm180(twaOf(sm.boat) - 42) * 1.2 - sm.boat.r * 0.8, -25, 25) });
  sm.helmGo('tack');
  const lines = sm.lines.map((l) => `${l.who}: ${l.text}`);
  crewed(sm.call?.ready && sm.call.go && early.includes('ASPETTA') && sm.message.includes('VIRO') && lines.join() === 'prodiere: Pronti!',
    `chiamata a voce: il timoniere tace, «viro!» prima del «pronti!» aspetta (${lines.join(' · ')})`);
  // scotte a voce: dalle vele automatiche si passa alle manuali e la scotta va dove detto, alla velocita' delle mani
  const m0 = sm.boat.mainSheet; sm.trimBy('main', 0.3);
  const goal = m0 + 0.3, msg = sm.message;
  for (let i = 0; i < 60; i++) sm.update(1 / 60, {});
  const half = sm.boat.mainSheet;
  for (let i = 0; i < 120; i++) sm.update(1 / 60, {});
  check(!sm.autoTrim && msg.includes(WIND ? 'VELA MANUALE' : 'VELE MANUALI') && half > m0 + 0.15 && half < goal && Math.abs(sm.boat.mainSheet - goal) < 0.01,
    `«molla la randa»: vele manuali, scotta da ${f1(m0 * 100)} a ${f1(goal * 100)}% in ${f1(0.3 / 0.22)} s`);
}

// lezioni guidate: un pilota che fa quello che dice ogni tappa le finisce con tre stelle; senza chiamare la virata
// l'errore conta e le stelle scendono
{
  const TARGET = { TRAVERSO: 90, 'BOLINA STRETTA': 45, 'BOLINA LARGA': 65, LASCO: 120, 'GRAN LASCO': 150, POPPA: 168, 'NUOVE MURE': null };
  const lesson = (id, opts = {}) => {
    const def = LESSONS.find((l) => l.id === id), sm = new Simulation(lake);
    Object.assign(sm.settings, { windIndex: lessonWindIndex(def), gusts: false, aids: true, voices: opts.voices ?? 0 });
    sm.reset(); sm.wind.shifts = false; sm.autoTrim = true; sm.forceCalls = true;
    placeForLesson(sm, def);
    const run = new LessonRun(sm, def);
    let side = Math.sign(twaOf(sm.boat)), t = 0, flipped = -1;
    while (!run.done && t < 400) {
      const st = run.step.title, b = sm.boat;
      let want = TARGET[st];
      if (st === 'PRONTI A VIRARE?' || st === 'PRONTI AD ABBATTERE?' || st === 'RANDA AL CENTRO') { if (!opts.noCall && !sm.call) sm.announce(st.includes('VIRARE') ? 'tack' : 'gybe'); want = Math.abs(twaOf(b)); }
      if (opts.noCall && st === 'PRONTI A VIRARE?') { side = -side; want = 45; }
      // in abbattuta si poggia appena oltre la poppa, poi si riprende il gran lasco: girando forte la barca ripasserebbe il vento
      if (st === 'VIRA' || st === 'ABBATTI') { if (flipped !== run.i) { flipped = run.i; side = -side; } want = st === 'VIRA' ? 45 : 168; }
      if (st === 'NUOVE MURE') want = run.def.id === 'virata' ? 45 : 150;
      sm.update(1 / 30, { tillerTarget: clamp(norm180(twaOf(b) - side * want) * 1.2 - b.r * 0.8, -25, 25) });
      run.update(sm);
      t += 1 / 30;
    }
    return { run, sm, t };
  };
  for (const id of ['andature', 'virata', 'strambata']) {
    const { run, sm, t } = lesson(id);
    check(run.done && run.stars === 3, `lezione «${run.def.title}»: ${run.steps.length} tappe in ${f0(t)} s, ${run.stars ?? 0} stelle${run.done ? '' : ` (ferma a ${run.step.title})`}${run.errors(sm).map(([l, n]) => `, ${n} ${l}`).join('')}`);
  }
  const lazy = lesson('virata', { noCall: true });
  crewed(!lazy.run.done || lazy.run.stars < 3, `virare senza chiamare non vale tre stelle (${lazy.run.done ? lazy.run.stars + ' stelle' : 'ferma a ' + lazy.run.step.title})`);

  // le altre lezioni, ognuna col suo pilota. helm: porta la barca a want gradi dal vento (col segno delle mure); per
  // cambiare mure chiama la manovra e aspetta il «pronti!». toward: verso un punto, di bolina a 44° sulle mure che si
  // hanno finche' il punto non si prende sulle altre
  const helm = (sm, want) => {
    const b = sm.boat, cur = twaOf(b);
    if (Math.sign(want) !== Math.sign(cur) && Math.abs(speedKn(b)) > 1.2) {
      const kind = Math.abs(cur) + Math.abs(want) < 180 ? 'tack' : 'gybe';
      if (sm.call?.kind !== kind) sm.announce(kind);
      if (!sm.call?.ready && !(MOTH && (WIND || kind === 'tack'))) want = cur;       // da soli la virata non si chiama
    }
    return { tillerTarget: clamp(norm180(cur - want) * 1.2 - b.r * 0.8, -25, 25) };
  };
  const toward = (sm, p) => {
    const b = sm.boat, cur = twaOf(b) || 1;
    let want = norm180(b.twd - bearing(sub(p, b.pos)));
    if (Math.abs(want) < 44) want = 44 * Math.sign(cur);
    if (Math.abs(want) > 165) want = 165 * Math.sign(cur);
    return helm(sm, want);
  };
  const pilots = {
    prua: (sm, run, m) => {
      const st = run.step.title, b = sm.boat, side = Math.sign(twaOf(b)) || 1;
      if (st === 'BOLINA STRETTA') return helm(sm, 45 * side);
      if (st === 'PRUA AL VENTO') return { tillerTarget: clamp(norm180(twaOf(b) - 8 * side) * 1.5 - b.r * 0.8, -25, 25) };
      if (st === 'RIPARTI COL TIMONE') return { tillerTarget: 30 };
      if (st === 'INDIETRO') { if (!b.backMain) sm.toggleBackMain(0); return { tillerTarget: 0 }; }
      if (b.backMain && Math.abs(twaOf(b)) > 60) sm.toggleBackMain(0);      // MOLLA IL BOMA quando la prua e' caduta
      return { tillerTarget: b.backMain ? 0 : clamp(norm180(twaOf(b) - 60 * side) * 1.2, -25, 25) };
    },
    manuali: (sm, run) => {
      const st = run.step.title, b = sm.boat, side = Math.sign(twaOf(b)) || 1, id = idealSheets(b);
      if (st === 'VELE MANUALI') sm.autoTrim = false;
      if (st === 'VELE AUTOMATICHE') sm.autoTrim = true;
      const trim = (sheet, ideal) => Math.abs(sheet - ideal) < 0.02 ? 0 : sheet > ideal ? 1 : -1;
      return { ...helm(sm, ({ 'BOLINA STRETTA': 45, LASCO: 120 }[st] ?? 90) * side),
        main: sm.autoTrim ? 0 : trim(b.mainSheet, id.main), jib: sm.autoTrim || st === 'RANDA' ? 0 : trim(b.jibSheet, id.jib) };
    },
    uomo: (sm, run, m) => {
      const st = run.step.title, b = sm.boat;
      m.side ??= Math.sign(twaOf(b));
      if (st === 'TRAVERSO' || st === 'UOMO A MARE') return helm(sm, 90 * m.side);
      if (st === 'VIRA') { if (m.flip !== run.i) { m.flip = run.i; m.side = -m.side; } return helm(sm, 45 * m.side); }
      if (st === 'SOTTO AL SALVAGENTE') return helm(sm, 150 * m.side);
      if (!sm.mob) return {};
      const d = len(sub(sm.mob.pos, b.pos)), aim = add(sm.mob.pos, mul(dirVec(b.twd), d > 15 ? 2 : 1));
      if (!b.bando && (m.again ? speedKn(b) > 2.2 || d < 3 : d < mobPlan(sm.windKn).stop)) sm.toggleBando();
      else if (WIND && b.bando && speedKn(b) < 0.8 && d > 3) { sm.toggleBando(); m.again = true; }      // ferma prima: richiude un attimo la vela, come dice l'istruttore
      return helm(sm, d < last(speedKn(b)) && speedKn(b) > 2 ? 30 * Math.sign(twaOf(b)) : norm180(b.twd - bearing(sub(aim, b.pos))));
    },
    // come il pilota del gavitello: bolina stretta fino alla linea del vento del gavitello, virando (chiamato) se la
    // incrocia troppo sotto; orza quando lo dice l'istruttore e libera le scotte quando lo dice
    gavitello: (sm, run, m) => {
      const b = sm.boat, g = sm.gavPos, plan = gavPlan(sm.windKn), U = dirVec(b.twd), P = dirVec(b.twd + 90), rel = sub(g, b.pos);
      const above = rel.x * U.x + rel.y * U.y, lat = rel.x * P.x + rel.y * P.y;
      m.twa0 ??= twaOf(b) > 0 ? closeTo(sm.windKn) : -closeTo(sm.windKn); m.tTack ??= -100; m.phase ??= 'bolina';
      const coming = m.twa0 > 0 ? lat < 0 : lat > 0, tip = sm.gav ? Coach.gavTip(b, sm.gav)[0] : '';
      if (m.phase === 'bolina' && sm.time - m.tTack > (S49 ? 4 : 8) && !m.tacking) {
        if (tip.startsWith('Ora orza') && (coming || (L4000 && Math.abs(lat) < 2)) && Math.abs(lat) < 3.5) m.phase = 'orza';
        else if (!coming && Math.abs(lat) > Math.max(6, (above - plan.luff) / (MOTH ? 1.6 : 1.9))) m.tacking = true;
      }
      if (m.tacking) {
        const c = helm(sm, -m.twa0);
        if (Math.sign(twaOf(b)) === -Math.sign(m.twa0) && Math.abs(twaOf(b)) > 35) { m.twa0 = -m.twa0; m.tacking = false; m.tTack = sm.time; }
        return c;
      }
      if (m.phase !== 'orza') return helm(sm, m.twa0);
      if (tip.includes('lascia andare le scotte') && !b.bando) sm.toggleBando();
      return { tillerTarget: clamp(norm180(b.twd + clamp(norm180(bearing(rel) - b.twd), -15, 15) - b.heading) * 1.2 - b.r * 0.8, -25, 25) };
    },
    // il pontile: verso il punto dove si orza, orza e libera le scotte quando lo dice l'istruttore; poi molla le cime e
    // fa cadere la prua verso il largo, col timone al contrario finche' la barca va indietro
    pontile: (sm, run, m) => {
      const b = sm.boat, P = sm.pier;
      if (!P) return {};
      const p = P.plan, leave = p.leave, to = (hd) => ({ tillerTarget: clamp(norm180(hd - b.heading) * 1.2 - b.r * 0.8, -25, 25) });
      if (P.phase === 'moored') { m.moored ??= sm.time; if (sm.time - m.moored > 3) sm.docking(); return {}; }
      if (P.phase === 'out') {
        if (P.push > 0) return { tillerTarget: 0 };
        if (Math.abs(twaOf(b)) < 40 || twaOf(b) * leave < 0) return { tillerTarget: (b.u < 0 ? 30 : -30) * leave };
        return to(b.twd - leave * 85);
      }
      const q = pierFix(b, p), tip = Coach.tips(b, sm.lake, null, null, P)[0][0];
      if (tip.startsWith('Ora orza')) m.luff = true;
      if (tip.startsWith('Scendi dai foil') || (!m.luff && tip.includes('riprendi le scotte'))) sm.toggleBando();
      if (!m.luff) {
        const want = norm180(b.twd - bearing(sub(sub(p.aim, mul(dirVec(p.heading), pierLuff(sm.windKn))), b.pos)));
        return to(b.twd - (Math.abs(want) < 44 ? 44 * p.from : want));
      }
      if (tip.includes('lascia andare le scotte') && !b.bando) sm.toggleBando();
      return to(p.side ? p.heading + clamp(q.lat * 7, -25, 25) : b.twd + clamp(norm180(bearing(sub(p.aim, b.pos)) - b.twd), -20, 20));
    },
    // gennaker: lasco mure a dritta, issata, abbattuta chiamata, lasco verso la boa, ammainata quando lo dice la lezione
    gennaker: (sm, run, m) => {
      const st = run.step.title, b = sm.boat, M = sm.marks[sm.nextMark];
      if (st === 'ISSA IL GENNAKER' && !b.spi) sm.toggleSpi();
      if (st === 'PRONTI AD ABBATTERE?' && !sm.call) sm.announce('gybe');
      if (st === 'ABBATTI') m.side = -1;
      if (st === 'AMMAINA' && b.spi && !m.late) sm.toggleSpi();
      if (st === 'BOLINA STRETTA') { if (b.spi) sm.toggleSpi(); return helm(sm, -45); }
      if (m.side !== -1) return helm(sm, 125);
      if (st === 'ABBATTI' || st === 'NUOVE MURE') return helm(sm, -128);
      return toward(sm, add(M, mul(dirVec(bearing(sub(M, b.pos)) + 90), 10)));
    },
    // scuffia: deriva a meta', abbattuta chiamata, si aspetta la scuffia dell'istruttore, si raddrizza e si riparte
    scuffia: (sm, run, m) => {
      const st = run.step.title, b = sm.boat, sg = Math.sign(twaOf(b)) || 1;
      if (st === 'DERIVA A METÀ' && !b.cbSet) sm.centreboard(1);
      if (st === 'PRONTI AD ABBATTERE?' && !sm.call) sm.announce('gybe');
      if (st === 'RADDRIZZA' && b.cap === 1) sm.right();
      if (st === 'RIPARTI' && b.bando) sm.toggleBando();
      if (st === 'ABBATTI PIANO') return helm(sm, -140);
      if (st === 'BOLINA') return helm(sm, 45 * sg);
      return helm(sm, (st === 'TRAVERSO' || st === 'RIPARTI' ? 90 : 135) * sg);
    },
    // le boe: punta 10 m a destra della prossima boa, cosi' la lascia a sinistra e le gira intorno
    boe: (sm, run) => {
      const b = sm.boat, M = sm.marks[sm.nextMark];
      if (run.step.title === 'BOLINA STRETTA') return helm(sm, 45 * Math.sign(twaOf(b)));
      return toward(sm, add(M, mul(dirVec(bearing(sub(M, b.pos)) + 90), 10)));
    },
  };
  const lesson2 = (id, windFrom = 0, meddle = null, lk = lake, kn = 0) => {
    const def = LESSONS.find((l) => l.id === id), sm = new Simulation(lk);
    Object.assign(sm.settings, { windIndex: kn ? WINDS.findIndex((x) => x[1] === kn) : lessonWindIndex(def), gusts: false, aids: true, voices: 0, windFrom });
    sm.reset(); sm.wind.shifts = false; sm.autoTrim = true; sm.forceCalls = true;
    if (kn >= 15) sm.boat.reef = 1;
    placeForLesson(sm, def);
    const run = new LessonRun(sm, def), memo = {};
    let t = 0;
    while (!run.done && t < 600) {
      meddle?.(sm, run, t);
      sm.update(1 / 30, pilots[id](sm, run, memo));
      run.update(sm);
      t += 1 / 30;
    }
    return { run, sm, t };
  };
  for (const id of ['prua', 'manuali', 'uomo', 'gavitello', 'boe'].filter((x) => !WIND || x !== 'gavitello')) {
    // il gavitello e il giro delle boe partono da posti propri: col vento da sud (Ora) e da nord (Sover)
    for (const windFrom of id === 'gavitello' || id === 'boe' ? [0, 1] : [0]) {
      const { run, sm, t } = lesson2(id, windFrom);
      check(run.done && run.stars === 3 && t < run.def.par * (OTHER ? 0.85 : 0.7),
        `lezione «${run.def.title}»${windFrom ? ' col Sover' : ''}: ${run.steps.length} tappe in ${f0(t)} s (tre stelle sotto ${run.def.par} s), ${run.stars ?? 0} stelle${run.done ? '' : ` (ferma a ${run.step.title})`}${run.errors(sm).map(([l, n]) => `, ${n} ${l}`).join('')}`);
    }
  }
  // il gennaker, sempre col J/70, sui due laghi e coi due venti; chi gira la boa con la vela ancora su perde una stella
  {
    useSpec('j70');
    for (const lk of [lake, lakeD]) for (const windFrom of [0, 1]) {
      const { run, sm, t } = lesson2('gennaker', windFrom, null, lk);
      check(run.done && run.stars === 3 && t < run.def.par * 0.7 && !sm.stats.aground,
        `lezione «${run.def.title}», ${lk === lake ? 'Iseo' : 'Dongo'}, vento ${windFrom ? 'da nord' : 'da sud'}: ${run.steps.length} tappe in ${f0(t)} s, ${run.stars ?? 0} stelle${run.done ? '' : ` (ferma a ${run.step.title})`}${run.errors(sm).map(([l, n]) => `, ${n} ${l}`).join('')}`);
    }
    const lateMemo = pilots.gennaker;
    pilots.gennaker = (sm, run, m) => { m.late = sm.courseStep === 2; return lateMemo(sm, run, m); };
    const { run, sm } = lesson2('gennaker');
    pilots.gennaker = lateMemo;
    check(run.done && run.stars === 2 && sm.stats.kiteAtMark === 1, `boa di poppa girata col gennaker ancora su: ${run.stars} stelle`);
    useSpec(BOAT);                               // col 470 qui si finiva con la Protagonist
  }
  // la scuffia, sempre col 470, sui due laghi e coi due venti: quella fatta dall'istruttore non conta, un'altra si'
  {
    useSpec('d470');
    for (const lk of [lake, lakeD]) for (const windFrom of [0, 1]) {
      const { run, sm, t } = lesson2('scuffia', windFrom, null, lk);
      check(run.done && run.stars === 3 && t < run.def.par * 0.7 && sm.stats.capsizes === 1 && !sm.stats.aground,
        `lezione «${run.def.title}», ${lk === lake ? 'Iseo' : 'Dongo'}, vento ${windFrom ? 'da nord' : 'da sud'}: ${run.steps.length} tappe in ${f0(t)} s, ${run.stars ?? 0} stelle${run.done ? '' : ` (ferma a ${run.step.title})`}${run.errors(sm).map(([l, n]) => `, ${n} ${l}`).join('')}`);
    }
    let again = false;
    const { run, sm } = lesson2('scuffia', 0, (q, r) => { if (r.step.title === 'BOLINA' && !again) { again = true; q.boat.heelRate = 300; } if (again && q.boat.cap === 1) q.right(); if (again && !q.boat.cap && !q.boat.board && q.boat.bando) q.toggleBando(); });
    check(run.done && run.stars === 2 && sm.stats.capsizes === 2, `una seconda scuffia in lezione conta: ${run.stars} stelle`);
    useSpec(BOAT);
  }
  // prua al vento apposta non e' un errore; annullato il salvagente (INVIO) l'istruttore lo ributta e si ricomincia da li'
  const pr = lesson2('prua');
  pr.sm.stats.irons += 2;
  let thrown = 0;
  const mo = lesson2('uomo', 0, (sm, run, t) => { if (run.step.title === 'UOMO A MARE' && t > (MOTH ? 5 : 12) && !thrown) { thrown = t; sm.manOverboard(); } });
  check(mo.run.done && mo.run.stars === 3 && thrown && !pr.run.errors(pr.sm).length,
    `prua al vento apposta non conta come errore; salvagente annullato a ${f0(thrown)} s e ributtato, lezione finita in ${f0(mo.t)} s${mo.run.done ? '' : ` (ferma a ${mo.run.step.title}, ${f0(len(sub(mo.sm.boat.pos, mo.sm.mob?.pos ?? mo.sm.boat.pos)))} m)`}`);

  // Lago di Como, centro Marvelia di Dongo: si parte in acqua verso il largo, le boe e il gavitello sono in acqua
  // libera, il corridoio d'uscita e' libero, i venti sono la Breva e il Tivano; le lezioni che partono da posti propri
  // (gavitello, boe) e l'uomo a mare si fanno con tre stelle con tutti e due i venti
  // la sorpresa di Piona: una volta sola, e ci si arriva senza toccare il fondo
  {
    const sp = new Simulation(lakeD), c = lakeD.shrine, o = dirVec(c.out), at = (d) => add(c, mul(o, d));
    let n = 0;
    const go = (d) => { sp.boat.pos = at(d); sp.update(1 / 60, {}); n += sp.events.filter((e) => e.type === 'shrine').length; };
    go(200); const far = n; go(80); const msg = sp.message; go(70); go(200); go(80);
    go(9);
    const solid = len(sub(sp.boat.pos, c)) > 14 && /SCOGLI|SECCA/.test(sp.message);
    check(far === 0 && n === 1 && /MADONNINA DELLE STRAMBE DI PIONA/.test(msg) && lakeD.depth(at(60)) > 4 && solid && lake.shrine.kind === 'madonnina',
      `Madonnina delle strambe di Piona: si trova sotto i 90 m, una volta sola; gli scogli fermano la barca; con ${f1(lakeD.depth(at(60)))} m di fondo a 60 m`);
    // Toline: la madonnina sulla riva e, al largo, le boe dell'Universita' che non si sfiorano
    const st = new Simulation(lake), m = lake.shrine, B = lake.station, saw = [], say0 = st.say.bind(st);
    st.say = (t, ...o) => { saw.push(t); say0(t, ...o); };        // spostando la barca di colpo "VIRATA" copre gli altri messaggi
    const heard = (t) => saw.splice(0).some((q) => q.includes(t));
    const put = (p, hd, u = 0) => { Object.assign(st.boat, { pos: { ...p }, heading: hd, u, v: 0, r: 0 }); st.update(1 / 60, {}); return st.stats.stationHits; };
    put(add(m, mul(dirVec(m.out), 75)), 200);
    const found = heard('MADONNINA DEL TOLINE') && !st.aground;
    const n0 = put(add(B[0], { x: 0, y: 60 }), 90), warned = heard('PASSA AL LARGO');
    const n1 = put(add(B[0], { x: 0, y: 12 }), 90), n2 = put(add(B[0], { x: 0, y: 6 }), 90), brushed = heard('SFIORATE');
    const n3 = put(add(B[0], { x: 0, y: 300 }), 90);
    put(add(B[0], { x: 0, y: 12 }), 180, 3);
    let gap = 1e9; for (let i = 0; i < 300; i++) { st.boat.heading = 180; st.boat.u = Math.max(2.2, st.boat.u); st.update(1 / 60, {}); gap = Math.min(gap, len(sub(add(st.boat.pos, mul(dirVec(st.boat.heading), 3.75)), B[0]))); if (st.message.includes('URTATO')) break; }
    const sm2 = new Simulation(lake), gapMark = Math.min(...[0, 1].flatMap((k) => { sm2.settings.windFrom = k; sm2.reset(); return sm2.marks.map((q) => len(sub(q, B[0]))); }));
    check(found && n0 === 0 && warned && n1 === 0 && n2 === 1 && brushed && n3 === 1 && st.message.includes('URTATO') && st.stats.stationHits >= 2 && lake.depth(B[0]) > 25 && gapMark > 200 && !lakeD.station,
      `Toline: madonnina trovata a 75 m senza toccare il fondo; boe dell'Universita': avviso a 60 m, a 12 m niente, sfiorate a 6 m, urtate di prua; ${f0(lake.depth(B[0]))} m di fondo, a ${f0(gapMark)} m dalla boa di regata piu' vicina`);
  }
  const dg = new Simulation(lakeD), st0 = lakeD.startPoint(), out = dirVec(lakeD.shoreOut);
  const corridor = lakeD.base.moorings.every((m) => { const r = sub(m, st0), a = r.x * out.x + r.y * out.y; return a < -60 || a > 260 || Math.abs(r.x * out.y - r.y * out.x) >= 24; });
  const names = [0, 1].map((k) => { dg.settings.windFrom = k; dg.reset(); return dg.message.split(' ')[0]; });
  check(lakeD.depth(st0) > 3 && lakeD.depth(add(st0, mul(out, 150))) > 15 && dg.marks.every((m) => lakeD.depth(m) > 15) && lakeD.depth(lakeD.base.gav) > 8 && corridor
    && names.join() === 'BREVA,TIVANO' && lakeD.base.dinghies.length > 10 && PLACES.dongo.boats[0].sails === 'marvelia' && PLACES.iseo.boats[0].sails === 'black',
    `Dongo: partenza con ${f1(lakeD.depth(st0))} m di fondo verso ${f0(lakeD.shoreOut)}°, boe a ${dg.marks.map((m) => f0(lakeD.depth(m))).join('/')} m di fondo, gavitello a ${f0(lakeD.depth(lakeD.base.gav))} m, ${lakeD.base.moorings.length} barche all'ormeggio fuori dal corridoio, venti ${names.join(' e ')}, si parte con la barca di Marvèlia`);
  for (const id of ['gavitello', 'boe', 'uomo'].filter((x) => !WIND || x !== 'gavitello')) for (const windFrom of [0, 1]) {
    const { run, sm, t } = lesson2(id, windFrom, null, lakeD);
    check(run.done && run.stars === 3 && t < run.def.par * (OTHER ? 0.85 : 0.7) && !sm.stats.aground,
      `Dongo, lezione «${run.def.title}» con ${names[windFrom].toLowerCase()}: ${f0(t)} s, ${run.stars ?? 0} stelle${run.done ? '' : ` (ferma a ${run.step.title})`}${run.errors(sm).map(([l, n]) => `, ${n} ${l}`).join('')}`);
  }

  // pontile: attracco e partenza sui due laghi, coi due venti e da 6 a 20 nodi (con una mano da 15 in su); lo scafo non
  // entra mai nel pontile
  for (const [lk, name] of WIND ? [] : [[lake, 'Castro'], [lakeD, 'Dongo']]) for (const windFrom of [0, 1]) {
    let inside = 0, how = '';
    const res = [6, 10, 15, 20].map((kn) => lesson2('pontile', windFrom, (sm) => {
      inside = Math.max(inside, hullTouch(sm.boat, lk.base.docks)?.pen ?? 0);
      if (sm.pier) how = sm.pier.plan.side ? 'di fianco' : 'di prua';
    }, lk, kn));
    check(res.every((x) => x.run.done && x.run.stars === 3) && inside < 0.12 && how === (lk === lake ? 'di prua' : 'di fianco'),
      `${name}, pontile con ${lk.winds[windFrom][0]}: ${how}, attracco e partenza con 6/10/15/20 nodi in ${res.map((x) => f0(x.t)).join('/')} s, stelle ${res.map((x) => (x.run.stars ?? x.run.step.title) + x.run.errors(x.sm).map(([l, n]) => ` (${n} ${l})`).join('')).join('/')}, scafo mai oltre ${f0(inside * 100)} cm nei parabordi`);
  }
  if (!WIND) {
    const make = () => { const sm = new Simulation(lakeD); sm.settings.gusts = false; sm.reset(); sm.wind.shifts = false; sm.docking(); return sm; };
    const put = (sm, u, turn = 0) => { const p = sm.pier.plan; Object.assign(sm.boat, { pos: add(p.spot, mul(p.n, 0.6)), heading: norm360(p.heading + turn), u, v: 0, r: 0 }); sm.update(1 / 60, {}); };
    const fast = make(); put(fast, 1.6);
    const wrong = make(); put(wrong, 0.3, 180);
    const ok = make(); put(ok, 0.3);
    const held = ok.pier.phase === 'moored' && ok.boat.bando;
    ok.mooring(); ok.manOverboard(); ok.announce('tack');
    const locked = ok.pier?.phase === 'moored' && !ok.gav && !ok.mob && !ok.call;
    for (let i = 0; i < 600; i++) ok.update(1 / 30, {});
    const still = len(sub(ok.boat.pos, ok.pier.plan.spot)) < 0.05 && !ok.stats.irons;
    const off = make(); off.docking();
    check(fast.pier.phase === 'in' && fast.message.includes('TROPPO VELOCE') && wrong.pier.phase === 'in' && held && locked && still && !off.pier
      && heardCommands('attracco al pontile').join() === 'pier' && heardCommands('molla le cime').join() === 'pierOff' && heardCommands('molla gli ormeggi').join() === 'pierOff',
      'pontile: a 3 nodi e col vento in poppa la cima non si passa; ormeggiati la barca sta ferma e gli altri esercizi aspettano; si annulla; i comandi a voce');
  }
}

if (WIND) {
  const sm = new Simulation(lake);
  sm.mooring(); sm.docking(); sm.announce('gybe'); sm.toggleBackMain(1); sm.reef(1); sm.centreboard(1); sm.toggleSpi(); sm.toggleBando(); sm.toggleBando(); sm.trimBy('main', -0.1);
  check(!sm.gav && !sm.pier && !sm.call && !sm.boat.backMain && LESSONS.filter(offered).length === LESSONS.length - 2, 'windsurf: niente gavitello, pontile, chiamate e vela scontrata');
  for (const l of LESSONS.filter((x) => offered(x) && !x.boat)) { spoken.add(kiteText(l.goal)); for (const st of l.steps(sm)) { spoken.add(kiteText(st.text)); spoken.add(kiteText(st.title)); } }
  const wrong = [...spoken].filter((x) => /timone|\bbarra\b|\branda|scott[ae]|\bbando|\bboma\b|scafo|sartie|fiocco|equipaggio|chi è a prua|mezzo marinaio|\bvele\b|\bbarca\b(?! in porto| all'ormeggio)|cazza|lasca\b|scontra|undefined/i.test(x));
  check(!wrong.length && spoken.size > 60, `windsurf: ${spoken.size} testi senza barra, scotte e randa` + wrong.map((x) => '\n      ' + x).join(''));
  if (process.env.TESTI) console.log([...spoken].sort().join('\n'));
}
console.log(failures === 0 ? 'TUTTO OK' : `${failures} ERRORI`);
process.exit(failures === 0 ? 0 : 1);
