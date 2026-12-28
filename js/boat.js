// Il modello 3D della barca Sportaction. Riferimento locale: prua verso -Z, dritta verso +X,
// Y in alto, linea di galleggiamento a y = 0 (come nella versione Mac).
import * as THREE from './vendor/three.module.min.js';
import { rad, clamp, dirVec, mainReefs, stormJib, flight, Spec } from './physics.js';
import { sailTexture, hullTexture, boomTexture, dropTexture, stormTexture, spiTexture, mainChord, J70_MAIN_W, D470_MAIN_W, L4000_MAIN_W, R4000_MAIN_W, S49_MAIN_W, MOTH_MAIN_W, mothNet, s49Wing, gripTexture } from './textures.js';

import { IQFOIL, buildFoil, buildTop, buildRig as buildWindRig, buildRider, stow, poseRig, poseRider } from './windsurf.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Le misure di ogni barca. Protagonist 7.50, dal certificato ORC: lunghezza 7,495 m, larghezza 2,422 m, pescaggio 1,76 m;
// albero 2,67 m dietro lo strallo (J), che e' 0,26 m dietro la prua; boma 1,13 m sopra la coperta (BAS),
// inferitura della randa 8,50 m (P), strallo a 8,645 m sull'albero (I).
const PROTAGONIST = {
  LOA: 7.5, BEAM: 2.42, MAST_Z: -0.82, BOOM_Y: 1.86, HEAD_Y: 10.36, MAST_TOP: 10.56, BOOM_L: 3.55, MAIN_W: undefined,
  STAY0: V(0, 0.86, -3.49), STAY1: V(0, 9.37, -0.82), TACK: V(0, 0.95, -3.45), JIB_FOOT: 3.83,
  COCKPIT_Z: 0.5, FLOOR_Y: 0.30, SIDE_DECK: 0.36,
  // barra: lunga 1,7 m dall'asse del timone, la punta 0,55 m sull'acqua
  RUDDER_Z: 3.35, TILLER_L: 1.697, TILLER_Y: 0.552,
  // scotta randa: bozzello sul boma a 2,1 m dall'albero, bozzello con strozzatore sul fondo del pozzetto, al centro,
  // 35 cm davanti alla punta della barra
  MS_BOOM: 2.1, MS_Z: 1.3, MS_Y: 0.30,
  // winch delle scotte del fiocco sui passavanti (distanza dal bordo), carrello del fiocco sul passavanti
  WINCH_Z: 1.45, WINCH_IN: 0.2, CAR_Z: 0.75, CAR_IN: 0.15, CAR_UP: 0.05,
  // posti dell'equipaggio: timoniere, scotta randa, fiocco (seduto e al winch); chi prende il gavitello a prua
  HELM_Z: 2.35, TRIM_Z: 1.15, JIB_Z: 0.62, GRIND_Z: 1.15, BOW_Z: -2.35, BOW_X: 0.18,
  halfBeam: (t) => t < 0.6 ? BEAM / 2 * Math.pow(Math.sin(t / 0.6 * Math.PI / 2), 0.82) : BEAM / 2 * (1 - 0.08 * ((t - 0.6) / 0.4) ** 2),
  sheer: (t) => 0.62 + 0.22 * Math.pow(1 - t, 1.5),
  // prua con un po' di slancio: il piede di ruota esce dall'acqua circa mezzo metro dietro la prua
  keelLine: (t) => 0.22 - 0.27 * t - 0.5 * Math.sin(Math.PI * Math.pow(t, 0.75)),
};
// J/70, dal certificato ORC One Design (6,91 x 2,254 m, pescaggio 1,383 m; J 2,34, P 7,974, E 2,876, BAS 0,992, IG 8,00,
// mura del gennaker 4,025 m davanti all'albero) e dalla pianta della coperta: prua verticale, baglio massimo a 6/10,
// pozzetto lungo e aperto, trasto a traverso, timone appeso allo specchio di poppa.
const J70 = {
  LOA: 6.91, BEAM: 2.254, MAST_Z: -0.93, BOOM_Y: 1.68, HEAD_Y: 9.65, MAST_TOP: 10.0, BOOM_L: 3.0, MAIN_W: J70_MAIN_W,
  STAY0: V(0, 0.82, -3.27), STAY1: V(0, 8.7, -0.93), TACK: V(0, 0.93, -3.23), JIB_FOOT: 2.5,
  COCKPIT_Z: -0.17, FLOOR_Y: 0.24, SIDE_DECK: 0.46,
  RUDDER_Z: 3.52, TILLER_L: 1.4, TILLER_Y: 0.62,
  MS_BOOM: 2.58, MS_Z: 1.65, MS_Y: 0.44,
  WINCH_Z: 1.1, WINCH_IN: 0.38, CAR_Z: -0.45, CAR_IN: 0.36, CAR_UP: 0.12,
  HELM_Z: 2.4, TRIM_Z: 1.5, JIB_Z: 0.85, GRIND_Z: 0.8, BOW_Z: -2.2, BOW_X: 0.38, FOURTH_Z: 0.25,
  SPRIT_Z: -4.95, SPRIT_X: 0.1, SPRIT_Y: 0.72, KITE_Y: 9.75, KITE: { k: 1, end: 2.6 },
  halfBeam: (t) => t < 0.62 ? BEAM / 2 * Math.pow(Math.sin(t / 0.62 * Math.PI / 2), 0.76) : BEAM / 2 * (1 - 0.2 * ((t - 0.62) / 0.38) ** 2),
  sheer: (t) => 0.57 + 0.22 * Math.pow(1 - t, 1.2),
  keelLine: (t) => -0.03 + 0.02 * t - 0.23 * Math.sin(Math.PI * Math.pow(t, 0.85)),
};
// 470, dal regolamento di classe e dal piano di costruzione (4,70 x 1,69 m): albero 3,08 m davanti allo specchio di poppa,
// boma a 1,05 m dal piede, inferitura 5,75, base 2,60; strallo e trapezio a 5 m; tangone 1,90. Pozzetto aperto fino al
// paraonde davanti all'albero, casse di riserva di spinta sui lati, dove ci si siede; in due, senza winch ne' draglie.
const even = (list) => list.map((v, i) => [i / (list.length - 1), v]);
const alongKeel = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, ya] = K[i], [b, yb] = K[i + 1]; return ya + (yb - ya) * (t - a) / (b - a); };
const W470 = even([0.01, 0.335, 0.55, 0.7, 0.785, 0.825, 0.835, 0.82, 0.775, 0.69, 0.575]);
const K470 = [[0, 0.3], [0.015, 0.1], [0.043, -0.02], [0.149, -0.097], [0.255, -0.135], [0.362, -0.15], [0.468, -0.15], [0.574, -0.137], [0.681, -0.113], [0.787, -0.077], [0.894, -0.033], [1, 0.01]];
const D470 = {
  LOA: 4.7, BEAM: 1.69, MAST_Z: -0.73, BOOM_Y: 1.0, HEAD_Y: 6.7, MAST_TOP: 6.78, BOOM_L: 2.68, MAIN_W: D470_MAIN_W, MAST_R: 0.034,
  STAY0: V(0, 0.5, -2.2), STAY1: V(0, 4.95, -0.73), TACK: V(0, 0.56, -2.16), JIB_FOOT: 1.93, JIB_HEAD: 0.89,
  DINGHY: true, BOARD_UP: 0,
  COCKPIT_Z: -0.92, FLOOR_Y: 0.09, SIDE_DECK: 0.4, CAMBER: 0.09, sideDeck: (t) => 0.4 - 0.12 * clamp((t - 0.75) / 0.25, 0, 1),
  RUDDER_Z: 2.44, TILLER_L: 1.15, TILLER_Y: 0.36, EXT_L: 0.95,
  MS_BOOM: 1.45, MS_Z: 0.72, MS_Y: 0.36,
  WINCH_Z: 0.1, WINCH_IN: 0.4, CAR_Z: 0.08, CAR_IN: 0.38, CAR_UP: 0.08,
  HELM_Z: 1.15, TRIM_Z: 0.2, BOW_Z: -1.3, BOW_X: 0.12, TRAPEZE_Y: 4.9, THWART_Y: 0.34,
  WAVE: [1.9, 0.8], HELM_EYE: [0.75, 1.2, 1.5],
  SPI: { pole: 1.9, y: 1.15, foot: 2.75, clewY: 1.35, from: 0.9, head: 5.1, ahead: [0.55, 0.3], depth: 1.45, headZ: 0.55, clear: [1.2, 0.7, 1.6], out: 0.35, lee: 1.15, end: [0.7, 0.4, 1.5] },
  halfBeam: (t) => Math.max(0.01, mainChord(t, W470)),
  sheer: (t) => 0.32 + 0.14 * (1 - t) ** 2,
  keelLine: (t) => alongKeel(K470, t),
};
// Laser 4000 (4,64 x 1,50 m; con le terrazze 2,30), ridisegnato guardando le foto e il piano velico: prua dritta e piena, scafo
// con lo spigolo, pozzetto coi fianchi inclinati e poppa aperta a U. Le terrazze sono tubi staccati dallo scafo: due bracci
// escono dal centro del pozzetto, passano sopra la falchetta e reggono fuori bordo un tubo imbottito, con un telo solo dietro.
const W4000 = even([0.05, 0.27, 0.43, 0.55, 0.64, 0.7, 0.735, 0.75, 0.75, 0.74, 0.72]);
const K4000 = [[0, 0.1], [0.012, -0.03], [0.08, -0.09], [0.2, -0.13], [0.35, -0.15], [0.5, -0.145], [0.65, -0.12], [0.8, -0.08], [1, -0.02]];
const L4000 = {
  LOA: 4.64, BEAM: 1.5, MAST_Z: -0.7, BOOM_Y: 1.12, HEAD_Y: 7.17, MAST_TOP: 7.22, BOOM_L: 2.68, MAIN_W: L4000_MAIN_W, MAST_R: 0.034,
  STAY0: V(0, 0.5, -2.22), STAY1: V(0, 5.1, -0.7), TACK: V(0, 0.58, -2.18), JIB_FOOT: 1.72, JIB_HEAD: 0.96,
  DINGHY: true, BOARD_UP: 0.5,
  COCKPIT_Z: -0.95, FLOOR_Y: 0.1, SIDE_DECK: 0.07, CAMBER: 0.05, FLOOR_K: 0.6, DECK_C: 0xf2c21c, PIT_C: 0xf3cb3c,
  RUDDER_Z: 2.42, TILLER_L: 1.1, TILLER_Y: 0.4, EXT_L: 1.2,
  MS_BOOM: 1.3, MS_Z: 0.6, MS_Y: 0.14,
  WINCH_Z: 0.1, WINCH_IN: 0.3, CAR_Z: -0.12, CAR_IN: 0.2, CAR_UP: 0.03,
  HELM_Z: 1.2, TRIM_Z: 0.35, BOW_Z: -1.3, BOW_X: 0.1, TRAPEZE_Y: 5.05, THWART_Y: 0.26,
  // terrazze: tubo a x m dal centro e up sopra la falchetta, da z0 a z1; bracci alle quote arms; telo tra cloth
  RACK: { x: 1.13, up: 0.2, z0: -0.12, z1: 2.2, arms: [-0.04, 1.86], cloth: [0.72, 1.8] },
  WAVE: [1.9, 0.8], HELM_EYE: [0.75, 1.2, 1.5],
  SPRIT_Z: -3.85, SPRIT_X: 0.09, SPRIT_Y: 0.46, KITE_Y: 5.85, KITE: { k: 0.63, end: 1.5 },
  halfBeam: (t) => Math.max(0.01, mainChord(t, W4000)),
  sheer: (t) => 0.37 + 0.12 * (1 - t) ** 1.6,
  keelLine: (t) => alongKeel(K4000, t),
  // mezza sezione, dal bordo alla chiglia: [larghezza, profondita'] in frazione; lo spigolo e' a meta' altezza
  SECTION: [[1, 0], [0.985, 0.14], [0.965, 0.3], [0.94, 0.46], [0.915, 0.56], [0.84, 0.68], [0.72, 0.79], [0.55, 0.89], [0.35, 0.955], [0.17, 0.99], [0, 1]],
};
// lo stesso scafo con le vele nuove della classe 4000: coperta bianca e randa con la penna squadrata
const R4000 = { ...L4000, MAIN_W: R4000_MAIN_W, HEAD_Y: 7.14, DECK_C: 0xf0f1ef, PIT_C: 0xe9ebea, DARK_RIG: true, BARE_CREW: true };
// 49er (4,99 x 1,75 m, 2,90 con le ali), guardando le foto e il piano della classe: prua dritta e affilata, scafo a cuneo coi fianchi
// dritti, coperta quasi piana e poppa aperta. Le ali sono pannelli pieni che salgono verso fuori e finiscono oltre la poppa;
// il timone sta su un castelletto dietro lo scafo; il fiocco e' autovirante, su una rotaia curva davanti all'albero.
const W49 = even([0.04, 0.17, 0.31, 0.45, 0.58, 0.7, 0.79, 0.84, 0.86, 0.85, 0.8]);
const K49 = [[0, 0.12], [0.012, -0.02], [0.08, -0.07], [0.2, -0.11], [0.35, -0.135], [0.5, -0.135], [0.7, -0.1], [1, -0.02]];
const S49 = {
  LOA: 4.9, BEAM: 1.75, MAST_Z: -0.35, BOOM_Y: 1.4, HEAD_Y: 8.5, MAST_TOP: 8.58, BOOM_L: 2.72, MAIN_W: S49_MAIN_W, MAST_R: 0.036,
  BEND: (y) => { const h = Math.max(0, y - 0.35); return 0.035 * h + 0.0045 * h * h; },      // albero inclinato e un po' curvo verso poppa
  STAY0: V(0, 0.5, -2.32), STAY1: V(0, 6.2, 0.009), TACK: V(0, 0.58, -2.27), JIB_FOOT: 1.62, JIB_HEAD: 0.96,
  DINGHY: true, TWIN: true, BOARD_UP: 0.5, BOARD_L: 1.42, BOARD_Z: 0.3, RUD_L: 0.95, CHAIN_Z: 0.12, SWIM_Z: 3.35,
  COCKPIT_Z: -0.15, FLOOR_Y: 0.25, SIDE_DECK: 0.1, CAMBER: 0.05, FLOOR_K: 0.85, DECK_C: 0xf3f4f3, PIT_C: 0xe4e7e8,
  RUDDER_Z: 2.8, TILLER_L: 1.5, TILLER_Y: 0.4, EXT_L: 2.15,
  MS_BOOM: 1.25, MS_Z: 0.95, MS_Y: 0.2,
  WINCH_Z: 0.1, WINCH_IN: 0.3, CAR_Z: -0.68, CAR_IN: 0.28, CAR_UP: 0.08,
  HELM_Z: 1.85, TRIM_Z: 1.2, BOW_Z: -1.4, BOW_X: 0.1, TRAPEZE_Y: 6, THWART_Y: 0.3,
  RACK: { x: 1.45, up: 0.24, z0: 0.42, z1: 2.95 },
  WAVE: [2, 0.8], HELM_EYE: [1.1, 1.35, 1.9],
  SPRIT_Z: -4.3, SPRIT_X: 0.08, SPRIT_Y: 0.5, KITE_Y: 8, KITE: { k: 0.98, end: 1.6 },
  halfBeam: (t) => Math.max(0.01, mainChord(t, W49)),
  sheer: (t) => 0.37 + 0.11 * (1 - t) ** 1.5,
  keelLine: (t) => alongKeel(K49, t),
  SECTION: [[1, 0], [0.975, 0.16], [0.95, 0.32], [0.915, 0.47], [0.87, 0.6], [0.79, 0.72], [0.66, 0.82], [0.49, 0.9], [0.31, 0.96], [0.15, 0.99], [0, 1]],
};
// International Moth: 3,355 m, scafo largo 36 cm, ali di rete che salgono verso fuori fino a 2,25 m, una vela sola con la tasca
// scura intorno all'albero. Sotto la deriva e sotto il timone, che sta su un castelletto dietro la poppa, un'ala a T; davanti
// alla prua l'astina che tocca l'acqua e regola la quota.
const WM = even([0.006, 0.04, 0.078, 0.115, 0.145, 0.166, 0.178, 0.178, 0.168, 0.148, 0.12]);
const KM = [[0, 0.06], [0.02, 0], [0.1, -0.06], [0.3, -0.12], [0.6, -0.125], [0.85, -0.06], [1, 0.03]];
const MOTH = {
  LOA: 3.355, BEAM: 0.36, MAST_Z: -0.5, BOOM_Y: 0.98, HEAD_Y: 6.1, MAST_TOP: 6.14, BOOM_L: 2.2, MAIN_W: MOTH_MAIN_W, MAST_R: 0.028,
  BEND: (y) => { const h = Math.max(0, y - 0.42); return 0.05 * h + 0.014 * h * h; },      // albero inclinato e curvo verso poppa
  STAY0: V(0, 0.33, -1.62), STAY1: V(0, 4.3, -0.095), TACK: V(0, 0.5, -1.55), JIB_FOOT: 0.4, JIB_HEAD: 0.5,
  DINGHY: true, SOLO: true, BOARD_UP: 0.01, BOARD_Z: -0.1, STRUT: 1.02, SWIM_Z: 2.5,
  COCKPIT_Z: 1.6775, FLOOR_Y: 0.4, SIDE_DECK: 0.05, CAMBER: 0.02, FLOOR_K: 0.85, DECK_C: 0x1b1d21, PIT_C: 0x1b1d21,
  RUDDER_Z: 2.12, TILLER_L: 0.8, TILLER_Y: 0.44, EXT_L: 1.35,
  MS_BOOM: 1.75, MS_Z: 1.15, MS_Y: 0.42,
  WINCH_Z: 0.1, WINCH_IN: 0.05, CAR_Z: -0.3, CAR_IN: 0.05, CAR_UP: 0.05,
  HELM_Z: 0.7, TRIM_Z: 0.4, BOW_Z: -0.9, BOW_X: 0, THWART_Y: 0.42,
  RACK: { x: 1.1, up: 0.34, z0: -0.3, z1: 1.5 },
  WAVE: [1.4, 0.5], HELM_EYE: [0.95, 1.3, 0.85],
  halfBeam: (t) => Math.max(0.008, mainChord(t, WM)),
  // la coperta scende verso prua, davanti all'albero
  sheer: (t) => { const k = clamp(t / 0.4, 0, 1); return t < 0.4 ? 0.29 + 0.16 * Math.sin(k * Math.PI / 2) : 0.45 - 0.03 * (t - 0.4) / 0.6; },
  keelLine: (t) => alongKeel(KM, t),
  SECTION: [[1, 0], [0.99, 0.25], [0.96, 0.5], [0.88, 0.7], [0.72, 0.85], [0.48, 0.94], [0.24, 0.985], [0, 1]],
};
// spinnaker della Protagonist: tangone, quota, base, bugna, penna, quanto sta davanti, grasso, distanze dalla randa in poppa
const SPI = { pole: 3.25, y: 1.25, foot: 6.0, clewY: 2.3, from: 1.6, head: 9.39, ahead: [1.1, 0.6], depth: 2.7, headZ: 1.0, clear: [2.2, 1.2, 3], out: 0.6, lee: 1.6, end: [1.15, 0.75, 3.3] };
const SHAPES = { protagonist: PROTAGONIST, j70: J70, d470: D470, l4000: L4000, r4000: R4000, s49: S49, moth: MOTH, get iqfoil() { return IQFOIL; } };

// Le misure della barca in uso: chi le importa vede sempre quelle attuali. useShape le cambia tutte insieme.
export let D;
export let LOA, HL, BEAM, MAST_Z, BOOM_Y, HEAD_Y, halfBeam, sheer, keelLine;
let STAY0, STAY1, TACK, JIB_FOOT, COCKPIT_Z, FLOOR_Y, SIDE_DECK, TILLER_L, TILLER_Y, MS_BOOM, MS_Z, MS_Y, WINCH_Z, BOW_Z;
function useShape(id) {
  D = SHAPES[id];
  ({ LOA, BEAM, MAST_Z, BOOM_Y, HEAD_Y, halfBeam, sheer, STAY0, STAY1, TACK, JIB_FOOT, COCKPIT_Z, FLOOR_Y, SIDE_DECK,
     TILLER_L, TILLER_Y, MS_BOOM, MS_Z, MS_Y, WINCH_Z, BOW_Z, keelLine } = D);
  HL = LOA / 2;
}
useShape('protagonist');
/** Dove passa l'albero a quella quota: dritto, oppure inclinato e curvo (BEND). */
const mastZ = (y) => MAST_Z + (D.BEND ? D.BEND(y) : 0);
// prolunga della barra, winch, mezzo marinaio lungo 2,2 m: uguali per tutte
const WINCH_TOP = 0.115, HOOK_L = 2.2;
// tasca della vela del Moth: file in altezza e punti per giro
const SLEEVE_R = 24, SLEEVE_M = 14;
const winchAt = (side) => { const t = tAt(WINCH_Z), x = side * (halfBeam(t) - D.WINCH_IN); return V(x, deckY(t, x) + 0.07, WINCH_Z); };

const deckIn = (t) => D.sideDeck ? D.sideDeck(t) : SIDE_DECK;                      // larghezza dei passavanti
export const tAt = (z) => clamp((z + HL) / LOA, 0, 1);
export function deckY(t, x) {
  const b = Math.max(0.01, halfBeam(t)), u = clamp(x / b, -1, 1);
  return sheer(t) + (D.CAMBER ?? 0.06) * (1 - u * u) * Math.min(1, b / 0.6);
}
/** Bordo dove ci si siede e da dove si esce al trapezio, alla quota z: la falchetta o, se ci sono, la terrazza. */
const railAt = (z) => { const t = tAt(z); return D.RACK ? { x: D.RACK.x, y: sheer(t) + D.RACK.up + 0.025 } : { x: halfBeam(t), y: sheer(t) }; };
/** Quota del piano dove si sta a x metri dal centro: coperta, poi la terrazza che sale un poco verso il bordo. */
const seatY = (z, x) => {
  const t = tAt(z), h = halfBeam(t), e = Math.abs(x);
  return !D.RACK || e <= h ? deckY(t, clamp(x, -h, h)) : sheer(t) + 0.01 + (D.RACK.up + 0.02) * clamp((e - h) / (D.RACK.x - h), 0, 1);
};
export function waterlineHalf(t) {
  const top = sheer(t), bot = keelLine(t);
  if (bot >= 0) return 0.05;
  if (D.SECTION) {
    const f = top / (top - bot), i = Math.max(1, D.SECTION.findIndex(([, y]) => y >= f)), [xa, ya] = D.SECTION[i - 1], [xb, yb] = D.SECTION[i];
    return halfBeam(t) * (xa + (xb - xa) * (f - ya) / (yb - ya));
  }
  const sn = Math.pow(top / (top - bot), 1 / 0.85);
  return halfBeam(t) * Math.pow(Math.sqrt(Math.max(0, 1 - Math.min(1, sn * sn))), 0.62);
}

export const std = (color, rough = 0.5, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
export function geometry(pos, idx, uv = null, normals = null) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); else g.computeVertexNormals();
  return g;
}
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
/** Cilindro da a a b (sartie, candelieri, tubi). */
export function rod(a, b, radius, mat, seg = 8) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = mesh(new THREE.CylinderGeometry(radius, radius, d.length(), seg), mat);
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}

/** Montante, deriva o pala: profilo a goccia sottile (bordo d'entrata tondo, d'uscita affilato), un po' rastremato in basso. */
export function foilBlade(top, bottom, chord, taper = 0.18, round = false) {
  const pos = [], idx = [], N = 14, M = 18;
  for (let k = 0; k <= N; k++) for (let m = 0; m <= M; m++) {
    const q = k / N, a = m / M * 2 * Math.PI, x = (1 - Math.cos(a)) / 2, c = chord * (1 - taper * q) * (round ? Math.sqrt(Math.max(0.03, 1 - q ** 14)) : 1), th = 0.6 * c * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    pos.push(a < Math.PI ? th : -th, top + (bottom - top) * q, (x - 0.35) * c);
    if (k && m) { const v = k * (M + 1) + m, r = v - M - 1; idx.push(r - 1, v - 1, r, r, v - 1, v); }
  }
  return mesh(geometry(pos, idx), new THREE.MeshStandardMaterial({ color: 0xe6e9ea, roughness: 0.22, side: THREE.DoubleSide }));
}

/** Ala del foil: pianta rastremata, punte arrotondate, spessore di un paio di centimetri. droop: di quanto scendono le punte;
 *  flap: la parte mobile sul bordo d'uscita e l'ogiva del Moth. */
export function foilWing(span, chord, droop = 0.02, flap = true) {
  const pos = [], idx = [], N = 24, M = 12, g = new THREE.Group();
  for (let k = 0; k <= N; k++) {
    const u = k / N * 2 - 1, c = chord * Math.sqrt(Math.max(0.02, 1 - Math.abs(u) ** 3.2)) * (1 - 0.18 * Math.abs(u)), th = c * 0.13;
    for (let m = 0; m < M; m++) { const a = m / M * 2 * Math.PI, x = Math.cos(a); pos.push(u * span / 2, th * Math.sin(a) * (1 - 0.45 * x) - droop * (flap ? u * u : Math.abs(u) ** 3), c * 0.5 * x + chord * (flap ? 0.06 : 0.35) * u * u); if (k) { const q = k * M + m, r = k * M + (m + 1) % M; idx.push(q - M, r - M, q, r - M, r, q); } }
  }
  g.add(mesh(geometry(pos, idx), new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.25, side: THREE.DoubleSide })));
  if (!flap) return g;
  const f = mesh(new THREE.BoxGeometry(span * 0.8, 0.007, chord * 0.26), std(0x3a3f46, 0.35)); f.position.set(0, 0, chord * 0.42); g.add(f);
  const pod = mesh(new THREE.CapsuleGeometry(0.017, chord * 1.1, 4, 10), std(0x16181b, 0.25, 0.15)); pod.rotation.x = Math.PI / 2; g.add(pod);
  return g;
}

/** Materiale delle vele: la tela in controluce si illumina (il sole passa attraverso). */
function sailMaterial(map, sunDir) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.5, side: THREE.FrontSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.sunDirView = sunDir;
    sh.fragmentShader = 'uniform vec3 sunDirView;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.95, 0.85) * max(0.0, -dot(normal, sunDirView)) * 0.55;');
  };
  return m;
}

/** Una persona dell'equipaggio: gambe e braccia snodate, cerata e giubbotto salvagente. Guarda verso -Z. */
export class Sailor {
  /** wet: in muta aderente e casco, giubbotto stretto (Moth); 'muta': solo la muta e il cappello australiano, o con peak il
   *  cappellino con la visiera (4000 nuovo); allora vest e' il colore dei pannelli sulle spalle e sulle braccia. */
  constructor(vest, jacket, cap, wet = false, peak = false) {
    this.root = new THREE.Group();
    const bare = wet === 'muta';
    const skin = std(0xdba885, 0.6), trousers = std(wet ? 0x15171b : 0x1f2438, wet ? 0.6 : 0.8), jk = std(jacket, 0.55), vs = std(vest, 0.6);
    const capsule = (r, h, m) => mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, h - 2 * r), 4, 12), m);
    this.hips = []; this.knees = []; this.shoulders = []; this.elbows = [];
    for (const sd of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(sd * 0.1, 0, 0);
      const thigh = capsule(wet ? 0.07 : 0.078, 0.46, trousers); thigh.rotation.x = Math.PI / 2; thigh.position.z = -0.22; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.z = -0.44;
      const shin = capsule(wet ? 0.052 : 0.065, 0.46, trousers); shin.position.y = -0.22; knee.add(shin);
      const shoe = mesh(wet ? new THREE.CapsuleGeometry(0.042, 0.17, 4, 10).rotateX(Math.PI / 2) : new THREE.BoxGeometry(0.1, 0.08, 0.26), std(wet ? 0x24272c : 0xe6e6e6, 0.6)); shoe.position.set(0, -0.46, -0.07); knee.add(shoe);
      hip.add(knee); this.root.add(hip);
      this.hips.push(hip); this.knees.push(knee);
    }
    this.torso = new THREE.Group(); this.root.add(this.torso);
    const pelvis = mesh(wet ? new THREE.SphereGeometry(0.15, 14, 10).scale(1.08, 0.75, 0.85) : new THREE.BoxGeometry(0.32, 0.16, 0.22), trousers); pelvis.position.y = 0.05; this.torso.add(pelvis);
    const body = capsule(0.15, 0.58, jk); body.position.y = 0.33; this.torso.add(body);
    const vestN = capsule(0.19, 0.42, vs); vestN.position.y = 0.42; vestN.scale.set(1.05, 1, 0.82); if (!bare) this.torso.add(vestN);
    if (bare) {
      // busto della muta: spalle larghe, vita stretta, pannello colorato in alto e cerniera
      body.scale.set(1.12, 1, 0.8);
      const yoke = mesh(new THREE.SphereGeometry(0.172, 20, 10, 0, 2 * Math.PI, 0, Math.PI * 0.5).scale(1.12, 0.95, 0.8), vs); yoke.position.y = 0.475; this.torso.add(yoke);
      const neck = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 12), jk); neck.position.y = 0.67; this.torso.add(neck);
    } else if (wet) {
      // giubbotto aderente: corpo a V, spallacci, fascia chiara; collo sottile
      body.scale.set(1, 1, 0.8); vestN.scale.set(0.9, 1.12, 0.7); vestN.position.y = 0.42;
      for (const sd of [-1, 1]) { const strap = capsule(0.04, 0.16, vs); strap.position.set(sd * 0.11, 0.6, 0); strap.rotation.z = sd * 0.9; this.torso.add(strap); }
      const band = mesh(new THREE.CylinderGeometry(0.174, 0.174, 0.04, 24).scale(1, 1, 0.785), std(0xeef0f1, 0.6)); band.position.y = 0.4; this.torso.add(band);
      const neck = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 12), jk); neck.position.y = 0.66; this.torso.add(neck);
    }
    const collar = mesh(new THREE.TorusGeometry(0.1, 0.05, 8, 16), vs); collar.rotation.x = Math.PI / 2; collar.position.y = 0.66; if (!wet) this.torso.add(collar);
    const head = mesh(new THREE.SphereGeometry(0.1, 16, 12), skin); head.position.y = 0.79; this.torso.add(head);
    const capM = std(cap, 0.7);
    const capG = mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16), capM); capG.position.y = 0.865; if (!wet) this.torso.add(capG);
    if (bare && peak) {
      // cappellino: calotta tonda a spicchi, bottone in cima e visiera curva
      const dome = mesh(new THREE.SphereGeometry(0.108, 20, 10, 0, 2 * Math.PI, 0, Math.PI * 0.5).scale(1, 0.92, 1.04), capM); dome.position.y = 0.818; this.torso.add(dome);
      const button = mesh(new THREE.SphereGeometry(0.01, 8, 6), capM); button.position.y = 0.919; this.torso.add(button);
      const g = new THREE.CircleGeometry(0.088, 20, 0, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, 1.35), q = g.attributes.position;
      for (let k = 0; k < q.count; k++) q.setY(k, -2 * q.getX(k) ** 2 - 0.12 * Math.abs(q.getZ(k)));
      g.computeVertexNormals();
      const bill = mesh(g, new THREE.MeshStandardMaterial({ color: cap, roughness: 0.7, side: THREE.DoubleSide })); bill.position.set(0, 0.842, -0.075); this.torso.add(bill);
    } else if (bare) {
      // cappello australiano zuppo: tesa corta ripiegata in su ai lati, molle davanti e dietro; la tela bagnata e' piu' scura verso il bordo
      const P = [[0, 0.092], [0.045, 0.094], [0.08, 0.078], [0.098, 0.04], [0.103, 0], [0.122, -0.004], [0.14, -0.009], [0.157, -0.016], [0.172, -0.026]].map(([x, y]) => new THREE.Vector2(x, y));
      const g = new THREE.LatheGeometry(P, 40), q = g.attributes.position, col = [], dry = new THREE.Color(cap), soaked = new THREE.Color(cap).multiplyScalar(0.15);
      for (let k = 0; k < q.count; k++) {
        const x = q.getX(k), z = q.getZ(k), r = Math.hypot(x, z) || 1, f = clamp((r - 0.103) / 0.069, 0, 1) * (r < 1 ? 1 : 0), a = Math.atan2(x, z), side = (x / r) ** 2;
        const fold = f * side ** 1.5, wave = 0.007 * f * Math.sin(a * 5 + 1);
        q.setXYZ(k, x * (1 - 0.3 * fold), q.getY(k) + 0.082 * fold - 0.014 * f * (1 - side) + wave, z * (1 + 0.05 * f));
        const c = dry.clone().lerp(soaked, clamp(0.5 + 0.5 * f + 0.28 * Math.sin(a * 3 + q.getY(k) * 40), 0, 1)); col.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const hat = mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide })); hat.position.y = 0.835; this.torso.add(hat);
      const ribbon = mesh(new THREE.CylinderGeometry(0.102, 0.106, 0.022, 24), std(0x2e261f, 0.5)); ribbon.position.y = 0.849; this.torso.add(ribbon);
      const chin = mesh(new THREE.TorusGeometry(0.102, 0.004, 6, 20), std(0x2e261f, 0.8)); chin.rotation.y = Math.PI / 2; chin.position.y = 0.79; this.torso.add(chin);
    } else if (wet) {
      // casco con la calotta bassa sulla nuca e il sottogola
      const shell = mesh(new THREE.SphereGeometry(0.122, 20, 12, 0, 2 * Math.PI, 0, Math.PI * 0.56).rotateX(0.22), std(cap, 0.25)); shell.position.y = 0.805; this.torso.add(shell);
      const chin = mesh(new THREE.TorusGeometry(0.098, 0.007, 6, 20), std(0x17191d, 0.7)); chin.rotation.y = Math.PI / 2; chin.position.y = 0.79; this.torso.add(chin);
    }
    const visor = mesh(new THREE.BoxGeometry(0.15, 0.015, 0.12), capM); visor.position.set(0, 0.84, -0.13); if (!wet) this.torso.add(visor);
    const glasses = mesh(new THREE.BoxGeometry(0.17, 0.035, 0.02), std(0x0d0d0d, 0.1)); glasses.position.set(0, 0.8, -0.095); this.torso.add(glasses);
    for (const sd of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(sd * 0.22, 0.58, 0);
      const upper = capsule(wet ? 0.046 : 0.052, 0.32, bare ? vs : jk); upper.position.y = -0.15; sh.add(upper);
      const el = new THREE.Group(); el.position.y = -0.3;
      const fore = capsule(0.046, 0.3, jk); fore.position.y = -0.14; el.add(fore);
      const hand = mesh(new THREE.SphereGeometry(wet ? 0.04 : 0.045, 10, 8), wet && !bare ? std(0x2a2d33, 0.7) : skin); hand.position.y = -0.3; el.add(hand);
      sh.add(el); this.torso.add(sh);
      this.shoulders.push(sh); this.elbows.push(el);
    }
  }
  /** Seduto sul bordo con i piedi nel pozzetto; hike = quanto si sporge fuori (0...1). */
  sit(hike, arms) {
    this.torso.rotation.set(0.08 + hike * 0.6, 0, 0);
    for (const h of this.hips) h.rotation.x = 0.15 + hike * 0.15;
    for (const k of this.knees) k.rotation.x = -0.65 - hike * 0.2;
    this.shoulders.forEach((s, i) => { s.rotation.set(arms + hike * 0.3 + (i === 0 ? 0.1 : -0.1), 0, 0); });
    for (const e of this.elbows) e.rotation.set(0.7, 0, 0);
  }
  /** In piedi (dietro la ruota), con le braccia in avanti. */
  stand(armsForward) {
    this.torso.rotation.set(-0.05, 0, 0);
    for (const h of this.hips) h.rotation.x = -Math.PI / 2;
    for (const k of this.knees) k.rotation.x = Math.PI / 2 - 0.05;
    for (const s of this.shoulders) s.rotation.set(armsForward, 0, 0);
    for (const e of this.elbows) e.rotation.set(0.5, 0, 0);
  }
  /** Dal sistema di `node` a quello della barca (il genitore di root). */
  chain(node) {
    const list = [], m = new THREE.Matrix4();
    for (let o = node; o; o = o.parent) { list.push(o); if (o === this.root) break; }
    for (let i = list.length - 1; i >= 0; i--) { list[i].updateMatrix(); m.multiply(list[i].matrix); }
    return m;
  }
  /** Porta la mano i (0 sinistra, 1 destra) sul punto p della barca: braccio e avambraccio da 30 cm, gomito in basso e
   *  in fuori (cinematica inversa a due segmenti). Se il punto e' troppo lontano il braccio si tende verso di lui.
   *  Restituisce dove arriva la mano. */
  reach(i, p) {
    const sh = this.shoulders[i], el = this.elbows[i], A = 0.3, B = 0.3;
    const toBoat = this.chain(this.torso);
    const d = p.clone().applyMatrix4(toBoat.clone().invert()).sub(sh.position);
    const dist = clamp(d.length(), 0.1, A + B - 0.002), u = d.normalize();
    // il gomito sta nel piano del braccio, dalla parte del polo (giu', in fuori, un po' indietro)
    const pole = V(i ? 0.6 : -0.6, -1, 0.4), w = pole.addScaledVector(u, -pole.dot(u)).normalize();
    const a = Math.acos(clamp((A * A + dist * dist - B * B) / (2 * A * dist), -1, 1));
    const upper = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
    sh.quaternion.setFromUnitVectors(DOWN, upper);
    const hand = sh.position.clone().addScaledVector(u, dist), elbow = sh.position.clone().addScaledVector(upper, A);
    const fore = hand.clone().sub(elbow).normalize().applyQuaternion(sh.quaternion.clone().invert());
    el.quaternion.setFromUnitVectors(DOWN, fore);
    return hand.applyMatrix4(toBoat);
  }
}

/** Scafo (superficie esterna), con le coordinate della tela per le scritte. */
export function hullGeometry() {
  const K = 56, M = 36, pos = [], uv = [], idx = [];
  for (let k = 0; k <= K; k++) {
    const t = k / K, z = -HL + LOA * t;
    const b = Math.max(0.01, halfBeam(t)), top = sheer(t), bot = keelLine(t);
    for (let m = 0; m <= M; m++) {
      const th = m / M * Math.PI, c = Math.cos(th), s = Math.sin(th);
      if (D.SECTION) {
        const n = D.SECTION.length - 1, h = Math.min(m, M - m) / (M / 2) * n, i = Math.min(n - 1, Math.floor(h)), [xa, ya] = D.SECTION[i], [xb, yb] = D.SECTION[i + 1];
        pos.push(b * (m <= M / 2 ? 1 : -1) * (xa + (xb - xa) * (h - i)), top - (top - bot) * (ya + (yb - ya) * (h - i)), z);
      } else pos.push(b * Math.sign(c || 1) * Math.pow(Math.abs(c), 0.62), top - (top - bot) * Math.pow(s, 0.85), z);
      uv.push(m <= M / 2 ? 0.5 * (1 - t) : 0.5 + 0.5 * t, (pos[pos.length - 2] + 0.45) / 1.6);
    }
  }
  // triangoli rivolti verso l'esterno
  for (let k = 0; k < K; k++) for (let m = 0; m < M; m++) {
    const a = k * (M + 1) + m, b = a + 1, c = a + M + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return geometry(pos, idx, uv);
}

export class BoatModel {
  constructor() {
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.root.add(this.tilt);
    this.sunDirView = { value: new THREE.Vector3(0, 1, 0) };
    this.wheel = false;
    this.crewHidden = false;
    this.smooth = { pitch: 0, roll: 0, heave: 0 };
    this.lineMat = std(0x262626, 0.6);
    this.textures = {};
    this.hullMat = new THREE.MeshStandardMaterial({ roughness: 0.18 });
    this.mainMat = sailMaterial(null, this.sunDirView);
    this.jibMat = sailMaterial(null, this.sunDirView);
    this.stormMat = sailMaterial(stormTexture(), this.sunDirView);
    this.spiMat = sailMaterial(null, this.sunDirView);
    this.buildSpray();
    this.setStyle('black');
  }

  /** Costruisce la barca con le misure in uso, togliendo quella di prima (quello che ci ha messo world.js resta). */
  build(shape) {
    for (const o of this.parts ?? []) { this.tilt.remove(o); o.traverse((m) => m.geometry?.dispose()); }
    useShape(shape);
    this.shape = shape;
    this.jibJob = undefined;
    const before = new Set(this.tilt.children);
    this.buildHull();
    this.buildDeck();
    this.buildRig();
    this.buildFittings();
    this.buildCrew();
    this.buildSails();
    if (D.WIND) stow(this);
    this.parts = this.tilt.children.filter((o) => !before.has(o));
  }

  /** Moth, 49er, Laser 4000, 470, J/70, Protagonist nera (SPORTACTION.IT sul fiocco), bianca (ITA 09) o Marvelia (bianca e blu, col guidone sulla randa). */
  setStyle(style) {
    if (this.style === style) return;
    this.style = style;
    const j70 = style === 'j70', shape = SHAPES[style] ? style : 'protagonist';
    if (this.shape !== shape) this.build(shape);
    const k = (name, make) => this.textures[style + name] ??= make();
    this.mainMat.map = k('main', () => sailTexture(style, true));
    this.reefBundle.material.color.set(style === 'black' ? 0x1c1d20 : 0xeeeeea);
    this.jibMat.map = k('jib', () => sailTexture(style, false));
    this.hullMat.map = k('hull', () => hullTexture(style));
    this.spiMat.map = k('spi', () => spiTexture(style));
    const word = j70 ? 'J/70' : style === 'd470' ? '470' : style === 'l4000' ? 'LASER 4000' : style === 'r4000' ? '4000' : style === 's49' ? '49er' : style === 'moth' ? 'MOTH' : style === 'marvelia' ? 'MARVÈLIA' : 'SPORTACTION';
    this.boomMats.forEach(([m, c]) => { m.map = k('boom' + c, () => boomTexture(c, word, j70 || style === 's49' || style === 'moth' || style === 'r4000')); m.needsUpdate = true; });
    // la randa del Laser 4000 e' di pellicola: ci si vede un po' attraverso; nella versione nuova l'alfa e' gia' nel disegno
    this.mainMat.transparent = style === 'l4000' || style === 'r4000' || style === 's49' || style === 'moth' || style === 'iqfoil'; this.mainMat.opacity = style === 'l4000' ? 0.8 : 1;
    this.jibMat.transparent = style === 's49';                // la finestra del fiocco
    for (const m of [this.mainMat, this.jibMat, this.hullMat, this.spiMat]) m.needsUpdate = true;
  }

  buildHull() {
    this.tilt.add(mesh(hullGeometry(), this.hullMat));
    this.buildTransom();
  }

  /** Poppa del Laser 4000: aperta a U, coi due corni che scendono curvi dalla falchetta al fondo del pozzetto. */
  buildOpenTransom() {
    const b = halfBeam(1), top = sheer(1), bot = keelLine(1), sh = new THREE.Shape(), out = D.SECTION.map(([x, y]) => [b * x, top - (top - bot) * y]);
    sh.moveTo(-out[0][0], out[0][1]);
    for (const [x, y] of out.slice(1)) sh.lineTo(-x, y);
    for (const [x, y] of out.slice(0, -1).reverse()) sh.lineTo(x, y);
    const w = b - deckIn(1), f = w * D.FLOOR_K;
    // i fianchi seguono quelli del pozzetto, con un raccordo tondo sul fondo
    const lx = f + (w - f) * 0.35, ly = FLOOR_Y + (top - FLOOR_Y) * 0.35;
    sh.lineTo(w, top); sh.lineTo(lx, ly); sh.quadraticCurveTo(f, FLOOR_Y, f * 0.75, FLOOR_Y);
    sh.lineTo(-f * 0.75, FLOOR_Y); sh.quadraticCurveTo(-f, FLOOR_Y, -lx, ly); sh.lineTo(-w, top); sh.lineTo(-out[0][0], out[0][1]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 12 }), m = mesh(g, new THREE.MeshStandardMaterial({ color: D.DECK_C, roughness: 0.3, side: THREE.DoubleSide }));
    m.position.z = HL - 0.03; this.tilt.add(m);
    if (D.SOLO) this.buildMothFoils(); else this.build470Foils();
    this.buildHelm();
  }

  buildTransom() {
    if (D.WIND) { buildFoil(this); this.buildHelm(); return; }
    if (D.SECTION) { this.buildOpenTransom(); return; }
    // specchio di poppa aperto sul pozzetto
    const tb = halfBeam(1), ttop = sheer(1), tbot = keelLine(1), inner = tb - deckIn(1), cell = 0.035;
    const tp = [], ti = [];
    for (let y = tbot; y < ttop; y += cell) for (let x = -tb; x < tb; x += cell) {
      const cx = x + cell / 2, cy = y + cell / 2;
      const sn = Math.pow(clamp((ttop - cy) / (ttop - tbot), 0, 1), 1 / 0.85);
      const xmax = tb * Math.pow(Math.sqrt(Math.max(0, 1 - sn * sn)), 0.62);
      if (Math.abs(cx) <= xmax && (cy <= FLOOR_Y || Math.abs(cx) >= inner)) {
        const base = tp.length / 3;
        const zt = HL - 0.001;
        tp.push(x, y, zt, x + cell, y, zt, x + cell, y + cell, zt, x, y + cell, zt);
        ti.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const tn = new Array(tp.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0));
    const transom = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.2, side: THREE.DoubleSide });
    this.tilt.add(mesh(geometry(tp, ti, null, tn), transom));
    if (this.shape === 'j70') { this.buildJ70Foils(); this.buildHelm(); return; }
    if (D.DINGHY) { this.build470Foils(); this.buildHelm(); return; }
    // chiglia con bulbo e timone
    const keelMat = std(0x121212, 0.45);
    const fin = mesh(new THREE.BoxGeometry(0.12, 1.3, 0.9), keelMat); fin.position.y = -1.05; this.tilt.add(fin);
    const bulb = mesh(new THREE.CapsuleGeometry(0.2, 1.1, 6, 12), keelMat); bulb.rotation.x = Math.PI / 2; bulb.position.set(0, -1.56, 0.1); this.tilt.add(bulb);
    this.rudderPivot = new THREE.Group(); this.rudderPivot.position.z = D.RUDDER_Z; this.tilt.add(this.rudderPivot);
    const blade = mesh(new THREE.BoxGeometry(0.05, 1.25, 0.42), keelMat); blade.position.set(0, -0.6, 0.18); this.rudderPivot.add(blade);
    const stock = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), this.lineMat); stock.position.y = 0.45; this.rudderPivot.add(stock);
    this.buildHelm();
  }

  /** J/70: deriva a lama col bulbo tirato indietro, pala appesa a due cerniere dietro lo specchio di poppa. */
  buildJ70Foils() {
    const lead = std(0x2a2d31, 0.4), white = std(0xf2f2f2, 0.25);
    const fin = mesh(new THREE.BoxGeometry(0.09, 1.05, 0.52), lead); fin.position.set(0, -0.72, 0.05); this.tilt.add(fin);
    const bulb = mesh(new THREE.CapsuleGeometry(0.11, 0.85, 6, 12), lead); bulb.rotation.x = Math.PI / 2; bulb.scale.set(1.3, 1, 0.9);
    bulb.position.set(0, -1.28, 0.3); this.tilt.add(bulb);
    this.rudderPivot = new THREE.Group(); this.rudderPivot.position.z = D.RUDDER_Z; this.tilt.add(this.rudderPivot);
    const blade = mesh(new THREE.BoxGeometry(0.045, 1.45, 0.27), white); blade.position.set(0, -0.28, 0.13); this.rudderPivot.add(blade);
    const head = mesh(new THREE.BoxGeometry(0.09, 0.32, 0.2), std(0x1a1b1e, 0.4)); head.position.set(0, 0.5, 0.08); this.rudderPivot.add(head);
    for (const y of [0.12, 0.42]) { const g = mesh(new THREE.BoxGeometry(0.07, 0.04, 0.12), std(0xd1d1d1, 0.2, 1)); g.position.set(0, y, -0.02); this.rudderPivot.add(g); }
  }

  /** Moth: due montanti verticali con l'ala a T in fondo (quella davanti porta quasi tutto il peso, il flap sta sul bordo
   *  d'uscita), il castelletto del timone, il buttafuori con l'astina a prua. */
  buildMothFoils() {
    const carbon = std(0x16181b, 0.25, 0.15), steel = std(0xd1d1d1, 0.2, 1);
    const strut = foilBlade;
    const wing = foilWing;
    this.board = new THREE.Group(); this.board.position.set(0, 0, D.BOARD_Z); this.tilt.add(this.board);
    this.board.add(strut(0.1, -D.STRUT, 0.115)); const main = wing(0.98, 0.125); main.position.y = -D.STRUT; this.board.add(main);
    this.rudderPivot = new THREE.Group(); this.rudderPivot.position.z = D.RUDDER_Z; this.tilt.add(this.rudderPivot);
    this.rudderPivot.add(strut(0.46, -D.STRUT + 0.03, 0.095)); const aft = wing(0.78, 0.105); aft.position.y = -D.STRUT + 0.03; this.rudderPivot.add(aft);
    // castelletto carenato: un guscio di carbonio che si stringe dallo specchio al timone, e due tubi in basso
    const box = [], w0 = halfBeam(1) * 0.9, z0 = HL - 0.01, z1 = D.RUDDER_Z - 0.05;
    for (const [w, y0, y1, z] of [[w0, 0.24, sheer(1) - 0.01, z0], [0.02, 0.33, 0.44, z1]]) box.push(-w, y1, z, w, y1, z, w * 0.75, y0, z, -w * 0.75, y0, z);
    this.tilt.add(mesh(geometry(box.concat(), [0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4, 4, 7, 6, 4, 6, 5]), new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.25, metalness: 0.15, side: THREE.DoubleSide, flatShading: true })));
    for (const sd of [-1, 1]) this.tilt.add(rod(V(sd * w0 * 0.6, 0.07, z0), V(0, 0.16, z1), 0.009, carbon));
    for (const y of [0.42, 0.16]) { const g = mesh(new THREE.BoxGeometry(0.03, 0.03, 0.09), steel); g.position.set(0, y, D.RUDDER_Z - 0.05); this.tilt.add(g); }
    // buttafuori e astina: la muove update, con la punta sempre sull'acqua
    this.tilt.add(rod(V(0, 0.33, -HL + 0.3), V(0, 0.4, -HL - 0.42), 0.011, carbon));
    this.wand = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), std(0xe8e23a, 0.5)); this.tilt.add(this.wand);
  }

  /** 470 e Laser 4000: deriva a lama tutta giu' (1 m sotto lo scafo), pala appesa fuori dallo specchio di poppa. La lama del
   *  4000 e' dritta e sporge dalla scassa, perche' si sfila verso l'alto. */
  build470Foils() {
    const foil = (top, bottom, w0, w1, back, thick, mat) => {
      const sh = new THREE.Shape([[0, top], [w0, top], [back + w1, bottom + 0.04], [back + w1 - 0.05, bottom], [back + 0.05, bottom], [back, bottom + 0.05]].map(([x, y]) => new THREE.Vector2(x, y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.008, bevelSegments: 2 });
      const m = mesh(g, mat); m.rotation.y = -Math.PI / 2; return m;                  // x della sagoma = verso poppa
    };
    const white = std(0xf4f4f2, 0.25), dark = std(0x23262b, 0.4);
    // ruota intorno al perno, in basso e avanti nella scassa: alzandola la punta va verso poppa
    this.board = new THREE.Group(); this.board.position.set(0, 0, D.BOARD_Z ?? -0.26); this.tilt.add(this.board);
    const plate = D.BOARD_UP ? foil(0.4, -(D.BOARD_L ?? 1.12), 0.33, 0.27, 0.03, 0.022, white) : foil(0.1, -1.1, 0.46, 0.29, 0.1, 0.018, white); plate.position.set(0.009, 0, -0.08);
    if (D.TWIN) { const lama = foilBlade(0.4, -D.BOARD_L, 0.36, 0.2, true); lama.position.z = 0.06; this.board.add(lama); } else this.board.add(plate);
    this.rudderPivot = new THREE.Group(); this.rudderPivot.position.z = D.RUDDER_Z; this.tilt.add(this.rudderPivot);
    const blade = foil(0.12, -(D.RUD_L ?? 0.74), 0.25, 0.22, 0.03, 0.016, white); blade.position.set(0.008, 0, -0.02);
    if (D.TWIN) {
      // pala a goccia dentro una cassetta di carbonio dagli spigoli tondi
      const pala = foilBlade(0.46, -D.RUD_L, 0.25, 0.2, true); pala.position.z = 0.07; this.rudderPivot.add(pala);
      const box = mesh(new THREE.CapsuleGeometry(0.1, 0.16, 6, 16).scale(0.34, 1, 1.15), std(0x17181b, 0.3, 0.1)); box.position.set(0, 0.24, 0.05); this.rudderPivot.add(box);
    } else this.rudderPivot.add(blade);
    if (!D.TWIN) for (const sd of [-1, 1]) { const cheek = mesh(new THREE.BoxGeometry(0.012, 0.36, 0.2), dark); cheek.position.set(sd * 0.022, 0.24, 0.07); this.rudderPivot.add(cheek); }
    for (const y of [0.1, 0.27]) { const g = mesh(new THREE.BoxGeometry(0.04, 0.025, 0.12), std(0xd1d1d1, 0.2, 1)); g.position.set(0, y, -0.05); this.rudderPivot.add(g); }
  }

  /** Barra con la prolunga, e la ruota su colonnina (opzione). */
  buildHelm() {
    this.tillerNode = new THREE.Group();
    const tiller = mesh(new THREE.BoxGeometry(D.CAMBER ? 0.03 : 0.05, D.CAMBER ? 0.03 : this.shape === 'j70' ? 0.045 : 0.06, TILLER_L), this.shape !== 'protagonist' ? std(0x17181b, 0.3) : std(0x8c5c2e, 0.4));
    tiller.position.set(0, TILLER_Y + 0.068, -TILLER_L / 2); tiller.rotation.x = -0.08;
    this.tillerNode.add(tiller); this.rudderPivot.add(this.tillerNode);
    // prolunga: asta nera con l'impugnatura in fondo, snodata in punta alla barra; la tiene il timoniere
    this.extension = mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 8), std(0x30343a, 0.35, 0.6));
    this.extGrip = mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 10), std(0x111111, 0.8));
    this.extJoint = mesh(new THREE.SphereGeometry(0.025, 10, 8), std(0x111111, 0.5));
    this.tilt.add(this.extension, this.extGrip, this.extJoint);
    // ruota su colonnina (opzione)
    const steel = std(0xd1d1d1, 0.2, 1);
    this.wheelNode = new THREE.Group();
    const pedestal = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 12), steel); pedestal.position.set(0, 0.68, 2.65); this.wheelNode.add(pedestal);
    const compass = mesh(new THREE.SphereGeometry(0.11, 16, 12), std(0x141414, 0.15)); compass.position.set(0, 1.1, 2.65); this.wheelNode.add(compass);
    this.wheelSpin = new THREE.Group(); this.wheelSpin.position.set(0, 0.95, 2.8); this.wheelNode.add(this.wheelSpin);
    this.wheelSpin.add(mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 40), steel));
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; this.wheelSpin.add(rod(V(0, 0, 0), V(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0), 0.015, steel)); }
    const mark = mesh(new THREE.BoxGeometry(0.06, 0.1, 0.06), std(0xdd2222, 0.5)); mark.position.y = 0.5; this.wheelSpin.add(mark);
    this.wheelNode.visible = false;
    this.tilt.add(this.wheelNode);
  }

  /** Coperta piatta con passavanti, pozzetto aperto a poppa, tuga bassa con oblo' tondi. */
  buildDeck() {
    if (D.WIND) { buildTop(this); return; }
    const zs = [];
    for (let i = 0; i <= 56; i++) zs.push(-HL + LOA * i / 56);
    zs.push(COCKPIT_Z); zs.sort((a, b) => a - b);
    const cols = 10, row = cols + 3, pos = [], idx = [];
    for (const z of zs) {
      const t = tAt(z), b = halfBeam(t) * 0.995, inner = Math.max(0, b - deckIn(t));
      const xs = [-b, -inner];
      for (let c = 1; c < cols; c++) xs.push(-inner + 2 * inner * c / cols);
      xs.push(inner, b);
      for (const x of xs) pos.push(x, deckY(t, x), z);
    }
    for (let k = 0; k < zs.length - 1; k++) {
      const cockpit = (zs[k] + zs[k + 1]) / 2 > COCKPIT_Z;
      for (let c = 0; c < row - 1; c++) {
        if (cockpit && c >= 1 && c < row - 2) continue;
        const a = k * row + c, b = a + 1, cc = a + row, d = cc + 1;
        idx.push(a, cc, b, b, cc, d);
      }
    }
    this.tilt.add(mesh(geometry(pos, idx), std(D.DECK_C ?? 0xd9d9d3, D.DECK_C ? 0.35 : 0.75)));
    // pozzetto: pagliolo, fianchi e paratia
    const cp = [], ci = [];
    const czs = zs.filter((z) => z >= COCKPIT_Z - 0.001);
    czs.forEach((z, k) => {
      const t = tAt(z), inner = halfBeam(t) * 0.995 - deckIn(t), top = deckY(t, inner);
      const low = inner * (D.FLOOR_K ?? 1);                    // i fianchi del pozzetto: dritti, o inclinati sul Laser 4000
      cp.push(-inner, top, z, -low, FLOOR_Y, z, low, FLOOR_Y, z, inner, top, z);
      if (k > 0) {
        const a = (k - 1) * 4, b = k * 4;
        ci.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2, a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      }
    });
    ci.push(0, 1, 3, 1, 2, 3);
    this.tilt.add(mesh(geometry(cp, ci), new THREE.MeshStandardMaterial({ color: D.PIT_C ?? 0xe6e6e6, roughness: 0.6, side: THREE.DoubleSide, flatShading: !!D.FLOOR_K })));
    if (D.RACK) {
      // coperchio invisibile: scrive solo la profondita', cosi' l'acqua e la schiuma non si vedono dentro il pozzetto basso
      const lp = [], li = [];
      czs.forEach((z, k) => { const x = halfBeam(tAt(z)) - 0.02, y = sheer(tAt(z)) - 0.01; lp.push(-x, y, z, x, y, z); if (k) { const q = k * 2; li.push(q - 2, q, q - 1, q - 1, q, q + 1); } });
      this.lid = new THREE.Mesh(geometry(lp, li), new THREE.MeshBasicMaterial({ colorWrite: false })); this.lid.renderOrder = 1; this.tilt.add(this.lid);
    }
    if (this.shape === 'j70') { this.buildJ70Deck(); return; }
    if (this.shape === 'd470') { this.build470Deck(); return; }
    if (D.TWIN) { this.build49Deck(); return; }
    if (D.SOLO) { this.buildMothDeck(); return; }
    if (D.RACK) { this.build4000Deck(); return; }
    // tuga bassa e arrotondata
    const shape = new THREE.Shape(), w = 1.45 / 2, h = 0.25, r = 0.15;
    shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r); shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h); shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
    // tuga: comincia poco davanti all'albero e arriva al pozzetto, come sulla Protagonist
    const cabinLen = COCKPIT_Z - (MAST_Z - 0.35) - 0.08;
    const cabinGeo = new THREE.ExtrudeGeometry(shape, { depth: cabinLen, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3 });
    const cabin = mesh(cabinGeo, std(0xf2f2f2, 0.25));
    cabin.position.set(0, 0.76, COCKPIT_Z - cabinLen - 0.08);
    this.tilt.add(cabin);
    const glass = std(0x0a0a0a, 0.08);
    const port = (x, y, z, axis) => {
      const p = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 16), glass);
      p.position.set(x, y, z);
      if (axis === 'z') p.rotation.x = Math.PI / 2; else p.rotation.z = Math.PI / 2;
      this.tilt.add(p);
    };
    for (const sd of [-1, 1]) {
      port(sd * 0.45, 0.86, COCKPIT_Z + 0.005, 'z');
      for (const z of [-0.55, 0.05]) port(sd * 0.795, 0.86, z, 'x');
    }
    const comp = mesh(new THREE.BoxGeometry(0.5, 0.62, 0.03), std(0x1f1f1f, 0.3)); comp.position.set(0, 0.66, COCKPIT_Z + 0.01); this.tilt.add(comp);
    // pulpiti: a poppa ai due angoli, a prua
    const steel = std(0xd1d1d1, 0.22, 1);
    for (const sd of [-1, 1]) {
      const pts = [V(sd * 1.05, 0.64, 2.94), V(sd * 1.05, 1.24, 3.04), V(sd * 0.95, 1.24, HL - 0.1), V(sd * 0.95, 0.62, HL - 0.05)];
      for (let i = 0; i < 3; i++) this.tilt.add(rod(pts[i], pts[i + 1], 0.014, steel));
    }
    const top = 1.42;
    this.tilt.add(rod(V(-0.42, 0.82, -2.82), V(-0.42, top, -2.92), 0.014, steel));
    this.tilt.add(rod(V(0.42, 0.82, -2.82), V(0.42, top, -2.92), 0.014, steel));
    this.tilt.add(rod(V(-0.42, top, -2.92), V(0, top, -HL + 0.2), 0.014, steel));
    this.tilt.add(rod(V(0.42, top, -2.92), V(0, top, -HL + 0.2), 0.014, steel));
  }

  /** J/70: tuga bassa che si stringe e scende verso prua, coi finestrini lunghi; tubo della chiglia sollevabile, trasto a
   *  traverso del pozzetto, due archetti a poppa e la draglia imbottita dove ci si appoggia sporgendosi. */
  buildJ70Deck() {
    const white = std(0xf2f2f2, 0.25), glass = std(0x0a0c10, 0.08), black = std(0x17181b, 0.4), steel = std(0xd1d1d1, 0.22, 1);
    // tuga: sezioni a trapezio dagli angoli tondi, dal pozzetto (alta 27 cm) a zero sulla coperta di prua
    const z0 = COCKPIT_Z, z1 = -1.9, K = 14, pos = [], idx = [];
    const rise = (q) => 0.27 * Math.pow(Math.max(0, 1 - q), 0.55) * (1 - 0.25 * q), half = (q) => 0.66 - 0.27 * q;
    const prof = [[-1, 0], [-0.95, 0.72], [-0.82, 0.97], [-0.4, 1.06], [0, 1.09], [0.4, 1.06], [0.82, 0.97], [0.95, 0.72], [1, 0]], P = prof.length;
    for (let k = 0; k <= K; k++) {
      const q = k / K, z = z0 + (z1 - z0) * q, w = half(q), t = tAt(z);
      for (const [u, v] of prof) pos.push(u * w, deckY(t, u * w) - 0.01 + v * rise(q), z);
      if (k) for (let c = 0; c < P - 1; c++) { const a = (k - 1) * P + c, b = k * P + c; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    for (let c = 1; c < P - 1; c++) idx.push(0, c + 1, c);
    const cab = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.25, side: THREE.DoubleSide });
    this.tilt.add(mesh(geometry(pos, idx), cab));
    const topY = (z) => { const q = (z - z0) / (z1 - z0); return deckY(tAt(z), 0) + 1.09 * rise(q); };
    for (const sd of [-1, 1]) {
      const a = V(sd * 0.612, deckY(tAt(-0.35), 0.6) + 0.13, -0.35), b = V(sd * 0.478, deckY(tAt(-1.2), 0.47) + 0.085, -1.2);
      const win = mesh(new THREE.BoxGeometry(0.02, 0.085, a.distanceTo(b)), glass);
      win.position.addVectors(a, b).multiplyScalar(0.5); win.lookAt(b); this.tilt.add(win);
      // rotaia del fiocco sul fianco della tuga
      const tl = tAt(D.CAR_Z), track = mesh(new THREE.BoxGeometry(0.03, 0.02, 0.5), black);
      track.position.set(sd * (halfBeam(tl) - D.CAR_IN), sheer(tl) + D.CAR_UP - 0.03, D.CAR_Z); this.tilt.add(track);
      const pad = rod(V(track.position.x, sheer(tl), D.CAR_Z), track.position, 0.03, white); this.tilt.add(pad);
      // archetto di poppa
      const x = sd * (halfBeam(1) - 0.06), xf = sd * (halfBeam(tAt(2.95)) - 0.06), y = sheer(1);
      const h = [V(xf, y, 2.95), V(xf, y + 0.3, 3.03), V(x, y + 0.3, HL - 0.1), V(x, y, HL - 0.04)];
      for (let i = 0; i < 3; i++) this.tilt.add(rod(h[i], h[i + 1], 0.013, steel));
      // draglia imbottita: dall'archetto a un candeliere corto, poi giu' alle lande
      const tp = tAt(1.35), px = sd * (halfBeam(tp) - 0.03), tf = tAt(-0.62), fx = sd * (halfBeam(tf) - 0.05);
      this.tilt.add(rod(V(px, sheer(tp), 1.35), V(px, sheer(tp) + 0.24, 1.35), 0.012, steel));
      this.tilt.add(rod(h[1], V(px, sheer(tp) + 0.23, 1.35), 0.007, black, 6), rod(V(px, sheer(tp) + 0.23, 1.35), V(fx, sheer(tf) + 0.1, -0.62), 0.018, black, 8));
      this.tilt.add(rod(V(sd * 0.03, 0.79, -3.2), V(sd * (halfBeam(tAt(-1.0)) - 0.03), sheer(tAt(-1.0)) + 0.02, -1.0), 0.01, white, 6));   // falchetta di prua
    }
    // boccaporto di prua, tambuccio e porta della cabina
    const hatch = mesh(new THREE.BoxGeometry(0.44, 0.03, 0.42), glass); hatch.position.set(0, topY(-1.55) + 0.012, -1.55); hatch.rotation.x = 0.16; this.tilt.add(hatch);
    const slide = mesh(new THREE.BoxGeometry(0.6, 0.04, 0.52), white); slide.position.set(0, topY(-0.45) + 0.015, -0.45); slide.rotation.x = 0.06; this.tilt.add(slide);
    const door = mesh(new THREE.BoxGeometry(0.52, 0.55, 0.03), glass); door.position.set(0, 0.6, COCKPIT_Z + 0.012); this.tilt.add(door);
    // tubo della chiglia e poggiapiedi al centro del pozzetto
    const trunk = mesh(new THREE.BoxGeometry(0.2, 0.2, MS_Z - COCKPIT_Z), white); trunk.position.set(0, FLOOR_Y + 0.09, (MS_Z + COCKPIT_Z) / 2); this.tilt.add(trunk);
    const cap = mesh(new THREE.BoxGeometry(0.24, 0.05, 0.6), black); cap.position.set(0, FLOOR_Y + 0.2, COCKPIT_Z + 0.36); this.tilt.add(cap);
    // trasto della randa
    const w = halfBeam(tAt(MS_Z)) * 0.995 - SIDE_DECK;
    const bar = mesh(new THREE.BoxGeometry(2 * w, 0.045, 0.045), black); bar.position.set(0, MS_Y - 0.02, MS_Z); this.tilt.add(bar);
  }

  /** 470: paraonde a V davanti all'albero, scassa della deriva, panca a traverso con la scotta della randa, cinghie dove
   *  si infilano i piedi, antiscivolo sulle casse e bottazzo grigio tutto intorno. */
  build470Deck() {
    const white = std(0xf4f4f2, 0.3), grey = std(0xb9bec2, 0.9), black = std(0x1b1c1f, 0.7), add = (m) => { this.tilt.add(m); return m; };
    const box = (w, h, l, x, y, z, mat) => { const m = mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); return add(m); };
    const innerAt = (z) => { const t = tAt(z); return halfBeam(t) * 0.995 - deckIn(t); };
    for (const sd of [-1, 1]) {
      // paraonde: dal centro (davanti all'albero) indietro verso il bordo
      const a = V(0, deckY(tAt(-1.2), 0) + 0.03, -1.2), zb = -0.72, tb = tAt(zb), b = V(sd * (halfBeam(tb) - 0.1), sheer(tb) + 0.05, zb);
      const w = mesh(new THREE.BoxGeometry(0.025, 0.13, a.distanceTo(b) + 0.02), white); w.position.addVectors(a, b).multiplyScalar(0.5); w.lookAt(b); add(w);
      // antiscivolo dove ci si siede e dove si puntano i piedi al trapezio
      const pos = [], idx = [], N = 14;
      for (let k = 0; k <= N; k++) {
        const z = -0.55 + 2.6 * k / N, t = tAt(z), x1 = sd * (halfBeam(t) - 0.05), x0 = sd * (innerAt(z) + 0.05);
        pos.push(x0, deckY(t, x0) + 0.006, z, x1, deckY(t, x1) + 0.006, z);
        if (k) { const q = (k - 1) * 2; if (sd > 0) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
      add(mesh(geometry(pos, idx), grey, false));
      // cinghie per i piedi, tese lungo il pozzetto
      add(rod(V(sd * 0.13, 0.27, 0.86), V(sd * 0.17, 0.2, 2.15), 0.014, black, 6));
      // bottazzo
      const line = []; for (let k = 0; k <= 30; k++) { const t = k / 30; line.push(V(sd * (halfBeam(t) + 0.004), sheer(t) - 0.012, -HL + LOA * t)); }
      add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 60, 0.017, 6), std(0x3a4048, 0.6)));
      // passascotte del fiocco
      const tl = tAt(D.CAR_Z), blk = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 12), black);
      blk.rotation.z = Math.PI / 2; blk.position.set(sd * (halfBeam(tl) - D.CAR_IN), sheer(tl) + D.CAR_UP - 0.01, D.CAR_Z); add(blk);
    }
    // scassa della deriva e panca a traverso
    box(0.075, 0.22, 1.25, 0, FLOOR_Y + 0.11, 0.12, white); box(0.09, 0.02, 1.27, 0, FLOOR_Y + 0.23, 0.12, black);
    box(2 * innerAt(MS_Z) + 0.02, 0.05, 0.17, 0, MS_Y - 0.03, MS_Z, white);
  }

  /** Laser 4000: le terrazze, il fondo antiscivolo, la scassa corta della lama, le cinghie, la bocca ad arco del gennaker. */
  build4000Deck() {
    const black = std(0x17181b, 0.55), foam = std(0x3a3f46, 0.85), grey = std(0x6d747b, 0.9), hullC = std(D.DECK_C, 0.35), add = (m) => { this.tilt.add(m); return m; };
    const cloth = new THREE.MeshStandardMaterial({ color: 0x8b9095, roughness: 0.95, side: THREE.DoubleSide }), K = D.RACK;
    const hb = (z) => halfBeam(tAt(z)), sh = (z) => sheer(tAt(z)), box = (w, h, l, x, y, z, mat) => { const m = mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); return add(m); };
    const tube = (z) => V(K.x, sh(z) + K.up, z);
    for (const sd of [-1, 1]) {
      const at = (v) => V(sd * v.x, v.y, v.z), r = 0.027, a = at(tube(K.z0)), b = at(tube(K.z1));
      // tubo fuori bordo: imbottito dove ci si siede, nudo alle estremita', coi tappi
      add(rod(a, b, r, black, 12)); add(rod(a.clone().lerp(b, 0.07), a.clone().lerp(b, 0.9), r + 0.009, foam, 12));
      for (const [e, f] of [[a, b], [b, a]]) add(rod(e, e.clone().lerp(f, 0.015), r + 0.006, std(0x0c0d0f, 0.5), 12));
      for (const z of K.arms) {
        // braccio: dal centro del pozzetto, sopra la falchetta, fino al tubo; il pezzo di dentro e' la guida in cui scorre
        const end = at(tube(z)), root = V(sd * 0.1, FLOOR_Y + 0.07, z);
        add(rod(root, end, 0.021, black, 10)); add(rod(root, root.clone().lerp(end, 0.42), 0.028, std(0xb9bec3, 0.35, 0.7), 10));
        const cuff = end.clone().lerp(root, 0.05); add(rod(end, cuff, 0.034, black, 10));
      }
      // telo: gira sul tubo e scende verso l'interno, un po' in bando, fino al fianco del pozzetto
      const [z0, z1] = K.cloth, N = 10, M = 9, pos = [], idx = [];
      for (let k = 0; k <= N; k++) for (let m = 0; m <= M; m++) {
        const z = z0 + (z1 - z0) * k / N, u = m / M, o = tube(z), xi = hb(z) - 0.1, yi = sh(z) - 0.03;
        pos.push(sd * (o.x + 0.02 + (xi - o.x - 0.02) * u), o.y + 0.04 + (yi - o.y - 0.04) * u - 0.05 * Math.sin(Math.PI * u) * (1 + 0.25 * Math.sin(k * 1.9)), z);
        if (k && m) { const q = k * (M + 1) + m, w = q - M - 1; idx.push(w - 1, w, q, w - 1, q, q - 1); }
      }
      add(mesh(geometry(pos, idx), cloth));
      // cimette che tengono teso il telo
      for (const z of [z0 + 0.06, (z0 + z1) / 2, z1 - 0.06]) add(rod(V(sd * (hb(z) - 0.1), sh(z) - 0.03, z), V(sd * (hb(z) - 0.2), sh(z) - 0.13, z), 0.005, black, 5));
      // falchetta tonda, cinghie, passascotte del fiocco
      const line = []; for (let k = 0; k <= 30; k++) { const t = k / 30; line.push(V(sd * (halfBeam(t) - 0.008), sheer(t) + 0.004, -HL + LOA * t)); }
      add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 60, 0.02, 8), hullC));
      add(rod(V(sd * 0.12, 0.23, 0.35), V(sd * 0.16, 0.2, 2.1), 0.014, black, 6));
      const tl = tAt(D.CAR_Z), blk = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 12), black);
      blk.rotation.z = Math.PI / 2; blk.position.set(sd * (halfBeam(tl) - D.CAR_IN), sheer(tl) + D.CAR_UP - 0.01, D.CAR_Z); add(blk);
      add(rod(V(blk.position.x, sheer(tl) - 0.12, D.CAR_Z), blk.position.clone(), 0.012, black, 6));
    }
    // pagliolo antiscivolo, scassa della lama, trave dell'albero
    box(0.5, 0.008, 2.7, 0, FLOOR_Y + 0.006, 0.85, grey); box(0.1, 0.24, 0.52, 0, FLOOR_Y + 0.12, -0.17, hullC); box(0.11, 0.02, 0.54, 0, FLOOR_Y + 0.25, -0.17, black);
    box(2 * hb(MAST_Z) - 0.16, 0.06, 0.12, 0, sh(MAST_Z) - 0.06, MAST_Z, hullC);
    // bocca del gennaker: un arco sulla prua, buia dentro, e la calza nera che va verso il pozzetto
    const zm = -1.86, ym = deckY(tAt(zm), 0) - 0.02, prof = [];
    for (let k = 0; k <= 10; k++) { const q = Math.PI * k / 10; prof.push([0.17 * Math.cos(q), 0.13 * Math.sin(q)]); }
    const hp = [], hi = [];
    for (let j = 0; j <= 6; j++) for (const [x, y] of prof) { const u = j / 6, k = 1 - 0.85 * u * u; hp.push(x * (1 + 0.15 * u), ym + y * k + (deckY(tAt(zm + 0.55 * u), 0) - 0.02 - ym) * u, zm + 0.55 * u); }
    for (let j = 1; j <= 6; j++) for (let k = 1; k <= 10; k++) { const q = j * 11 + k, w = q - 11; hi.push(w - 1, q - 1, q, w - 1, q, w); }
    const hood = new THREE.MeshStandardMaterial({ color: D.DECK_C, roughness: 0.35, side: THREE.DoubleSide }); add(mesh(geometry(hp, hi), hood));
    add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prof.map(([x, y]) => V(x, ym + y, zm))), 24, 0.018, 8), hullC));
    const dark = mesh(new THREE.CircleGeometry(0.16, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x08090a })); dark.scale.y = 0.78; dark.rotation.y = Math.PI; dark.position.set(0, ym, zm + 0.02); add(dark);
    const sock = [], si = []; for (let k = 0; k <= 8; k++) { const z = -1.38 + 0.42 * k / 8, t = tAt(z); for (const x of [-0.2, 0, 0.2]) sock.push(x, deckY(t, x) + (x ? 0.006 : 0.035), z); if (k) for (const m of [0, 1]) { const q = k * 3 + m, w = q - 3; si.push(w, q, q + 1, w, q + 1, w + 1); } }
    add(mesh(geometry(sock, si), new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.95, side: THREE.DoubleSide })));
  }

  /** 49er: le ali piene col bordo nero, la calza fluorescente del gennaker in coperta, la rotaia del fiocco, il castelletto del timone. */
  build49Deck() {
    const black = std(0x17181b, 0.55), pad = std(0x1d1f23, 0.9), grey = std(0x9aa0a6, 0.5), dark = std(0x23262b, 0.35), K = D.RACK, add = (m) => { this.tilt.add(m); return m; };
    const panel = new THREE.MeshStandardMaterial({ color: 0xf3f4f3, roughness: 0.35, side: THREE.DoubleSide }), rail = std(0x33383e, 0.75);
    const top = new THREE.MeshStandardMaterial({ map: s49Wing(), roughness: 0.55, side: THREE.DoubleSide });
    const hb = (z) => halfBeam(tAt(z)), sh = (z) => sheer(tAt(z)), curve = (pts, r, mat, n = 40) => add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 8), mat));
    // ala: u da 0 (falchetta) a 1 (bordo), v da prua a poppa; dietro e' scavata, con la punta esterna che va oltre lo specchio
    const wing = (sd, u, v, dy = 0) => {
      const z0 = K.z0 - 0.12 * (1 - u), z1 = 2.2 + (K.z1 - 2.2) * u ** 2.4, z = z0 + (z1 - z0) * v, zh = Math.min(z, HL), h = hb(zh) - 0.03;
      return V(sd * (h + (K.x - h) * u), sh(zh) + 0.012 + K.up * u ** 0.9 + dy, z);
    };
    const N = 16, M = 8;
    for (const sd of [-1, 1]) {
      for (const dy of [0, -0.045]) {
        const pos = [], idx = [], uv = [];
        for (let k = 0; k <= N; k++) for (let m = 0; m <= M; m++) { const p = wing(sd, m / M, k / N, dy); pos.push(p.x, p.y, p.z); uv.push(m / M, 1 - k / N); if (k && m) { const q = k * (M + 1) + m, w = q - M - 1; if ((sd > 0) === (dy === 0)) idx.push(w - 1, q, w, w - 1, q - 1, q); else idx.push(w - 1, w, q, w - 1, q, q - 1); } }
        add(mesh(geometry(pos, idx, uv), dy ? panel : top));
      }
      const edge = (f) => Array.from({ length: 13 }, (_, k) => f(k / 12));
      curve(edge((k) => wing(sd, 1, k, -0.022)), 0.027, rail); curve(edge((k) => wing(sd, k, 0, -0.022)), 0.026, rail); curve(edge((k) => wing(sd, k, 1, -0.022)), 0.024, panel);
      for (const [v, r] of [[0, 0.028], [1, 0.028]]) { const cap = mesh(new THREE.SphereGeometry(r, 12, 8), rail); cap.position.copy(wing(sd, 1, v, -0.022)); add(cap); }
      // antiscivolo dove si puntano i piedi, listello all'attacco e due puntoni sotto
      const gp = [], gi = []; for (let k = 0; k <= 10; k++) for (const u of [0.72, 0.96]) { const p = wing(sd, u, 0.06 + 0.82 * k / 10, 0.004); gp.push(p.x, p.y, p.z); if (k && u > 0.9) { const q = k * 2 + 1; if (sd > 0) gi.push(q - 3, q - 1, q - 2, q - 2, q - 1, q); else gi.push(q - 3, q - 2, q - 1, q - 2, q, q - 1); } }
      add(mesh(geometry(gp, gi), std(0xb9bfc4, 0.95), false));
      add(rod(wing(sd, 0.03, 0.08, 0.02), wing(sd, 0.03, 0.92, 0.02), 0.014, grey));
      for (const v of [0.12, 0.7]) { const p = wing(sd, 0.6, v, -0.05); add(rod(p, V(sd * (hb(Math.min(p.z, HL)) - 0.02), 0.2, Math.min(p.z, HL - 0.05)), 0.014, black)); }
      // falchetta, cinghia
      const line = []; for (let k = 0; k <= 30; k++) { const t = k / 30; line.push(V(sd * (halfBeam(t) - 0.008), sheer(t) + 0.002, -HL + LOA * t)); }
      curve(line, 0.016, panel, 60);
      add(rod(V(sd * 0.3, FLOOR_Y + 0.03, 0.5), V(sd * 0.34, FLOOR_Y + 0.03, 2.2), 0.012, black, 6));
      // castelletto del timone
      add(rod(V(sd * 0.42, 0.33, HL - 0.03), V(0, 0.3, D.RUDDER_Z - 0.05), 0.016, dark)); add(rod(V(sd * 0.3, 0.06, HL - 0.04), V(0, 0.13, D.RUDDER_Z - 0.05), 0.014, dark));
    }
    // rotaia curva del fiocco, da un bordo all'altro
    const zt = D.CAR_Z, tr = Array.from({ length: 11 }, (_, k) => { const u = k / 5 - 1, z = zt - 0.05 + 0.09 * u * u; return V(u * (hb(zt) - 0.09), sh(zt) + 0.07 + 0.02 * (1 - u * u), z); });
    curve(tr, 0.014, black); for (const p of [tr[0], tr[10]]) add(rod(V(p.x, sh(zt) - 0.02, p.z), p, 0.014, black));
    // antiscivolo sul fondo del pozzetto, ai due lati della lama
    const grip = new THREE.MeshStandardMaterial({ map: gripTexture(), roughness: 0.95 });
    for (const sd of [-1, 1]) { const m = mesh(new THREE.PlaneGeometry(0.3, 1.7), grip, false); m.rotation.x = -Math.PI / 2; m.position.set(sd * 0.24, FLOOR_Y + 0.014, 1.38); add(m); }
    // piede dell'albero e lande delle sartie
    const step = mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.05, 20), black); step.position.set(0, deckY(tAt(MAST_Z), 0) + 0.02, MAST_Z); add(step);
    for (const sd of [-1, 1]) add(rod(V(sd * (hb(D.CHAIN_Z) - 0.04), sh(D.CHAIN_Z) - 0.02, D.CHAIN_Z), V(sd * (hb(D.CHAIN_Z) - 0.05), sh(D.CHAIN_Z) + 0.1, D.CHAIN_Z), 0.009, std(0xd1d1d1, 0.2, 1)));
    // scassa della lama
    const slot = mesh(new THREE.BoxGeometry(0.06, 0.012, 0.42), black); slot.position.set(0, FLOOR_Y + 0.008, D.BOARD_Z + 0.08); add(slot);
    // calza: dalla bocca a prua passa accanto all'albero e finisce nel pozzetto; fluorescente alle estremita', di rete in mezzo
    const fluo = new THREE.MeshStandardMaterial({ color: 0xd8f51a, emissive: 0x4a5600, roughness: 0.6, side: THREE.DoubleSide }), net = new THREE.MeshStandardMaterial({ color: 0xdde3de, roughness: 0.7, side: THREE.DoubleSide });
    const zs0 = -1.82, zs1 = 0.1, sock = (v, a) => { const z = zs0 + (zs1 - zs0) * v, w = Math.min(0.25 - 0.17 * v, hb(z) - 0.04), x = -0.2 * v ** 0.8 + w * Math.cos(a); return V(x, deckY(tAt(z), x) + 0.008 + (0.13 - 0.07 * v) * Math.sin(a), z); };
    for (const [v0, v1, mat] of [[0, 0.12, fluo], [0.12, 0.55, net], [0.55, 0.64, fluo], [0.64, 0.8, net], [0.8, 1, fluo]]) {
      const pos = [], idx = []; for (let k = 0; k <= 4; k++) for (let m = 0; m <= 8; m++) { const p = sock(v0 + (v1 - v0) * k / 4, Math.PI * m / 8); pos.push(p.x, p.y, p.z); if (k && m) { const q = k * 9 + m, w = q - 9; idx.push(w - 1, q, w, w - 1, q - 1, q); } }
      add(mesh(geometry(pos, idx), mat));
    }
    for (const a of [0, Math.PI]) curve(Array.from({ length: 9 }, (_, k) => sock(k / 8, a)), 0.012, black);
    curve(Array.from({ length: 9 }, (_, k) => sock(0, Math.PI * k / 8)), 0.018, panel);
    const mouth = mesh(new THREE.CircleGeometry(0.235, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x08090a })); mouth.scale.y = 0.55; mouth.rotation.y = Math.PI; mouth.position.set(0, deckY(tAt(zs0), 0) - 0.01, zs0 + 0.02); add(mouth);
    // fazzoletto fluorescente davanti alla bocca, fino alla prua
    add(mesh(geometry([-0.17, deckY(tAt(-1.9), 0.17) + 0.012, -1.9, 0.17, deckY(tAt(-1.9), 0.17) + 0.012, -1.9, 0, deckY(tAt(-2.26), 0) + 0.012, -2.26], [0, 1, 2]), fluo, false));
  }

  /** Moth: le ali sono reti tese su tubi di carbonio che salgono verso fuori, piu' larghe a poppa, coi cuscini gonfiabili neri
   *  sotto il bordo dove ci si siede. */
  buildMothDeck() {
    const black = std(0x17181b, 0.3, 0.1), pad = std(0x202227, 0.85), K = D.RACK, add = (m) => { this.tilt.add(m); return m; };
    const net = new THREE.MeshStandardMaterial({ map: mothNet(), roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }), air = std(0xe3e6e8, 0.45);
    const hb = (z) => halfBeam(tAt(z)), sh = (z) => sheer(tAt(z)), curve = (pts, r, mat, n = 32) => add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 10), mat));
    // u da 0 (scafo) a 1 (bordo), v da prua a poppa: il bordo e' piu' corto davanti
    const wing = (sd, u, v, dy = 0) => { const z0 = K.z0 + 0.36 * u, z = z0 + (K.z1 - z0) * v, h = hb(z) - 0.01; return V(sd * (h + (K.x - h) * u), sh(z) + 0.01 + K.up * u - 0.03 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + dy, z); };
    const N = 12, M = 8, edge = (f) => Array.from({ length: 9 }, (_, k) => f(k / 8));
    for (const sd of [-1, 1]) {
      const pos = [], idx = [], uv = [];
      for (let k = 0; k <= N; k++) for (let m = 0; m <= M; m++) { const p = wing(sd, m / M, k / N); pos.push(p.x, p.y, p.z); uv.push(m / M, k / N); if (k && m) { const q = k * (M + 1) + m, w = q - M - 1; if (sd > 0) idx.push(w - 1, q, w, w - 1, q - 1, q); else idx.push(w - 1, w, q, w - 1, q, q - 1); } }
      add(mesh(geometry(pos, idx, uv), net));
      for (const v of [0, 1]) { curve(edge((k) => wing(sd, k, v, -0.012 + (v ? 0 : 0.03 * Math.sin(Math.PI * k)))), v ? 0.016 : 0.021, black); add(rod(wing(sd, 0.62, v, -0.02), V(sd * hb(wing(sd, 0, v).z) * 0.9, 0.12, wing(sd, 0, v).z), 0.011, black)); }
      curve(edge((k) => wing(sd, 1, k, -0.012)), 0.019, black);
      // cuscino sotto il bordo, cinghie per i piedi, fasce scure di rinforzo della rete
      const a = wing(sd, 0.95, 0.05, -0.075), b = wing(sd, 0.95, 0.97, -0.075), p = mesh(new THREE.CapsuleGeometry(0.052, a.distanceTo(b) - 0.12, 8, 18), air);
      p.position.addVectors(a, b).multiplyScalar(0.5); p.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); add(p);
      // manovre correnti: due cime colorate che girano sulla rete fino al bordo
      for (const [v, u, col] of [[0.34, 0.8, 0x2f9e4f], [0.42, 0.8, 0xc9252f]]) add(rod(wing(sd, 0.02, v - 0.2, 0.012), wing(sd, u, v, 0.012), 0.004, std(col, 0.7), 5));
      for (const u of [0.3, 0.42]) add(rod(wing(sd, u, 0.2, 0.035), wing(sd, u, 0.9, 0.035), 0.01, pad, 6));
      for (const [u0, u1] of [[0, 0.07], [0.86, 0.99]]) { const q = [], t = []; for (let k = 0; k <= 8; k++) for (const u of [u0, u1]) { const w = wing(sd, u, k / 8, 0.004); q.push(w.x, w.y, w.z); if (k && u === u1) { const n = k * 2 + 1; if (sd > 0) t.push(n - 3, n - 1, n - 2, n - 2, n - 1, n); else t.push(n - 3, n - 2, n - 1, n - 2, n, n - 1); } } add(mesh(geometry(q, t), pad, false)); }
    }
  }

  buildRig() {
    const j70 = this.shape === 'j70', d470 = !!D.DINGHY;
    const paint = j70 || D.TWIN || D.SOLO || D.DARK_RIG ? std(0x17181b, 0.25, 0.2) : d470 ? std(0xb4b9be, 0.35, 0.7) : std(0xededed, 0.3, 0.2), mz = MAST_Z;
    this.rig = this.sleeve = null;                            // cambiando barca non resta la tasca di quella di prima
    // tasca d'inferitura: gira con la vela, la aggiorna updateMain
    const pocket = () => {
      const n = SLEEVE_R + 1, idx = [];
      for (let r = 1; r < n; r++) for (let m = 0; m < SLEEVE_M; m++) { const a = (r - 1) * SLEEVE_M + m, b = (r - 1) * SLEEVE_M + (m + 1) % SLEEVE_M; idx.push(a, b, a + SLEEVE_M, b, b + SLEEVE_M, a + SLEEVE_M); }
      const s = mesh(geometry(new Array(n * SLEEVE_M * 3).fill(0), idx), new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.55, side: THREE.DoubleSide }));
      s.frustumCulled = false; return s;
    };
    if (D.WIND) {
      buildWindRig(this, pocket());
      this.reefBundle = mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), paint); return;
    }
    if (D.BEND) {
      const pts = Array.from({ length: 12 }, (_, k) => { const y = FLOOR_Y + (D.MAST_TOP - FLOOR_Y) * k / 11; return V(0, y, mz + D.BEND(y)); });
      this.tilt.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, D.MAST_R, 12), paint));
      if (D.SOLO) { this.sleeve = pocket(); this.tilt.add(this.sleeve); }
    } else this.tilt.add(rod(V(0, j70 ? 0.9 : d470 ? FLOOR_Y : 1.0, mz), V(0, D.MAST_TOP, mz), D.MAST_R ?? 0.06, paint, 12));
    if (j70) {
      // una crocetta inclinata verso poppa, paterazzo sdoppiato in basso, asta in testa che lo tiene lontano dalla randa
      for (const s of [-1, 1]) {
        const chain = V(s * 0.98, 0.68, mz + 0.38), sp = V(s * 0.74, 4.5, mz + 0.3), hounds = V(0, STAY1.y, mz);
        this.tilt.add(rod(V(0, 4.5, mz), sp, 0.018, paint));
        for (const [a, b] of [[chain, sp], [sp, hounds], [chain, V(0, 4.4, mz)]]) this.tilt.add(rod(a, b, 0.005, this.lineMat, 5));
        this.tilt.add(rod(V(0, 2.6, HL - 0.55), V(s * (halfBeam(1) - 0.05), sheer(1), HL - 0.05), 0.005, this.lineMat, 5));
      }
      const crane = V(0, D.MAST_TOP + 0.02, mz + 0.42);
      this.tilt.add(rod(V(0, D.MAST_TOP - 0.06, mz), crane, 0.02, paint));
      this.tilt.add(rod(crane, V(0, 2.6, HL - 0.55), 0.005, this.lineMat, 5));
    } else if (D.SOLO) {
      // Moth: una crocetta, sartie alla radice delle ali
      for (const s of [-1, 1]) {
        const chain = V(s * 0.5, 0.58, -0.12), y = 2.5, z = mz + D.BEND(y), sp = V(s * 0.34, y + 0.03, z + 0.1);
        this.tilt.add(rod(V(0, y, z), sp, 0.01, paint));
        for (const [p, q] of [[chain, sp], [sp, STAY1]]) this.tilt.add(rod(p, q, 0.003, this.lineMat, 5));
      }
    } else if (D.TWIN) {
      // 49er: albero di carbonio, due ordini di crocette e quattro cavi del trapezio (due per lato)
      this.trapWire = []; this.trapHandle = [];
      for (let n = 0; n < 2; n++) for (const s of [-1, 1]) {
        const wire = mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5), this.lineMat), handle = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.12, 8), std(n ? 0xd8f51a : 0xd8262c, 0.5));
        this.trapWire.push(wire); this.trapHandle.push(handle); this.tilt.add(wire, handle);
      }
      for (const s of [-1, 1]) {
        const tc = tAt(D.CHAIN_Z), chain = V(s * (halfBeam(tc) - 0.04), sheer(tc) + 0.03, D.CHAIN_Z), a = V(s * 0.44, 3.1, mastZ(3.1) + 0.16), b = V(s * 0.36, 5, mastZ(5) + 0.13);
        this.tilt.add(rod(V(0, 3.1, mastZ(3.1)), a, 0.011, paint), rod(V(0, 5, mastZ(5)), b, 0.01, paint));
        for (const [p, q] of [[chain, a], [a, b], [b, STAY1], [chain, V(0, 3, mastZ(3))], [b, V(0, 7.6, mastZ(7.6))]]) this.tilt.add(rod(p, q, 0.004, this.lineMat, 5));
      }
    } else if (d470) {
      // una crocetta, sartie e i cavi del trapezio (li muove updateTrapeze); niente paterazzo
      this.trapWire = []; this.trapHandle = [];
      for (const s of [-1, 1]) {
        const tc = tAt(-0.43), chain = V(s * (halfBeam(tc) - 0.05), sheer(tc) + 0.03, -0.43), mid = STAY1.y * 0.557, sp = V(s * 0.42, mid, mz + 0.14);
        this.tilt.add(rod(V(0, mid, mz), sp, 0.011, paint), rod(chain, sp, 0.004, this.lineMat, 5), rod(sp, V(0, STAY1.y, mz), 0.004, this.lineMat, 5));
        const wire = mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5), this.lineMat), handle = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.12, 8), std(0xd8262c, 0.5));
        this.trapWire.push(wire); this.trapHandle.push(handle); this.tilt.add(wire, handle);
      }
    } else {
    for (const s of [-1, 1]) {
      const chain = V(s * 1.1, 0.72, mz + 0.35), sp1 = V(s * 0.72, 4.0, mz + 0.18), sp2 = V(s * 0.48, 7.0, mz + 0.12);
      this.tilt.add(rod(V(0, 4.0, mz), sp1, 0.018, paint));
      this.tilt.add(rod(V(0, 7.0, mz), sp2, 0.015, paint));
      for (const [a, b] of [[chain, sp1], [sp1, sp2], [sp2, V(0, STAY1.y, mz)], [chain, V(0, 4.0, mz)], [sp1, V(0, 7.0, mz)]]) {
        this.tilt.add(rod(a, b, 0.005, this.lineMat, 5));
      }
    }
      this.tilt.add(rod(V(0, HEAD_Y + 0.15, mz), V(0, 0.62, HL - 0.05), 0.006, this.lineMat, 5));
    }
    this.tilt.add(rod(STAY0, STAY1, 0.007, this.lineMat, 5));
    // boma bianco col nome della scuola sui due lati (la scritta la mette setStyle)
    this.boomPivot = new THREE.Group(); this.boomPivot.position.set(0, BOOM_Y - 0.05, mz); this.tilt.add(this.boomPivot);
    const plain = std(j70 || D.TWIN || D.SOLO ? 0x17181b : d470 ? 0xb4b9be : 0xf2f2f2, 0.3);
    this.boomMats = [0.42, 0.58].map((c) => [new THREE.MeshStandardMaterial({ roughness: 0.3 }), c]);
    const boom = mesh(new THREE.BoxGeometry(D.SOLO ? 0.045 : d470 ? 0.055 : 0.08, d470 ? 0.075 : j70 ? 0.11 : 0.14, D.BOOM_L), [this.boomMats[0][0], this.boomMats[1][0], plain, plain, plain, plain]);
    boom.position.z = D.BOOM_L / 2 - 0.005;
    this.boomPivot.add(boom);
    // vang sotto il boma; sul Laser 4000 e' un puntone sopra il boma, che lascia libero il pozzetto
    if (D.SOLO) for (const s of [-1, 1]) this.boomPivot.add(rod(V(s * 0.03, -0.03, 0.85), V(s * 0.015, -0.42, 0.06), 0.011, std(0x17181b, 0.3)));
    else if (D.RACK) this.boomPivot.add(rod(V(0.035, 0.62, 0.05), V(0.035, 0.05, 0.85), 0.014, std(0x262626, 0.4)));
    else this.boomPivot.add(rod(V(0, -0.03, 0.95), V(0, -0.6, 0.12), 0.018, std(0x262626, 0.4)));
    if (D.TWIN || D.SOLO) {
      // la base della randa scende curva dal boma fino al piede dell'albero: un pezzo di tela che gira col boma
      const sh = new THREE.Shape(); sh.moveTo(0.03, 0.03); if (D.SOLO) { sh.lineTo(1.75, 0.03); sh.quadraticCurveTo(0.8, -0.1, 0.42, -0.4); sh.lineTo(0.03, -0.46); } else { sh.lineTo(1.3, 0.03); sh.quadraticCurveTo(0.62, -0.06, 0.34, -0.48); sh.quadraticCurveTo(0.2, -0.74, 0.04, -0.86); } sh.closePath();
      const m = mesh(new THREE.ShapeGeometry(sh, 12), new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.5, side: THREE.DoubleSide })); m.rotation.y = -Math.PI / 2; this.boomPivot.add(m);
    }
    const boomBlock = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), std(0x151515, 0.4));
    boomBlock.rotation.z = Math.PI / 2; boomBlock.position.set(0, d470 ? -0.07 : -0.17, MS_BOOM); this.boomPivot.add(boomBlock);
    // tela dei terzaroli raccolta sul boma
    this.reefBundle = mesh(new THREE.CylinderGeometry(1, 1, D.BOOM_L - 0.45, 12), std(0x1c1d20, 0.6));
    this.reefBundle.rotation.x = Math.PI / 2;
    this.reefBundle.position.set(0, 0.1, D.BOOM_L / 2 - 0.125);
    this.reefBundle.visible = false;
    this.boomPivot.add(this.reefBundle);
    // segnavento
    this.windex = new THREE.Group(); this.windex.position.set(0, D.MAST_TOP + 0.05, mz + (D.BEND ? D.BEND(D.MAST_TOP) : 0)); this.tilt.add(this.windex);
    const arrow = mesh(new THREE.BoxGeometry(0.02, 0.02, 0.55), std(0x000000)); arrow.position.z = -0.05; this.windex.add(arrow);
    const vane = mesh(new THREE.BoxGeometry(0.01, 0.14, 0.14), std(0xdd2222)); vane.position.z = 0.22; this.windex.add(vane);
  }

  /** Candelieri neri e draglie, winch, trasto, osteriggio, luci di via. */
  buildFittings() {
    const black = std(0x151515, 0.4), wire = std(0xb3b3b3, 0.3, 0.8), steel = std(0xd1d1d1, 0.22, 1);
    const winch = (p, r) => {
      const drum = mesh(new THREE.CylinderGeometry(r, r, 0.13, 16), steel); drum.position.copy(p); this.tilt.add(drum);
      const topc = mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.05, 16), std(0x1f1f1f, 0.5)); topc.position.set(p.x, p.y + 0.09, p.z); this.tilt.add(topc);
    };
    if (D.KITE) {
      if (!D.DINGHY) for (const sd of [-1, 1]) winch(winchAt(sd), 0.07);
      // bompresso di carbonio: esce a dritta dello strallo quando si issa il gennaker
      this.sprit = mesh(new THREE.CylinderGeometry(D.DINGHY && !D.TWIN ? 0.025 : 0.035, D.DINGHY && !D.TWIN ? 0.025 : 0.035, 1, 12), black); this.tilt.add(this.sprit);
    } else if (this.shape === 'protagonist') for (const sd of [-1, 1]) {
      const tops = [V(sd * 0.42, 1.42, -2.92)], mids = [V(sd * 0.42, 1.12, -2.87)];
      for (const z of [-2.15, -1.05, 0.0, 1.05, 2.1]) {
        const t = tAt(z), x = sd * (halfBeam(t) - 0.06), y = sheer(t);
        this.tilt.add(rod(V(x, y, z), V(x, y + 0.6, z), 0.013, black));
        tops.push(V(x, y + 0.6, z)); mids.push(V(x, y + 0.3, z));
      }
      tops.push(V(sd * 1.05, 1.24, 3.04)); mids.push(V(sd * 1.05, 0.94, 2.99));
      for (const line of [tops, mids]) for (let i = 0; i < line.length - 1; i++) this.tilt.add(rod(line[i], line[i + 1], 0.004, wire, 4));
      winch(winchAt(sd), 0.085); winch(V(sd * 0.45, 1.06, 0.3), 0.065);
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.1), new THREE.MeshBasicMaterial({ color: sd < 0 ? 0xff2020 : 0x20ff50 }));
      light.position.set(sd * 0.18, 0.88, -HL + 0.38); this.tilt.add(light);
    }
    // bozzello della scotta randa sul fondo del pozzetto: base girevole, strozzatore e puleggia; si gira verso la coda
    this.msBlock = new THREE.Group(); this.msBlock.position.set(0, MS_Y, MS_Z); this.tilt.add(this.msBlock);
    const dark = std(0x151515, 0.4);
    const base = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.03, 18), steel); base.position.y = 0.015; this.msBlock.add(base);
    const post = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), steel); post.position.y = 0.08; this.msBlock.add(post);
    for (const sd of [-1, 1]) { const jaw = mesh(new THREE.BoxGeometry(0.02, 0.03, 0.07), dark); jaw.position.set(sd * 0.022, 0.15, 0.03); this.msBlock.add(jaw); }
    const sheave = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 16), dark); sheave.rotation.z = Math.PI / 2; sheave.position.y = 0.21; this.msBlock.add(sheave);
    const glass = std(0x0d1419, 0.08);
    if (this.shape === 'protagonist') {
    const hatch = mesh(new THREE.BoxGeometry(0.55, 0.05, 0.55), glass); hatch.position.set(0, deckY(tAt(-1.95), 0) + 0.03, -1.95); this.tilt.add(hatch);
    const slide = mesh(new THREE.BoxGeometry(0.6, 0.04, 0.6), glass); slide.position.set(0, 1.02, 0.15); this.tilt.add(slide);
    }
    // scotte (aggiornate a ogni fotogramma): la randa a paranco con tre passate e la coda in mano al prodiere
    const line = () => mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), this.lineMat);
    this.mainSheetLines = [line(), line(), line()];
    this.mainTail = [line(), line(), line()];
    this.jibSheetLine = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), this.lineMat);
    // fiocco: dal carrello al winch sottovento, e la coda in mano al terzo uomo durante le manovre
    this.jibLead = line();
    this.jibTail = [line(), line(), line()];
    this.tilt.add(...this.mainSheetLines, ...this.mainTail, this.jibSheetLine, this.jibLead, ...this.jibTail);
    // manovella del winch: compare quando si cazza il fiocco in virata
    this.winchHandle = new THREE.Group();
    this.winchHandle.add(rod(V(0, 0, 0), V(0, 0.05, 0), 0.012, steel), rod(V(0, 0.04, 0), V(0.2, 0.04, 0), 0.012, steel),
                         rod(V(0.2, 0.04, 0), V(0.2, 0.13, 0), 0.016, std(0x151515, 0.6)));
    this.winchHandle.visible = false;
    this.tilt.add(this.winchHandle);
    this.haul = 0;
    // tangone: tiene fuori il fiocco quando si va a farfalla
    this.pole = mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 8), std(0xc8ccd0, 0.3, 0.8));
    this.pole.visible = false;
    this.tilt.add(this.pole);
    // mezzo marinaio: asta d'alluminio col gancio nero in punta, in mano a chi e' a prua per prendere il gavitello
    this.hookPole = mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), std(0xc8ccd0, 0.3, 0.8));
    this.hookTip = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), std(0x151515, 0.5));
    this.hookPole.visible = this.hookTip.visible = false;
    this.tilt.add(this.hookPole, this.hookTip);
    this.hook = null;                                       // dove sta il gavitello (nel mondo), se lo si sta prendendo
  }

  /** La bitta di prua nel mondo: da li' parte la cima d'ormeggio. */
  bowEye() { return this.tilt.localToWorld(V(0, sheer(0) + 0.03, -HL + 0.15)); }

  buildCrew() {
    if (D.WIND) { buildRider(this); return; }
    if (D.SOLO) { this.crew = [new Sailor(0x1f6fd0, 0x17191d, 0xf4f5f5, true)]; this.out = 0; this.crew[0].root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.tilt.add(this.crew[0].root); return; }
    if (D.TWIN) {
      // in muta e casco, con la cintura del trapezio e il suo gancio
      this.crew = [new Sailor(0xd8262c, 0x17191d, 0xf4f5f5, true), new Sailor(0x1f6fd0, 0x17191d, 0x202329, true)]; this.out = 0;
      for (const p of this.crew) {
        const belt = mesh(new THREE.CylinderGeometry(0.158, 0.165, 0.13, 20, 1, false).scale(1, 1, 0.8), std(0x2b2f36, 0.7)); belt.position.y = 0.14;
        const hook = mesh(new THREE.BoxGeometry(0.09, 0.045, 0.02), std(0xd1d1d1, 0.2, 1)); hook.position.set(0, 0.15, -0.135);
        p.torso.add(belt, hook); p.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.tilt.add(p.root);
      }
      return;
    }
    if (D.BARE_CREW) {
      this.crew = [new Sailor(0x9aa3aa, 0x17191d, 0xc9b184, 'muta'), new Sailor(0x2d6fb5, 0x17191d, 0xf2f2f2, 'muta', true)]; this.out = 0;
      // chi va al trapezio ha comunque la cintura col gancio
      const belt = mesh(new THREE.CylinderGeometry(0.162, 0.168, 0.12, 20).scale(1.05, 1, 0.8), std(0x2b2f36, 0.7)); belt.position.y = 0.14;
      const hook = mesh(new THREE.BoxGeometry(0.09, 0.045, 0.02), std(0xd1d1d1, 0.2, 1)); hook.position.set(0, 0.15, -0.138); this.crew[1].torso.add(belt, hook);
      for (const p of this.crew) { p.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.tilt.add(p.root); }
      return;
    }
    this.crew = [new Sailor(0xe62619, 0x26385f, 0xf2f2f2), new Sailor(0xffb80d, D.DINGHY ? 0x24282e : 0xebebeb, 0x1a4db3)];
    if (!D.DINGHY) this.crew.push(new Sailor(0x2a9fd8, 0x2b2b2b, 0xff6a00));      // sulle derive si e' in due
    this.out = 0;
    if (D.FOURTH_Z !== undefined) this.crew.push(new Sailor(0x6fbf3a, 0x3a4250, 0xf2f2f2));      // sul J/70 si e' in quattro
    for (const p of this.crew) { p.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.tilt.add(p.root); }
  }

  buildSails() {
    // sul 470 le stecche sono corte, dalla balumina: ogni faccia ha la sua meta' del disegno, cosi' le scritte restano dritte
    const make = (R, C, mat, split = false) => {
      const k = split ? 0.5 : 1, o = split ? 0.5 : 0;
      const n = (R + 1) * (C + 1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      const uv = [];
      for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) uv.push(c / C * k, r / R);
      for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) uv.push(o + (1 - c / C) * k, r / R);
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const idx = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const a = r * (C + 1) + c, b = a + 1, cc = a + C + 1, d = cc + 1;
        idx.push(a, b, cc, b, d, cc);
        idx.push(a + n, cc + n, b + n, b + n, cc + n, d + n);
      }
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      m.frustumCulled = false;
      this.tilt.add(m);
      return { mesh: m, R, C, n };
    };
    this.main = make(14, 10, this.mainMat, !!D.DINGHY);
    this.jib = make(12, 8, this.jibMat, !!D.DINGHY);
    this.spiSail = make(14, 12, this.spiMat);
    // tangone, braccio e scotta dello spi; fiocco avvolto sullo strallo
    this.spiPole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8), std(0xc8ccd0, 0.3, 0.8));
    this.spiGuy = mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6), this.lineMat);
    this.spiSheet = mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6), this.lineMat);
    this.furled = mesh(new THREE.CylinderGeometry(0.05, 0.035, 1, 8), std(0x2a2b2e, 0.7));
    this.tilt.add(this.spiPole, this.spiGuy, this.spiSheet, this.furled);
    this.setLine(this.furled, STAY0.clone().lerp(STAY1, 0.03), STAY0.clone().lerp(STAY1, 0.86));
  }

  /** Scrive i punti di una vela (gia' calcolati per la faccia davanti) e fa la faccia dietro. */
  writeSail(sail, pts) {
    const g = sail.mesh.geometry, p = g.attributes.position.array, n = sail.n;
    for (let i = 0; i < n; i++) {
      p[i * 3] = pts[i * 3]; p[i * 3 + 1] = pts[i * 3 + 1]; p[i * 3 + 2] = pts[i * 3 + 2];
      p[(i + n) * 3] = pts[i * 3]; p[(i + n) * 3 + 1] = pts[i * 3 + 1]; p[(i + n) * 3 + 2] = pts[i * 3 + 2];
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    // leggero distacco tra le due facce per evitare sfarfallii
    const nr = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) p[i] += nr[i] * 0.004;
  }

  buildSpray() {
    // spruzzi: piccole gocce nel mondo
    this.spray = { n: 480, life: new Float32Array(480), vel: new Float32Array(480 * 3), next: 0, acc: 0 };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(480 * 3).fill(-9999), 3));
    this.sprayPoints = new THREE.Points(g, new THREE.PointsMaterial({ map: dropTexture(), size: 0.09, transparent: true, depthWrite: false, opacity: 0.85 }));
    this.sprayPoints.frustumCulled = false;
  }

  /** Mette la barca nello stato s sulle onde. */
  update(s, waves, time, dt) {
    const x = s.pos.x, z = -s.pos.y;
    const fwd = dirVec(s.heading), side = dirVec(s.heading + 90);
    const hAt = (a, b) => waves.sample(x + fwd.x * a + side.x * b, z - fwd.y * a - side.y * b).h;
    const [wl, wb] = D.WAVE ?? [3, 1.3], bow = hAt(wl, 0), stern = hAt(-wl, 0), stb = hAt(0, wb), port = hAt(0, -wb);
    const sm = this.smooth;
    sm.pitch += (Math.atan2(bow - stern, 2 * wl) * 0.8 - sm.pitch) * 0.2;
    sm.roll += (Math.atan2(stb - port, 2 * wb) * 0.6 - sm.roll) * 0.2;
    sm.heave += ((bow + stern + stb + port) / 4 - 0.02 - sm.heave) * 0.3;
    // in volo lo scafo sta sopra l'onda e non la segue: la seguono poco le ali, sott'acqua
    const calm = 1 - 0.8 * flight(s); this.root.position.set(x, sm.heave * calm + (s.fly || 0), z);
    this.root.rotation.set(0, -rad(s.heading), 0);
    this.tilt.rotation.set(sm.pitch * calm, 0, -(rad(s.heel) + sm.roll * calm));
    if (D.SOLO && !D.WIND) { const h = 0.4 + Math.max(0, s.fly), a = Math.acos(clamp(h / 1.3, 0.05, 1)), p = V(0, 0.4, -HL - 0.4); this.setLine(this.wand, p, p.clone().add(V(0, -1.3 * Math.cos(a), 1.3 * Math.sin(a)))); }
    // deriva del 470: ruota sul perno; lama del 4000: si sfila in su
    if (D.WIND) { /* il foil e' fisso */ } else if (D.BOARD_UP) this.board.position.y = D.BOARD_UP * (s.cb || 0); else if (D.DINGHY) this.board.rotation.x = -rad(78) * (s.cb || 0);
    // scuffiata: sdraiata galleggia alta su un fianco (le casse d'aria), rovesciata un po' meno
    const over = Math.abs(s.heel), lie = clamp((over - 50) / 35, 0, 1);
    if (this.lid) this.lid.visible = over < 45;
    this.tilt.position.y = lie * lie * (3 - 2 * lie) * (0.45 - 0.2 * clamp((over - 95) / 70, 0, 1));
    this.root.updateMatrixWorld(true);

    this.rudderPivot.rotation.y = rad(s.rudder);
    this.tillerNode.visible = !this.wheel && !D.WIND;
    this.wheelNode.visible = this.wheel && !D.WIND;
    this.wheelSpin.rotation.z = -rad(s.rudder) * 4;
    if (D.WIND) { poseRig(this, s, dt); s = { ...s, mainAngle: this.sailAngle }; } else this.boomPivot.rotation.y = rad(s.mainAngle);
    this.windex.rotation.y = -rad(s.awa);

    this.updateMain(s, time);
    const clew = this.updateJib(s, time);
    if (D.KITE) this.updateGennaker(s, time, dt); else this.updateSpi(s, time);
    // con lo spi su il fiocco e' avvolto sullo strallo
    // (sulle derive il fiocco non si avvolge: resta su, sgonfio dietro lo spi)
    const rolled = s.jibFurl >= 0.5 && !D.DINGHY;
    this.jib.mesh.visible = this.jibSheetLine.visible = this.jibLead.visible = !rolled;
    this.furled.visible = rolled;
    if (D.SOLO) this.jib.mesh.visible = this.jibSheetLine.visible = this.jibLead.visible = false;
    const a = rad(s.mainAngle);
    // scotta randa: tre passate dal bozzello del boma a quello del pozzetto
    const ax = V(Math.sin(a), 0, Math.cos(a)), top = V(ax.x * MS_BOOM, BOOM_Y - (D.CAMBER ? 0.14 : 0.25), MAST_Z + ax.z * MS_BOOM);
    this.mainSheetLines.forEach((m, i) => {
      const o = (i - 1) * 0.025;
      this.setLine(m, top.clone().addScaledVector(ax, o), V(o, MS_Y + 0.24, MS_Z));
    });
    // il genoa sormonta l'albero: il carrello della scotta e' sul passavanti dietro le sartie
    const tl = tAt(D.CAR_Z);
    const car = V(s.jibSide * (halfBeam(tl) - D.CAR_IN), sheer(tl) + D.CAR_UP, D.CAR_Z), wj = winchAt(s.jibSide);
    this.setLine(this.jibSheetLine, clew, car);
    if (!D.DINGHY) this.setLine(this.jibLead, car, V(wj.x - s.jibSide * 0.07, wj.y + 0.02, wj.z - 0.04));
    this.pole.visible = s.farfalla;
    if (s.farfalla) this.setLine(this.pole, V(0, 1.35, MAST_Z - 0.08), clew);

    // equipaggio sopravento, sporto fuori quando la barca sbanda
    // seduti sul passavanti dalla parte opposta al boma (anche in poppa, quando la barca non sbanda); in virata e in
    // abbattuta passano dall'altra parte in mezzo secondo, mentre il terzo uomo va al winch del fiocco
    if (D.WIND) { poseRider(this, s, dt); if (s.cap === 1 && s.capT < 0.9) this.splash = 1; this.updateSpray(s, waves, dt); return; }
    if (D.DINGHY) { if (s.cap) this.capsizedCrew(s, dt); else { this.dinghyCrew(s, dt, car); this.climbAboard(s); } this.lastMainSheet = s.mainSheet; this.updateSpray(s, waves, dt); return; }
    this.jibJobUpdate(s);
    const target = -s.mainSide || 1;
    this.crewVis = this.crewVis === undefined ? target : this.crewVis + (target - this.crewVis) * Math.min(1, dt * 4);
    const crew = this.crewVis, sideK = clamp(crew * 1.6, -1, 1);
    const hike = clamp((Math.abs(s.heel) - 6) / 20, 0, 1) * Math.min(1, Math.abs(s.crew));
    this.crew.forEach((p, k) => {
      p.root.visible = !this.crewHidden;
      if (k === 1 && s.backMain) {
        // randa scontrata: in piedi accanto al boma, lo spinge fuori con le braccia tese
        const L = 1.3, side = s.backMain, P = V(Math.sin(a) * L, BOOM_Y, MAST_Z + Math.cos(a) * L);
        const nx = side * Math.cos(a), nz = -side * Math.sin(a);
        const fx = P.x - nx * 0.5, fz = P.z - nz * 0.5, t = tAt(fz);
        const xx = clamp(fx, -(halfBeam(t) - 0.15), halfBeam(t) - 0.15);
        p.root.position.set(xx, deckY(t, xx) + 0.9, fz);
        p.root.rotation.set(0, Math.atan2(-nx, -nz), 0);
        p.stand(0.95);
        return;
      }
      if (k === 0 && this.wheel) {
        p.root.position.set(crew * 0.15, FLOOR_Y + 0.92, 3.2);
        p.root.rotation.set(0, 0, rad(s.heel) * 0.7);
        p.stand(1.15);
        return;
      }
      if (k === 0) {
        // timoniere: sopravento, girato in avanti verso il centro, la mano sottovento sulla prolunga
        const t = tAt(D.HELM_Z), xx = crew * (halfBeam(t) - 0.2);
        p.root.position.set(xx, deckY(t, xx) + 0.07, D.HELM_Z);
        p.root.rotation.set(0, 0.6 * sideK, 0);
        p.sit(hike, 0.4);
        this.steer(p, s, sideK);
        return;
      }
      if (k === 3) {
        // il quarto sul J/70: fa peso sopravento, il piu' avanti di tutti, le mani sulle ginocchia
        const t = tAt(D.FOURTH_Z), xx = crew * (halfBeam(t) - 0.2);
        p.root.position.set(xx, deckY(t, xx) + 0.07, D.FOURTH_Z);
        p.root.rotation.set(0, Math.PI / 2 * sideK, 0);
        p.sit(hike, 0.5);
        for (const i of [0, 1]) p.reach(i, V(0, 0.1, 0.03).applyMatrix4(p.chain(p.knees[i])));
        return;
      }
      if (k === 2) { this.jibCrew(p, s, hike, crew, sideK, dt); return; }
      // prodiere: sopravento davanti al timoniere, girato verso il centro, lavora la scotta randa
      const t = tAt(D.TRIM_Z), xx = crew * (halfBeam(t) - 0.2);
      p.root.position.set(xx, deckY(t, xx) + 0.07, D.TRIM_Z);
      p.root.rotation.set(0, Math.PI / 2 * sideK, 0);
      p.sit(hike, 0.55);
      p.torso.rotation.x -= 0.3 * (1 - hike);                // piegato in avanti verso il bozzello, se non e' fuori
      this.trim(p, s, sideK);
    });
    this.extension.visible = this.extGrip.visible = this.extJoint.visible = !this.wheel && !this.crewHidden;
    for (const m of this.mainTail) m.visible = !this.crewHidden && !s.backMain;
    if (this.crewHidden) { for (const m of this.jibTail) m.visible = false; this.winchHandle.visible = false; }
    this.lastMainSheet = s.mainSheet;
    this.updateSpray(s, waves, dt);
  }

  /** I due delle derive. Il peso segue la fisica: s.crew e' dove sta (-1 tutto fuori a sinistra, 1 a dritta). Chi timona siede
   *  sempre sopravento, barra in una mano e scotta della randa nell'altra, e si sporge coi piedi nelle cinghie; chi e' a
   *  prua tiene la scotta del fiocco: con poco vento al centro, poi sulla cassa sopravento, poi in piedi fuori al trapezio. */
  dinghyCrew(s, dt, car) {
    const [helm, bow] = this.crew, show = !this.crewHidden, target = -s.mainSide || 1;
    this.crewVis = this.crewVis === undefined ? target : this.crewVis + (target - this.crewVis) * Math.min(1, dt * 4);
    const sideK = clamp(this.crewVis * 1.6, -1, 1), sd = sideK >= 0 ? 1 : -1;
    // quanto sono fuori, dalla parte sopravento: morbido, per non scattare a ogni raffica
    const want = clamp(s.crew * sd, -0.3, 1) * Math.abs(sideK);
    this.out += (want - this.out) * Math.min(1, dt * 3);
    const q = this.out, hike = clamp((q - 0.35) / 0.65, 0, 1), ext = this.hook || s.backMain ? 0 : clamp((q - (D.TWIN ? 0.35 : 0.55)) / 0.4, 0, 1);
    const helmExt = D.TWIN ? clamp((q - 0.55) / 0.4, 0, 1) : 0;           // sul 49er esce anche chi timona, un attimo dopo
    for (const p of this.crew) p.root.visible = show;
    for (const m of [...this.jibTail, this.winchHandle, this.hookPole, this.hookTip]) m.visible = false;
    for (const m of [this.extension, this.extGrip, this.extJoint, ...this.mainTail]) m.visible = show;
    // timoniere
    let t = tAt(D.HELM_Z), x = this.crewVis * (this.seatX(D.HELM_Z, q) - 0.17 + 0.1 * hike);
    // Moth: seduta proprio sul bordo dell'ala, col corpo tutto fuori
    if (D.SOLO) x += sideK * 0.17 * hike;
    helm.root.position.set(x, seatY(D.HELM_Z, D.SOLO ? clamp(x, -1.1, 1.1) : x) + 0.08, D.HELM_Z);
    helm.root.rotation.set(0, (Math.PI / 2 - 0.25) * sideK, 0);
    helm.sit(hike, 0.4);
    if (D.SOLO) {
      // gambe distese sulla rete fino alle cinghie; piu' vento, piu' busto fuori
      helm.torso.rotation.x += 0.42 * hike;
      for (const n of [0, 1]) { helm.hips[n].rotation.x = 0.14 - 0.17 * hike + 0.05 * n; helm.knees[n].rotation.x = 0.8 + 0.22 * hike - 0.12 * n; }
    }
    if (helmExt > 0.02) this.trapeze(helm, sd, helmExt, D.HELM_Z);
    this.steer(helm, s, sideK, true, helmExt > 0.02);
    // l'altra mano (quella di prua) tiene la scotta della randa che esce dal bozzello sulla panca
    // (sul 49er la tiene chi e' a prua: chi timona ha la prolunga e il cavo)
    const fwd = sd > 0 ? 1 : 0, block = V(0, MS_Y + 0.2, MS_Z);
    const mainsheet = (p) => {
    const chest = V(0, 0.35, -0.1).applyMatrix4(p.chain(p.torso)), pull = block.clone().sub(chest).normalize();
    this.haul = (this.haul + Math.max(0, (this.lastMainSheet ?? s.mainSheet) - s.mainSheet) * 80) % (2 * Math.PI);
    const h = p.reach(fwd, chest.addScaledVector(pull, 0.3 + 0.1 * Math.cos(this.haul)));
    this.setLine(this.mainTail[0], block, h);
    this.setLine(this.mainTail[1], h, h.clone().add(V(-sd * 0.12, -0.3, 0.05)));
    this.mainTail[2].visible = false;
    this.msBlock.rotation.y = Math.atan2(pull.x, pull.z) + Math.PI;
    };
    if (!D.TWIN) mainsheet(helm);
    if (D.SOLO) return;                                    // sul Moth si e' da soli
    // chi e' a prua
    let hand = null;
    if (this.hook) { x = D.BOW_X; bow.root.position.set(x, deckY(tAt(BOW_Z), x) + 0.92, BOW_Z); bow.root.rotation.set(0, 0, 0); if (show) this.boathook(bow); else bow.stand(0.9); }
    else if (s.backMain) {
      // randa scontrata: in piedi nel pozzetto, spinge fuori il boma
      const a = rad(s.mainAngle), L = 1.0, P = V(Math.sin(a) * L, BOOM_Y, MAST_Z + Math.cos(a) * L), nx = s.backMain * Math.cos(a), nz = -s.backMain * Math.sin(a), z = P.z - nz * 0.45;
      const lim = halfBeam(tAt(z)) - 0.2; x = clamp(P.x - nx * 0.45, -lim, lim);
      bow.root.position.set(x, FLOOR_Y + 0.93, z); bow.root.rotation.set(0, Math.atan2(-nx, -nz), 0);
      bow.stand(0.6);
      for (const i of [0, 1]) bow.reach(i, V(P.x + Math.sin(a) * (i ? 0.15 : -0.15), P.y, P.z + Math.cos(a) * (i ? 0.15 : -0.15)));
    } else if (ext > 0.02) {
      // al trapezio: piedi sul bordo, corpo teso, appeso per la cintura; esce raddrizzando le gambe
      this.trapeze(bow, sd, ext, D.TRIM_Z);
      hand = sd > 0 ? 1 : 0;
    } else {
      // seduto: con poco vento al centro sulla panca, rannicchiato, poi sulla cassa sopravento
      t = tAt(D.TRIM_Z);
      const k = clamp((q - 0.12) / 0.25, 0, 1), xs = this.crewVis * ((this.seatX(D.TRIM_Z, q) - 0.2) * k + 0.24 * (1 - k)), deck = seatY(D.TRIM_Z, xs) + 0.07;
      bow.root.position.set(xs, deck * k + (D.THWART_Y + 0.08) * (1 - k), D.TRIM_Z + 0.22 * (1 - k));
      bow.root.rotation.set(0, Math.PI / 2 * sideK * k, 0);
      bow.sit(hike, 0.5);
      if (k < 1) for (const n of bow.knees) n.rotation.x += 0.35 * (1 - k);
      hand = sd > 0 ? 1 : 0;
    }
    // scotta del fiocco: dal passascotte sottovento alla mano di prua
    this.jibLead.visible = show && hand !== null && !D.TWIN;
    if (D.TWIN) { if (hand !== null) mainsheet(bow); else { this.mainTail[0].visible = this.mainTail[1].visible = this.mainTail[2].visible = false; } }       // il fiocco autovirante resta in strozzatore
    else if (hand !== null) {
      const c = V(0, 0.33, -0.1).applyMatrix4(bow.chain(bow.torso)), g = bow.reach(hand, c.addScaledVector(car.clone().sub(c).normalize(), 0.32));
      this.setLine(this.jibLead, car, g);
    }
    this.updateTrapeze(bow, sd, ext, hand, show);
    if (D.TWIN) this.updateTrapeze(helm, sd, helmExt, 1 - fwd, show, 1);
  }

  /** In piedi fuori bordo alla quota z: suole sul bordo, corpo teso, appeso per la cintura; ext da 0 a 1 mentre si esce. */
  trapeze(p, sd, ext, z) {
    const rail = railAt(z), feet = V(sd * (rail.x - 0.02), rail.y + 0.03, z), lean = 0.35 + 1.02 * ext, bend = 0.9 * (1 - ext);
    p.stand(0.4);
    p.torso.rotation.x = -0.16 - 0.25 * (1 - ext);
    for (const k of p.hips) k.rotation.x = -Math.PI / 2 + bend;
    for (const k of p.knees) k.rotation.x = Math.PI / 2 - 2 * bend;
    p.root.quaternion.setFromAxisAngle(UP, Math.PI / 2 * sd).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean));
    p.root.position.set(0, 0, 0);
    const sole = V(0, -0.49, 0).applyMatrix4(p.chain(p.knees[0]));                // le suole, viste dal bacino
    p.root.position.copy(feet).sub(sole);
  }

  /** Mezza larghezza utile per sedersi: con le terrazze ci si sposta in fuori man mano che serve peso. */
  seatX(z, q) { const h = halfBeam(tAt(z)); return D.RACK ? h + 0.1 + (D.RACK.x + 0.03 - h) * clamp((q - 0.1) / 0.35, 0, 1) : h; }

  /** Scuffia: i due in acqua attaccati alla barca; per raddrizzarla chi timona nuota intorno alla poppa, sale sulla deriva e
   *  si butta indietro tirando una cima, chi e' a prua va in acqua a prua e la tiene verso il vento. I posti sono dati
   *  rispetto all'acqua (sistema di root: y = 0 e' la superficie) e poi portati nella barca, che e' sdraiata. */
  capsizedCrew(s, dt) {
    const [helm, bow] = this.crew, sd = s.capSide, a = Math.abs(s.heel);
    this.tilt.updateMatrix();
    const inv = this.tilt.matrix.clone().invert(), turn = this.tilt.quaternion.clone().invert();
    for (const m of [...this.jibTail, this.winchHandle, this.hookPole, this.hookTip, this.extension, this.extGrip, this.extJoint, ...this.mainTail]) m.visible = false;
    // dove eravamo un attimo fa: ci si sposta con dolcezza, senza salti
    this.wet ??= this.crew.map((p) => ({ pos: p.root.position.clone().applyMatrix4(this.tilt.matrix), q: this.tilt.quaternion.clone().multiply(p.root.quaternion) }));
    const swim = s.cap === 2 ? s.swim : 0, path = [V(sd * 0.85, 0, 1.0), V(sd * 0.7, 0, D.SWIM_Z ?? 2.95), V(-sd * 0.7, 0, D.SWIM_Z ?? 2.95), V(-sd * 1.25, 0, -0.05)];
    const k = Math.min(1, swim / 0.75) * 3, i = Math.min(2, Math.floor(k)), up = clamp((swim - 0.75) / 0.25, 0, 1);
    const going = swim > 0 && swim < 0.75, bob = Math.sin(s.time * 2.2) * 0.03;
    const place = (n, pos, yaw, lean) => {
      const w = this.wet[n], q = new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean)), g = 1 - Math.exp(-dt * 5);
      w.pos.lerp(pos, g); w.q.slerp(q, g);
      const r = this.crew[n].root;
      r.visible = true; r.position.copy(w.pos).applyMatrix4(inv); r.quaternion.copy(turn).multiply(w.q);
    };
    // chi timona
    const hull = sd * -Math.PI / 2;
    helm.stand(0.9); bow?.stand(0.9);
    if (up <= 0) {
      const p = path[i].clone().lerp(path[i + 1], k - i), d = path[i + 1].clone().sub(path[i]);
      p.y = (going ? -0.22 : -0.36) + bob;
      place(0, p, going ? Math.atan2(-d.x, -d.z) : -hull, going ? -0.9 : 0.1);
      for (const [n, e] of helm.shoulders.entries()) e.rotation.x = going ? 1.6 + Math.sin(s.time * 5 + n * Math.PI) * 0.9 : 1.5;
      for (const [n, e] of helm.hips.entries()) e.rotation.x += going ? Math.sin(s.time * 8 + n * Math.PI) * 0.35 : 0;
    } else {
      // in piedi sulla deriva vicino allo scafo, sempre piu' appeso all'indietro
      const feet = V(0, -0.62, -0.08 + 0.4 * ((D.BOARD_Z ?? -0.26) + 0.26)).applyMatrix4(this.tilt.matrix), lean = 0.15 + 0.6 * clamp((swim >= 1 ? s.capT - Spec.swimTime : 0) / 2, 0, 1);
      feet.y = Math.max(feet.y, -0.75);
      const p = path[3].clone().setY(-0.3).lerp(feet.clone().add(V(-sd * Math.sin(lean) * 0.93, Math.cos(lean) * 0.93, 0)), up);
      place(0, p, hull, lean * up);
    }
    // chi e' a prua
    if (!bow) { /* sul Moth non c'e' */ } else if (D.RACK && swim > 0) {
      // il 4000 si raddrizza in due: chi e' a prua segue chi timona e sale sulla lama, accanto
      const w2 = clamp((swim - 0.12) / 0.88, 0, 1), k2 = Math.min(1, w2 / 0.8) * 3, i2 = Math.min(2, Math.floor(k2)), up2 = clamp((w2 - 0.8) / 0.2, 0, 1);
      const p = path[i2].clone().lerp(path[i2 + 1], k2 - i2), d = path[i2 + 1].clone().sub(path[i2]);
      p.y = -0.24 - bob;
      const lean = 0.12 + 0.55 * clamp((swim >= 1 ? s.capT - Spec.swimTime : 0) / 2, 0, 1);
      const feet = V(0, -0.5, 0.2).applyMatrix4(this.tilt.matrix); feet.y = Math.max(feet.y, -0.75); feet.z += 0.42;
      if (up2 > 0) p.setY(-0.3).add(V(0, 0, 0.45)).lerp(feet.add(V(-sd * Math.sin(lean) * 0.93, Math.cos(lean) * 0.93, 0)), up2);
      place(1, p, up2 > 0 ? hull : Math.atan2(-d.x, -d.z), up2 > 0 ? lean * up2 : -0.9);
      for (const [n, e] of bow.shoulders.entries()) e.rotation.x = up2 > 0 ? 1.4 : 1.6 + Math.sin(s.time * 5 + 1 + n * Math.PI) * 0.9;
      if (up2 > 0.3) this.rightingLine(this.jibTail[0], bow, sd, 0.35);
    } else {
    const front = clamp(swim * 1.6, 0, 1), at = V(sd * 0.8, 0, 0.1).lerp(V(sd * 0.75, 0, -1.6), Math.min(1, front * 2)).lerp(V(sd * 0.1, 0, -2.85), clamp(front * 2 - 1, 0, 1));
    at.y = -0.36 - bob;
    place(1, at, -hull + (Math.PI - -hull) * front, 0.1);
    for (const h of bow.shoulders) h.rotation.x = 1.5;
    }
    // la cima per tirarla su: dalla falchetta alta alle mani
    this.jibLead.visible = up > 0.3;
    if (this.jibLead.visible) this.rightingLine(this.jibLead, helm, sd, -0.1);
    if (bow) this.updateTrapeze(bow, sd, 0, 0, false); if (D.TWIN) this.updateTrapeze(helm, sd, 0, 0, false, 1);
    if (s.cap === 1 && s.capT < 2.2 && a > 45) this.splash = 1;
  }

  /** Cima per raddrizzare: dal bordo alto, alla quota z, alle mani di chi sta sulla deriva. */
  rightingLine(line, p, sd, z) {
    const rail = V(-sd * (halfBeam(tAt(z)) - 0.03), sheer(tAt(z)), z), chest = V(0, 0.4, -0.1).applyMatrix4(p.chain(p.torso));
    const grip = chest.clone().addScaledVector(rail.clone().sub(chest).normalize(), 0.42), h = [0, 1].map((n) => p.reach(n, grip));
    line.visible = true;
    this.setLine(line, rail, h[0]);
  }

  /** Raddrizzata la barca, dall'acqua si risale: ognuno passa dal posto in cui era a quello di navigazione. */
  climbAboard(s) {
    if (!(s.board > 0) || !this.wet) { this.wet = undefined; return; }
    this.tilt.updateMatrix();
    const inv = this.tilt.matrix.clone().invert(), turn = this.tilt.quaternion.clone().invert(), k = clamp(s.board * 1.25 - 0.1, 0, 1), e = k * k * (3 - 2 * k);
    this.crew.forEach((p, n) => {
      const w = this.wet[n], from = w.pos.clone().applyMatrix4(inv);
      p.root.position.lerp(from, e).add(V(0, 0.55 * Math.sin(Math.PI * e), 0));       // scavalcando il bordo
      p.root.quaternion.slerp(turn.clone().multiply(w.q), e);
    });
    if (s.board > 0.25) for (const m of [this.extension, this.extGrip, this.extJoint, this.jibLead, ...this.mainTail]) m.visible = false;
  }

  /** I due cavi del trapezio: quello in uso va alla cintura di chi e' fuori (l'altra mano sulla maniglia finche' esce),
   *  l'altro sta appeso lungo la sartia. */
  updateTrapeze(p, sd, ext, hand, show, n = 0) {
    this.trapWire.slice(n * 2, n * 2 + 2).forEach((w, i) => {
      const zw = (D.CHAIN_Z ?? -0.43) + 0.08 + n * 0.12, side = i ? 1 : -1, top = V(side * 0.03, D.TRAPEZE_Y, mastZ(D.TRAPEZE_Y)), t = tAt(zw), knob = this.trapHandle[n * 2 + i];
      const used = show && ext > 0.02 && side === sd;
      const end = used ? V(0, 0.08, -0.13).applyMatrix4(p.chain(p.torso)) : V(side * (halfBeam(t) - 0.07), sheer(t) + 0.35, zw);
      const grip = end.clone().lerp(top, 0.55 / Math.max(1, end.distanceTo(top)));
      this.setLine(w, top, end);
      knob.position.copy(grip); knob.quaternion.setFromUnitVectors(UP, top.clone().sub(end).normalize());
      if (used) p.reach(1 - hand, ext < 0.9 ? grip : V(0, 0.2, -0.24).applyMatrix4(p.chain(p.torso)));
    });
  }

  /** La prolunga va dalla punta della barra alla mano sottovento del timoniere, l'altra mano sul ginocchio.
   *  Se la barra e' lontana (tutta sottovento in virata) il timoniere scivola verso il centro, fino a 30 cm, si sporge
   *  meno fuori e la mano scorre verso il fondo della prolunga. */
  steer(p, s, sideK, busy = false, fixed = false) {
    const r = rad(s.rudder), tip = V(-TILLER_L * Math.sin(r), TILLER_Y + 0.03, this.rudderPivot.position.z - TILLER_L * Math.cos(r));
    const pos = p.root.position, i = sideK >= 0 ? 0 : 1;        // sopravento a dritta la mano sottovento e' la sinistra
    const comfort = V(pos.x - sideK * 0.4, pos.y + 0.4, pos.z - 0.25);
    // la prolunga lunga del 49er si impugna dove capita: seduti a meta', al trapezio in fondo
    const far = (D.EXT_L ?? 1.2) - 0.12, arm = D.TWIN ? clamp(comfort.distanceTo(tip), 0.4, far) : far, grip = tip.clone().addScaledVector(comfort.sub(tip).normalize(), arm);
    const shoulder = p.shoulders[i].position.clone().applyMatrix4(p.chain(p.torso));
    const short = shoulder.distanceTo(grip) - 0.56;
    if (short > 0 && !fixed) pos.x -= Math.sign(pos.x || 1) * Math.min(short, 0.3);
    if (short > 0.3 && !fixed) p.torso.rotation.x = Math.max(0.08, p.torso.rotation.x - (short - 0.3) * 1.5);
    const hand = p.reach(i, grip);
    if (!busy) p.reach(1 - i, V(0, 0.1, 0.03).applyMatrix4(p.chain(p.knees[1 - i])));
    const dir = hand.clone().sub(tip), len = Math.max(D.EXT_L ?? 1.2, dir.length() + 0.04);
    dir.normalize();
    const end = tip.clone().addScaledVector(dir, len);
    this.setLine(this.extension, tip, end);
    this.setLine(this.extGrip, tip.clone().addScaledVector(dir, len - 0.24), end);
    this.extJoint.position.copy(tip);
  }

  /** Il prodiere lavora la scotta randa: la coda esce dallo strozzatore e passa nelle sue due mani, poi pende.
   *  Quando si cazza la recupera a bracciate: la mano avanti va verso il bozzello e tira verso di se'. */
  trim(p, s, sideK) {
    const chest = V(0, 0.4, -0.08).applyMatrix4(p.chain(p.torso));
    const flat = V(chest.x, 0, chest.z - MS_Z).normalize(), cleat = V(flat.x * 0.04, MS_Y + 0.16, MS_Z + flat.z * 0.04);
    const dir = chest.clone().sub(cleat), L = dir.length();
    dir.normalize();
    this.haul = (this.haul + Math.max(0, (this.lastMainSheet ?? s.mainSheet) - s.mainSheet) * 80) % (2 * Math.PI);
    const stroke = 0.5 - 0.5 * Math.cos(this.haul), lead = sideK >= 0 ? 0 : 1;
    const out = Math.min(L - 0.15, 0.36 - 0.18 * stroke);
    const a = p.reach(lead, chest.clone().addScaledVector(dir, -out));
    // l'altra mano tiene la coda in basso, davanti alla sua spalla
    const sh = p.shoulders[1 - lead].position.clone().applyMatrix4(p.chain(p.torso));
    const b = p.reach(1 - lead, sh.addScaledVector(dir, -0.22).add(V(0, -0.38, 0)));
    const end = b.clone().add(V(0, -0.4, 0)).addScaledVector(dir, 0.08);
    this.setLine(this.mainTail[0], cleat, a);
    this.setLine(this.mainTail[1], a, b);
    this.setLine(this.mainTail[2], b, end);
    this.msBlock.rotation.y = Math.atan2(dir.x, dir.z);
  }

  /** Il terzo uomo lavora le scotte del fiocco. Di solito siede sopravento a prua del pozzetto, le mani sulle ginocchia.
   *  Quando il fiocco passa dall'altra parte va al winch da quella parte (e' il lato dov'era seduto: il vecchio
   *  sopravento e' il nuovo sottovento): in virata recupera la scotta a mano e poi la cazza con la manovella, in
   *  abbattuta, col fiocco scarico, la recupera solo a mano. Poi attraversa il pozzetto e torna sopravento. */
  /** Tiene il conto della manovra del fiocco: comincia quando il fiocco passa dall'altra parte. */
  jibJobUpdate(s) {
    const J = this.jibJob ??= { side: s.jibSide, t0: -100, kind: null, pos: null, rot: 0 };
    if (s.jibSide !== J.side) {
      if (!s.cappa && s.jibFurl < 0.5) { J.kind = Math.abs(s.awa) > 100 ? 'gybe' : 'tack'; J.t0 = s.time; }
      J.side = s.jibSide;
    }
    J.t = s.time - J.t0;
    J.pull = J.kind === 'tack' ? 1.6 : 3.2;
    J.grind = J.kind === 'tack' ? 3.2 : 0;
    J.busy = J.kind !== null && J.t >= 0 && J.t < 0.8 + J.pull + J.grind;
    return J;
  }

  jibCrew(p, s, hike, crew, sideK, dt) {
    const J = this.jibJob, { t, pull } = J;
    // dove deve stare: in piedi a prua col mezzo marinaio (arrivando prua al vento il fiocco passa di qua e di la', ma le
    // scotte sono libere e il winch puo' aspettare), al winch dalla parte del fiocco, o seduto sopravento
    const lee = s.jibSide, bow = !!this.hook && !this.crewHidden;
    const busy = J.busy && !bow, ts = tAt(busy ? D.GRIND_Z : bow ? BOW_Z : D.JIB_Z);
    const sx = busy ? lee * (halfBeam(ts) - 0.2) : bow ? D.BOW_X : crew * (halfBeam(ts) - 0.2);
    const seat = V(sx, deckY(ts, sx) + (bow ? 0.92 : 0.07), busy ? D.GRIND_Z : bow ? BOW_Z : D.JIB_Z);
    const rot = bow ? 0 : Math.PI / 2 * (busy ? lee : sideK);
    if (!J.pos || J.pos.distanceTo(seat) > 4.5) J.pos = seat.clone();
    // si sposta in fretta, come gli altri quando cambiano lato
    J.pos.lerp(seat, Math.min(1, dt * (bow ? 2.5 : 5)));
    J.rot += (rot - J.rot) * Math.min(1, dt * 6);
    p.root.position.copy(J.pos);
    p.root.rotation.set(0, J.rot, 0);
    const tail = this.jibTail;
    this.winchHandle.visible = false;
    this.hookPole.visible = this.hookTip.visible = false;
    for (const m of tail) m.visible = false;
    if (bow) { this.boathook(p); return; }
    if (!busy || J.pos.distanceTo(seat) > 0.25) {
      p.sit(hike, 0.5);
      for (const i of [0, 1]) p.reach(i, V(0, 0.1, 0.03).applyMatrix4(p.chain(p.knees[i])));
      return;
    }
    // al winch: piegato verso di lui, che e' dalla parte di poppa
    p.sit(0, 0.5);
    p.torso.rotation.set(-0.25, 0, 0.25 * lee);
    const w = winchAt(lee), top = V(w.x, w.y + WINCH_TOP + 0.03, w.z);
    const aft = lee > 0 ? 0 : 1, fwdHand = 1 - aft;
    const chest = V(0, 0.4, -0.08).applyMatrix4(p.chain(p.torso));
    const dir = top.clone().sub(chest).normalize();
    const show = (m, a, b) => { m.visible = true; this.setLine(m, a, b); };
    let a, b;
    if (t < 0.8 + pull) {
      // a bracciate: le mani si alternano lungo la scotta che esce dal winch
      const k = 0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 1.4);
      a = p.reach(aft, chest.clone().addScaledVector(dir, 0.45 - 0.25 * k));
      b = p.reach(fwdHand, chest.clone().addScaledVector(dir, 0.2 + 0.25 * k).add(V(0, -0.05, 0)));
      const [far, near] = a.distanceTo(top) < b.distanceTo(top) ? [a, b] : [b, a];
      show(tail[0], top, far); show(tail[1], far, near); show(tail[2], near, near.clone().add(V(0, -0.4, 0)));
    } else {
      // con la manovella: una mano gira, l'altra tiene la coda che esce dal self-tailing
      const phi = (t - 0.8 - pull) * Math.PI * 2 * 1.1, h = this.winchHandle;
      h.visible = true;
      h.position.set(w.x, w.y + WINCH_TOP, w.z);
      h.rotation.y = phi;
      a = p.reach(aft, V(w.x + 0.2 * Math.cos(phi), w.y + WINCH_TOP + 0.1, w.z - 0.2 * Math.sin(phi)));
      b = p.reach(fwdHand, chest.clone().addScaledVector(dir, 0.2).add(V(0, -0.22, 0)));
      show(tail[0], top, b); show(tail[1], b, b.clone().add(V(0, -0.4, 0)));
    }
  }

  /** Chi e' a prua col mezzo marinaio, in piedi davanti all'albero e piegato in avanti: se il gavitello e' a portata
   *  l'asta lo aggancia per l'anello, altrimenti e' pronta, puntata avanti e in basso oltre la prua. */
  boathook(p) {
    p.stand(0.9);
    p.torso.rotation.x = -0.35;
    const o = V(0.12, 0.25, -0.12).applyMatrix4(p.chain(p.torso));        // le mani davanti alla pancia
    const ready = V(0.15, 0.3, -HL - 0.9);
    const target = this.tilt.worldToLocal(this.hook.clone());
    const reach = target.distanceTo(o) < HOOK_L - 0.3;
    const dir = (reach ? target : ready).clone().sub(o).normalize();
    const tip = reach ? target : o.clone().addScaledVector(dir, HOOK_L - 0.3);
    p.reach(0, o.clone().addScaledVector(dir, 0.1));
    p.reach(1, o.clone().addScaledVector(dir, 0.55));
    const neck = tip.clone().addScaledVector(dir, -0.14);
    this.setLine(this.hookPole, tip.clone().addScaledVector(dir, -HOOK_L), neck);
    this.setLine(this.hookTip, neck, tip);
    this.hookPole.visible = this.hookTip.visible = true;
  }

  setLine(m, a, b) {
    const d = new THREE.Vector3().subVectors(b, a), l = d.length();
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.set(1, l, 1);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
  }

  /** Randa: dall'albero alla balumina, con grasso, svergolamento e fileggiare. */
  updateMain(s, time) {
    const { R, C } = this.main, pts = new Float32Array((R + 1) * (C + 1) * 3);
    // scontrata, il vento la gonfia dalla parte di fuori: il grasso e lo svergolamento vanno verso l'interno
    const side = s.mainBacked ? -s.mainSide : s.mainSide, twist = 3 + 16 * s.mainSheet, fill = 1 - s.mainLuff;
    // terzaroli: la randa si abbassa di 1,35 m per mano; la parte bassa resta piegata sul boma
    const reefs = mainReefs(s), low = D.FOOT_Y ?? BOOM_Y, H = HEAD_Y - low, drop = 1.35 * reefs, Hv = H - drop;
    this.reefBundle.visible = reefs > 0;
    this.reefBundle.scale.set(0.06 + 0.04 * reefs, 1, 0.06 + 0.04 * reefs);
    if (this.main.reef !== reefs) {
      this.main.reef = reefs;
      const uv = this.main.mesh.geometry.attributes.uv.array, n = this.main.n;
      for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) {
        const k = r * (C + 1) + c, fo = (drop + r / R * Hv) / H;
        uv[k * 2 + 1] = fo; uv[(k + n) * 2 + 1] = fo;
      }
      this.main.mesh.geometry.attributes.uv.needsUpdate = true;
    }
    let i = 0;
    for (let r = 0; r <= R; r++) {
      const f = r / R, y = low + f * Hv, fo = (drop + f * Hv) / H;
      const chord = mainChord(fo, D.MAIN_W);
      const a = rad(s.mainAngle + side * twist * f);
      const dx = Math.sin(a), dz = Math.cos(a), nx = Math.cos(a) * side, nz = -Math.sin(a) * side, luffZ = MAST_Z + (D.BEND ? D.BEND(y) : 0);
      for (let c = 0; c <= C; c++) {
        const xc = c / C, prof = 4.83 * xc * Math.pow(1 - xc, 1.3);
        let belly = 0.1 * chord * prof * (1 - 0.3 * f) * fill;
        if (s.mainLuff > 0) belly += 0.07 * chord * prof * s.mainLuff * Math.sin(time * 13 - xc * 9 + f * 5);
        pts[i++] = dx * xc * chord + nx * belly;
        pts[i++] = y + (D.FOOT_RISE ? D.FOOT_RISE * xc * xc * Math.max(0, 1 - f / 0.27) : 0);      // la base del windsurf sale verso la bugna
        pts[i++] = luffZ + dz * xc * chord + nz * belly;
      }
    }
    if (this.sleeve) {
      // profilo a goccia lungo 20 cm intorno all'albero, girato come la vela a quella quota
      const p = this.sleeve.geometry.attributes.position;
      for (let r = 0; r <= SLEEVE_R; r++) {
        const y = low - (D.WIND ? 0 : 0.5) * (r === 0) + H * r / SLEEVE_R, f = clamp((y - low) / H, 0, 1), a = rad(s.mainAngle + side * twist * f), k = 1 - 0.35 * f, z = MAST_Z + D.BEND(y), chord = mainChord(f, D.MAIN_W);
        for (let m = 0; m < SLEEVE_M; m++) {
          const g = m / SLEEVE_M * 2 * Math.PI, q = (1 - Math.cos(g)) / 2, along = (q * 0.24 - 0.04) * k, xc = clamp(along / chord, 0, 1);
          const w = Math.sin(g) * 0.042 * k * Math.sqrt(1 - q * 0.9) + side * 0.1 * chord * 4.83 * xc * Math.pow(1 - xc, 1.3) * (1 - 0.3 * f) * fill;
          p.setXYZ(r * SLEEVE_M + m, Math.sin(a) * along + Math.cos(a) * w, y, z + Math.cos(a) * along - Math.sin(a) * w);
        }
      }
      p.needsUpdate = true; this.sleeve.geometry.computeVertexNormals();
    }
    this.writeSail(this.main, pts);
  }

  /** Piano della randa (boma dall'albero): push dice di quanto spostare un punto dello spi o del gennaker, lungo la normale
   *  verso prua (nx, nz), perche' non le finisca dietro o troppo vicino. */
  mainPlane(s) {
    const ma = rad(s.mainAngle), bx = Math.sin(ma), bz = Math.cos(ma), msd = Math.sign(s.mainAngle) || 1;
    const nx = msd * bz, nz = -msd * bx;
    const push = (px, y, pz) => {
      const fo = clamp((y - BOOM_Y) / (HEAD_Y - BOOM_Y), 0, 1), chord = mainChord(fo, D.MAIN_W) + 0.4;
      const dz = pz - MAST_Z, along = px * bx + dz * bz, need = 0.7 - (px * nx + dz * nz);
      return along > -0.2 && along < chord && need > 0 ? need : 0;
    };
    return { push, nx, nz };
  }

  /** Gennaker del J/70 (e, in scala D.KITE.k, del Laser 4000): murato in punta al bompresso, che esce issando; bugna sottovento, piu' avanti e piu' in fuori quando
   *  si poggia. Inferitura 10,8 m, balumina 8,8, base 5,7, a meta' altezza 5,56 (certificato ORC). In abbattuta la vela
   *  passa davanti allo strallo, sgonfiandosi. */
  updateGennaker(s, time, dt) {
    const K = D.KITE.k;                                      // le misure qui sotto sono quelle del J/70
    const up = s.spiUp, on = up > 0.01, out = clamp(up * 5, 0, 1);
    for (const o of [this.spiSail.mesh, this.spiSheet, this.spiGuy]) o.visible = on;
    this.spiPole.visible = false;
    const inside = V(D.SPRIT_X, D.SPRIT_Y - 0.03, -HL + 0.5), tip = V(D.SPRIT_X, D.SPRIT_Y + 0.05 * out, -HL - 0.06 + (D.SPRIT_Z + HL + 0.06) * out);
    this.setLine(this.sprit, inside, tip);
    if (!on) { this.genSide = undefined; return; }
    const { R, C } = this.spiSail, pts = new Float32Array((R + 1) * (C + 1) * 3);
    const lee = -s.spiSide;
    this.genSide = this.genSide === undefined ? lee : this.genSide + clamp(lee - this.genSide, -dt * 1.1, dt * 1.1);
    const k = this.genSide, full = up * Math.min(1, 0.25 + Math.abs(k)), deep = clamp((Math.abs(s.awa) - 70) / 80, 0, 1), luff = s.spiLuff;
    const tack = tip.clone().add(V(0, (0.18 + 0.35 * deep) * K, 0));
    const head = V(k * 0.15 * K, 1.4 * K + up * (D.KITE_Y - 1.4 * K), mastZ(1.4 * K + up * (D.KITE_Y - 1.4 * K)) - 0.35 * K);
    // la bugna: stretta e indietro all'orza, in fuori e avanti in poppa
    const clew = V(k * (1.75 + 1.05 * deep) * K, (1.75 + 0.35 * deep) * K, tack.z + (4.75 - 1.75 * deep) * K).lerp(V(k * 0.5 * K, 1.2 * K, tack.z + 2 * K), 1 - up);
    const { push: clearOfMain, nx, nz } = this.mainPlane(s);
    let i = 0;
    for (let r = 0; r <= R; r++) {
      const f = r / R, bow = Math.sin(Math.PI * Math.pow(f, 0.85)) * full, bk = bow * K;
      // inferitura curva in avanti e sottovento (in poppa la spalla ruota sopravento), balumina aperta verso fuori
      const L = tack.clone().lerp(head, f).add(V(k * (0.55 - 1.2 * deep) * bk, 0, -(1.35 + 0.35 * deep) * bk));
      const T = clew.clone().lerp(head, f).add(V(k * (1.15 + 0.2 * deep) * bk, 0, (0.75 - 0.5 * deep) * bk));
      const cx = T.x - L.x, cz = T.z - L.z, chord = Math.hypot(cx, cz) || 1e-3;
      const px0 = cz / chord * k, pz0 = -Math.abs(cx) / chord;                // di traverso alla corda, sottovento e in avanti
      const depth = (0.27 + 0.05 * deep) * chord * (1 - 0.6 * luff) * full;
      for (let c = 0; c <= C; c++) {
        const u = c / C, prof = Math.sin(Math.PI * Math.pow(u, 0.86));
        // orzando troppo si ripiega l'inferitura
        const curl = luff * Math.exp(-u * 5) * (0.55 + 0.3 * Math.sin(time * 8 + f * 5)) * Math.sin(Math.PI * f) * K;
        const flap = luff * 0.2 * K * Math.sin(time * 9 + u * 6 + f * 4) * prof, b = depth * prof + flap - curl;
        let px = L.x + cx * u + px0 * b, pz = L.z + cz * u + pz0 * b;
        const y = L.y + (T.y - L.y) * u - 0.32 * K * Math.sin(Math.PI * u) * Math.pow(1 - f, 3) * up;     // base tonda
        const push = clearOfMain(px, y, pz);
        px += nx * push; pz += nz * push;
        pts[i++] = px; pts[i++] = y; pts[i++] = pz;
      }
    }
    this.writeSail(this.spiSail, pts);
    this.setLine(this.spiGuy, tip, tack);
    const t = tAt(D.KITE.end), end = V((k < 0 ? -1 : 1) * (halfBeam(t) - 0.05), sheer(t) + 0.06, D.KITE.end), g = C * 3;
    this.setLine(this.spiSheet, V(pts[g], pts[g + 1], pts[g + 2]), end);
  }

  /** Spinnaker: dal tangone sopravento alla scotta sottovento, gonfio verso dove va il vento; sale lungo l'albero quando si issa. */
  updateSpi(s, time) {
    const up = s.spiUp, on = up > 0.01;
    for (const o of [this.spiSail.mesh, this.spiPole, this.spiSheet, this.spiGuy]) o.visible = on;
    if (!on) return;
    const { R, C } = this.spiSail, pts = new Float32Array((R + 1) * (C + 1) * 3), K = D.SPI ?? SPI;
    const ws = s.spiSide, awa = rad(s.awa), absA = Math.abs(s.awa);
    // tangone: avanti sui laschi stretti, quasi al traverso in poppa
    const phi = rad(clamp(20 + (absA - 60) * 0.55, 20, 85));
    const mast = V(0, K.y + 0.05, MAST_Z);
    const tack = V(ws * Math.sin(phi) * K.pole, K.y, MAST_Z - Math.cos(phi) * K.pole);
    // vento apparente nella barca (x dritta, z poppa); la base della vela gli sta di traverso, verso sottovento e indietro
    const flow = V(-Math.sin(awa), 0, Math.cos(awa));
    const foot = V(Math.cos(awa), 0, Math.sin(awa));
    if (foot.z < 0) foot.negate();
    foot.x -= ws * K.out; foot.normalize();
    // la bugna sta sempre fuori bordo sottovento, oltre il fiocco e le sartie; la base resta lunga uguale
    const wide = clamp((ws * tack.x + K.lee) / K.foot, 0, 0.95);
    if (-ws * foot.x < wide) foot.set(-ws * wide, 0, Math.sqrt(1 - wide * wide));
    const clew = tack.clone().addScaledVector(foot, K.foot * (0.35 + 0.65 * up));
    clew.y = K.clewY;                                         // la bugna sta alta: sbandando non deve toccare l'acqua
    // in poppa la randa e' aperta quasi di traverso: lo spi, bugna compresa, deve stare tutto davanti a lei
    const run = clamp((absA - 115) / 45, 0, 1);
    clew.z = Math.min(clew.z, MAST_Z - K.clear[0] * run + K.clear[2] * (1 - run));
    tack.z = Math.min(tack.z, MAST_Z - K.clear[1] * run + K.clear[2] * (1 - run));
    const headY = K.from + up * (K.head - K.from), head = V(0, headY, MAST_Z - K.headZ);
    const luff = s.spiLuff, depth = K.depth * (1 - 0.65 * luff) * up;
    const { push: clearOfMain, nx, nz } = this.mainPlane(s);
    let i = 0;
    for (let r = 0; r <= R; r++) {
      const f = r / R, sh = f * f;                        // larga fin quasi in cima, come le spalle di uno spi
      const y = tack.y + (headY - tack.y) * f;
      const girth = 1 + 0.15 * Math.sin(Math.PI * Math.min(1, f * 1.2));   // a meta' altezza larga quanto la base (SHW = SFL)
      const L = tack.clone().lerp(head, sh), T = clew.clone().lerp(head, sh);
      const cen = L.clone().lerp(T, 0.5), half = T.clone().sub(L).multiplyScalar(0.5 * girth);
      L.copy(cen).sub(half); T.copy(cen).add(half);
      const ahead = (K.ahead[0] + K.ahead[1] * run) * Math.sin(Math.PI * Math.min(1, f * 1.1)) * up;   // il pallone sta davanti alla prua
      // passa davanti allo strallo: dove la vela incrocia il centro della barca si sposta in avanti quanto serve
      const cross = clamp(L.x / (L.x - T.x || 1), 0.05, 0.95), h = (y - TACK.y) / (STAY1.y - TACK.y);
      const full = depth * Math.sin(Math.PI * cross) * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.03)), 0.7);
      const zMid = L.z + (T.z - L.z) * cross + flow.z * full - ahead * (0.6 + 0.4 * Math.sin(Math.PI * cross));
      const fwd = L.x * T.x < 0 && h < 1 ? Math.max(0, zMid - (TACK.z + (STAY1.z - TACK.z) * h - 0.2)) : 0;
      for (let c = 0; c <= C; c++) {
        const u = c / C, p = L.clone().lerp(T, u);
        p.z -= fwd * Math.min(1, Math.sin(Math.PI * u) / Math.sin(Math.PI * cross));
        const belly = depth * Math.sin(Math.PI * u) * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.03)), 0.7);
        const flap = luff * 0.35 * Math.sin(time * 9 + u * 6 + f * 4) * Math.sin(Math.PI * u);
        let px = p.x + flow.x * (belly + flap), pz = p.z + flow.z * (belly + flap) - ahead * (0.6 + 0.4 * Math.sin(Math.PI * u));
        const push = clearOfMain(px, y, pz);
        px += nx * push; pz += nz * push;
        pts[i++] = px;
        pts[i++] = y + belly * 0.12;
        pts[i++] = pz;
      }
    }
    this.writeSail(this.spiSail, pts);
    this.setLine(this.spiPole, mast, tack);
    this.setLine(this.spiGuy, tack, V(ws * K.end[0], K.end[1], K.end[2]));
    this.setLine(this.spiSheet, clew, V(-ws * K.end[0], K.end[1], K.end[2]));
  }

  /** Fiocco; restituisce il punto di scotta. */
  updateJib(s, time) {
    const { R, C } = this.jib, pts = new Float32Array((R + 1) * (C + 1) * 3);
    // la tormentina e' piu' piccola: penna piu' bassa sullo strallo, base corta, mura sollevata
    const storm = stormJib(s);
    this.jib.mesh.material = storm ? this.stormMat : this.jibMat;
    const tack = storm ? TACK.clone().add(V(0, 0.45, 0.25)) : TACK;
    const head = TACK.clone().lerp(STAY1, storm ? 0.58 : D.JIB_HEAD ?? 0.97);
    // sulle derive con lo spi il fiocco resta su, ma quasi cazzato: lascato finirebbe dentro lo spi
    const most = D.DINGHY && s.spiUp > 0 ? 120 - 92 * s.spiUp : 180;
    const a = rad(clamp(s.jibAngle, -most, most)), foot = storm ? 1.8 : JIB_FOOT;
    const clew = V(tack.x + Math.sin(a) * foot, tack.y + (storm ? 0.25 : 0.2), tack.z + Math.cos(a) * foot);
    // in cappa il vento prende il fiocco dalla parte di fuori: il grasso va verso l'interno
    const side = s.jibBacked ? -s.jibSide : s.jibSide, fill = 1 - s.jibLuff;
    const luff = new THREE.Vector3(), leech = new THREE.Vector3(), ch = new THREE.Vector3();
    let i = 0;
    for (let r = 0; r <= R; r++) {
      const f = r / R;
      luff.copy(tack).lerp(head, f);
      leech.copy(clew).lerp(head, f);
      ch.subVectors(leech, luff);
      const L = ch.length();
      const nl = Math.hypot(ch.z, ch.x) || 1, nx = ch.z / nl * side, nz = -ch.x / nl * side;
      for (let c = 0; c <= C; c++) {
        const xc = c / C, prof = 4.83 * xc * Math.pow(1 - xc, 1.3);
        let belly = 0.12 * L * prof * fill;
        if (s.jibLuff > 0) belly += 0.08 * L * prof * s.jibLuff * Math.sin(time * 17 - xc * 10 + f * 6);
        pts[i++] = luff.x + ch.x * xc + nx * belly;
        pts[i++] = luff.y + ch.y * xc;
        pts[i++] = luff.z + ch.z * xc + nz * belly;
      }
    }
    this.writeSail(this.jib, pts);
    return clew;
  }

  /** Spruzzi quando si va forte sull'onda, in fuori dai due lati della prua (il baffo di schiuma e' in wake.js). */
  updateSpray(s, waves, dt) {
    const speed = Math.max(0, Math.hypot(s.u, s.v) / 0.514444 * Math.sign(s.u));
    // spruzzi
    const sp = this.spray, arr = this.sprayPoints.geometry.attributes.position.array;
    // in volo la prua non tocca: schizzano solo i due montanti, poco, dove tagliano l'acqua
    const up = flight(s);
    sp.acc += Math.max(0, speed - 4.5) * (0.4 + waves.amp * 4) * 70 * dt * (D.SOLO ? 0.45 + 0.75 * up : 1);
    // il 49er in planata alza l'acqua a meta' scafo, dove esce il fondo, non piu' a prua
    const flying = up > 0.5, plan = D.TWIN ? clamp((speed - 8) / 4, 0, 1) : 0, wide = 0.3 + 0.42 * plan;
    const from = (k) => { const p = flying ? V(0, -s.fly, k % 3 ? D.BOARD_Z : D.RUDDER_Z) : V(0, 0.35 - 0.2 * plan, -HL + 0.55 + plan * (1.1 + Math.random() * 1.2)); p.applyMatrix4(this.tilt.matrixWorld); if (flying) p.y = 0.04; return p; };
    const fw = dirVec(s.heading);
    while (sp.acc >= 1) {
      sp.acc -= 1;
      const out = Math.random() < 0.5 + clamp(s.heel / 60, -0.3, 0.3) ? 1 : -1;     // di piu' sottovento
      const k = sp.next; sp.next = (sp.next + 1) % sp.n;
      const bowW = from(k);
      if (flying) {
        // pennacchio dei montanti: goccioline che restano quasi ferme mentre la barca scappa via
        const q = Math.random(), w = out * (0.15 + Math.random() * 0.5), cs = Math.cos(rad(s.heading)), sn = Math.sin(rad(s.heading)), back = q * speed * 0.514 * dt;
        arr[k * 3] = bowW.x - fw.x * back; arr[k * 3 + 1] = 0.04; arr[k * 3 + 2] = bowW.z + fw.y * back;
        sp.vel[k * 3] = fw.x * 1.2 + cs * w; sp.vel[k * 3 + 1] = 0.7 + Math.random() * (0.5 + speed * 0.07); sp.vel[k * 3 + 2] = -fw.y * 1.2 + sn * w;
        sp.life[k] = 0.35 + Math.random() * 0.4;
        continue;
      }
      arr[k * 3] = bowW.x + out * Math.cos(rad(s.heading)) * wide + (Math.random() - 0.5) * 0.3; arr[k * 3 + 1] = bowW.y; arr[k * 3 + 2] = bowW.z + out * Math.sin(rad(s.heading)) * wide + (Math.random() - 0.5) * 0.3;
      const sideways = out * (0.6 + Math.random() * 2);
      sp.vel[k * 3] = fw.x * 1.5 + Math.cos(rad(s.heading)) * sideways;
      sp.vel[k * 3 + 1] = 1.5 + Math.random() * 2;
      sp.vel[k * 3 + 2] = -fw.y * 1.5 + Math.sin(rad(s.heading)) * sideways;
      sp.life[k] = 0.6 + Math.random() * 0.5;
    }
    // il tonfo della scuffia: schizzi lungo l'albero e intorno a chi cade in acqua
    if (this.splash) {
      this.splash = 0;
      for (let n = Math.min(12, Math.round(260 * dt)); n > 0; n--) {
        const k = sp.next, p = (D.WIND ? V(s.capSide * Math.random() * 4.5, 0, MAST_Z + Math.random() * 1.6) : V((Math.random() - 0.5) * 0.8, Math.random() * 4.5, MAST_Z + Math.random() * 2)).applyMatrix4(this.tilt.matrixWorld);
        sp.next = (k + 1) % sp.n;
        arr[k * 3] = p.x; arr[k * 3 + 1] = Math.max(0.05, Math.min(p.y, 0.4)); arr[k * 3 + 2] = p.z;
        sp.vel[k * 3] = (Math.random() - 0.5) * 3; sp.vel[k * 3 + 1] = 1.5 + Math.random() * 3; sp.vel[k * 3 + 2] = (Math.random() - 0.5) * 3;
        sp.life[k] = 0.5 + Math.random() * 0.6;
      }
    }
    for (let k = 0; k < sp.n; k++) {
      if (sp.life[k] <= 0) { arr[k * 3 + 1] = -9999; continue; }
      sp.life[k] -= dt;
      sp.vel[k * 3 + 1] -= 9.8 * dt;
      arr[k * 3] += sp.vel[k * 3] * dt; arr[k * 3 + 1] += sp.vel[k * 3 + 1] * dt; arr[k * 3 + 2] += sp.vel[k * 3 + 2] * dt;
    }
    this.sprayPoints.material.size = flying ? 0.075 : 0.09;
    this.sprayPoints.geometry.attributes.position.needsUpdate = true;
  }
}
