// Toline, sulla sponda bresciana del Lago d'Iseo: la madonnina sulla riva, allo spot dei windsurf lungo la ciclabile
// Vello-Toline, e al largo le tre boe dell'Universita' di Brescia che misurano vento e temperatura dell'acqua: quella
// gialla con gli strumenti e i due galleggianti bianchi del suo ormeggio. Non si prendono e non si sfiorano.
import * as THREE from './vendor/three.module.min.js';
import { rocks } from './shrine.js';
import { canvasTex } from './land.js';
import { Rng } from './physics.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
const TOP = 1.7;                                                  // quota del masso spianato
/** Gli scogli, come in shrine.js: il primo porta la madonnina. */
const ROCKS = [[0, -1.2, -0.5, 4.4, 2.3, 3.8], [1, -6, -0.4, 6, 2.4, 4.5], [-4.6, 0.6, -0.4, 2.6, 1.5, 2.4], [4.4, 1.2, -0.4, 2.4, 1.3, 2.2], [1.4, 3.2, -0.5, 1.7, 1, 1.5], [-7.4, 1.6, -0.3, 1.3, 0.8, 1.2]];

/** Il quadro della madonnina, ridipinto a pennellate dal vero: la Madonna col velo bianco e le mani incrociate sul petto
 *  guarda i windsurf sul lago. Misure in punti, 1050 x 1270. */
function painting() {
  return canvasTex(1050, 1270, (g) => {
    const rng = new Rng(5);
    const path = (p) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.lineTo(...p[p.length - 1]); };
    // pennellata sfumata: si disegna fuori dal quadro e ci cade dentro solo l'ombra (Safari non ha il filtro blur)
    const soft = (c, blur, draw) => {
      if (!blur) { g.fillStyle = g.strokeStyle = c; draw(); return; }
      g.save(); g.shadowColor = c; g.shadowBlur = blur * 2; g.shadowOffsetX = 3000; g.fillStyle = g.strokeStyle = '#000'; g.translate(-3000, 0); draw(); g.restore();
    };
    const fill = (p, c, blur = 0) => soft(c, blur, () => { path(p); g.closePath(); g.fill(); });
    const line = (p, c, w, blur = 0) => soft(c, blur, () => { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; path(p); g.stroke(); });
    const poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q) => g.lineTo(...q)); g.closePath(); g.fill(); };
    const oval = (x, y, a, b, r, c, blur = 0) => soft(c, blur, () => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); });
    // monti scuri in alto, lago dal verde petrolio al blu
    g.fillStyle = '#39352f'; g.fillRect(0, 0, 1050, 250);
    for (let i = 0; i < 90; i++) { const x = rng.range(-20, 1050), y = rng.range(-20, 200), l = rng.range(40, 130); line([[x, y], [x - 12, y + l / 2], [x - 40, y + l]], rng.unit() < 0.5 ? 'rgba(116,100,84,0.16)' : 'rgba(20,24,24,0.22)', rng.range(8, 30), 5); }
    oval(470, 110, 45, 85, 0.4, 'rgba(150,72,48,0.5)', 18); oval(770, 205, 210, 18, -0.05, 'rgba(150,132,104,0.45)', 10);
    const w = g.createLinearGradient(0, 240, 0, 1270);
    [[0, '#2f5563'], [0.2, '#386a86'], [0.45, '#4377ae'], [0.75, '#2f63ab'], [1, '#1d46a0']].forEach(([k, c]) => w.addColorStop(k, c));
    g.fillStyle = w; g.fillRect(0, 243, 1050, 1027);
    for (let i = 0; i < 260; i++) { const x = rng.range(-60, 1050), y = rng.range(255, 1260), l = rng.range(40, 220); line([[x, y], [x + l / 2, y + rng.range(-5, 5)], [x + l, y + rng.range(-4, 4)]], rng.unit() < 0.5 ? 'rgba(130,175,215,0.13)' : 'rgba(18,48,120,0.15)', rng.range(4, 20), 3); }
    // vele lontane
    for (const [x, y, h] of [[612, 395, 48], [960, 490, 80], [588, 285, 24]]) { poly([[x, y], [x, y - h], [x + h * 0.25, y - 4]], 'rgba(200,215,215,0.55)'); line([[x - 10, y + 2], [x, y + 3], [x + 16, y + 2]], 'rgba(230,238,240,0.6)', 3); }
    poly([[478, 372], [500, 440], [538, 432]], 'rgba(52,86,84,0.9)'); line([[480, 452], [510, 446], [545, 440]], 'rgba(225,235,240,0.7)', 4);
    // windsurf in fondo, con la vela tricolore
    poly([[770, 360], [650, 530], [735, 525]], 'rgba(50,104,100,0.55)');
    fill([[840, 370], [872, 470], [878, 600], [850, 728], [780, 690], [706, 640], [745, 520], [800, 400]], 'rgba(120,150,176,0.75)');
    poly([[785, 445], [822, 455], [760, 655], [708, 640]], '#e3e0cf'); poly([[822, 455], [862, 475], [812, 660], [760, 655]], '#d9714f'); poly([[862, 475], [872, 560], [856, 650], [812, 660]], '#5f8d72');
    line([[840, 370], [880, 500], [872, 640], [850, 728]], '#e6e8e2', 8); for (const [a, b] of [[[775, 505], [868, 525]], [[745, 570], [872, 590]]]) line([a, b], 'rgba(120,60,50,0.6)', 3);
    line([[700, 705], [800, 722], [935, 738]], '#d9c49a', 11); line([[690, 690], [760, 705], [830, 716]], 'rgba(245,248,250,0.8)', 10, 2);
    oval(822, 688, 13, 26, 0.3, '#5b4a40'); oval(812, 660, 9, 10, 0, '#4a372c');
    // la Madonna: velo, che in basso svanisce nel lago
    const veil = [[10, 400], [60, 330], [150, 250], [185, 150], [270, 95], [370, 125], [445, 180], [452, 250], [428, 330], [420, 440], [402, 520], [418, 620], [472, 760], [440, 830], [380, 800], [300, 850], [180, 830], [70, 760], [5, 700], [5, 520]];
    fill(veil, 'rgba(196,214,206,0.55)', 16); fill(veil.map(([x, y]) => [x * 0.98 + 6, y * 0.985 + 4]), '#c3d0c6', 4);
    const fade = g.createLinearGradient(0, 690, 0, 880); fade.addColorStop(0, 'rgba(67,119,174,0)'); fade.addColorStop(1, 'rgba(60,112,176,0.95)');
    g.fillStyle = fade; g.fillRect(0, 690, 320, 200);
    // pieghe del velo
    const folds = [[[240, 125], [170, 230], [130, 420], [60, 640]], [[215, 190], [190, 330], [200, 480], [120, 690]], [[225, 330], [225, 450], [250, 560], [225, 690]], [[415, 330], [385, 440], [330, 540], [300, 600]], [[420, 480], [380, 560], [370, 600]], [[90, 360], [50, 500], [40, 640]], [[330, 720], [400, 760], [450, 815]], [[270, 740], [280, 800], [262, 860]], [[330, 740], [350, 800], [362, 870]], [[190, 730], [150, 790], [120, 850]]];
    folds.forEach((f, i) => { line(f, 'rgba(98,122,122,0.42)', 20, 7); line(f.map(([x, y]) => [x + 17, y - 4]), 'rgba(246,250,242,0.75)', i > 5 ? 9 : 15, 4); });
    line([[190, 165], [270, 108], [370, 135], [440, 190]], 'rgba(240,244,232,0.7)', 16, 5);
    // ombra sotto al velo, collo, capelli, viso di tre quarti chinato verso il lago
    fill([[235, 300], [255, 225], [330, 180], [410, 190], [440, 240], [425, 320], [380, 400], [300, 470], [240, 450], [222, 380]], '#4b342a', 4);
    fill([[232, 350], [290, 420], [322, 440], [285, 480], [245, 478], [225, 420]], '#9c7359', 4);
    fill([[215, 470], [270, 480], [250, 560], [225, 540]], '#eef0e6', 5);
    const face = [[240, 300], [262, 245], [320, 215], [382, 222], [402, 262], [394, 312], [382, 352], [350, 400], [312, 424], [282, 412], [252, 370]];
    fill(face, '#c79c7c', 2); g.save(); path(face); g.closePath(); g.clip();
    oval(285, 320, 48, 72, 0.3, 'rgba(232,196,164,0.75)', 16); oval(330, 250, 48, 24, 0.15, 'rgba(236,204,172,0.6)', 12); oval(395, 330, 26, 90, 0.2, 'rgba(110,72,54,0.45)', 14); oval(290, 412, 60, 16, 0.3, 'rgba(110,72,54,0.45)', 9); oval(282, 352, 20, 16, 0, 'rgba(208,120,96,0.35)', 9);
    // sopracciglia, palpebre abbassate, naso, bocca
    line([[292, 288], [318, 276], [346, 290]], 'rgba(74,46,34,0.85)', 6, 1.5); line([[372, 298], [384, 292], [398, 300]], 'rgba(74,46,34,0.8)', 5, 1.5);
    oval(320, 304, 21, 9, 0.2, 'rgba(176,130,104,0.9)', 2); line([[298, 304], [318, 317], [342, 314]], '#3c241b', 5, 0.8); oval(380, 316, 13, 7, 0.1, 'rgba(160,112,88,0.9)', 2); line([[368, 318], [379, 326], [394, 320]], '#3c241b', 4.5, 0.8);
    line([[356, 296], [364, 330], [366, 352]], 'rgba(240,210,180,0.75)', 7, 3); line([[338, 356], [350, 366], [368, 360]], 'rgba(96,58,44,0.8)', 5, 1.5);
    fill([[312, 382], [332, 378], [346, 382], [356, 388], [338, 396], [322, 394]], '#a85a4c', 1.2); line([[312, 383], [334, 387], [355, 389]], '#6e3329', 2.5, 0.6);
    g.restore();
    line([[232, 335], [250, 250], [320, 200], [400, 205], [428, 260]], '#5a3a2a', 24, 4); line([[262, 238], [330, 196], [395, 206]], 'rgba(150,100,70,0.5)', 6, 3);
    line([[222, 400], [222, 290], [262, 215], [335, 172], [425, 182], [446, 240]], '#dfe6da', 20, 3);
    // mani incrociate
    const finger = (p, w) => { line(p, 'rgba(120,80,60,0.45)', w + 4, 2.5); line(p, '#c79b7d', w, 1.2); line(p.map(([x, y]) => [x - 1, y - 4]), 'rgba(236,204,176,0.4)', w * 0.4, 2.5); };
    fill([[318, 640], [352, 612], [392, 622], [396, 660], [366, 690], [330, 684]], '#b98c70', 3);
    for (const q of [[[345, 640], [352, 595], [358, 566]], [[362, 645], [384, 612], [402, 588]], [[366, 660], [392, 640], [408, 626]], [[366, 676], [388, 664], [402, 654]]]) finger(q, 18);
    fill([[215, 640], [262, 618], [312, 660], [342, 700], [330, 732], [298, 724], [240, 686]], '#c79b7d', 3);
    for (const q of [[[262, 650], [222, 600], [182, 566]], [[245, 652], [190, 620], [148, 596]], [[240, 668], [190, 652], [148, 642]], [[258, 684], [212, 682], [170, 680]], [[286, 652], [264, 612], [238, 578]]]) finger(q, 20);
    oval(300, 690, 30, 18, 0.7, 'rgba(236,204,176,0.6)', 7);
    fill([[338, 670], [380, 690], [440, 740], [470, 785], [445, 822], [390, 770], [345, 735]], '#e6ece4', 4); line([[350, 695], [400, 735], [442, 800]], 'rgba(110,134,140,0.5)', 9, 4);
    // windsurf davanti: vela trasparente con la tasca rossa, stecche, chi conduce e la scia
    fill([[590, 497], [640, 560], [700, 720], [745, 900], [772, 1022], [650, 1045], [515, 1050], [492, 880], [505, 720], [545, 560]], 'rgba(122,166,206,0.6)', 1);
    poly([[575, 570], [635, 535], [682, 660], [575, 640]], 'rgba(232,240,238,0.85)'); fill([[600, 930], [690, 900], [765, 1020], [640, 1042]], 'rgba(214,230,232,0.5)', 12);
    line([[588, 500], [525, 620], [497, 780], [500, 930], [522, 1048]], '#dfe4e2', 24); line([[540, 600], [512, 720], [506, 860], [522, 1010]], '#b4483c', 13, 1);
    line([[590, 497], [560, 700], [552, 1045]], 'rgba(235,240,240,0.75)', 4); line([[590, 497], [690, 680], [772, 1022]], 'rgba(60,84,120,0.7)', 4);
    for (const q of [[[552, 612], [662, 592]], [[545, 668], [688, 688]], [[545, 732], [712, 776]], [[545, 845], [740, 920]], [[545, 938], [765, 1015]]]) line(q, 'rgba(168,62,50,0.75)', 5);
    line([[490, 905], [560, 895], [740, 1000]], '#cfd8da', 7);
    line([[560, 1078], [700, 1082], [880, 1062]], 'rgba(244,249,251,0.9)', 30, 7); line([[640, 1058], [760, 1040], [900, 1090]], 'rgba(244,249,251,0.6)', 18, 8);
    fill([[420, 1050], [520, 1056], [690, 1062], [640, 1090], [520, 1092], [440, 1076]], '#d8cfc0', 1); line([[430, 1056], [540, 1064], [680, 1066]], '#f2ece0', 5);
    line([[412, 990], [440, 1030], [500, 1046]], '#b98a6c', 30, 1); line([[410, 1000], [450, 965], [492, 925]], '#c79a7a', 13, 0.8); line([[420, 1008], [470, 1000], [505, 985]], '#b98a6c', 12, 0.8);
    oval(402, 968, 17, 21, 0, '#cfa283'); oval(400, 955, 20, 13, -0.1, '#5a3b29');
    // velatura scura in alto, come nell'originale
    const dark = g.createLinearGradient(0, 0, 0, 520); dark.addColorStop(0, 'rgba(20,24,28,0.42)'); dark.addColorStop(1, 'rgba(20,30,40,0)'); g.fillStyle = dark; g.fillRect(0, 0, 1050, 520);
  });
}

/** L'edicola: il quadro nella sua cornice di ferro scuro; sulla mensola la lanterna col lumino rosso, l'erica nel vaso
 *  arancione, le orchidee e un sasso, come nella foto. Muri e tettuccio, che nella foto non si vedono, sono immaginati. */
function madonnina() {
  const root = new THREE.Group(), add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const stone = std({ color: 0x9a9184, roughness: 0.95 }), wall = std({ color: 0xd9d6cd, roughness: 0.95 }), iron = std({ color: 0x35302d, roughness: 0.6, metalness: 0.3 }), tile = std({ color: 0x9a4f35 });
  const box = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  box(2.5, 0.3, 1.7, stone, 0, 0.1, 0); box(2.2, 0.6, 1.35, wall, 0, 0.5, 0); box(2.35, 0.09, 1.5, stone, 0, 0.84, 0.03);
  const y0 = 0.885, W = 1.52, H = 1.84;
  box(2.1, H + 0.3, 0.2, wall, 0, y0 + H / 2 + 0.13, -0.5);
  for (const s of [-1, 1]) box(0.2, H + 0.3, 0.95, wall, s * 0.98, y0 + H / 2 + 0.13, -0.12);
  // tettuccio a due falde coi coppi
  const top = y0 + H + 0.28, gable = new THREE.Shape([[-1.08, 0], [1.08, 0], [0, 0.45]].map((p) => new THREE.Vector2(...p)));
  add(new THREE.ExtrudeGeometry(gable, { depth: 0.9, bevelEnabled: false }), wall, 0, top, -0.58);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const c = add(new THREE.CylinderGeometry(0.085, 0.085, 1.36, 8), tile, s * 0.6, top + 0.26, -0.7 + i * 0.165); c.rotation.z = s * (Math.PI / 2 - 0.395);
  }
  const map = painting();
  add(new THREE.PlaneGeometry(W, H), std({ map, roughness: 0.55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 }), 0, y0 + H / 2 + 0.06, -0.345);
  for (const s of [-1, 1]) { box(0.13, H + 0.2, 0.09, iron, s * (W / 2 + 0.04), y0 + H / 2 + 0.08, -0.33); box(W + 0.2, 0.11, 0.09, iron, 0, y0 + H / 2 + 0.06 + s * (H / 2 + 0.03), -0.33); }
  // lanterna di ferro col lumino
  const lx = -0.62, lz = 0.12;
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(0.025, 0.36, 0.025, iron, lx + a * 0.14, y0 + 0.19, lz + b * 0.11);
  box(0.32, 0.03, 0.26, iron, lx, y0 + 0.015, lz); box(0.36, 0.035, 0.3, iron, lx, y0 + 0.38, lz); add(new THREE.SphereGeometry(0.032, 12, 8), std({ color: 0xb8bcc0, metalness: 0.6, roughness: 0.3 }), lx, y0 + 0.425, lz);
  add(new THREE.CylinderGeometry(0.055, 0.055, 0.17, 14), std({ color: 0xc01818, emissive: 0xc01810, emissiveIntensity: 0.6, roughness: 0.3 }), lx, y0 + 0.12, lz); add(new THREE.CylinderGeometry(0.057, 0.057, 0.04, 14), std({ color: 0xc8a24a, metalness: 0.6, roughness: 0.35 }), lx, y0 + 0.225, lz);
  // fiori: tante palline in una mesh sola per colore
  const rng = new Rng(23), bunch = (color, r, list) => {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 1), std({ color }), list.length), o = new THREE.Object3D();
    list.forEach((p, i) => { o.position.set(...p); o.scale.set(rng.range(0.7, 1.3), rng.range(0.6, 1.1), rng.range(0.7, 1.3)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    root.add(m);
  };
  const pot = add(new THREE.CylinderGeometry(0.125, 0.1, 0.2, 4), std({ color: 0xe07b3c, roughness: 0.5 }), 0.06, y0 + 0.1, 0.35); pot.rotation.y = Math.PI / 4;
  const sprigs = (n, side) => Array.from({ length: n }, () => { const a = rng.range(-1, 1), t = rng.range(0.15, 1), b = 0.06 + side * 0.07; return [b + (side * 0.09 + a * 0.12) * t, y0 + 0.2 + t * 0.3 * (1 - 0.35 * a * a), 0.35 + rng.range(-0.09, 0.09) * t]; });
  bunch(0xb04a72, 0.012, sprigs(260, -1)); bunch(0xd8d0b8, 0.012, sprigs(230, 1)); bunch(0x55703c, 0.022, sprigs(40, 0).map(([x, y, z]) => [x, y0 + 0.2 + (y - y0 - 0.2) * 0.4, z]));
  const spray = (n, wide) => Array.from({ length: n }, () => { const t = rng.unit(); return [0.62 + 0.1 * Math.sin(t * 5) + rng.range(-wide, wide) * (1.2 - t * 0.7), y0 + 0.2 + t * 0.72, 0.1 + rng.range(-0.08, 0.12)]; });
  bunch(0x3a5c34, 0.024, spray(130, 0.17)); bunch(0xcdb68c, 0.026, spray(150, 0.12)); bunch(0xa05a78, 0.01, spray(50, 0.12).map(([x, y, z]) => [x, y, z + 0.06]));
  const rock = add(new THREE.IcosahedronGeometry(0.17, 1), std({ color: 0xb8a895, flatShading: true }), 0.7, y0 + 0.08, 0.32); rock.scale.set(1.1, 0.8, 0.8);
  bunch(0x8fb35a, 0.03, Array.from({ length: 14 }, (_, i) => [-0.8 + Math.cos(i * 2.4) * 0.07, y0 + 0.12 + (i % 3) * 0.02, 0.45 + Math.sin(i * 2.4) * 0.06])); box(0.2, 0.1, 0.16, stone, -0.8, y0 + 0.05, 0.45);
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return root;
}

export function buildMadonnina() {
  const root = new THREE.Group(), m = madonnina();
  m.position.y = TOP;
  root.add(rocks(ROCKS, TOP, true), m);
  return root;
}

/** Le tre boe, una per punto di lake.station: la prima e' la gialla. */
export function buildStation(lake) {
  if (!lake.station) return [];
  return lake.station.map((p, i) => {
    const root = new THREE.Group(), add = (g, m, x, y, z, to = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
    if (i) {                                                       // galleggiante d'ormeggio: tamburo bianco macchiato di ruggine
      add(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 28), std({ color: 0xd9d2c6 }), 0, 0.1, 0);
      add(new THREE.CylinderGeometry(0.635, 0.635, 0.12, 28), std({ color: 0x9a6a52 }), 0, 0.02, 0);
      add(new THREE.SphereGeometry(0.2, 18, 14), std({ color: 0xf0ede6 }), 0, 0.48, 0);
      return root;
    }
    const yellow = std({ color: 0xf2a60c, roughness: 0.5 }), steel = std({ color: 0xaeb4b8, roughness: 0.35, metalness: 0.7 }), light = std({ color: 0xe8eaea, roughness: 0.5 }), black = std({ color: 0x22262a });
    add(new THREE.CylinderGeometry(0.46, 0.46, 0.6, 28), yellow, 0, 0.75, 0);
    add(new THREE.CylinderGeometry(0.36, 0.34, 0.9, 28), yellow, 0, 0.1, 0);
    add(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 10), steel, 0, 2.5, 0);
    // tiranti dal palo alla boa, pannello solare, schermo bianco dei sensori
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4, from = new THREE.Vector3(0, 2.3, 0), to = new THREE.Vector3(Math.cos(a) * 0.62, 0.6, Math.sin(a) * 0.62), d = to.clone().sub(from);
      const w = add(new THREE.CylinderGeometry(0.012, 0.012, d.length(), 6), steel, 0, 0, 0);
      w.position.copy(from).addScaledVector(d, 0.5); w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    }
    const solar = add(new THREE.BoxGeometry(0.62, 0.03, 0.5), black, 0.12, 2.75, 0.2); solar.rotation.set(0.7, 0.5, 0);
    add(new THREE.CylinderGeometry(0.12, 0.14, 0.32, 14), light, 0, 3.15, 0);
    add(new THREE.BoxGeometry(0.24, 0.4, 0.18), light, -0.05, 2.35, 0.12);
    // anemometro: gira col vento, l'elica guarda da dove viene
    const vane = new THREE.Group(); vane.position.y = 4.1; root.add(vane); root.userData.vane = vane;
    const tube = add(new THREE.CylinderGeometry(0.035, 0.045, 0.62, 10), light, 0, 0, 0, vane); tube.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.02, 0.32, 0.26), light, 0, 0.1, 0.38, vane);
    const prop = new THREE.Group(); prop.position.z = -0.36; vane.add(prop); root.userData.prop = prop;
    for (let k = 0; k < 4; k++) { const b = add(new THREE.BoxGeometry(0.045, 0.2, 0.012), black, 0, 0, 0, prop); b.rotation.z = k * Math.PI / 2; b.translateY(0.1); }
    return root;
  });
}

/** Le boe sulle onde; quella gialla e' pesante e zavorrata: dondola appena. */
export function floatStation(buoys, sim, dt) {
  buoys.forEach((m, i) => {
    const p = sim.lake.station[i], s = sim.waves.sample(p.x, -p.y), k = i ? 0.7 : 0.25;
    m.position.set(p.x, s.h, -p.y);
    m.rotation.set(-s.gz * k, 0, s.gx * k);
    if (m.userData.vane) {
      const w = sim.wind.at(p);
      m.userData.vane.rotation.y = -w.dir * Math.PI / 180;
      m.userData.prop.rotation.z += Math.min(dt, 0.05) * w.speed * 2.4;
    }
  });
}
