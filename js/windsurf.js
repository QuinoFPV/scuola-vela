// Il windsurf foil iQFOiL: tavola, foil, attrezzatura che si inclina tutta intera e figura in piedi al boma. boat.js lo chiama
// al posto dei pezzi delle barche quando la scheda ha WIND. Misure della classe: tavola 2,20 x 0,95 m spessa 16 cm, albero
// 4,90 m, vela 8 m2, montante 95 cm, fusoliera 115 cm; forme e colori guardando le foto, senza marchi.
import * as THREE from './vendor/three.module.min.js';
import { rad, clamp, flight } from './physics.js';
import { D, LOA, halfBeam, sheer, keelLine, deckY, tAt, rod, mesh, std, geometry, foilBlade, foilWing, Sailor } from './boat.js';
import { mainChord, IQ_MAIN_W, iqDeck } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), DOWN = V(0, -1, 0), AHEAD = V(0, 0, -1);
const even = (w) => w.map((v, i) => [i / (w.length - 1), v]);
const WB = even([0.08, 0.275, 0.375, 0.425, 0.447, 0.467, 0.475, 0.475, 0.468, 0.452, 0.428]);
const KB = [[0, 0.075], [0.08, 0.025], [0.2, -0.025], [0.4, -0.06], [0.7, -0.07], [1, -0.07]], SB = [[0, 0.115], [0.15, 0.098], [0.4, 0.09], [1, 0.075]];

/** Scheda delle misure, come quelle delle barche in boat.js. */
export const IQFOIL = {
  LOA: 2.2, BEAM: 0.95, MAST_Z: -0.14, BOOM_Y: 1.5, FOOT_Y: 0.24, HEAD_Y: 4.95, MAST_TOP: 5.0, BOOM_L: 2, MAIN_W: IQ_MAIN_W, MAST_R: 0.022,
  BEND: (y) => 0.012 * Math.max(0, y - 0.2) ** 2, FOOT_RISE: 0.26,
  STAY0: V(0, 0.1, -1), STAY1: V(0, 4, -0.1), TACK: V(0, 0.1, -1), JIB_FOOT: 0.4, JIB_HEAD: 0.5,
  WIND: true, SOLO: true, DINGHY: true, BOARD_Z: 0.8, RUDDER_Z: 0.8, STRUT: 0.95,
  COCKPIT_Z: 1.1, FLOOR_Y: 0.05, SIDE_DECK: 0.05, CAMBER: 0.012,
  TILLER_L: 0.4, TILLER_Y: 0.1, MS_BOOM: 1, MS_Z: 0.2, MS_Y: 0.1, WINCH_Z: 0.1, WINCH_IN: 0.05, CAR_Z: 0, CAR_IN: 0.05, CAR_UP: 0.05,
  HELM_Z: 0.62, TRIM_Z: 0.4, BOW_Z: -0.6, BOW_X: 0, THWART_Y: 0.1,
  WAVE: [0.9, 0.4], HELM_EYE: [0.85, 1.72, 0.95],
  halfBeam: (t) => Math.max(0.01, mainChord(t, WB)), sheer: (t) => mainChord(t, SB), keelLine: (t) => mainChord(t, KB),
  // bordi tondi, fondo piatto
  SECTION: [[0.94, 0], [0.985, 0.14], [1, 0.32], [0.985, 0.52], [0.94, 0.72], [0.86, 0.88], [0.74, 0.97], [0.55, 1], [0, 1]],
};

/** Specchio di poppa chiuso, foil e perno (fermo) del timone, che qui non c'e'. */
export function buildFoil(b) {
  const w = halfBeam(1), top = sheer(1), bot = keelLine(1), sh = new THREE.Shape(), P = D.SECTION.map(([x, y]) => [w * x, top - (top - bot) * y]);
  sh.moveTo(-P[0][0], P[0][1]); for (const [x, y] of P.slice(1)) sh.lineTo(-x, y); for (const [x, y] of P.slice().reverse()) sh.lineTo(x, y);
  const cap = mesh(new THREE.ShapeGeometry(sh), std(0x1689c4, 0.3)); cap.position.z = LOA / 2; b.tilt.add(cap);
  b.rudderPivot = new THREE.Group(); b.tilt.add(b.rudderPivot);
  const carbon = std(0x17191c, 0.28, 0.15), y = bot - D.STRUT;
  b.board = new THREE.Group(); b.board.position.z = D.BOARD_Z; b.tilt.add(b.board);
  const strut = foilBlade(bot + 0.03, y, 0.125, 0.1); strut.material.color.set(0x1b1d21); b.board.add(strut);
  // fascia colorata in alto sul montante, come nelle foto
  const band = foilBlade(bot - 0.03, bot - 0.2, 0.13, 0.02); band.material.color.set(0xe8501e); b.board.add(band);
  // fusoliera: ala grande 70 cm davanti al montante, quella piccola 40 dietro
  const pod = mesh(new THREE.CapsuleGeometry(0.019, 1.1, 6, 12), carbon); pod.rotation.x = Math.PI / 2; pod.position.set(0, y, -0.15); b.board.add(pod);
  const front = foilWing(0.92, 0.125, 0.085, false); front.position.set(0, y + 0.012, -0.66); b.board.add(front);
  const tail = foilWing(0.46, 0.07, -0.05, false); tail.position.set(0, y + 0.01, 0.38); b.board.add(tail);
}

/** Coperta: antisdrucciolo, scritta, piede d'albero nella sua rotaia e quattro cinghie per i piedi a poppa, sui bordi. */
export function buildTop(b) {
  const K = 40, M = 12, pos = [], uv = [], idx = [];
  for (let k = 0; k <= K; k++) for (let m = 0; m <= M; m++) {
    const t = k / K, x = (m / M * 2 - 1) * halfBeam(t) * 0.945;
    pos.push(x, deckY(t, x) + 0.0015, -LOA / 2 + LOA * t); uv.push(0.5 + x / 0.95, 1 - t);
    if (k && m) { const v = k * (M + 1) + m, r = v - M - 1; idx.push(r - 1, v - 1, r, r, v - 1, v); }
  }
  b.tilt.add(mesh(geometry(pos, idx, uv), new THREE.MeshStandardMaterial({ map: iqDeck(), roughness: 0.75 })));
  const black = std(0x15161a, 0.6), strap = std(0x24272d, 0.8), lace = std(0xe8501e, 0.7);
  const track = mesh(new THREE.BoxGeometry(0.035, 0.008, 0.34), black); track.position.set(0, deckY(tAt(D.MAST_Z), 0) + 0.005, D.MAST_Z); b.tilt.add(track);
  for (const sd of [-1, 1]) for (const z of [0.44, 0.86]) {
    // cinghia ad arco, messa per traverso rispetto al piede che punta fuori
    const c = V(sd * 0.335, deckY(tAt(z), 0.335) - 0.005, z), arc = new THREE.CatmullRomCurve3([-0.085, -0.075, -0.04, 0, 0.04, 0.075, 0.085].map((q, i) => V(0, [0, 0.045, 0.078, 0.086, 0.078, 0.045, 0][i], q)));
    const g = mesh(new THREE.TubeGeometry(arc, 24, 0.024, 8).scale(1.5, 1, 1), strap); g.position.copy(c); g.rotation.y = sd * 0.5; b.tilt.add(g);
    const l = mesh(new THREE.TubeGeometry(arc, 24, 0.006, 6).scale(1, 1.3, 1), lace); l.position.copy(c); l.rotation.y = sd * 0.5; b.tilt.add(l);
  }
}

/** Albero, boma a due archi, cime: tutto in un gruppo che ruota intorno al piede d'albero (snodo). */
export function buildRig(b, sleeve) {
  const foot = V(0, deckY(tAt(D.MAST_Z), 0) + 0.03, D.MAST_Z), black = std(0x15171b, 0.35, 0.1), grip = std(0x22252b, 0.85);
  b.rig = new THREE.Group(); b.rig.position.copy(foot); b.tilt.add(b.rig);
  // dentro, le coordinate restano quelle della tavola: cosi' vela e tasca si calcolano come sulle barche
  b.rigIn = new THREE.Group(); b.rigIn.position.copy(foot).negate(); b.rig.add(b.rigIn);
  const pts = Array.from({ length: 12 }, (_, k) => { const y = foot.y + (D.MAST_TOP - foot.y) * k / 11; return V(0, y, D.MAST_Z + D.BEND(y)); });
  b.rigIn.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, D.MAST_R, 12), black));
  const joint = mesh(new THREE.SphereGeometry(0.035, 14, 10), std(0x2b2e34, 0.6)); joint.position.copy(foot); b.rigIn.add(joint);
  // imbottitura al piede dell'albero
  const pad = mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 14), grip); pad.position.set(0, foot.y + 0.14, D.MAST_Z); b.rigIn.add(pad);
  b.sleeve = sleeve; b.sleeve.material.color.set(0xd63a1c); b.rigIn.add(sleeve);
  b.boomPivot = new THREE.Group(); b.boomPivot.position.set(0, D.BOOM_Y, D.MAST_Z + D.BEND(D.BOOM_Y)); b.rigIn.add(b.boomPivot);
  const half = [[0, -0.1], [0.06, -0.085], [0.13, 0.02], [0.2, 0.28], [0.235, 0.62], [0.215, 1.05], [0.13, 1.55], [0.045, 1.95], [0, 2.02]];
  const loop = new THREE.CatmullRomCurve3([...half.map(([x, z]) => V(x, 0, z)), ...half.slice(1, -1).reverse().map(([x, z]) => V(-x, 0, z))], true);
  b.boomPivot.add(mesh(new THREE.TubeGeometry(loop, 120, 0.0155, 10, true), grip));
  const head = mesh(new THREE.BoxGeometry(0.1, 0.075, 0.12), black); head.position.set(0, 0, -0.05); b.boomPivot.add(head);
  // cime del trapezio: un anello per lato, dove si aggancia chi e' a bordo
  for (const sd of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(sd * 0.232, 0, 0.62), V(sd * 0.25, -0.16, 0.66), V(sd * 0.255, -0.24, 0.75), V(sd * 0.25, -0.16, 0.84), V(sd * 0.228, 0, 0.88)]);
    b.boomPivot.add(mesh(new THREE.TubeGeometry(c, 20, 0.006, 6), std(0xc7ccd1, 0.5)));
  }
  b.boomMats = [];
  b.windex = new THREE.Group(); b.rigIn.add(b.windex);
}

/** In muta, casco e giubbotto da impatto, con la cintura del trapezio e il gancio. */
export function buildRider(b) {
  const p = new Sailor(0x1d5fb8, 0x17191d, 0xd8261f, true); b.crew = [p]; b.out = 0;
  const belt = mesh(new THREE.CylinderGeometry(0.16, 0.168, 0.16, 20).scale(1, 1, 0.8), std(0x24272d, 0.8)); belt.position.y = 0.13;
  const hook = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.02), std(0xd1d1d1, 0.2, 1)); hook.position.set(0, 0.15, -0.138);
  p.torso.add(belt, hook); p.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); b.tilt.add(p.root);
  b.rope = mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 8), std(0xd9dde0, 0.7)); b.rope.visible = false; b.wasWet = 0; b.tilt.add(b.rope);
}

/** Scotte, prolunga, bozzelli e segnavento non ci sono: gli altri pezzi del gioco li cercano, quindi restano ma non si vedono. */
export function stow(b) {
  const box = new THREE.Group(); box.visible = false; b.tilt.add(box);
  box.add(...b.mainSheetLines, ...b.mainTail, b.jibSheetLine, b.jibLead, ...b.jibTail, b.extension, b.extGrip, b.extJoint, b.msBlock, b.reefBundle);
  b.rigIn.add(b.main.mesh);
  b.turn = null; b.sailSide = undefined;
}

const ease = (k) => k * k * (3 - 2 * k);

/** Angolo della vela da disegnare e inclinazione dell'attrezzatura. In abbattuta la vela non passa sopra la poppa come un boma:
 *  si apre, gira davanti alla prua e torna dall'altra parte. */
export function poseRig(b, s, dt) {
  if (b.sailSide === undefined || Math.abs(s.time - (b.lastT ?? s.time)) > 2) { b.sailSide = s.mainSide; b.turn = null; b.crewVis = -s.mainSide || 1; b.rake = undefined; }
  b.lastT = s.time;
  if (s.mainSide !== b.sailSide) {
    b.turn = { gybe: Math.abs(((s.twd - s.heading) % 360 + 540) % 360 - 180) > 90, t: 0, from: b.sailAngle ?? s.mainAngle, side: b.sailSide };
    b.sailSide = s.mainSide;
  }
  if (s.cap) {
    // in acqua: la vela si sdraia da una parte; poi si alza, col vento che la solleva o tirata con la cima
    b.turn = null; b.sailSide = s.mainSide;
    const k = lift(s), cant = s.wstart ? 91 - 76 * k : 91 * (1 - k), g = Math.min(1, dt * (s.cap === 1 ? 1.5 + 4 * Math.min(1, s.capT) : 6)), d = s.mainAngle - b.sailAngle;
    b.sailAngle += Math.atan2(Math.sin(rad(d)), Math.cos(rad(d))) * 57.2958 * g;
    b.rake ??= { rake: 0, cant: 0 }; b.rake.rake += (6 * k - b.rake.rake) * g; b.rake.cant += (s.capSide * cant - b.rake.cant) * g;
    setRig(b, b.sailAngle); return;
  }
  let angle = s.mainAngle;
  const T = b.turn;
  if (T) {
    T.t += dt; const k = clamp(T.t / (T.gybe ? 1.3 : 1.5), 0, 1);
    if (T.gybe) angle = T.from + T.side * ease(k) * (360 - Math.abs(T.from) - Math.abs(s.mainAngle));
    if (k >= 1) b.turn = null;
  }
  b.sailAngle = angle;
  // orzare = vela indietro, poggiare = vela avanti; sopravento tanto piu' quanto piu' ci si appende
  const wind = s.awa >= 0 ? 1 : -1, q = clamp(s.crew * wind, 0, 1), busy = T ? 1 - Math.sin(Math.PI * clamp(T.t / 1.4, 0, 1)) : 1;
  const run = clamp((Math.abs(s.mainAngle) - 40) / 40, 0, 1), up = flight(s);
  const want = { rake: 7 + 4 * up + clamp(s.rudder * wind, -25, 25) * 0.55 * (1 - 0.6 * run), cant: wind * (2 + 15 * q * (1 - 0.7 * run)) * busy };
  b.rake ??= want; const g = Math.min(1, dt * 5);
  for (const n in want) b.rake[n] += ((Number.isFinite(want[n]) ? want[n] : 0) - b.rake[n]) * g;
  setRig(b, angle);
}

function setRig(b, angle) {
  b.rig.rotation.set(rad(b.rake.rake), 0, -rad(b.rake.cant));
  b.rig.updateMatrix(); b.rigIn.updateMatrix(); b.boomPivot.rotation.y = rad(angle); b.boomPivot.updateMatrix();
}
/** Quanto e' gia' su la vela mentre si riparte dall'acqua: 0 sdraiata, 1 dritta. */
const lift = (s) => s.cap === 2 ? ease(clamp((s.swim - 0.42) / 0.55, 0, 1)) : 0;

/** In acqua e ripartenza. Col vento: accanto all'albero, poi sotto la vela che si alza, poi tirati su sulla tavola. Con poco
 *  vento: si sale in piedi ai lati dell'albero e si tira su la vela con la cima. */
function poseWater(b, s, dt) {
  const p = b.crew[0], sd = s.capSide, u = s.cap === 2 ? s.swim : 0, bob = Math.sin(s.time * 2.2) * 0.03, low = -0.47 + bob;
  const part = (a, z) => ease(clamp((u - a) / (z - a), 0, 1)), deck = (x, z) => deckY(tAt(z), x) + 0.045;
  let pos, dir, lean = 0.12, bend = -0.15, feet = null, grips = null, rope = false;
  if (s.wstart) {
    const near = part(0, 0.3), under = part(0.52, 0.68), rise = part(0.7, 0.98);
    pos = V(sd * 0.85, low, -0.62).lerp(V(sd * 1.42, low, -0.5), near).lerp(V(sd * 1.0, low + 0.05, 0.42), under);
    dir = V(-sd, 0, 0).lerp(V(-sd * 0.3, 0, 1), near * (1 - under));
    lean = 0.12 + 0.25 * under;
    const f = [V(sd * 0.3, 0, 0.42), V(sd * 0.3, 0, 0.84)]; for (const q of f) q.y = deck(q.x, q.z);
    pos.lerp(V(sd * (0.3 + Math.sin(lean) * 0.86), deck(0.3, 0.6) + Math.cos(lean) * 0.85, 0.63), rise);
    if (rise > 0.08) feet = sd > 0 ? [f[1], f[0]] : f;
    const rail = [V(sd * 0.42, 0.13, -0.5), V(sd * 0.42, 0.13, -0.75)], m = [boomPoint(b, -0.04, 1), boomPoint(b, -0.04, -1)], h = [boomPoint(b, 0.4, sd), boomPoint(b, 0.9, sd)];
    grips = under > 0.5 ? h : near > 0.5 ? m : rail;
  } else {
    const climb = part(0.02, 0.24), stand = part(0.24, 0.42), pull = part(0.42, 0.9), W = -sd;
    dir = V(sd, 0, 0);
    lean = 0.1 + 0.5 * pull * (1 - part(0.8, 1)); bend = -0.15 - 0.75 * climb * (1 - stand) - 0.25 * stand * (1 - pull);
    const f = [V(W * 0.12, 0, -0.42), V(W * 0.12, 0, 0.16)]; for (const q of f) q.y = deck(q.x, q.z);
    const H = 0.42 + 0.42 * stand;
    pos = V(W * 0.86, low, -0.12).lerp(V(W * (0.16 + Math.sin(lean) * H), f[0].y + Math.cos(lean) * H, -0.13), climb);
    if (climb > 0.3) feet = sd > 0 ? f : [f[1], f[0]];
    rope = stand > 0.4;
    if (!rope) grips = [V(W * 0.3, 0.14, -0.35), V(W * 0.3, 0.14, 0.1)];
  }
  const q = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-dir.x, -dir.z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean));
  const g = 1 - Math.exp(-dt * (s.cap === 1 ? 1.5 + 3.5 * Math.min(1, s.capT) : 9));
  p.root.visible = !b.crewHidden; p.root.position.lerp(pos, g); p.root.quaternion.slerp(q, g);
  b.bend = (b.bend ?? 0) + (bend - (b.bend ?? 0)) * g; p.torso.rotation.set(b.bend, 0, 0); p.root.updateMatrix();
  const falling = s.cap === 1 && s.capT < 0.7;
  for (const i of [0, 1]) {
    if (feet) leg(p, i, feet[i]);
    else { p.hips[i].rotation.set(-1.25 + Math.sin(s.time * 3 + i * Math.PI) * 0.25, 0, 0); p.knees[i].rotation.set(-0.35, 0, 0); }
    if (falling) { p.shoulders[i].rotation.set(2.4, 0, i ? 0.7 : -0.7); p.elbows[i].rotation.set(0.3, 0, 0); }
    else if (grips) p.reach(i, grips[i]);
  }
  b.rope.visible = rope;
  if (rope) {
    // la cima va dalla testa del boma alle mani, una sopra l'altra
    const head = boomPoint(b, -0.06, 0), chest = V(0, 0.42, -0.1).applyMatrix4(p.chain(p.torso)), d = head.clone().sub(chest), far = Math.min(0.5, d.length() - 0.03);
    d.normalize(); const pump = 0.06 * Math.sin(s.time * 5) * (lift(s) < 0.95 ? 1 : 0), hand = [0, 1].map((i) => p.reach(i, chest.clone().addScaledVector(d, far - 0.05 + (i ? -pump : pump))));
    const end = hand[0].clone().lerp(hand[1], 0.5), v = head.clone().sub(end); b.rope.position.copy(end).addScaledVector(v, 0.5); b.rope.scale.set(1, Math.max(0.01, v.length()), 1);
    b.rope.quaternion.setFromUnitVectors(UP, v.normalize());
  }
  b.wasWet = 1; b.crewVis = -s.mainSide; b.face = undefined; b.out = 0; b.round = false;
}

/** Punto del boma nella tavola: l metri dall'albero, sull'arco dalla parte sd (0 = al centro, sull'albero). */
function boomPoint(b, l, sd) {
  const x = l < 0.2 ? 0.12 : 0.235 - 0.12 * ((l - 0.62) / 0.9) ** 2;
  return V(sd * x, 0.012, l).applyMatrix4(b.boomPivot.matrix).applyMatrix4(b.rigIn.matrix).applyMatrix4(b.rig.matrix);
}

/** Gamba i col piede su p: come reach per le braccia, col ginocchio in avanti. */
function leg(p, i, foot) {
  const hip = p.hips[i], knee = p.knees[i], A = 0.44, B = 0.46;
  const d = foot.clone().applyMatrix4(p.root.matrix.clone().invert()).sub(hip.position), dist = clamp(d.length(), 0.3, A + B - 0.004), u = d.normalize();
  const pole = V(0, 0.2, -1), w = pole.addScaledVector(u, -pole.dot(u)).normalize(), a = Math.acos(clamp((A * A + dist * dist - B * B) / (2 * A * dist), -1, 1));
  const thigh = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
  hip.quaternion.setFromUnitVectors(AHEAD, thigh);
  const shin = u.clone().multiplyScalar(dist).addScaledVector(thigh, -A).normalize().applyQuaternion(hip.quaternion.clone().invert());
  knee.quaternion.setFromUnitVectors(DOWN, shin);
}

/** Chi e' a bordo: piedi alle cinghie sul bordo sopravento, mani sul boma, corpo appeso tanto piu' fuori quanto piu' la vela
 *  tira. In poppa sta al centro, dietro la vela; in virata passa davanti all'albero, in abbattuta resta a poppa. */
export function poseRider(b, s, dt) {
  if (s.cap) { poseWater(b, s, dt); return; }
  b.rope.visible = false;
  const p = b.crew[0], target = -s.mainSide || 1, T = b.turn, from = b.wasWet > 0 ? [p.root.position.clone(), p.root.quaternion.clone()] : null;
  p.root.visible = !b.crewHidden;
  b.crewVis = (b.crewVis ?? target) + clamp(target - (b.crewVis ?? target), -dt * 1.5, dt * 1.5);
  const v = b.crewVis, sd = v >= 0 ? 1 : -1, mid = 1 - Math.abs(v), want = clamp(s.crew * target, 0, 1);
  b.out += (want - b.out) * Math.min(1, dt * 3);
  const a = rad(b.sailAngle), far = clamp((Math.abs(s.mainAngle) - 30) / 35, 0, 1), q = b.out * (1 - mid);
  if (mid > 0.02) b.round = T ? !T.gybe : b.round; else b.round = false;
  // normale alla vela, dalla parte di chi la tiene
  const n = V(target * Math.cos(a), 0, -target * Math.sin(a)); if (T?.gybe) n.set(0, 0, 1);
  const grab = T || s.bando ? [0.02, 0.24] : [0.45 - 0.2 * far, 0.98 - 0.3 * far];
  const near = boomPoint(b, (grab[0] + grab[1]) / 2, T?.gybe ? 0 : target);
  // piedi: quello davanti e quello dietro
  let c = V(target * 0.335, 0, 0.64).lerp(V(clamp(near.x + n.x * 0.5, -0.2, 0.2), 0, clamp(near.z + n.z * 0.5, 0.2, 0.8)), far), spread = 0.21 - 0.05 * far;
  let face = Math.atan2(n.x, n.z) - target * 0.3 * (1 - far);
  if (mid > 0.02) {
    const r = ease(Math.min(1, mid * 1.3));
    if (b.round) { c.lerp(V(v * 0.3, 0, -0.52), r); face = Math.atan2(v, -mid * 1.2) ; if (mid > 0.5) face = Math.PI + v * -1.2; }
    else { c.lerp(V(v * 0.25, 0, 0.45), r); face = target * 1.1 * (1 - mid); }
    spread = 0.21 - 0.09 * r;
  }
  if (!Number.isFinite(b.face)) b.face = face;
  const turn = Math.atan2(Math.sin(face - b.face), Math.cos(face - b.face)); b.face += turn * Math.min(1, dt * 7);
  const deck = (x, z) => deckY(tAt(z), clamp(x, -0.42, 0.42)) + 0.045;
  const along = V(-Math.cos(b.face), 0, Math.sin(b.face)).multiplyScalar(spread);      // verso il fianco sinistro della figura
  const feet = [c.clone().add(along), c.clone().sub(along)]; for (const f of feet) { f.x = clamp(f.x, -0.39, 0.39); f.y = deck(f.x, f.z); }
  // mano di prua e mano di poppa: la sinistra sta avanti quando il fianco sinistro guarda la prua
  const leftAhead = feet[0].z < feet[1].z, sideB = T ? 0 : target;
  const points = b.round && mid > 0.15 ? [boomPoint(b, -0.02, 1), boomPoint(b, -0.02, -1)] : [boomPoint(b, grab[0], sideB || sd), boomPoint(b, grab[1], sideB || sd)];
  const grips = leftAhead ? points : [points[1], points[0]];
  // ci si appende all'indietro finche' le mani arrivano al boma
  const yaw = new THREE.Quaternion().setFromAxisAngle(UP, b.face), base = feet[0].clone().add(feet[1]).multiplyScalar(0.5);
  let lean = rad(5 + 41 * q * (1 - 0.6 * far));
  for (let k = 0; k < 16; k++) {
    const H = 0.85 + 0.02 * q;
    p.root.quaternion.copy(yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean));
    p.root.position.copy(base).add(V(0, H, 0).applyQuaternion(p.root.quaternion)); p.root.position.y -= 0.02;
    p.torso.rotation.set(-0.12 - 0.5 * lean, 0, 0); p.root.updateMatrix();
    const m = p.chain(p.torso), miss = Math.max(...[0, 1].map((i) => p.shoulders[i].position.clone().applyMatrix4(m).distanceTo(grips[i])));
    if (miss < 0.585 || lean < -0.3) break;
    lean -= 0.04;
  }
  // appena risaliti: dal posto di prima a quello di sempre senza salti
  if (from) { b.wasWet = Math.max(0, b.wasWet - dt * 1.6); const g = 1 - b.wasWet ** 2; from[0].lerp(p.root.position, g); from[1].slerp(p.root.quaternion, g); p.root.position.copy(from[0]); p.root.quaternion.copy(from[1]); p.root.updateMatrix(); }
  for (const i of [0, 1]) { leg(p, i, feet[i]); p.reach(i, grips[i]); }
  if (s.bando && !T) { const back = leftAhead ? 1 : 0; p.shoulders[back].rotation.set(0.5, 0, back ? 0.5 : -0.5); p.elbows[back].rotation.set(0.4, 0, 0); }
}
