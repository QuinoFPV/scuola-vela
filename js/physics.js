// Fisica della barca scuola: vento, vele, chiglia, timone, sbandamento.
// Porta in JavaScript di Physics.swift (versione Mac): stessi numeri, stessi risultati.

// --- angoli (gradi, bussola: 0 = nord, 90 = est); vettori {x: est, y: nord} -------------------
export const norm180 = (a) => { let r = a % 360; if (r > 180) r -= 360; if (r <= -180) r += 360; return r; };
export const norm360 = (a) => { const r = a % 360; return r < 0 ? r + 360 : r; };
export const rad = (d) => d * Math.PI / 180;
export const deg = (r) => r * 180 / Math.PI;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const dirVec = (d) => ({ x: Math.sin(rad(d)), y: Math.cos(rad(d)) });
export const bearing = (v) => norm360(deg(Math.atan2(v.x, v.y)));
export const len = (v) => Math.hypot(v.x, v.y);
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
export const KNOT = 0.514444;

/** La barca scuola: Protagonist 7.50 (7,50 m, 850 kg piu' l'equipaggio, randa 18,8 m², genoa 15,9 m²).
 *  Scafo (con la planata), deriva, stabilita' e spinnaker simmetrico da 47 m² sono tarati sulla polare ORC della classe
 *  (mediana di 16 certificati, windregatta.com): con 6-16 nodi le velocita' stanno entro pochi per cento. */
const PROTAGONIST = {
  length: 7.5, mass: 1090, mainArea: 18.8, jibArea: 15.9,
  draft: 1.9,                                    // metri di fondo che servono
  ceHeight: 3.6, clrDepth: 0.9, mainX: -0.55, jibX: 1.5,
  mainMin: 3, mainMax: 85, jibMin: 9, jibMax: 100,
  rudderMax: 35, hullSpeed: 3.45,
  // scafo: resistenza (N) quadratica e lineare, "muro" oltre la velocita' critica, portanza della chiglia e sua resistenza indotta
  hullQuad: 5.21, hullLin: 13.4, hullWall: 732, hullWallExp: 7.09, keelLift: [3005, 3480, 237], keelInduced: 0.00043,
  // oltre i 15-16 nodi spruzzi e scafo fuori dall'acqua frenano molto: la planata ha un limite
  hullTop: 400,
  // planata: oltre la gobba della velocita' critica (rapporto planeRatio) la resistenza d'onda cala; planeK quanto in fretta
  planeRatio: 1.3, planeK: 0.66,
  // vele smagrite (strallo di poppa, cunningham): sopra flatStart nodi di vento apparente randa e fiocco danno meno potenza
  flatStart: 24.9, flatRate: 0.031,
  // spinnaker simmetrico: superficie, altezza del centro velico, braccio avanti del centro di spinta, efficacia;
  // secondi per issarlo, ammainarlo e cambiare il tangone in abbattuta
  spiArea: 47.1, spiCe: 4.6, spiX: 2.4, spiK: 1.75, spiHoist: 8, spiDouse: 6, spiGybeTime: 4,
  // in poppa piena la randa copre lo spi (spiBlanket); con poco vento apparente lo spi si regge a fatica (spiLight, nodi)
  spiBlanket: 0.36, spiLight: 7.75,
  // stabilita': braccio raddrizzante (m), peso dell'equipaggio per metro fuori (kg). Qui e' negativo, cioe' al contrario del
  // vero: gzArm e' stato tarato cosi' sulla polare e lo compensa; per rimetterlo a posto vanno tarati di nuovo insieme; inerzie di rollio e d'imbardata
  gzArm: 3.37, crewWeight: -260, heelInertia: 6000, heelDamping: 4000, yawInertia: 7050,
  // freno alla rotazione: per la velocita', quadratico, lineare
  yawDamp: [3800, 4000, 900],
  // randa scontrata: angolo a cui l'equipaggio tiene il boma spingendolo fuori; distanza del centro velico dall'albero lungo il boma
  backAngle: 70, mainCeAlong: 1.1,
  // forza (N) che la randa scontrata puo' fare prima che chi tiene il boma debba cedere: con tanto vento il boma rientra
  backHold: 800,
  // andando indietro lo scafo (specchio di poppa avanti, chiglia e timone al contrario) frena molto di piu':
  // resistenza propria della retromarcia, quadratica e lineare (N)
  asternQuad: 120, asternLin: 60,
  // terzaroli: superficie della randa con 0, 1 o 2 mani; di quanto scende il centro di spinta per mano;
  // secondi in cui la randa sbatte mentre si riduce o si scioglie
  reefArea: [1, 0.76, 0.56], reefDrop: 0.45, reefTime: 6,
  // tormentina: fiocco da burrasca (superficie relativa, discesa del centro di spinta, secondi per il cambio)
  stormJibArea: 0.4, stormDrop: 0.25, stormTime: 10,
  // vela che sbatte con la scotta libera (in bando, durante i terzaroli): sbandiera e frena come una bandiera; resistenza
  // in piu' sulla sua superficie, che cresce col quadrato del vento apparente. Con la scotta cazzata la bugna e' tenuta
  // e la vela fileggia soltanto: frena poco
  flogDrag: 0.15,
  // scafo visto dal centro: prua e mezza larghezza (urti, gavitello, pontile); resistenza al vento di scafo, albero ed equipaggio
  bowAt: 3.75, halfBeam: 1.25, windage: 1.2,
  // pala del timone (m2) e suo braccio (m); quanto la fa orzare lo scafo sdraiato oltre broachHeel gradi
  rudderArea: 0.45, rudderArm: 3.4, broachYaw: 11000, broachHeel: 36,
  // equipaggio: quanto in fretta si sposta (1/s) e a quanti gradi e' tutto fuori; gradi a cui comincia a lascare per
  // tenere la barca dritta, e di quanto lasca per ogni grado in piu'
  // (crewLead: secondi di anticipo sul rollio)
  crewRate: 0.6, crewHeel: 10, crewLead: 0, easeHeel: 22, easeRate: 1.2,
  // manovre prua al vento, misurate col pilota delle prove: frenata a + b v^2 con le vele regolate e con le scotte libere
  // ([a, esponente del vento, b]), dove orzare per il gavitello e per il pontile ([vento, metri])
  // (mobExp: di quanto lo spazio per fermarsi si accorcia col vento)
  mobStop: 36, mobExp: 0.7, coast: [0.00101, 1.69, 0.024], coastFree: [0.00238, 1.76, 0.036],
  gavLuff: [[6, 33], [10, 24], [15, 10], [20, 9], [30, 7]], pierLuff: [[6, 27], [10, 20], [15, 9], [20, 6], [30, 5]],
};

/** Il J/70 (6,91 m, 811 kg piu' l'equipaggio, randa 16 m², fiocco 10 m², gennaker 45,6 m² murato sul bompresso).
 *  Misure e polare dal certificato ORC One Design di classe (data.orc.org, 2021). Quello che manca e' come la Protagonist. */
const J70 = {
  length: 6.91, mass: 1110, mainArea: 16, jibArea: 10,
  ceHeight: 3.35, clrDepth: 0.75, mainX: -0.5, jibX: 1.45, jibMin: 10, mainCeAlong: 1.1,
  // tarati sulla polare: da 6 a 16 nodi le velocita' stanno entro il 6%. Leggero, plana prima della Protagonist
  hullSpeed: 3.457, hullQuad: 8.935, hullLin: 15.69, hullWall: 591.5, hullWallExp: 7.141, hullTop: 600, planeRatio: 1.255, planeK: 0.8977,
  keelInduced: 0.0001713, gzArm: 2.21, flatStart: 26, flatRate: 0.037,
  // gennaker: si issa e si abbatte piu' in fretta dello spi (niente tangone), porta anche all'orza e poco in poppa piena
  gennaker: true, spiArea: 45.6, spiCe: 4.7, spiX: 2.7, spiHoist: 6, spiDouse: 5, spiGybeTime: 3,
  spiK: 1.539, spiBlanket: 0.56, spiLight: 10,
  // piu' corto e con meno chiglia: gira piu' in fretta
  yawInertia: 6000, yawDamp: [3200, 3300, 700],
  // prua al vento scorre piu' a lungo (stesso peso, meno tela che sbatte): si orza prima
  coast: [0.00236, 1.4, 0.016], coastFree: [0.00224, 1.7, 0.03],
  gavLuff: [[6, 33], [10, 28], [15, 22], [20, 18], [30, 12]], pierLuff: [[6, 27], [10, 22], [15, 13], [20, 10], [30, 7]],
};
/** Il 470, deriva da regata: 120 kg, 4,70 x 1,69 m, randa 9,12 m2, fiocco 3,58, spi 13; in due, uno al trapezio.
 *  Misure dal regolamento di classe; resistenza misurata al traino, raddrizzamento e polare da Masuyama e Ogihara, «The
 *  Science of the 470 Sailing Performance», Journal of Sailing Technology 2020. Non ha chiglia: la tiene su il peso di chi
 *  e' a bordo, e oltre i 25 gradi si raddrizza sempre meno. Niente terzaroli ne' tormentina. */
const D470 = {
  dinghy: true, length: 4.7, mass: 250, mainArea: 9.12, jibArea: 3.58,
  ceHeight: 2.367, clrDepth: 0.45, mainX: -0.25, jibX: 1, jibMin: 14, mainCeAlong: 0.8,
  bowAt: 2.35, halfBeam: 0.85, windage: 0.75, rudderArea: 0.2, rudderArm: 2.35, broachYaw: 700, broachHeel: 26,
  hullSpeed: 3.412, hullQuad: 7.895, hullLin: 0, hullWall: 200.4, hullWallExp: 4, hullTop: 5, planeRatio: 1.16, planeK: -0.1022,
  keelLift: [920, 900, 60], keelInduced: 0.00063, asternQuad: 45, asternLin: 20,
  // braccio raddrizzante dello scafo (gradi, metri); equipaggio: 180 kg per metro, 70 kg al trapezio a 2 m e 60 alle cinghie
  gzCurve: [[0, 0], [10, 0.15], [20, 0.22], [30, 0.24], [40, 0.21], [50, 0.16], [60, 0.09], [70, 0], [90, -0.15]],
  crewWeight: 180, crewRate: 2.5, crewHeel: 9, crewLead: 0.6, easeHeel: 12.51, easeRate: 1.109, heelInertia: 600, heelDamping: 1200,
  yawInertia: 600, yawDamp: [150, 150, 40],
  flatStart: 9.99, flatRate: 0.02889,
  spiArea: 13, spiCe: 2.9, spiX: 1.5, spiHoist: 6, spiDouse: 5, spiGybeTime: 3.5, spiK: 0.7, spiBlanket: 0.5663, spiLight: 5.86,
  backHold: 350, mainMin: 1.351,
  // leggera com'e', prua al vento si ferma in due o tre lunghezze: misurato come per le altre
  mobStop: 15, coast: [0.000374, 2.3, 0.081], coastFree: [0.0028, 1.9, 0.0847],
  // deriva mobile, tutta su: quanto si perde di portanza (resta lo scafo), quanto cresce la resistenza indotta, quanto attrito si
  // risparmia (0,6 m2 bagnati), braccio sotto l'acqua, sgambetto nell'abbattuta di colpo; cbRate: tutta la corsa in 2,5 s
  cbLift: 0.82, cbInduced: 2.5, cbDrag: 1.1, cbClr: 0.33, cbTrip: 0.45, cbRate: 0.4,
  draft: 1.15, draftUp: 0.7,                     // pescaggio con la deriva giu' e su (sotto resta la pala del timone)
  // scuffia: gradi al secondo di sbandata per un'abbattuta di colpo (per nodo al quadrato), gradi oltre i quali non si torna indietro, secondi prima di rovesciarsi del tutto, secondi per arrivare sulla deriva
  gybeKick: 0.4, capAt: 50, turtleAfter: 40, swimTime: 7,
  gavLuff: [[6, 11], [10, 11], [15, 10], [20, 8], [30, 6]], pierLuff: [[6, 11], [10, 10], [15, 8], [20, 6], [30, 5]],
};
/** Laser 4000 (Phil Morrison, 1994), deriva col gennaker: 4,64 x 1,50 m, 2,30 con le terrazze fuori; 107 kg allestita; randa
 *  10,8 m2, fiocco 3,9, gennaker 17,1 sul bompresso; in due, uno al trapezio. Non c'e' una polare pubblicata: si parte dalla
 *  fisica del 470 e si cambiano solo le misure vere. Il guadagno sul 470 (6-7% da 6 a 10 nodi, di piu' quando plana) si
 *  controlla coi compensi di regata inglesi (973 il 470, 911-926 il Laser 4000). In poppa conviene scendere a zig-zag, a 140 gradi. */
const L4000 = {
  length: 4.64, mass: 265, mainArea: 10.8, jibArea: 3.9, ceHeight: 2.5, windage: 0.75, flatRate: 0.045, bowAt: 2.32, halfBeam: 1.05,
  hullTop: 12,                                   // sopra i 15 nodi lo scafo frena: non e' uno skiff vero
  // equipaggio: 72 kg al trapezio a 2,05 m dall'asse, dal bordo della terrazza, e 75 alle cinghie a 1,25
  crewWeight: 240, crewRate: 2.3,
  // galleggiamento stretto: da sola sta su un po' meno del 470
  gzCurve: [[0, 0], [10, 0.13], [20, 0.19], [30, 0.21], [40, 0.18], [50, 0.13], [60, 0.05], [70, -0.05], [90, -0.2]],
  heelInertia: 660,
  gennaker: true, spiArea: 17.1, spiCe: 3.1, spiX: 1.7, spiHoist: 5, spiDouse: 5, spiGybeTime: 2.5, spiK: 1, spiBlanket: 0.56, spiLight: 8,
  // si rovescia in fretta (prova in acqua del 2002)
  gybeKick: 0.42, capAt: 48, turtleAfter: 12, rightTwo: true,      // e si raddrizza in due, sulla lama
  mobStop: 22, coast: [0.000409, 2.3, 0.0811], coastFree: [0.00303, 1.9, 0.0865],
  gavLuff: [[6, 11], [10, 11], [15, 10], [20, 8], [30, 6]],
};
/** 49er (Julian Bethwaite, 1996), lo skiff olimpico: 4,99 m, 1,75 di scafo e 2,90 con le ali; 125 kg armato; randa 16,1 m2,
 *  fiocco autovirante 5,1, gennaker 38; in due, tutti e due al trapezio. */
const S49 = {
  length: 4.99, mass: 290, mainArea: 16.1, jibArea: 5.1, ceHeight: 2.9, clrDepth: 0.55, windage: 0.8, bowAt: 2.5, halfBeam: 1.35, draft: 1.45, draftUp: 0.7,
  jibMin: 9.7, mainMin: 1.2,
  hullQuad: 6.75, hullWall: 44, planeRatio: 0.8, planeK: -0.084, hullTop: 8, keelInduced: 0.000427, flatStart: 6.43, flatRate: 0.088,
  crewWeight: 380, crewRate: 2.5, easeHeel: 7.2,
  gzCurve: [[0, 0], [10, 0.12], [20, 0.18], [30, 0.19], [40, 0.16], [50, 0.1], [60, 0.02], [70, -0.08], [90, -0.22]],
  heelInertia: 1100, heelDamping: 2000,
  gennaker: true, spiArea: 38, spiCe: 3.7, spiX: 1.9, spiHoist: 5, spiDouse: 5, spiGybeTime: 2.5, spiK: 0.5, spiBlanket: 0.56, spiLight: 3.8,
  gybeKick: 0.36, capAt: 46, turtleAfter: 8, rightTwo: true, twinTrap: true,
  cbLift: 0.94,                                  // la lama e' lunga e stretta: senza, lo scafo piatto non tiene niente
  // arriva tanto piu' veloce quanto piu' vento c'e', quindi per fermarsi gli serve quasi sempre lo stesso spazio
  mobStop: 28, mobExp: 0.3, coast: [0.00109, 2, 0.0432], coastFree: [0.00405, 1.9, 0.0628],
  gavLuff: [[6, 20], [10, 20], [15, 18], [20, 15], [30, 9]], pierLuff: [[6, 18], [10, 17], [15, 15], [20, 15], [30, 10]],
};
/** International Moth: una persona, una vela, e vola sui foil. 3,355 x 2,25 m con le ali, vela 8,25 m2, una quarantina di chili e chi
 *  timona. Sotto la deriva e sotto il timone c'e' un'ala a T: verso i 7 nodi di barca regge tutto il peso e lo scafo esce
 *  dall'acqua. Velocita' dalle misure GPS e dal calcolo di Hull (Australian Maritime College), con le barche di oggi un po' piu' svelte. */
const MOTH = {
  solo: true, rightTwo: false, length: 3.355, mass: 115, mainArea: 8.25, jibArea: 0, ceHeight: 2.35, clrDepth: 0.55, mainX: -0.1, windage: 0.34,
  bowAt: 1.68, halfBeam: 1.1, draft: 1.15, draftUp: 1.15, cbLift: 0, mainMin: 1, mainCeAlong: 0.35,
  hullSpeed: 2.6, hullQuad: 4.2, hullLin: 4, hullWall: 40, hullWallExp: 4, planeRatio: 1.3, planeK: 0, hullTop: 0,
  keelLift: [420, 420, 40], keelInduced: 0.0007, asternQuad: 30, asternLin: 12,
  rudderArea: 0.055, rudderArm: 1.9, yawInertia: 220, yawDamp: [170, 120, 25], broachYaw: 0,
  // stretto com'e', lo scafo da solo non sta su: lo tengono in equilibrio il peso di chi timona e, se si appoggia, l'ala
  gzCurve: [[0, 0], [10, 0.02], [20, 0.05], [30, 0.2], [45, 0.25], [60, 0.1], [90, -0.2]],
  crewWeight: 100, crewRate: 4, crewHeel: 7, crewLead: 0.35, easeHeel: -21, easeRate: 1.2, heelInertia: 190, heelDamping: 2200,
  flatStart: 13, flatRate: 0.04,
  // foil: portanza massima (N per m/s al quadrato), quota di volo, lunghezza dei montanti, attrito delle ali, dei montanti (per
  // metro bagnato) e resistenza indotta; altezza del peso sopra l'ala; sbandata sopravento cercata in volo, di bolina e in poppa
  foil: { k: 92, height: 0.72, strut: 1.02, drag: 1.1, strutDrag: 1.35, induced: 0.0007, cg: 1.4, heelUp: 23, heelDown: 7, vent: 24 },
  gybeKick: 12, capAt: 48, turtleAfter: 25, swimTime: 5,
  // in bando scende dai foil e si ferma in una ventina di metri anche arrivando a 14 nodi; se non vola gliene bastano 8. A gavitello e
  // pontile si arriva con lo scafo in acqua, piano (distanze misurate)
  mobStop: [[6, 10], [8, 25], [15, 30], [30, 30]], coast: [0.00436, 1.6, 0.0814], coastFree: [0.0121, 1.5, 0.0895],
  gavLuff: [[6, 6], [20, 6], [30, 5]], pierLuff: [[6, 5], [20, 5], [30, 4]],
};
/** Windsurf foil iQFOiL, la tavola olimpica: 2,20 x 0,95 m e 11 kg, vela da 8 m2 su un albero di 4,90, foil con un montante solo
 *  di 95 cm, ala davanti da 900 cm2 e una piccola dietro. Niente timone: si orza e si poggia inclinando vela e corpo, e nel conto
 *  (rudder) e' l'inclinazione dell'attrezzatura. Misure della classe; le velocita' sono una stima, perche' dati misurati
 *  pubblicati non se ne sono trovati: portanza dell'ala = peso verso gli 8-9 nodi di tavola. Le cadute: vedi `slips`. */
const IQFOIL = {
  windsurf: true, length: 2.2, mass: 108, mainArea: 8, ceHeight: 1.7, clrDepth: 0.5, mainX: -0.04, windage: 0.3,
  bowAt: 1.1, halfBeam: 0.48, draft: 1.05, draftUp: 1.05, mainCeAlong: 0.12,
  // larga e piatta: da ferma e' lenta, poi plana
  hullSpeed: 1.85, hullQuad: 2.6, hullLin: 4, hullWall: 26, planeRatio: 1.25,
  keelLift: [330, 330, 45], keelInduced: 0.0005,
  rudderArea: 0.03, rudderArm: 1.5, yawInertia: 90, yawDamp: [75, 55, 14],
  gzCurve: [[0, 0], [10, 0.13], [20, 0.2], [30, 0.2], [45, 0.12], [60, 0.02], [90, -0.1]],
  // il corpo appeso al trapezio, a piu' di un metro dal foil, e la vela inclinata sopravento che pesa dalla stessa parte
  crewWeight: 128, crewHeel: 6, crewLead: 0.35, easeHeel: -9, heelInertia: 130, heelDamping: 1500,
  flatStart: 14, flatRate: 0.045,
  foil: { k: 60, from: 2.2, height: 0.5, strut: 0.95, drag: 1.05, strutDrag: 1.3, induced: 0.0009, cg: 1.25, heelUp: 18, heelDown: 4, vent: 20 },
  mobStop: [[6, 10], [8, 20], [10, 25], [20, 30], [30, 20]],
  gybeKick: 0, capAt: 38, swimTime: 8,
  // cadute: grip = accelerazione di lato (m/s2) che il foil regge in curva, per hold secondi; stall = secondi davanti all'albero
  // con la prua ancora nel vento; snap = gradi dal vento oltre i quali, appena virato, la vela si riempie di colpo; clew = nodi
  // di vento apparente con cui in abbattuta non si riesce piu' a girarla; start = nodi da cui si riparte dall'acqua
  falls: { grip: 12, hold: 0.25, stall: 3.5, snap: 85, clew: 8.5, start: 11 },
};
const SPECS = { protagonist: PROTAGONIST, j70: { ...PROTAGONIST, ...J70 }, d470: { ...PROTAGONIST, ...D470 }, l4000: { ...PROTAGONIST, ...D470, ...L4000 }, s49: { ...PROTAGONIST, ...D470, ...S49 }, moth: { ...PROTAGONIST, ...D470, ...MOTH }, iqfoil: { ...PROTAGONIST, ...D470, ...MOTH, ...IQFOIL } };
/** La barca in uso: tutti leggono da qui, useSpec la cambia. */
export const Spec = { ...PROTAGONIST };
/** Rimette dritta una barca scuffiata senza manovra (cambio di barca). */
export const clearCapsize = (s) => { if (s.cap || s.board || s.water) Object.assign(s, { cap: 0, swim: 0, board: 0, water: 0, heel: 0, heelRate: 0, bando: false, tackT: -1, slip: 0 }); };
export function useSpec(id) {
  for (const k of Object.keys(Spec)) delete Spec[k];
  return Object.assign(Spec, SPECS[id] ?? PROTAGONIST);
}
/** I testi parlano di spi: col J/70 lo spi e' un gennaker, sul bompresso e senza tangone. */
export function kiteText(t) {
  if (Spec.windsurf && t) return windText(t);
  if (Spec.solo && t) return SOLO_TEXT.reduce((x, [a, b]) => x.replace(a, b), t);
  if (!Spec.gennaker || !t) return t;
  return t.replace(/\bcon lo spi\b/g, 'col gennaker').replace(/\bCON LO SPI\b/g, 'COL GENNAKER')
    .replace(/\blo spi\b/g, 'il gennaker').replace(/\bLo spi\b/g, 'Il gennaker').replace(/\bLO SPI\b/g, 'IL GENNAKER').replace(/\bSPI\b/g, 'GENNAKER');
}
/** Le stesse frasi per chi e' da solo a bordo con una vela sola (Moth): niente fiocco, niente equipaggio. */
const SOLO_TEXT = [
  [/RANDA E FIOCCO/g, 'LA RANDA'], [/chi è a prua (?:lo )?indica (?:il salvagente )?col braccio/, 'girati spesso a guardarlo'],
  [/chi è a prua prende il gavitello col mezzo marinaio/, 'il gavitello si prende con la mano'], [/chi è a prua lo prende col mezzo marinaio/, 'si prende con la mano'],
  [/chi è a prua lo prende/, 'lo prendi con la mano'], [/chi è a prua passa la cima/, 'passa la cima'], [/col mezzo marinaio/g, 'con la mano'],
  [/L'equipaggio spinge/g, 'Ci si spinge via col piede'], [/Ci si spinge via col piede fuori la prua/, 'Si spinge fuori la prua'],
  [/, (?:l'equipaggio tiene il fiocco|col fiocco) a collo/g, ''], [/, le regola di nuovo l'equipaggio/, ': la randa si regola da sola'],
  [/Chiama la virata \(9\) e vira/, 'Vira'], [/chiama l'abbattuta \(8\) prima/, 'metti la randa al centro (8) prima'], [/Se hai lo spi ammainalo prima \(E\); girata/, 'Girata'],
];
/** E per il windsurf: niente barra, scotte e boma da schivare. La vela si apre e si chiude con la mano di poppa. Prima le frasi
 *  intere, poi quelle di chi e' da solo, infine le parole che restano. */
const WIND_FIRST = [
  [/VELE IN BANDO: LA RANDA SPINGE ANCORA, ORZA PER FERMARTI/, 'VELA APERTA: SPINGE ANCORA, ORZA PER FERMARTI'], [/VELE IN BANDO: SCOTTE LIBERATE DEL TUTTO, LA BARCA RALLENTA/, 'VELA APERTA: LA MANO DI POPPA MOLLA E LA TAVOLA RALLENTA'],
  [/SI RIPRENDONO LE SCOTTE: LE VELE SI REGOLANO DA SOLE/, 'VELA CHIUSA: SI REGOLA DA SOLA'], [/SCOTTE IN MANO: ORA CAZZA RANDA E FIOCCO/, 'ORA CHIUDI LA VELA CON LA MANO DI POPPA'],
  [/VELE AUTOMATICHE: L'ALLIEVO PENSA SOLO AL TIMONE/, 'VELA AUTOMATICA: SI PENSA SOLO ALLA ROTTA'], [/Q CAZZA E A LASCA LA RANDA/, 'Q LA CHIUDE E A LA APRE'], [/CAZZA E LASCA IN BASSO/, 'CHIUDI E APRI IN BASSO'],
  [/SI VOLA! SPORGITI E TIENI LA BARCA SBANDATA SOPRAVENTO/, 'SI VOLA! PESO FUORI E VELA INCLINATA SOPRAVENTO'], [/TROPPO SBANDATI SOTTOVENTO: IL FOIL PRENDE ARIA E MOLLA\. LASCA!/, 'TROPPO SBANDATI SOTTOVENTO: IL FOIL PRENDE ARIA E MOLLA. APRI LA VELA!'],
  [/NIENTE TERZAROLI: SI LASCA E CI SI SPORGE/, 'NIENTE TERZAROLI: SI APRE LA VELA E CI SI SPORGE'], [/QUESTA BARCA HA UNA VELA SOLA: LA RANDA/, 'IL WINDSURF HA UNA VELA SOLA'],
  [/I FOIL RESTANO GIÙ: IN ACQUA NON SI ALZANO/, 'IL FOIL RESTA GIÙ: IN ACQUA NON SI ALZA'], [/I FOIL HANNO TOCCATO/, 'IL FOIL HA TOCCATO'], [/CHE LE VELE LASCIANO/, 'CHE LA VELA LASCIA'],
  [/, rischio di abbattuta involontaria|: rischio di abbattuta involontaria/, ''], [/, per abbattere avvisa e poggia|: avvisa e abbatti/, ''],
  [/Barra tutta: la barca va indietro e la prua cade, l'equipaggio tiene il fiocco a collo\. Quando riparte raddrizza la barra/, 'Vela inclinata tutta da una parte: la prua cade. Quando riparte raddrizza la vela'],
  [/Barra tutta da una parte: la barca va indietro e la prua cade, l'equipaggio tiene il fiocco a collo\. Caduta la prua, raddrizza la barra/, 'Inclina la vela tutta da una parte finché la prua cade di lato, poi raddrizzala'],
  [/metti la barra tutta da una parte e lascia cadere la prua, o scontra la randa \(K\)/, 'inclina la vela tutta da una parte e lascia cadere la prua'], [/RIPARTI COL TIMONE/, 'RIPARTI CON LA VELA'],
  [/Barca ardente \(tira all'orza\): lasca un po' di randa/, "La tavola tira all'orza: apri un po' la vela"], [/Tanto timone frena la barca: correzioni più dolci/, 'Inclina la vela con dolcezza: gli strappi frenano la tavola'],
  [/In secca: barra al centro, lasca le vele e fatti scadere all'indietro/, 'In secca, il foil tocca: apri la vela e fatti portare indietro'], [/Barca regolata bene/, 'Tutto a posto'],
  [/Vele in bando: senza scotte la barca rallenta \(in poppa poco\)\. Per ripartire riprendi le scotte \(SPAZIO\)/, 'Vela aperta: la tavola rallenta (in poppa poco). Per ripartire richiudila (SPAZIO)'],
  [/[,:] chiama l'abbattuta \(8\) prima[^.]*/, ''], [/Se hai lo spi ammainalo prima \(E\); girata/, 'Girata'], [/Attento a non abbattere: se la randa passa dalla parte del vento, orza un poco/, 'Se la vela resta dalla parte del vento orza un poco'],
  [/metti la barra e porta la prua/, 'inclina la vela indietro, porta la prua'], [/oltre il vento, senza fermarti, fino alla bolina/, 'oltre il vento passando davanti all\'albero, e poggia fino alla bolina'], [/poggia piano finché il boma passa dall'altra parte/, 'poggia piano: la vela gira davanti alla prua e torna dall\'altra parte'],
  [/Tre virate chiamate come a scuola: «pronti a virare\?», «pronti!», «viro!»/, 'Tre virate: la prua passa nel vento e si gira davanti all\'albero'], [/Due abbattute chiamate e controllate, col boma che passa piano/, 'Due abbattute: la poppa passa nel vento e la vela gira davanti alla prua'],
  [/ripartire col timone e andare indietro con la randa scontrata/, 'e ripartire inclinando la vela'], [/Fermarsi prua al vento, e/, 'Fermarsi prua al vento e'], [/Randa al limite del fileggiare e fiocco coi filetti dritti/, 'La vela al limite del fileggiare'], [/, con l'abbattuta chiamata/, ''],
  [/Passa alle vele manuali \(T\): da qui le scotte le regoli tu/, 'Passa alla vela manuale (T): da qui la apri e la chiudi tu'], [/ripassa alle vele automatiche \(T\), le regola di nuovo l'equipaggio/, 'ripassa alla vela automatica (T)'],
  [/, col mezzo marinaio all'altezza delle sartie| col mezzo marinaio all'altezza delle sartie/, ''], [/sul fianco, all'altezza delle sartie/, 'sul fianco della tavola'],
  [/riprendi un attimo le scotte \(SPAZIO\)/, 'richiudi un attimo la vela (SPAZIO)'], [/poi di nuovo in bando/, 'poi riaprila'], [/riprendi le scotte \(SPAZIO\) e mettile in bando a/, 'richiudila (SPAZIO) e riaprila a'], [/metti le vele in bando/, 'apri la vela'],
  [/BARRA: LA PRUA VA DOVE SPOSTI IL DITO/, 'LA PRUA VA DOVE SPOSTI IL DITO'], [/vele in bando \(SPAZIO\)/, 'apri la vela (SPAZIO)'], [/8 randa al centro per abbattere\s+·\s+/, ''], [/trascina per il timone/, 'trascina per girare la prua'], [/Vista: TIMONIERE/, 'Vista: A BORDO'], [/RIPRENDI LE SCOTTE|RIPRENDI SCOTTE/, 'RICHIUDI LA VELA'], [/riprendi le scotte/g, 'richiudi la vela'],
];
const WIND_LAST = [
  [/le vele sbattono/g, 'la vela sbatte'], [/le vele non portano/g, 'la vela non porta'], [/Le vele si lascano/g, 'La vela si apre'], [/\bvele in bando\b/g, 'vela aperta'], [/\bVele in bando\b/g, 'Vela aperta'], [/\bVELE IN BANDO\b/g, 'APRI LA VELA'], [/\bIN BANDO\b/g, 'APERTA'],
  [/\bVELE AUTO\b/g, 'VELA AUTO'], [/\bVELE AUTOMATICHE\b/g, 'VELA AUTOMATICA'], [/\bVELE MANUALI\b/g, 'VELA MANUALE'], [/\bVELE MAN\./g, 'VELA MAN.'], [/\bVele: AUTOMATICHE\b/g, 'Vela: AUTOMATICA'], [/\bVele: MANUALI\b/g, 'Vela: MANUALE'], [/\bVele:/g, 'Vela:'],
  [/\blascando le vele\b/g, 'aprendo la vela'], [/\ble vele\b/g, 'la vela'], [/\bLe vele\b/g, 'La vela'], [/\bVELE\b/g, 'VELA'], [/\bvele\b/g, 'vela'],
  [/\bCAZZATA\b/g, 'CHIUSA'], [/\bLASCATA\b/g, 'APERTA'], [/\bcazzata\b/g, 'chiusa'], [/\blascata\b/g, 'aperta'], [/\bcazzala\b/g, 'chiudila'], [/\bcazza\b/g, 'chiudi'], [/\bCAZZA\b/g, 'CHIUDI'], [/\blasca (?=(?:la|un|finché|di|\())/g, 'apri '], [/\bLASCA\b/g, 'APRI'],
  [/SI CHIUDI/, 'SI CHIUDE'], [/SI APRI/, 'SI APRE'], [/\bRANDA\b/g, 'VELA'], [/\branda\b/g, 'vela'], [/\bRanda\b/g, 'Vela'],
  [/\blo scafo\b/g, 'la tavola'], [/\bscafo\b/g, 'tavola'], [/\bScafo\b/g, 'Tavola'], [/\bSCAFO\b/g, 'TAVOLA'], [/(?<!una )(?<!altra )\bbarca\b/g, 'tavola'], [/\bBarca\b/g, 'Tavola'], [/(?<!UNA )\bBARCA\b/g, 'TAVOLA'],
];
const windSaid = new Map();                      // le stesse scritte tornano a ogni fotogramma
export function windText(t) {
  if (!Spec.windsurf || typeof t !== 'string') return t;
  let x = windSaid.get(t);
  if (x === undefined) {
    if (windSaid.size > 600) windSaid.clear();
    windSaid.set(t, x = [WIND_FIRST, SOLO_TEXT, WIND_LAST].reduce((y, list) => list.reduce((z, [a, b]) => z.replace(a, b), y), t));
  }
  return x;
}
/** Metri di fondo che servono: col 470 dipende da quanto e' su la deriva. */
export const draftOf = (s) => Spec.cbLift ? Spec.draft + (Spec.draftUp - Spec.draft) * s.cb : Spec.draft;
/** La deriva mobile, a parole. */
export const boardText = (s) => s.cbSet > 0.9 ? 'TUTTA SU' : s.cbSet > 0.1 ? 'A METÀ' : 'TUTTA GIÙ';
/** Riduzioni possibili: 0 randa piena, 1 e 2 mani di terzaroli, 3 = due mani + tormentina. */
export const SAIL_PLANS = ['randa piena', '1 mano di terzaroli', '2 mani di terzaroli', '2 mani + tormentina'];
export const mainReefs = (s) => Spec.dinghy ? 0 : clamp(s.reef, 0, 2);
export const stormJib = (s) => !Spec.dinghy && s.reef >= 3;

/** Generatore pseudo-casuale ripetibile (mulberry32). */
export class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  unit() {
    let t = (this.s += 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.unit(); }
}

/** Il vento: direzione che oscilla, raffiche e buchi che scendono col vento. */
export class Wind {
  constructor(speed, gustiness = 0.5, seed = 7) {
    this.baseSpeed = speed;
    this.baseDir = 0;
    this.gustiness = gustiness;
    this.shifts = true;
    this.time = 0;
    this.puffs = [];
    this.rng = new Rng(seed);
    this.period = this.rng.range(240, 400);
    this.amplitude = this.rng.range(4, 8);
    this.drift = 0;
    this.puffTimer = 0;
  }
  get direction() {
    return this.shifts ? norm360(this.baseDir + this.amplitude * Math.sin(2 * Math.PI * this.time / this.period) + this.drift) : this.baseDir;
  }
  get speed() { return this.baseSpeed * (this.shifts ? 1 + 0.05 * Math.sin(2 * Math.PI * this.time / 97) : 1); }

  update(dt, center) {
    this.time += dt;
    if (this.shifts) {
      this.drift += this.rng.range(-1, 1) * 0.12 * dt;
      this.drift *= 1 - 0.01 * dt;
    }
    const down = dirVec(this.direction + 180);
    const v = this.baseSpeed * KNOT * 0.45 * dt;
    for (const p of this.puffs) { p.pos.x += down.x * v; p.pos.y += down.y * v; }
    this.puffs = this.puffs.filter((p) => len(sub(p.pos, center)) <= 700);
    if (this.gustiness <= 0) { this.puffs = []; return; }
    if (this.puffs.length < 4) for (let i = 0; i < 10; i++) this.spawn(center, true);
    this.puffTimer -= dt;
    if (this.puffTimer <= 0) {
      this.spawn(center, false);
      this.puffTimer = this.rng.range(6, 12) / Math.max(0.3, this.gustiness);
    }
  }

  spawn(c, anywhere) {
    const up = dirVec(this.direction), side = dirVec(this.direction + 90);
    const a = anywhere ? this.rng.range(-450, 450) : this.rng.range(450, 600);
    const b = this.rng.range(-450, 450);
    const gust = this.rng.unit() < 0.6;
    const k = this.baseSpeed * this.gustiness * 0.35;
    this.puffs.push({
      pos: { x: c.x + up.x * a + side.x * b, y: c.y + up.y * a + side.y * b },
      radius: this.rng.range(50, 120),
      dSpeed: gust ? this.rng.range(0.6, 1.0) * k : -this.rng.range(0.5, 0.9) * k,
      dDir: this.rng.range(-6, 6) * this.gustiness,
    });
  }

  /** {dir: da dove soffia, speed: nodi} in un punto. */
  at(p) {
    let s = this.speed, d = this.direction;
    for (const f of this.puffs) {
      const qx = p.x - f.pos.x, qy = p.y - f.pos.y;
      const d2 = qx * qx + qy * qy;
      if (d2 < f.radius * f.radius * 4) {
        const k = Math.exp(-d2 / (f.radius * f.radius * 0.6));
        s += f.dSpeed * k;
        d += f.dDir * k;
      }
    }
    return { dir: norm360(d), speed: Math.max(0.5, s) };
  }
}

/** Stato della barca: basta questo per disegnarla (anche in moviola). */
export function newBoat() {
  return {
    pos: { x: 0, y: 0 }, heading: 90, u: 2, v: 0, r: 0, heel: 0, heelRate: 0, rudder: 0,
    mainSheet: 0.4, jibSheet: 0.4, mainAngle: 30, jibAngle: 25, mainSide: 1, jibSide: 1,
    mainAlpha: 0, jibAlpha: 0, mainLuff: 0, jibLuff: 0, crew: 0, reef: 0, reefTimer: 0, jibTimer: 0, bando: false,
    backMain: 0, mainBacked: false, backAng: 0, mainPush: 0, farfalla: false, jibBlanket: 0,
    spi: 0, spiUp: 0, spiSide: 1, spiGybe: 0, spiLuff: 0, jibFurl: 0, broaching: false, capOn: false, cap: 0, capSide: 1, capT: 0, swim: 0, fall: '', wstart: false, tackT: -1, slip: 0, board: 0, water: 0, cb: 0, cbSet: 0, cappa: 0, fly: 0, flyRate: 0, lift: 0, vent: 0, flying: false, slam: 0, jibBacked: false, jibAback: 0,
    twd: 0, tws: 10, awa: 0, aws: 10, drive: 0, time: 0,
  };
}
export const copyBoat = (s) => ({ ...s, pos: { ...s.pos } });
export const speedKn = (s) => Math.hypot(s.u, s.v) / KNOT * (s.u < 0 ? -1 : 1);
export const twaOf = (s) => norm180(s.twd - s.heading);
export const leeway = (s) => Math.abs(s.u) < 0.2 ? 0 : deg(Math.atan2(s.v, Math.abs(s.u)));
export const vmg = (s) => s.u / KNOT * Math.cos(rad(twaOf(s)));
/** Gradi "al lee" (false mure): in poppa con la randa dalla stessa parte da cui arriva il vento; 0 se e' sottovento.
 *  La randa scontrata la tiene fuori l'equipaggio apposta, quindi non conta. */
export const byLee = (s) => {
  const twa = twaOf(s);
  return !s.backMain && Math.abs(twa) > 120 && s.mainSide * twa > 0 ? 180 - Math.abs(twa) : 0;
};

/** Sbandata sottovento (negativa se la barca e' sbandata sopravento, come si porta il Moth). */
export const leeHeel = (s) => s.awa >= 0 ? -s.heel : s.heel;
/** Quanto si vola: 0 scafo in acqua, 1 scafo tutto fuori. */
export const flight = (s) => Spec.foil ? clamp(s.fly / 0.2, 0, 1) : 0;

const RHO_AIR = 1.225, RHO_WATER = 1025;
/** Valore in x di una tabella [[x, y], ...], in linea retta fra i punti. */
const along = (T, x) => {
  let i = 0;
  while (i < T.length - 2 && x > T[i + 1][0]) i++;
  const [a, ya] = T[i], [b, yb] = T[i + 1];
  return ya + (yb - ya) * clamp((x - a) / (b - a), 0, 1);
};

/** Portanza e resistenza di una vela per angolo d'incidenza (gradi). */
export function coefficients(alpha) {
  if (alpha <= 0) return { cl: 0, cd: 0.08 };
  const a = Math.min(180, alpha);
  let cl;
  if (a <= 20) cl = 1.45 * Math.sin(rad(a / 20 * 90));
  else if (a <= 40) cl = 1.45 - (a - 20) / 20 * 0.4;
  else if (a <= 90) cl = 1.05 * Math.cos(rad((a - 40) / 50 * 90));
  else cl = 0;
  if (a < 6) cl *= clamp((a - 1) / 5, 0, 1);
  const s = Math.max(0, Math.sin(rad(a)) - Math.sin(rad(22))) / (1 - Math.sin(rad(22)));
  return { cl, cd: 0.04 + 0.09 * cl * cl + 1.25 * s * s };
}

export const sheetAngle = (main, sheet) => main
  ? Spec.mainMin + sheet * (Spec.mainMax - Spec.mainMin)
  : Spec.jibMin + sheet * (Spec.jibMax - Spec.jibMin);
export const sheetFor = (main, angle) => main
  ? clamp((angle - Spec.mainMin) / (Spec.mainMax - Spec.mainMin), 0, 1)
  : clamp((angle - Spec.jibMin) / (Spec.jibMax - Spec.jibMin), 0, 1);

/** Regolazione giusta delle scotte: incidenza di circa 15°, si lasca se sbanda troppo. */
export function idealSheets(s) {
  const a = Math.abs(s.awa);
  // sui foil si sta sbandati sopravento: si lasca appena la barca si raddrizza, prima che vada sottovento
  const depower = Spec.foil
    ? Math.max(0, leeHeel(s) + s.heelRate * (s.awa >= 0 ? -1 : 1) * 0.4 - (flight(s) * Spec.easeHeel + (1 - flight(s)) * 6)) * Spec.easeRate * clamp(Math.abs(s.crew) * 4 - 2.6, 0, 1)
    : Math.max(0, Math.abs(s.heel) - Spec.easeHeel) * Spec.easeRate;
  return { main: sheetFor(true, a - 16 + depower), jib: sheetFor(false, a - 14 + depower * 0.5) };
}

/** Gennaker: [angolo del vento apparente, portanza, resistenza]. Lavora come un grande fiocco: rende di piu' fra 60 e 110
 *  gradi e perde presto verso la poppa piena, dove la randa lo copre. */
const GENNAKER = [[28, 0, 0.17], [41, 0.5, 0.26], [55, 1.05, 0.38], [75, 1.35, 0.56], [100, 1.25, 0.76], [115, 1, 0.86], [130, 0.7, 0.9], [150, 0.25, 0.76], [180, 0, 0.55]];
function gennakerCoeffs(a) {
  if (a <= GENNAKER[0][0]) return [0, 0.17];
  const i = GENNAKER.findIndex(([x]) => x >= a), [a0, l0, d0] = GENNAKER[i - 1], [a1, l1, d1] = GENNAKER[i], t = (a - a0) / (a1 - a0);
  return [l0 + (l1 - l0) * t, d0 + (d1 - d0) * t];
}

/** Spinnaker regolato dall'equipaggio: forza secondo l'angolo del vento apparente.
 *  Sotto i 60 gradi si chiude; col boma fuori e la barca sbandata lo si lasca per scaricare. */
function spiForce(s, absAwa, windSide, flow, q) {
  if (s.spiUp <= 0) return { fx: 0, fy: 0, luff: 0 };
  const a = absAwa;
  let cl, cd;
  if (Spec.gennaker) [cl, cd] = gennakerCoeffs(a);
  else if (a < 45) { cl = 0; cd = 0.2; }
  else if (a < 75) { const t = (a - 45) / 30; cl = 0.2 + 1.0 * t; cd = 0.3 + 0.25 * t; }
  else if (a < 120) { const t = (a - 75) / 45; cl = 1.2 - 0.5 * t; cd = 0.55 + 0.45 * t; }
  else { const t = (a - 120) / 60; cl = 0.7 * (1 - t); cd = 1.0 + 0.3 * t; }
  // chiuso (troppo all'orza), in abbattuta o con le scotte in bando sbatte e non porta
  const closed = clamp(((Spec.gennaker ? 50 : 62) - a) / 14, 0, 1), gybing = s.spiGybe / Spec.spiGybeTime, loose = s.bando ? 0.9 : 0;
  const luff = Math.max(closed, gybing * 0.8, loose, 1 - s.spiUp);
  const blanket = Spec.spiBlanket * clamp((a - 155) / 25, 0, 1);
  const light = Spec.spiLight > 0 ? clamp(s.aws / Spec.spiLight, 0.4, 1) : 1;
  // lascando la scotta l'equipaggio scarica lo spi, ma solo fino a un certo punto: con troppo vento si straorza
  const work = (1 - luff) * clamp(1 - (Math.abs(s.heel) - 26) / 20, 0.6, 1) * (1 - blanket) * light * Spec.spiK;
  const area = Spec.spiArea * s.spiUp * s.spiUp;
  const k = q * area;
  const fx = (-flow.y * windSide * cl * work + flow.x * cd * Math.max(work, 0.15)) * k;
  const fy = (flow.x * windSide * cl * work + flow.y * cd * Math.max(work, 0.15)) * k;
  return { fx, fy, luff };
}

/** Windsurf: perche' si cade. In curva troppo stretta il foil molla; in virata ci si ferma con la prua nel vento, o si poggia
 *  troppo e la vela si riempie prima di averla in mano; in abbattuta, arrivando piano, il vento la strappa. */
function slips(s, events, dt) {
  const F = Spec.falls, twa = Math.abs(twaOf(s));
  s.slip = clamp(s.slip + (s.flying && Math.abs(s.u * rad(s.r)) > F.grip ? dt : -dt), 0, 1);
  for (const e of events) {
    // solo manovre vere, col vento in prua o da dietro: partendo al traverso con la vela dal lato sbagliato si gira e basta
    if (e.type === 'tack' && twa < 45 && s.u > 1 && s.tws > 7.5) s.tackT = 0;
    if (e.type === 'gybe' && twa > 140 && s.aws > F.clew) return 'gybe';
  }
  if (s.slip > F.hold) return 'turn';
  if (s.tackT >= 0) {
    s.tackT += dt;
    if (s.tackT < 2.6 && twa > F.snap && s.tws > 11) return 'snap';
    if (s.tackT > F.stall && twa < 28) return 'stall';
    if (s.tackT > 2.6 && twa >= 28) s.tackT = -1;
  }
  return Math.abs(s.heel) > Spec.capAt ? 'over' : '';
}

/** Comincia la scuffia: in acqua le scotte scappano di mano (restano in bando) e lo spi viene giu'. */
function capsize(s, fall = '') {
  const windward = Math.sign(s.heel) === (s.awa >= 0 ? 1 : -1);
  Object.assign(s, { fly: Spec.windsurf ? s.fly : 0, flyRate: 0, lift: 0, vent: 0, flying: false, cap: 1, capSide: Math.sign(s.heel), capT: 0, swim: 0, board: 0, bando: true, spi: 0, backMain: 0, farfalla: false,
    cappa: 0, jibAback: 0, spiGybe: 0, broaching: false, reefTimer: 0, jibTimer: 0 });
  if (Spec.windsurf) {
    // con vento la vela si gira sopravento e tira su chi e' in acqua; con poco vento resta sottovento e la si recupera con la cima
    const wind = twaOf(s) >= 0 ? 1 : -1;
    Object.assign(s, { fall, wstart: s.tws >= Spec.falls.start, tackT: -1, slip: 0 });
    s.capSide = s.wstart ? wind : -wind;
  }
  return { type: 'capsize', windward };
}

/** Barca scuffiata. cap 1: sdraiata con l'albero in acqua, e se nessuno sale sulla deriva dopo un po' si rovescia del tutto;
 *  cap 2: chi timona nuota intorno alla poppa fino alla deriva (swim da 0 a 1), ci sale e si butta indietro, e l'altra
 *  persona tiene la prua verso il vento: la barca torna su. */
function capsized(s, wind, dt) {
  const events = [], w = wind.at(s.pos), side = s.capSide;
  s.time += dt; s.capT += dt;
  s.twd = w.dir; s.tws = w.speed;
  // niente vele e niente deriva in acqua: scarroccia piano sottovento
  const drift = mul(dirVec(w.dir + 180), w.speed * KNOT * 0.035), f = dirVec(s.heading), q = dirVec(s.heading + 90), k = Math.min(1, dt * 0.9);
  s.u += (drift.x * f.x + drift.y * f.y - s.u) * k;
  s.v += (drift.x * q.x + drift.y * q.y - s.v) * k;
  s.pos = { x: s.pos.x + (f.x * s.u + q.x * s.v) * dt, y: s.pos.y + (f.y * s.u + q.y * s.v) * dt };
  s.awa = twaOf(s); s.aws = s.tws; s.drive = 0;
  s.mainSide = s.jibSide = side;
  s.mainAngle += (side * 3 - s.mainAngle) * Math.min(1, dt * 2);
  s.jibAngle += (side * 5 - s.jibAngle) * Math.min(1, dt * 2);
  s.mainLuff = s.jibLuff = 0.3; s.mainPush = 0; s.mainBacked = s.jibBacked = false; s.spiLuff = 1;
  s.spiUp = Math.max(0, s.spiUp - dt / 3); s.jibFurl = Math.max(0, s.jibFurl - dt / 4);
  s.crew += (0 - s.crew) * Math.min(1, dt * 2);
  const a = Math.abs(s.heel);
  let rate, turn = 0;
  if (Spec.windsurf) {
    // la tavola resta piatta: si gira al traverso mentre si recupera la vela, poi si riparte senza altri comandi
    const best = norm180(s.twd + side * (s.wstart ? -80 : 80) - s.heading);
    const up = s.cap === 2 ? clamp((s.swim - 0.45) / 0.55, 0, 1) : 0;
    s.mainSide = s.jibSide = s.wstart ? -side : side;
    s.mainAngle += (s.mainSide * (3 + (s.wstart ? 40 : 62) * up) - s.mainAngle) * Math.min(1, dt * 4);
    s.flyRate = Math.min(0, s.flyRate - 5 * dt); s.fly = Math.max(0, s.fly + s.flyRate * dt); s.heelRate = 0; s.heel -= s.heel * Math.min(1, dt * 3);
    if (s.cap === 2) { s.swim = Math.min(1, s.swim + dt / Spec.swimTime); turn = clamp(best * 0.9, -28, 28); }
    s.r += (turn - s.r) * Math.min(1, dt * 1.5); s.heading = norm360(s.heading + s.r * dt);
    if (s.cap === 2 && s.swim === 1 && Math.abs(best) < 15) {
      const lee = s.wstart ? -side : side;
      Object.assign(s, { cap: 0, swim: 0, bando: false, mainSide: lee, jibSide: lee, mainSheet: 0.7, crew: -lee * 0.2, heel: 0 });
      events.push({ type: 'righted' });
    }
    return events;
  }
  if (s.cap === 1) rate = clamp(((s.capT > Spec.turtleAfter ? 172 : 93) - a) * 1.6, -30, s.capT > Spec.turtleAfter ? 6 : 50);
  else {
    // con la deriva su non c'e' niente su cui salire: prima la si tira fuori dalla scassa
    const out = s.cb < 0.1, before = s.swim;
    s.cbSet = 0;
    if (s.swim > 0.5 && s.cb) s.cb = Math.max(0, s.cb - dt * 0.16);
    s.swim = Math.min(out ? 1 : Math.max(before, 0.74), s.swim + dt / Spec.swimTime);
    if (s.swim === 1 && before < 1) s.capT = Spec.swimTime;
    rate = s.swim < 1 ? 0 : a > 100 ? -9 : a > 65 ? -8 : -30;           // prima si stacca piano la vela dall'acqua, poi viene su di colpo
    turn = clamp(norm180(s.twd + side * 50 - s.heading) * 0.6, -12, 12);
  }
  s.r += (turn - s.r) * Math.min(1, dt * 1.5);
  s.heading = norm360(s.heading + s.r * dt);
  s.heelRate += (side * rate - s.heelRate) * Math.min(1, dt * 2.5);
  s.heel += s.heelRate * dt;
  if (s.cap === 2 && Math.abs(s.heel) < 14) { Object.assign(s, { cap: 0, swim: 0, board: 1, water: 1, crew: 0, cb: 0 }); s.heelRate *= 0.3; events.push({ type: 'righted' }); }
  return events;
}

/** Un passo di integrazione. Restituisce gli eventi: {type: 'gybe', violent} o {type: 'tack'}. */
export function step(s, wind, dt) {
  if (s.cap) return capsized(s, wind, dt);
  const events = [];
  s.time += dt;
  // deriva mobile: 0 tutta giu', 1 tutta su; le barche con la chiglia restano a 0
  if (s.cb !== s.cbSet) s.cb += clamp(s.cbSet - s.cb, -Spec.cbRate * dt, Spec.cbRate * dt);
  const cb = Spec.cbLift ? s.cb : 0, clr = cb ? Spec.clrDepth - cb * Spec.cbClr : Spec.clrDepth;
  const w = wind.at(s.pos);
  s.twd = w.dir;
  s.tws = w.speed;

  // vento apparente
  const fwd = dirVec(s.heading), stbd = dirVec(s.heading + 90);
  const vb = { x: fwd.x * s.u + stbd.x * s.v, y: fwd.y * s.u + stbd.y * s.v };
  const wd = dirVec(w.dir + 180);
  const app = { x: wd.x * w.speed * KNOT - vb.x, y: wd.y * w.speed * KNOT - vb.y };
  s.aws = len(app) / KNOT;
  s.awa = norm180(bearing({ x: -app.x, y: -app.y }) - s.heading);

  // vele: passano dall'altra parte quando il vento le prende dal lato sbagliato
  const windSide = s.awa >= 0 ? 1 : -1;
  const leeSide = -windSide;
  const absAwa = Math.abs(s.awa);
  const sideFor = (current, angle) => {
    if (current === leeSide) return current;
    // la vela del windsurf la gira chi la tiene, senza aspettare che il vento la prenda bene da dietro
    if (absAwa < (Spec.windsurf ? 172 : 175 - angle * 0.15)) return leeSide;
    return current;
  };
  // randa scontrata: il boma lo tiene fuori l'equipaggio, dal lato scelto, qualunque sia il vento
  const newMainSide = s.backMain ? s.backMain : sideFor(s.mainSide, Math.abs(s.mainAngle));
  if (newMainSide !== s.mainSide && !s.backMain) {
    // (chi vola ha il vento apparente davanti anche in poppa: li' conta il vento reale)
    if (Spec.foil ? Math.abs(twaOf(s)) > 90 : absAwa > 120) {
      const violent = !Spec.windsurf && s.mainSheet > (Spec.foil ? 0.75 : 0.45);     // la vela del windsurf passa davanti alla prua
      events.push({ type: 'gybe', violent });
      // sulla deriva il boma che passa di colpo la sdraia sottovento, tanto piu' quanto piu' vento c'e' (e il peso e' ancora
      // dalla parte sbagliata); sulle barche con la chiglia e' solo uno strattone
      if (violent && Spec.foil) { s.slam = newMainSide * s.tws * s.tws * Spec.gybeKick; s.r += newMainSide * -10; }
      else if (violent && Spec.gybeKick) { s.heelRate += newMainSide * Math.min(220, s.tws * s.tws * Spec.gybeKick) * (1 - cb * Spec.cbTrip); s.r += newMainSide * -10; }
      else if (violent) { s.heelRate += -newMainSide * 22; s.r += newMainSide * -10; }
    } else {
      events.push({ type: 'tack' });
      // sul windsurf in virata si passa davanti all'albero: il peso va a prua, l'ala perde portanza e la tavola torna in acqua
      if (Spec.windsurf) s.vent = 0.8;
    }
    s.mainSide = newMainSide;
  }
  if (s.backMain) s.mainSide = s.backMain;
  // a farfalla il fiocco sta dalla parte opposta alla randa, tenuto fuori dal tangone; se si orza troppo si chiude
  if (s.farfalla && Math.abs(twaOf(s)) < 140) { s.farfalla = false; events.push({ type: 'wingEnd' }); }
  // fiocco in cappa: cazzato sopravento dal lato dove lo si e' messo; se la barca vira finisce sottovento e la cappa e' finita
  if (s.cappa && windSide !== s.cappa && absAwa > 25) { s.cappa = 0; events.push({ type: 'cappaEnd' }); }
  // fiocco a collo per uscire da prua al vento (jibAback): tenuto da un lato come in cappa, ma solo per un momento
  s.jibSide = s.cappa ? s.cappa : s.jibAback ? s.jibAback : s.farfalla ? -s.mainSide : sideFor(s.jibSide, Math.abs(s.jibAngle));

  const heelK = Math.cos(rad(Math.min(80, Math.abs(s.heel)))) ** 2;
  const q = 0.5 * RHO_AIR * (s.aws * KNOT) ** 2 * heelK;
  const awaR = rad(s.awa);
  const flow = { x: -Math.cos(awaR), y: -Math.sin(awaR) };

  if (s.reefTimer > 0) s.reefTimer = Math.max(0, s.reefTimer - dt);
  if (s.jibTimer > 0) s.jibTimer = Math.max(0, s.jibTimer - dt);
  // randa scontrata: chi tiene il boma lo spinge fuori un po' alla volta; se la randa preme piu' di quanto regge, cede
  if (s.backMain) s.backAng = clamp(s.backAng + (s.mainPush > Spec.backHold ? -30 : 20) * dt, 20, Spec.backAngle);
  const ce = Spec.ceHeight - Spec.reefDrop * mainReefs(s) - (stormJib(s) ? Spec.stormDrop : 0);
  const sail = (main) => {
    // mentre si prende una mano (o si cambia il fiocco) la drizza e' lasca: la vela sbandiera
    const changing = main ? s.reefTimer > 0 : s.jibTimer > 0;
    // in cappa la scotta sopravento del fiocco e' cazzata e strozzata
    // fiocco in bando: niente sartie a fermarlo, vola in avanti e sbandiera a ogni andatura (la randa invece si appoggia
    // alle sartie, e al lasco e in poppa continua a spingere)
    const limit = changing || (!main && s.bando && !s.cappa && !s.farfalla && s.jibSheet > 0.95) ? 180 : !main && (s.cappa || s.jibAback) ? Spec.jibMin + 4 : sheetAngle(main, main ? s.mainSheet : s.jibSheet);
    const side = main ? s.mainSide : s.jibSide;
    const area = main ? Spec.mainArea * Spec.reefArea[mainReefs(s)] : Spec.jibArea * (stormJib(s) ? Spec.stormJibArea : 1);
    const target = main && s.backMain ? s.backMain * s.backAng : side * (side === leeSide ? Math.min(limit, absAwa) : limit);
    let ang = main ? s.mainAngle : s.jibAngle;
    ang += (target - ang) * Math.min(1, (main ? 3.5 : 6) * dt);
    const chord = 180 - ang;
    const delta = norm180(s.awa + 180 - chord);
    const alpha = Math.abs(delta);
    const c0 = coefficients(alpha);
    // con vento forte l'equipaggio smagrisce le vele: meno portanza e meno resistenza indotta
    const flat = 1 / (1 + Math.max(0, s.aws - Spec.flatStart) * Spec.flatRate);
    const flog = (alpha < 4 ? (4 - alpha) / 4 : 0) * (changing ? 1 : main ? s.mainSheet : s.jibSheet);
    const cl = c0.cl * flat, cd = c0.cd - 0.09 * c0.cl * c0.cl * (1 - flat * flat) + Spec.flogDrag * flog;
    const sg = delta >= 0 ? 1 : -1;
    // in poppa la randa copre il fiocco che sta dalla sua stessa parte: prende poco vento e si affloscia
    const blanket = !main && side === s.mainSide ? clamp((absAwa - 135) / 35, 0, 1) : 0;
    const qs = q * (1 - 0.85 * blanket);
    const fx = (-flow.y * sg * cl + flow.x * cd) * qs * area;
    const fy = (flow.x * sg * cl + flow.y * cd) * qs * area;
    const luff = Math.max(alpha < 4 ? clamp((4 - alpha) / 4, 0, 1) : 0, blanket * 0.7);
    // il vento spinge la vela verso l'interno (preme sulla faccia esterna): e' scontrata
    const c = rad(chord), push = (fx * Math.sin(c) - fy * Math.cos(c)) * side;
    return { ang, alpha, fx, fy, luff, blanket, push: -push, backed: push < -1 };
  };
  const m = sail(true), j = sail(false);
  // spinnaker: si issa e si ammaina in qualche secondo, intanto il fiocco si avvolge o si srotola
  s.spiUp = clamp(s.spiUp + (s.spi ? dt / Spec.spiHoist : -dt / Spec.spiDouse), 0, 1);
  s.jibFurl = clamp(s.jibFurl + (s.spi ? dt : -dt) / 4, 0, 1);
  // il tangone sta sopravento: quando il vento passa dall'altra parte (abbattuta) si cambia, e per un po' lo spi lavora male
  if (s.spiUp > 0 && windSide !== s.spiSide) {
    if (s.spiUp > 0.3) { s.spiGybe = Spec.spiGybeTime; events.push({ type: 'spiGybe' }); }
    s.spiSide = windSide;
  }
  if (s.spiGybe > 0) s.spiGybe = Math.max(0, s.spiGybe - dt);
  const spi = spiForce(s, absAwa, windSide, flow, q);
  s.spiLuff = spi.luff;
  j.fx *= 1 - s.jibFurl; j.fy *= 1 - s.jibFurl;
  s.mainAngle = m.ang; s.mainAlpha = m.alpha; s.mainLuff = m.luff;
  s.mainBacked = s.backMain !== 0 && m.backed;
  s.mainPush = m.push;
  s.jibAngle = j.ang; s.jibAlpha = j.alpha; s.jibLuff = Spec.jibArea ? j.luff : 0; s.jibBlanket = j.blanket;
  s.jibBacked = !!s.cappa && j.backed;
  let fx = m.fx + j.fx + spi.fx, fy = m.fy + j.fy + spi.fy, yaw = 0;
  // resistenza aerodinamica di scafo, albero ed equipaggio
  const wk = q / heelK * Spec.windage;
  fx += flow.x * wk; fy += flow.y * wk;
  yaw += 0.8 * flow.y * wk;
  s.drive = fx;
  // bilanciamento: la randa fa orzare, il fiocco poggiare; sbandata: la barca orza
  // lo spi, avanti, tira la prua sottovento; con la barca sbandata spinge piu' in basso che di lato e l'effetto svanisce
  yaw += Spec.mainX * m.fy + Spec.jibX * j.fy + Spec.spiX * spi.fy * Math.cos(rad(s.heel)) ** 2;
  // la spinta della randa agisce sul boma, fuori dall'asse: col boma fuori bordo fa girare la barca
  // (avanti in poppa la fa orzare; scontrata, all'indietro, la prua va dalla parte del boma)
  yaw -= Math.sin(rad(m.ang)) * Spec.mainCeAlong * m.fx;
  // con lo spi la spinta sta piu' in alto: sbanda di piu' e, sbandata, la barca orza (straorzata)
  const ceAll = Math.abs(fx) > 1 ? (ce * (fx - spi.fx) + Spec.spiCe * spi.fx) / fx : ce;
  yaw += -ceAll * Math.sin(rad(s.heel)) * fx * 0.9;
  // straorzata (al lasco o con lo spi): troppo sbandata, lo scafo sdraiato e le vele fuori bordo la fanno girare
  // verso il vento e il timone non basta; di bolina orzare vuol dire solo sventare le vele
  if (absAwa > 70 || s.spiUp > 0.3) yaw += windSide * Spec.broachYaw * clamp((Math.abs(s.heel) - Spec.broachHeel) / 10, 0, 1.5);

  // scafo e chiglia
  const u = s.u, v = s.v;
  const ratio = Math.abs(u) / Spec.hullSpeed;
  // resistenza d'onda: cresce di colpo vicino alla velocita' critica, poi in planata quasi come il quadrato della velocita'
  const wave = Spec.hullWall * ratio ** Spec.hullWallExp / (1 + (ratio / Spec.planeRatio) ** (Spec.hullWallExp + Spec.planeK));
  let hullX = u >= 0
    ? -(Spec.hullQuad * u * u + wave + Spec.hullLin * u + Spec.hullTop * Math.max(0, u - 8) ** 2)
    : -(Spec.asternQuad * u * Math.abs(u) + Spec.asternLin * u);
  hullX *= (1 + Math.abs(s.heel) / 90) * (1 + 1.5 * s.water);
  const air = flight(s), F = Spec.foil;
  let side = 0, deep = 1;
  if (F) {
    hullX *= 1 - clamp(s.fly / 0.16, 0, 1);
    deep = clamp((F.strut - s.fly) / F.strut, 0.12, 1);
    // il tastatore a prua legge la quota e muove il flap: piu' portanza se si e' bassi, meno se si e' alti. Sotto i 4-5 nodi
    // chi timona tiene il flap neutro, perche' chiedere portanza frenerebbe e basta
    const W = Spec.mass * 9.81, near = 1 - 0.4 * Math.exp(-(F.strut - s.fly) / 0.12);
    const most = F.k * u * Math.abs(u) * near * clamp((u - (F.from ?? 2.3)) / 0.9, 0, 1) * (s.vent > 0 ? 0.2 : 1);
    const want = clamp(W * (1 + 1.8 * (F.height - s.fly)) - 260 * s.flyRate, 0, Math.max(0, most));
    s.lift += (want - s.lift) * Math.min(1, dt * 9);
    s.vent = Math.max(0, s.vent - dt);
    const hull = W * clamp(1 - s.fly / 0.16, 0, 2);
    s.flyRate += (s.lift * Math.cos(rad(s.heel)) + hull - W - (s.fly < 0.16 ? 500 * s.flyRate : 0)) / Spec.mass * dt;
    s.fly = clamp(s.fly + s.flyRate * dt, -0.1, 1);
    // le ali a T, inclinate con la barca, tirano anche di lato: sbandati sopravento lo scarroccio quasi sparisce
    side = s.lift * Math.sin(rad(s.heel));
    hullX -= (F.drag + F.strutDrag * deep) * u * Math.abs(u) + F.induced * s.lift * s.lift / Math.max(2, u * u);
    if (!s.flying && s.fly > 0.4) { s.flying = true; events.push({ type: 'takeoff' }); }
    else if (s.flying && s.fly < 0.1) { s.flying = false; events.push({ type: 'touchdown', hard: s.flyRate < -0.9 }); }
    // troppo sbandati sottovento l'ala arriva in superficie, prende aria e molla di colpo
    if (s.flying && !s.vent && leeHeel(s) > F.vent) { s.vent = 1.2; events.push({ type: 'ventilate' }); }
  }
  // dopo una scuffia l'acqua a bordo esce dagli svuotatoi, prima se la barca cammina; intanto chi era in acqua risale
  if (s.water > 0) s.water = Math.max(0, s.water - dt / 25 * clamp(Math.abs(u) / 2, 0.3, 1));
  if (s.board > 0) s.board = Math.max(0, s.board - dt / 4);
  const [k1, k2, k3] = Spec.keelLift;
  const grab = F ? 0.15 + 0.85 * deep : cb ? 1 - cb ** 1.5 * Spec.cbLift : 1;            // con la deriva su resta poco a tenere: la barca scarroccia
  const keelLift = (-k1 * Math.abs(u) * v - k2 * v * Math.abs(v) - k3 * v) * grab;
  if (cb) hullX += Spec.cbDrag * cb * u * Math.abs(u);
  // resistenza indotta: si oppone al moto (anche all'indietro) e da quasi fermi non puo' crescere senza limite
  const induced = Math.min(Spec.keelInduced * (F ? 1 / deep ** 2 : cb ? 1 + cb * Spec.cbInduced : 1) * keelLift * keelLift / Math.max(0.3, u * u), 0.3 * Math.abs(keelLift));
  hullX -= u >= 0 ? induced : -induced;

  // timone
  const flowR = Math.abs(u) + 0.15;
  // la rotazione cambia l'angolo dell'acqua sulla pala e lo riduce mentre la barca gira; andando indietro l'acqua arriva
  // da poppa e il segno si inverte (prima si sommava, la pala stallava e in retromarcia il timone girava poco)
  const rudderAlpha = s.rudder - (u >= 0 ? 1 : -1) * deg(Math.atan2(rad(s.r) * 1.5, flowR));
  const ra = Math.abs(rudderAlpha);
  let rcl = ra < 25 ? ra * 0.055 : Math.max(0.45, 1.375 - (ra - 25) * 0.04);
  rcl *= rudderAlpha >= 0 ? 1 : -1;
  const grip = Math.cos(rad(Math.min(70, Math.abs(s.heel)))) ** 2;
  const rq = 0.5 * RHO_WATER * Spec.rudderArea * u * Math.abs(u) * grip;
  const rudderLift = rcl * rq;
  yaw += rudderLift * Spec.rudderArm;
  hullX -= Math.abs(rcl) * 0.08 * rq;                    // rq ha il segno della velocita': frena sempre il moto
  const rr = rad(s.r);
  const [d1, d2, d3] = Spec.yawDamp;
  yaw -= d1 * Math.abs(u) * rr + d2 * rr * Math.abs(rr) + d3 * rr;

  // integrazione nel piano
  const m0 = Spec.mass, my = m0 * 1.6;
  const du = (fx + hullX + 0.5 * my * v * rr) / m0;
  const dv = (fy + side + keelLift - rudderLift * 0.3 - m0 * u * rr) / my;
  s.u += du * dt;
  // fermi prua al vento senza fiocco: chi timona spinge fuori il boma con la mano e rema col timone, e la prua cade
  if (Spec.solo && s.jibAback) s.r -= s.jibAback * 16 * dt;
  s.v += dv * dt;
  s.r += deg(yaw / Spec.yawInertia * dt);
  s.heading = norm360(s.heading + s.r * dt);
  const f2 = dirVec(s.heading), s2 = dirVec(s.heading + 90);
  s.pos = { x: s.pos.x + (f2.x * s.u + s2.x * s.v) * dt, y: s.pos.y + (f2.y * s.u + s2.y * s.v) * dt };

  // sbandamento, con l'equipaggio che si sposta sopravento
  // (sui foil la si cerca sbandata sopravento: di piu' di bolina, poco in poppa; a barca ferma o in manovra dritta)
  const aim = F ? windSide * (F.heelDown + (F.heelUp - F.heelDown) * clamp((110 - absAwa * 1.6) / 50, 0, 1)) * air * clamp((absAwa - 8) / 12, 0, 1) : 0;
  const want = clamp(-(s.heel - aim + s.heelRate * Spec.crewLead) / Spec.crewHeel, -1, 1);
  s.crew += (want * (1 - s.board) - s.crew) * Math.min(1, Spec.crewRate * dt);
  const heelMoment = ((fy - spi.fy) * (ce + clr + (F ? 0.35 * air : 0)) + spi.fy * (Spec.spiCe + clr)) * Math.cos(rad(s.heel));
  const h = rad(s.heel);
  const gz = Spec.gzCurve ? Math.sign(h) * along(Spec.gzCurve, Math.abs(s.heel))
    : Spec.gzArm * Math.sin(h) * (1 - Math.min(1, Math.abs(h) / rad(120)) ** 2 * 0.6);
  const righting = -Spec.mass * 9.81 * (F ? gz * (1 - air) - F.cg * Math.sin(h) * air : gz) + s.crew * Spec.crewWeight * 9.81 * Math.cos(h);
  const damping = -Spec.heelDamping * rad(s.heelRate);
  s.slam *= Math.exp(-dt / 0.35);                        // il boma che passa di colpo (Moth): una spinta di qualche decimo di secondo
  s.heelRate += deg((heelMoment + righting + damping + s.slam) / Spec.heelInertia * dt);
  s.heel += s.heelRate * dt;
  // straorzata: con lo spi e troppo sbandata il timone non tiene piu' e la barca va all'orza da sola
  if (s.spiUp > 0.5 && Math.abs(s.heel) > Spec.broachHeel + 4 && !s.broaching) { s.broaching = true; events.push({ type: 'broach' }); }
  else if (Math.abs(s.heel) < Spec.broachHeel - 11) s.broaching = false;
  // la deriva, oltre un certo angolo, non torna piu' su da sola: scuffia (se nel menu e' accesa)
  if (Spec.falls && s.capOn) { const why = slips(s, events, dt); if (why) events.push(capsize(s, why)); }
  else if (s.capOn && Spec.capAt) { if (Math.abs(s.heel) > Spec.capAt) events.push(capsize(s)); }
  else if (Math.abs(s.heel) > 55) { s.heel = 55 * Math.sign(s.heel); s.heelRate = 0; }
  return events;
}
