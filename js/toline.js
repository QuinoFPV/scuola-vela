// Toline, sulla sponda bresciana del Lago d'Iseo: la madonnina sulla riva, allo spot dei windsurf lungo la ciclabile
// Vello-Toline, e al largo le tre boe dell'Universita' di Brescia che misurano vento e temperatura dell'acqua: quella
// gialla con gli strumenti e i due galleggianti bianchi del suo ormeggio. Non si prendono e non si sfiorano.
import * as THREE from './vendor/three.module.min.js';
import { rocks } from './shrine.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
const TOP = 1.7;                                                  // quota del masso spianato
/** Gli scogli, come in shrine.js: il primo porta la madonnina. */
const ROCKS = [[0, -1.2, -0.5, 4.4, 2.3, 3.8], [1, -6, -0.4, 6, 2.4, 4.5], [-4.6, 0.6, -0.4, 2.6, 1.5, 2.4], [4.4, 1.2, -0.4, 2.4, 1.3, 2.2], [1.4, 3.2, -0.5, 1.7, 1, 1.5], [-7.4, 1.6, -0.3, 1.3, 0.8, 1.2]];

/** Della statua vera non ci sono foto in rete: e' una madonnina di riva come tante, bianca col manto azzurro, in una
 *  nicchia di pietra. Alta circa 1,6 m, cosi' dal lago si riconosce. */
function madonnina() {
  const root = new THREE.Group(), add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const stone = std({ color: 0x9a9184, roughness: 0.95 }), dark = std({ color: 0x6d665c, roughness: 0.95 }), white = std({ color: 0xf4f1ea, roughness: 0.6 });
  const blue = std({ color: 0x6fa3d4, roughness: 0.6, side: THREE.DoubleSide }), skin = std({ color: 0xe6c3a6, roughness: 0.6 }), gold = std({ color: 0xd9b24a, roughness: 0.35, metalness: 0.6 });
  // basamento e nicchia ad arco
  add(new THREE.BoxGeometry(2.3, 0.3, 1.5), dark, 0, 0.1, 0);
  add(new THREE.BoxGeometry(1.9, 0.75, 1.15), stone, 0, 0.6, 0);
  add(new THREE.BoxGeometry(2.05, 0.1, 1.3), dark, 0, 1.0, 0);
  const f = new THREE.Shape(), arch = (w, h, path, ccw) => { path.moveTo(-w, 0); path.lineTo(-w, h); path.absarc(0, h, w, Math.PI, 0, ccw); path.lineTo(w, 0); path.closePath(); };
  arch(0.95, 1.55, f, true);
  const hole = new THREE.Path(); arch(0.68, 1.5, hole, true); f.holes.push(hole);
  add(new THREE.ExtrudeGeometry(f, { depth: 0.75, bevelEnabled: false, curveSegments: 20 }), stone, 0, 1.05, -0.5);
  const back = new THREE.Shape(); arch(0.9, 1.52, back, true);
  add(new THREE.ExtrudeGeometry(back, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }), std({ color: 0x4f6f94 }), 0, 1.05, -0.55);
  // la statua: veste, manto, testa, mani giunte, aureola
  const y = 1.05, pts = [[0.3, 0], [0.29, 0.1], [0.24, 0.45], [0.19, 0.85], [0.21, 1.1], [0.19, 1.24], [0.08, 1.32]].map(([r, h]) => new THREE.Vector2(r, h));
  add(new THREE.LatheGeometry(pts, 24), white, 0, y, 0).scale.z = 0.8;
  const cloak = [[0.34, 0.04], [0.28, 0.5], [0.24, 0.95], [0.25, 1.12], [0.21, 1.27], [0.14, 1.42], [0.11, 1.54], [0.02, 1.6]].map(([r, h]) => new THREE.Vector2(r, h));
  add(new THREE.LatheGeometry(cloak, 24, Math.PI * 0.22, Math.PI * 1.56), blue, 0, y, -0.015).scale.z = 0.85;
  add(new THREE.SphereGeometry(0.095, 18, 14), skin, 0, y + 1.42, 0.03).scale.y = 1.2;
  for (const s of [-1, 1]) {
    const arm = add(new THREE.CapsuleGeometry(0.05, 0.24, 4, 10), white, s * 0.11, y + 1.02, 0.16); arm.rotation.set(-0.5, 0, s * 0.75);
    add(new THREE.SphereGeometry(0.035, 10, 8), skin, s * 0.018, y + 1.13, 0.23).scale.set(0.7, 1.7, 0.7);
  }
  add(new THREE.TorusGeometry(0.17, 0.012, 8, 28), gold, 0, y + 1.52, -0.05);
  // fiori ai piedi
  [[-0.5, 0xd8343a], [-0.38, 0xf3f0ea], [0.4, 0xe87fa2], [0.52, 0xd8343a]].forEach(([x, c]) => {
    add(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 10), dark, x, 1.12, 0.42);
    for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.045, 8, 6), i % 3 ? std({ color: c }) : std({ color: 0x4f7a3a }), x + Math.cos(i * 2.4) * 0.05, 1.24 + (i % 2) * 0.05, 0.42 + Math.sin(i * 2.4) * 0.05);
  });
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
