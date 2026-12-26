// La base della scuola: la statale, gli ombrelloni, le bandiere, la manica a vento e le barche all'ormeggio (che si girano
// col vento) o in porto. Il suolo, la riva, gli edifici e i pontili li fa land.js dalla pianta in sites.js.
import * as THREE from './vendor/three.module.min.js';
import { hullGeometry, halfBeam, sheer, tAt, rod } from './boat.js';
import { buildLand, canvasTex } from './land.js';
import { rad } from './physics.js';

const std = (color, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildBase(lake, painted, light) {
  const root = new THREE.Group(), B = lake.base;
  const ground = (p) => lake.standing(p.x, p.y);
  const yaw = (p) => Math.atan2(p.tx, -p.ty);          // orienta l'asse Z locale lungo la riva

  // --- strada statale SS469 -----------------------------------------------------------------
  const asphalt = canvasTex(128, 512, (g, w, h) => {
    g.fillStyle = '#4a4c4f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#e8e8e2';
    g.fillRect(4, 0, 4, h); g.fillRect(w - 8, 0, 4, h);
    for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 2, y, 4, 64);
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  const rp = [], ruv = [], ri = [];
  let cut = true;
  // mezzeria smussata: la riva vera e' frastagliata, la strada no
  const axis = (s) => {
    const o = { x: 0, y: 0 }, K = 5;
    for (let i = -K; i <= K; i++) { const p = lake.basePoint(s + i * 4, -lake.roadIn(s + i * 4)); o.x += p.x / (2 * K + 1); o.y += p.y / (2 * K + 1); }
    if (s % 1 === 0) { const e = 0.01, q = s + 4; let x = 0, y = 0; for (let i = -K; i <= K; i++) { const p = lake.basePoint(q + i * 4, -lake.roadIn(q + i * 4)); x += p.x / (2 * K + 1); y += p.y / (2 * K + 1); }
      const L = Math.hypot(x - o.x, y - o.y) || e; o.nx = (y - o.y) / L; o.ny = -(x - o.x) / L; }
    return o;
  };
  for (let s = -560; B.road && s <= 560; s += 4) {
    const c = axis(s);
    // oltre la striscia spianata il modello del terreno e' troppo ripido: li' la statale entra nel bosco (e in galleria)
    if (lake.height(c.x, c.y) > 6) { cut = true; continue; }
    for (const side of [-1, 1]) {
      const x = c.x + c.nx * 3.75 * side, y = c.y + c.ny * 3.75 * side;
      rp.push(x, lake.height(x, y) + 0.12, -y);
      ruv.push(side < 0 ? 0 : 1, s / 20);
    }
    if (!cut) { const a = rp.length / 3 - 4; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    cut = false;
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2));
  rg.setIndex(ri); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  road.receiveShadow = true;
  root.add(road);

  // --- ombrelloni ---------------------------------------------------------------------------
  const canopy = new THREE.ConeGeometry(1.3, 0.5, 8).translate(0, 2.35, 0);
  const pole = new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6).translate(0, 1.2, 0);
  const um = new THREE.InstancedMesh(canopy, std(0xf4f1ea, 0.8), B.umbrellas.length);
  const pm = new THREE.InstancedMesh(pole, std(0xcfcfcf, 0.4, 0.6), B.umbrellas.length);
  const M = new THREE.Matrix4();
  B.umbrellas.forEach((p, i) => { M.makeTranslation(p.x, ground(p), -p.y); um.setMatrixAt(i, M); pm.setMatrixAt(i, M); });
  um.castShadow = true;
  root.add(um, pm);

  // --- suolo, riva, edifici, pontili (land.js) ----------------------------------------------------
  const sign = (word) => canvasTex(1024, 160, (g, w, h) => {
    const school = word === 'SPORTACTION';
    g.fillStyle = school ? '#121418' : '#222e54'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic bold 86px "Helvetica Neue", Arial, sans-serif'; g.fillText(word, w / 2, h * 0.42);
    g.font = '600 30px "Avenir Next", Arial, sans-serif'; g.fillStyle = '#9fc4ff';
    g.fillText(school ? 'LAKE ISEO EXPERIENCE · VELA · WINDSURF · SUP · KITE' : 'CENTRO FORMAZIONE VELA · DONGO', w / 2, h * 0.82);
  });
  root.add(buildLand(lake, painted, { light, sign }));

  // --- bandiere a vela con il nome della scuola ---------------------------------------------------
  const flagTex = canvasTex(128, 512, (g, w, h) => {
    g.fillStyle = B.flagColor ?? '#121418'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic bold 62px "Helvetica Neue", Arial, sans-serif'; g.fillText(B.flagText, 0, 0, h * 0.92);
    g.restore();
  });
  for (const f of B.flags) {
    const y0 = ground(f), grp = new THREE.Group();
    grp.position.set(f.x, y0, -f.y);
    grp.add(rod(V(0, 0, 0), V(0, 4.2, 0), 0.025, std(0x222222, 0.4)));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 3), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.7 }));
    flag.position.set(0.4, 2.6, 0);
    grp.add(flag);
    grp.rotation.y = yaw(f) + Math.PI / 2;
    root.add(grp);
  }

  // --- manica a vento ---------------------------------------------------------------------------
  const sp = B.sock, h0 = Math.max(0.5, ground(sp));
  root.add(rod(V(sp.x, h0, -sp.y), V(sp.x, h0 + 8, -sp.y), 0.06, std(0xe6e6e6, 0.3, 0.6)));
  const windsock = new THREE.Group();
  windsock.position.set(sp.x, h0 + 7.7, -sp.y);
  const stripes = canvasTex(64, 64, (g) => { for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#fff' : '#e02020'; g.fillRect(0, k * 64 / 5, 64, 64 / 5); } });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 1.6, 12, 1, true), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide, roughness: 0.8 }));
  cone.rotation.x = Math.PI / 2; cone.position.z = 0.8;
  windsock.add(cone);
  root.add(windsock);

  // --- barche all'ormeggio -------------------------------------------------------------------
  const hullGeo = hullGeometry();

  const white = std(0xf3f4f5, 0.25), covers = [0x1f4a8c, 0x2e6b4f, 0x8c1f1f, 0x2b2b2b];
  const deckShape = new THREE.Shape();
  for (let i = 0; i <= 20; i++) { const t = i / 20; deckShape[i ? 'lineTo' : 'moveTo'](halfBeam(t) * 0.99, 3.95 - 7.9 * t); }
  for (let i = 20; i >= 0; i--) { const t = i / 20; deckShape.lineTo(-halfBeam(t) * 0.99, 3.95 - 7.9 * t); }
  const deckGeo = new THREE.ShapeGeometry(deckShape).rotateX(-Math.PI / 2);
  const moored = [...B.moorings, ...B.berths].map((m, i) => {
    const berth = m.heading !== undefined;                          // in porto: ferma al suo posto, senza boa
    const grp = new THREE.Group(), k = m.len / 7.9;
    const body = new THREE.Group();
    body.scale.set(k, k, k);
    body.add(new THREE.Mesh(hullGeo, white));
    const deck = new THREE.Mesh(deckGeo, std(0xdedcd6, 0.8));
    deck.position.y = sheer(0.5) + 0.02;
    body.add(deck);
    if (m.motor) {
      const cons = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.9), white); cons.position.set(0, 1.0, 0.6); body.add(cons);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 0.05), std(0x101418, 0.1)); glass.position.set(0, 1.5, 0.2); glass.rotation.x = -0.4; body.add(glass);
      const eng = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.5), std(0x1a1a1a, 0.4)); eng.position.set(0, 0.7, 4.1); body.add(eng);
    } else {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 2.4), white); cabin.position.set(0, 0.9, -0.8); body.add(cabin);
      body.add(rod(V(0, 1.0, -0.6), V(0, 10.2, -0.6), 0.06, std(0xcfd2d4, 0.3, 0.6)));
      // randa piegata sul boma con la sua copertura colorata
      body.add(rod(V(0, 1.75, -0.5), V(0, 1.75, 2.8), 0.11, std(covers[i % covers.length], 0.8)));
      body.add(rod(V(0, 0.9, -3.9), V(0, 9.0, -0.6), 0.008, std(0x333333)));
      body.add(rod(V(0, 10.1, -0.6), V(0, 0.7, 3.9), 0.007, std(0x333333)));
    }
    grp.add(body);
    grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), std(i % 3 ? 0xf2f2f2 : 0xff7a1a, 0.4));
    root.add(grp);
    if (!berth) root.add(buoy);
    return { grp, buoy, m, berth };
  });

  /** Barche che si girano col vento e galleggiano sulle onde; manica a vento. */
  function update(windDir, windSpeed, waves, time) {
    for (const [i, b] of moored.entries()) {
      const heading = b.berth ? b.m.heading + Math.sin(time * 0.3 + i) : windDir + b.m.turn + 5 * Math.sin(time * 0.15 + i);
      const c = b.berth ? b.m : lake.mooredCenter(b.m, windDir);
      const smp = waves.sample(c.x, -c.y);
      b.grp.position.set(c.x, smp.h - 0.02, -c.y);
      b.grp.rotation.set(-smp.gz * 0.4, -rad(heading), smp.gx * 0.4, 'YXZ');
      const sb = waves.sample(b.m.x, -b.m.y);
      b.buoy.position.set(b.m.x, sb.h + 0.1, -b.m.y);
    }
    windsock.rotation.set((1 - Math.min(1, windSpeed / 14)) * 1.1, -rad(windDir), 0, 'YXZ');
  }
  return { root, update };
}
