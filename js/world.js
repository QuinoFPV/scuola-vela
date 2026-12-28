// La scena 3D: cielo, lago con riflessi, montagne con la foto satellitare, alberi, case,
// base Sportaction, boe, gommone dell'istruttore, scia e telecamere.
import * as THREE from './vendor/three.module.min.js';
import { BoatModel, rod, LOA, HL, BEAM, D as SHAPE } from './boat.js';
import { Wake, BowWave } from './wake.js';
import { buildBase } from './base.js';
import { buildHorizon } from './horizon.js';
import { buildShrine } from './shrine.js';
import { pierPlan } from './pier.js';
import { buildStation, floatStation } from './toline.js';
import { paintGround } from './land.js';
import { waterMaterial, waterGeometry } from './water.js';
import { buildForest } from './trees.js';
import { WindTriangle, DirtyAir, RoundingArrows } from './overlays.js';
import { skyTexture, skyDir, markTexture } from './textures.js';
import { rad, clamp, dirVec, norm180, norm360, len, sub, bearing, twaOf, flight } from './physics.js';
import { Waves, MOB } from './sim.js';

export const CAMERAS = ["GOMMONE DELL'ISTRUTTORE", 'TIMONIERE', 'LATERALE', "DALL'ALTO"];

const std = (color, rough = 0.5, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

export class World {
  /** light: telefoni e tablet, con ombre, riflessi, acqua e alberi piu' leggeri. */
  constructor(renderer, lake, { light = false } = {}) {
    this.renderer = renderer;
    this.lake = lake;
    this.light = light;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xb3c9db, 900, 22000);
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 80000);
    this.mode = 0;
    this.orbitYaw = 0; this.orbitPitch = 0; this.zoom = 1;
    this.camYaw = 90;
    this.waves = new Waves();

    this.sun = new THREE.DirectionalLight(0xfff7e6, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(light ? 1024 : 2048, light ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 140 });
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(new THREE.HemisphereLight(0xc6dcf0, 0x2a3a30, 0.6));

    // acqua
    this.waterMat = waterMaterial(light);
    this.water = new THREE.Mesh(waterGeometry(light ? 200 : 300), this.waterMat); this.water.renderOrder = 2;   // dopo la barca e il coperchio del pozzetto
    this.water.frustumCulled = false;
    this.scene.add(this.water);

    this.ground = paintGround(this.lake, light ? 1024 : 2048);
    this.terrain = this.buildTerrain();
    this.trees = buildForest(this.lake, this.waterMat.uniforms, light);
    this.houses = this.buildHouses();
    this.horizon = buildHorizon(this.lake, this.waterMat.uniforms.noiseMap, light);
    this.scene.add(this.horizon, this.terrain, this.trees, this.houses);
    this.base = buildBase(this.lake, this.ground, light);
    this.scene.add(this.base.root, buildShrine(this.lake));

    this.boat = new BoatModel();
    this.scene.add(this.boat.root, this.boat.sprayPoints);
    this.helmMount = new THREE.Object3D();
    this.boat.tilt.add(this.helmMount);
    this.wake = new Wake(this.waterMat);
    this.bowWave = new BowWave(this.waterMat);
    this.scene.add(this.wake.mesh, this.bowWave.mesh);
    this.buoys = [0, 1, 2].map(() => { const b = this.buildBuoy(); this.scene.add(b); return b; });
    this.lifebuoy = this.buildLifebuoy();
    this.lifebuoy.visible = false;
    this.scene.add(this.lifebuoy);
    this.gav = this.buildGav();
    // cima d'ormeggio dalla prua al gavitello, quando si e' ormeggiati
    this.gavLine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), std(0xe8e0c8, 0.8));
    this.gavLine.visible = false;
    this.scene.add(this.gav, this.gavLine);
    this.buildPier();
    this.station = buildStation(this.lake);
    if (this.station.length) this.scene.add(...this.station);
    this.rib = this.buildRib();
    this.ribWake = new Wake(this.waterMat, { half: 0.7, bow: 0 });
    this.scene.add(this.rib, this.ribWake.mesh);
    this.rib.userData = { pos: { x: 0, y: 0 }, heading: 0, ready: false };
    this.triangle = new WindTriangle();
    this.dirtyAir = new DirtyAir();
    this.rounding = new RoundingArrows(3);
    this.scene.add(this.triangle.root, this.dirtyAir.root, this.rounding.root);

    this.cubeTarget = new THREE.WebGLCubeRenderTarget(light ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cubeCam = new THREE.CubeCamera(1, 80000, this.cubeTarget);
    this.scene.add(this.cubeCam);
    this.morning = null;
    this.setSun(false);
  }

  /** Sole del pomeriggio (Ora) o della mattina (Sover): cielo, luce, riflessi. */
  setSun(morning) {
    if (this.morning === morning) return;
    this.morning = morning;
    this.sunAz = morning ? 115 : 235;
    this.sunEl = morning ? 28 : 36;
    const sky = skyTexture(this.sunAz, this.sunEl);
    this.scene.background?.dispose?.();
    this.scene.background = sky;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromEquirectangular(sky).texture;
    pm.dispose();
    this.sunDir = skyDir(this.sunAz, this.sunEl);
    this.waterMat.uniforms.sunDir.value.copy(this.sunDir);
    this.captureEnvironment();
  }

  /** Fotografa il lago a 360° dal centro del campo, senza barca e senz'acqua: l'acqua lo riflette. */
  captureEnvironment() {
    const c = this.lake.center;
    this.cubeCam.position.set(c.x, 3, -c.y);
    const hide = [this.water, this.boat.root, this.wake.mesh, this.bowWave.mesh, this.rib, this.ribWake.mesh, this.boat.sprayPoints, ...this.buoys, this.lifebuoy, this.gav, this.gavLine,
                  this.triangle.root, this.dirtyAir.root, this.rounding.root];
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; });
    this.cubeCam.update(this.renderer, this.scene);
    hide.forEach((o, i) => { o.visible = vis[i]; });
    this.waterMat.uniforms.envMap.value = this.cubeTarget.texture;
  }

  /** Terreno con la foto satellitare: un quadrato fine (±2 km) dentro uno largo (±10 km). */
  buildTerrain() {
    const root = new THREE.Group();
    const loader = new THREE.TextureLoader();
    const inner = this.lake.inner, outer = this.lake.outer;
    const make = (grid, hole, image, step = 1) => {
      const n = (grid.n - 1) / step + 1, half = grid.half, pos = [], uv = [], idx = [];
      for (let j = 0; j < n; j++) {
        const y = -half + 2 * half * j / (n - 1);
        for (let i = 0; i < n; i++) {
          const x = -half + 2 * half * i / (n - 1);
          const onHole = hole !== null && Math.abs(x) <= hole + 0.1 && Math.abs(y) <= hole + 0.1;
          pos.push(x, onHole ? inner.value(x, y) : grid.value(x, y), -y);
          uv.push((x + half) / (2 * half), (y + half) / (2 * half));
        }
      }
      if (hole === null) {
        // il bordo del quadrato fine segue le maglie larghe del terreno intorno (100 m): altrimenti restano fessure
        const cell = 2 * half / (n - 1), big = 2 * outer.half / ((outer.n - 1) / 2), m = Math.round(big / cell);
        const edge = (at) => {
          for (let k = 0; k < n; k++) {
            const k0 = Math.min(n - 1 - m, Math.floor(k / m) * m), t = (k - k0) / m;
            pos[at(k) * 3 + 1] = pos[at(k0) * 3 + 1] * (1 - t) + pos[at(k0 + m) * 3 + 1] * t;
          }
        };
        edge((k) => k); edge((k) => (n - 1) * n + k); edge((k) => k * n); edge((k) => k * n + n - 1);
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        if (hole !== null) {
          const x0 = -half + 2 * half * i / (n - 1), x1 = -half + 2 * half * (i + 1) / (n - 1);
          const y0 = -half + 2 * half * j / (n - 1), y1 = -half + 2 * half * (j + 1) / (n - 1);
          if (x0 >= -hole - 0.1 && x1 <= hole + 0.1 && y0 >= -hole - 0.1 && y1 <= hole + 0.1) continue;
        }
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const map = loader.load(this.lake.place.data + image);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = this.light ? 4 : 8;
      const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
      // la foto (10 m per punto) da' i colori; da vicino le si aggiunge la grana di bosco e prati, e sui pendii ripidi,
      // dove sarebbe stirata, la si sostituisce con sottobosco e roccia a strati, proiettati sui tre assi
      m.customProgramCacheKey = () => 'terreno' + (grid === inner);      // due shader diversi: solo quello vicino ha il suolo dipinto
      m.onBeforeCompile = (sh) => {
        sh.uniforms.noiseMap = this.waterMat.uniforms.noiseMap;
        // intorno alla base il suolo dipinto (land.js) prende il posto della foto, che ha un punto ogni 10 m
        const near = grid === inner;
        if (near) Object.assign(sh.uniforms, { siteMap: { value: this.ground.map }, siteMask: { value: this.ground.mask }, siteRect: { value: this.ground.rect } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vN = normal;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vW; varying vec3 vN;
            uniform sampler2D noiseMap;
            ${near ? 'uniform sampler2D siteMap, siteMask; uniform vec4 siteRect;' : ''}
            float rockH = 0.0, rockK = 0.0;
            vec2 grain(vec3 w, float s) {${this.light ? `
              // telefoni: una sola proiezione, quella dell'asse piu' in vista
              return texture2D(noiseMap, (w.y > 0.5 ? vW.xz : w.x > w.z ? vW.zy : vW.xy) / s).xy; }
            vec2 grain3(vec3 w, float s) {` : ''}
              return texture2D(noiseMap, vW.zy / s).xy * w.x + texture2D(noiseMap, vW.xy / s + 0.4).xy * w.z + texture2D(noiseMap, vW.xz / s + 0.7).xy * w.y;
            }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
            vec3 nw = normalize(vN), tw = pow(abs(nw), vec3(4.0));
            tw /= tw.x + tw.y + tw.z;
            vec2 g1 = grain(tw, 310.0), g2 = grain(tw, 74.0), g3 = grain(tw, 17.0);
            vec3 photo = pow(diffuseColor.rgb, vec3(0.85)) * vec3(1.35, 1.32, 1.18);
            float green = smoothstep(0.0, 0.03, photo.g - photo.r);
            photo *= mix(1.0, 0.62 + 0.42 * g2.x + 0.34 * g3.y, 0.35 + 0.65 * green);
            vec3 under = mix(vec3(0.055, 0.085, 0.030), vec3(0.115, 0.150, 0.055), g2.x) * (0.65 + 0.6 * g3.y);
            // riva piatta che nella foto e' blu (acqua o ombra del monte): prato e sassi, se no gli alberi sembrano a mollo
            float wet = smoothstep(-0.004, 0.006, diffuseColor.b - diffuseColor.g) * smoothstep(0.05, 0.3, vW.y) * smoothstep(9.0, 4.0, vW.y);
            photo = mix(photo, mix(under * 1.7, vec3(0.27, 0.25, 0.21), smoothstep(0.5, 0.75, g3.x) * 0.7), wet);
            // calcare grigio: strati quasi orizzontali, macchie ruggine e colature scure
            float strata = texture2D(noiseMap, vec2((vW.y + 9.0 * g1.x + 0.06 * vW.x) / 46.0, 0.31 + (vW.x + vW.z) / 900.0)).x;
            vec3 rock = mix(vec3(0.17, 0.16, 0.14), vec3(0.36, 0.345, 0.30), 0.30 * g2.y + 0.40 * g3.y + 0.40 * strata);
            rock = mix(rock, vec3(0.36, 0.25, 0.15), smoothstep(0.62, 0.85, g1.y) * 0.5);
            rock *= 0.80 + 0.26 * smoothstep(0.25, 0.6, texture2D(noiseMap, vec2((vW.x - vW.z) / 85.0 + 0.3 * g2.x, vW.y / 260.0)).x);
            rock = mix(rock, under, smoothstep(0.52, 0.72, g2.x) * 0.75);        // cespugli sulle cenge
            float bare = smoothstep(0.66, 0.40, nw.y + (g2.x - 0.5) * 0.55 + (g1.x - 0.5) * 0.4);
            float steepK = smoothstep(0.86, 0.62, nw.y);
            // cave e rive chiare della foto non si spalmano sul pendio: li' c'e' bosco
            photo = mix(photo, under * 1.15, (1.0 - green) * smoothstep(0.985, 0.90, nw.y) * 0.8);
            rockK = bare * steepK;
            rockH = (g2.y * 4.0 + g3.y * 1.6 + strata * 3.0) * rockK;
            diffuseColor.rgb = mix(photo, mix(mix(photo, under, 0.7), rock, bare), steepK);
            ${near ? `
            vec2 su = (vec2(vW.x, -vW.z) - siteRect.xy) / siteRect.zw;
            vec4 site = texture2D(siteMap, su);
            float siteK = texture2D(siteMask, su).r;
            if (su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0) {
              diffuseColor.rgb = mix(diffuseColor.rgb, site.rgb * (0.85 + 0.3 * g3.x), siteK);
              rockK *= 1.0 - siteK;
            }` : ''}`)
          // bosco e roccia non luccicano: controluce i monti sembravano di plastica
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.05; reflectedLight.indirectSpecular *= 0.3;')
          // rilievo della roccia, dalle differenze di quota fra punti vicini dello schermo
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            if (rockK > 0.01) {
              vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
              float det = dot(dx, r1);
              vec3 gr = sign(det) * (dFdx(rockH) * r1 + dFdy(rockH) * r2);
              normal = normalize(abs(det) * normal + gr * 0.55);
            }`);
      };
      const meshT = new THREE.Mesh(g, m);
      meshT.receiveShadow = true;
      return meshT;
    };
    root.add(make(outer, inner.half, 'sat_outer.jpg', 2), make(inner, null, 'sat_inner.jpg'));
    return root;
  }

  /** Case ridotte (entro 4 km): muri e tetti a padiglione in coppi, capannoni grigi. */
  buildHouses() {
    const walls = [[0.86, 0.80, 0.68], [0.90, 0.86, 0.76], [0.82, 0.70, 0.55], [0.93, 0.91, 0.86], [0.85, 0.74, 0.62], [0.78, 0.66, 0.52], [0.88, 0.78, 0.70], [0.66, 0.66, 0.64], [0.88, 0.84, 0.76]];
    const roofs = [[0.62, 0.30, 0.20], [0.55, 0.27, 0.19], [0.68, 0.36, 0.24], [0.50, 0.26, 0.19]];
    // i colori sopra sono scritti come si vedono sullo schermo: alla luce servono lineari, altrimenti sbiadiscono
    for (const c of [...walls, ...roofs]) c.forEach((v, i) => { c[i] = v ** 2.0; });
    const pos = [], col = [];
    const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); };
    for (const hs0 of this.lake.houses()) {
      const hs = { ...hs0 };
      const n0 = hs.ring.length;
      const mx = hs.ring.reduce((t, p) => t + p.x, 0) / n0, my = hs.ring.reduce((t, p) => t + p.y, 0) / n0;
      if (this.lake.site.hide.some(([x, y]) => Math.hypot(x - mx, y - my) < 3)) continue;       // ridisegnata in land.js
      if (this.lake.inBaseStrip(mx, my)) {
        // il terreno qui e' stato spianato: la casa poggia sul nuovo piano
        const g = this.lake.height(mx, my), hgt = clamp(hs.top - hs.bottom - 2, 5, this.lake.place.base === 'dongo' ? 6.6 : 9);
        hs.bottom = g - 1; hs.top = g + hgt;
      } else {
        // appena dietro la base il terreno risale piano a quello vero: la casa scende con lui
        const d = this.lake.lowered(mx, my);
        hs.bottom -= d; hs.top -= d;
      }
      const wc = walls[hs.wall % walls.length];
      const rc = hs.wall === 7 ? [0.30, 0.30, 0.32] : hs.wall === 8 ? [0.24, 0.21, 0.19] : roofs[hs.roof % 4];
      const dark = wc.map((v) => v * 0.72);
      const n = hs.ring.length;
      let cx = 0, cy = 0;
      for (const p of hs.ring) { cx += p.x / n; cy += p.y / n; }
      for (let k = 0; k < n; k++) {
        const p0 = hs.ring[k], p1 = hs.ring[(k + 1) % n];
        const a = [p0.x, hs.bottom, -p0.y], b = [p1.x, hs.bottom, -p1.y], c = [p1.x, hs.top, -p1.y], d = [p0.x, hs.top, -p0.y];
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        col.push(...dark, ...dark, ...wc, ...dark, ...wc, ...wc);
        tri([p0.x, hs.top, -p0.y], [p1.x, hs.top, -p1.y], [cx, hs.top + hs.roofH, -cy], rc);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    // finestre: sulle pareti verticali, una fila per piano (3 m) e una ogni 2,6 m
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vNw;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vNw;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 nw = normalize(vNw);
          if (abs(nw.y) < 0.3) {
            float along = abs(nw.x) > abs(nw.z) ? vW.z : vW.x;
            float fy = fract(vW.y / 3.0), fx = fract(along / 2.6);
            float win = step(0.38, fy) * step(fy, 0.78) * step(0.3, fx) * step(fx, 0.7);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.14, 0.17), win * 0.85);
          }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.1;');
    };
    return new THREE.Mesh(g, m);
  }

  /** Boa gonfiabile da regata: cilindro giallo di 2 m di diametro, alto 2,2 m piu' la cupola, con la fascia col nome
   *  della scuola (SPORTACTION o MARVÈLIA). */
  buildBuoy() {
    const n = new THREE.Group();
    this.markMap ??= markTexture(this.lake.base.flagText);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.06, 2.2, 48, 1, true),
      new THREE.MeshStandardMaterial({ map: this.markMap, roughness: 0.5 }));
    side.position.y = 0.85;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xffd23a, 0.5));
    dome.scale.y = 0.32; dome.position.y = 1.95;
    for (const m of [side, dome]) { m.castShadow = true; n.add(m); }
    return n;
  }

  /** Salvagente anulare arancione con le fasce riflettenti e la cima intorno, legato a un'asta galleggiante con la
   *  bandierina che si vede da lontano. */
  buildLifebuoy() {
    const root = new THREE.Group(), orange = std(0xff5a14, 0.55), white = std(0xf0f0f0, 0.3);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 12, 40), orange);
    ring.rotation.x = Math.PI / 2; root.add(ring);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 12, 4, 0.24), white);
      band.rotation.set(Math.PI / 2, 0, -0.12);
      g.rotation.y = i * Math.PI / 2 + Math.PI / 4;
      g.add(band); root.add(g);
    }
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.012, 6, 48), std(0xe8e0c8, 0.8));
    rope.rotation.x = Math.PI / 2; root.add(rope);
    // asta: galleggiante giallo, palo bianco, bandierina arancione che sventola sottovento
    const pole = new THREE.Group(); pole.position.set(0.8, 0, 0); root.add(pole);
    const float = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 16), std(0xffc61a, 0.5)); float.position.y = 0.06; pole.add(float);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.9, 8), white); stick.position.y = 1.15; pole.add(stick);
    this.flagArm = new THREE.Group(); this.flagArm.position.y = 1.9; pole.add(this.flagArm);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), new THREE.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.7, side: THREE.DoubleSide }));
    flag.position.set(0.26, -0.17, 0); this.flagArm.add(flag);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return root;
  }

  /** Gavitello della scuola: palla arancione di 65 cm, mezza fuori dall'acqua, con la fascia bianca e l'anello d'acciaio
   *  in cima, dove chi e' a prua aggancia il mezzo marinaio e passa la cima d'ormeggio. */
  buildGav() {
    const root = new THREE.Group(), steel = std(0xb8bcc0, 0.3, 0.8);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 18), std(0xff6a14, 0.5)); ball.position.y = 0.08; root.add(ball);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.035, 8, 40), std(0xf0f0f0, 0.35));
    band.rotation.x = Math.PI / 2; band.position.y = 0.14; root.add(band);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), steel); eye.position.y = 0.44; root.add(eye);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.013, 8, 20), steel); ring.position.y = 0.52; root.add(ring);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return root;
  }

  /** L'esercizio del pontile: le bitte (per tutti e due i venti), le due cime e i parabordi della barca. */
  buildPier() {
    const dark = std(0x23272b, 0.45, 0.6), white = std(0xf2f2ee, 0.5), blue = std(0x1d4f9e, 0.5);
    for (const [, , a] of this.lake.winds) for (const c of pierPlan(this.lake, this.lake.axis + a).cleats) {
      const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 14), dark), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), dark);
      post.position.y = 0.14; bar.position.y = 0.24; bar.rotation.z = Math.PI / 2; g.add(post, bar);
      g.position.set(c.x, 0.55, -c.y); this.scene.add(g);
    }
    this.pierLines = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), std(0xe8e0c8, 0.8)); m.visible = false; this.scene.add(m); return m; });
    this.fenders = [0, 1, 2].map(() => {
      const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 6, 14), white), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 12), blue);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 5), white);
      cap.position.y = 0.33; rope.position.y = 0.55; g.add(b, cap, rope); g.visible = false; this.boat.tilt.add(g); return g;
    });
  }
  updatePier(sim, s) {
    const P = sim.pier, docked = sim.dockedShown, show = !!P && len(sub(P.plan.spot, s.pos)) < 90;
    if (P) this.pierPlan = P.plan;
    const p = this.pierPlan;
    // parabordi dalla parte del pontile, o alle due guance di prua quando ci si arriva di punta
    const stb = dirVec((p?.heading ?? 0) + 90), k = p && stb.x * p.n.x + stb.y * p.n.y > 0 ? -1 : 1;
    this.fenders.forEach((f, i) => {
      f.visible = show && (p.side || i < 2);
      if (!f.visible) return;
      if (p.side) f.position.set(k * [0.97, 1.1, 1.02][i] * BEAM / 2, SHAPE.CAMBER ? 0.2 : 0.38, [-0.4, 0.107, 0.613][i] * HL); else f.position.set(i ? 0.42 : -0.42, SHAPE.CAMBER ? 0.25 : 0.5, -0.827 * HL);
    });
    this.pierLines.forEach((m, i) => {
      m.visible = docked && !!p;
      if (!m.visible) return;
      const c = p.cleats[i], end = new THREE.Vector3(c.x, 0.78, -c.y);
      this.boat.setLine(m, p.side && i ? this.boat.tilt.localToWorld(new THREE.Vector3(k * 0.74 * BEAM / 2, SHAPE.CAMBER ? 0.36 : 1.0, 0.92 * HL)) : this.boat.bowEye(), end);
    });
  }

  /** Il gommone dell'istruttore. */
  buildRib() {
    const root = new THREE.Group(), tube = std(0x5c6166, 0.55), orange = std(0xf2730f, 0.6);
    for (const s of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 4.06, 6, 14), tube); t.rotation.x = Math.PI / 2; t.position.set(s * 0.82, 0.32, 0.35); root.add(t);
      const bnd = new THREE.Mesh(new THREE.CapsuleGeometry(0.275, 0.65, 6, 14), orange); bnd.rotation.x = Math.PI / 2; bnd.position.set(s * 0.82, 0.32, -0.9); root.add(bnd);
    }
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.27, 10, 24, Math.PI), tube);
    bow.rotation.x = Math.PI / 2; bow.rotation.z = Math.PI; bow.position.set(0, 0.32, -1.95); root.add(bow);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 4.6), std(0xebebeb, 0.35)); hull.position.set(0, 0.12, 0.2); root.add(hull);
    const consoleM = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.55), std(0xf2f2f2, 0.3)); consoleM.position.set(0, 0.7, 0.1); root.add(consoleM);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.5), std(0x141414, 0.35)); engine.position.set(0, 0.7, 2.75); root.add(engine);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 12), orange); body.position.set(0, 1.25, 0.65); root.add(body);
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.59, 6, 12), std(0x1a1f33, 0.8)); legs.position.set(0, 0.72, 0.68); root.add(legs);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), std(0xd9a680, 0.6)); head.position.set(0, 1.78, 0.65); root.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 14), std(0x1a3380, 0.7)); cap.position.set(0, 1.87, 0.65); root.add(cap);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return root;
  }

  /** Aggiorna tutto per lo stato da mostrare. */
  /** Cambia barca: disegno e lunghezza della scia. */
  setBoat(style) { this.boat.setStyle(style); this.wake.bow = LOA; this.wake.half = SHAPE.WIND ? 0.42 : SHAPE.SOLO ? 0.22 : SHAPE.TWIN ? 0.75 : 0.95; this.wake.dense = SHAPE.TWIN ? 0.7 : 1; }

  update(sim, dt, time) {
    const s = sim.shown, waves = sim.waves;
    this.setSun(sim.settings.windFrom === 1);
    this.boat.wheel = sim.settings.steering === 2;
    this.boat.crewHidden = this.mode === 1 && !s.cap && !(s.board > 0);
    // gavitello sulle onde; avvicinandosi, chi e' a prua lo cerca col mezzo marinaio
    const gp = sim.gavShown, gs = waves.sample(gp.x, -gp.y), moored = sim.mooredShown;
    this.gav.position.set(gp.x, gs.h, -gp.y);
    this.gav.rotation.set(-gs.gz * 0.8, 0, gs.gx * 0.8);
    this.gavTop ??= new THREE.Vector3();
    this.gavTop.set(gp.x, gs.h + 0.52, -gp.y);
    this.boat.hook = sim.gav && !moored && len(sub(gp, s.pos)) < 40 ? this.gavTop : null;
    if (sim.pier?.phase === 'in' && len(sub(sim.pier.plan.spot, s.pos)) < 28) {
      const c = sim.pier.plan.cleats[0];
      this.boat.hook = (this.cleatTop ??= new THREE.Vector3()).set(c.x, 0.8, -c.y);
    }
    this.boat.update(s, waves, s.time, dt);
    this.updatePier(sim, s);
    floatStation(this.station, sim, dt);
    this.gavLine.visible = moored;
    if (moored) this.boat.setLine(this.gavLine, this.boat.bowEye(), this.gavTop);
    const x = s.pos.x, z = -s.pos.y;
    // acqua
    const u = this.waterMat.uniforms;
    this.water.position.set(x, 0, z);
    u.origin.value.set(x, z);
    u.simTime.value = waves.time; u.waveAmp.value = waves.amp; u.waveDir.value = waves.dirRad;
    u.windMs.value = sim.wind.baseSpeed * 0.5144;
    const puffs = [...sim.wind.puffs].sort((a, b) => len(sub(a.pos, s.pos)) - len(sub(b.pos, s.pos)));
    for (let i = 0; i < 6; i++) {
      const p = puffs[i];
      u.puffs.value[i].set(p ? p.pos.x : 0, p ? -p.pos.y : 0, p ? p.radius : 1, p ? p.dSpeed / Math.max(3, sim.wind.baseSpeed) * 2.2 : 0);
    }
    // scia
    const fwd = dirVec(s.heading), stb = dirVec(s.heading + 90);
    // in volo resta solo il filo di schiuma dei due montanti
    const aft = SHAPE.WIND ? 1.1 : SHAPE.SOLO ? 2 : SHAPE.TWIN ? 2.4 : 3.7;
    if (sim.replay === null) this.wake.update({ x: x - fwd.x * aft, y: z + fwd.y * aft }, { x: stb.x, y: -stb.y }, { x: fwd.x, y: -fwd.y }, Math.max(0, s.u) * (1 - 0.7 * flight(s)), s.time, 1 - flight(s));
    this.bowWave.update(s, s.time);
    // boe
    this.buoys.forEach((b, i) => {
      const p = sim.marks[i], smp = waves.sample(p.x, -p.y);
      b.position.set(p.x, smp.h - 0.15, -p.y);
      b.rotation.set(-smp.gz * 0.6, 0, smp.gx * 0.6);
    });
    this.rounding.update(sim, waves);
    // salvagente: vola dalla poppa e poi galleggia sulle onde (anche in moviola)
    const mp = sim.mobShown, lb = this.lifebuoy;
    lb.visible = !!mp;
    if (mp) {
      const fly = sim.replay === null && sim.mob ? sim.mob.fly / MOB.fly : 0, smp = waves.sample(mp.x, -mp.y);
      if (fly > 0) {
        const f = sim.mob.from, k = 1 - fly;
        lb.position.set(f.x + (mp.x - f.x) * k, 1.3 * (1 - k) + smp.h * k + 2.4 * k * (1 - k), -(f.y + (mp.y - f.y) * k));
        lb.rotation.set(k * 4, 0, k * 1.5);
      } else {
        lb.position.set(mp.x, smp.h + 0.02, -mp.y);
        lb.rotation.set(-smp.gz * 0.8, 0, smp.gx * 0.8);
      }
      const down = dirVec(sim.wind.direction + 180);
      this.flagArm.rotation.y = Math.atan2(down.y, down.x);
    }
    // gommone: segue la barca da dietro e sopravento (nella vista dal gommone e' la telecamera)
    const r = this.rib.userData, windSide = twaOf(s) >= 0 ? 1 : -1;
    const tf = dirVec(s.heading), ts = dirVec(s.heading + 90 * windSide);
    const target = { x: s.pos.x - tf.x * 22 + ts.x * 9, y: s.pos.y - tf.y * 22 + ts.y * 9 };
    if (!r.ready || len(sub(target, r.pos)) > 200) { r.pos = { ...target }; r.heading = s.heading; r.ready = true; }
    const toT = sub(target, r.pos), ribSpeed = clamp(len(toT) * 0.5, 0, 9);
    if (len(toT) > 1) r.heading = norm360(r.heading + clamp(norm180(bearing(toT) - r.heading), -40 * dt, 40 * dt));
    if (len(toT) < 4) r.heading = norm360(r.heading + clamp(norm180(s.heading - r.heading), -30 * dt, 30 * dt));
    const rf = dirVec(r.heading), k = Math.abs(norm180(bearing(toT) - r.heading)) < 90 ? 1 : 0.2;
    r.pos = { x: r.pos.x + rf.x * ribSpeed * dt * k, y: r.pos.y + rf.y * ribSpeed * dt * k };
    const rs = waves.sample(r.pos.x, -r.pos.y);
    this.rib.position.set(r.pos.x, rs.h, -r.pos.y);
    this.rib.rotation.set(-rs.gz * 0.5 + Math.min(0.08, ribSpeed * 0.012), -rad(r.heading), rs.gx * 0.5);
    this.rib.visible = this.mode !== 0;
    if (sim.replay === null) {
      const rsd = dirVec(r.heading + 90);
      this.ribWake.update({ x: r.pos.x - rf.x * 2.6, y: -r.pos.y + rf.y * 2.6 }, { x: rsd.x, y: -rsd.y }, { x: rf.x, y: -rf.y }, ribSpeed * 0.6, s.time);
    }
    if (this.mode === 0) this.ribWake.mesh.visible = false;               // la telecamera e' sul gommone
    else this.ribWake.mesh.visible = this.ribWake.points.length > 1;
    // aiuti sull'acqua, se accesi nel menu
    this.triangle.update(s, sim.settings.triangle, waves, this.camera);
    // dall'alto, col triangolo acceso, si guarda un po' sopravento per vedere tutte le frecce (spostamento morbido)
    const want = sim.settings.triangle ? this.triangle.focus(s) : { x: 0, z: 0 };
    this.topFocus ??= { x: 0, z: 0 };
    const kf = Math.min(1, dt * 2);
    this.topFocus.x += (want.x - this.topFocus.x) * kf; this.topFocus.z += (want.z - this.topFocus.z) * kf;
    this.dirtyAir.update(s, sim.settings.dirtyAir, waves);
    // base: barche all'ormeggio che si girano col vento, manica a vento
    const wb = sim.wind.at({ x: 0, y: 0 });
    this.base.update(wb.dir, wb.speed, waves, s.time);
    // sole che segue la barca (ombre nitide) e luce che attraversa le vele
    this.sun.position.set(x + this.sunDir.x * 60, this.sunDir.y * 60, z + this.sunDir.z * 60);
    this.sun.target.position.set(x, 2, z);
    this.placeCamera(s, waves, dt);
    this.camera.updateMatrixWorld();
    this.boat.sunDirView.value.copy(this.sunDir).transformDirection(this.camera.matrixWorldInverse);
  }

  /** Con lo zoom lontano, vicino a riva, la telecamera finirebbe dentro le case o la collina (schermo bianco):
   *  sopra terra, e un po' prima di arrivarci, si alza fino a 22 m sopra il terreno, sopra i tetti. Sale in fretta e scende piano. */
  liftOverLand(px, pz, py, dt) {
    let ground = -10;
    for (const [dx, dz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) ground = Math.max(ground, this.lake.height(px + dx, -(pz + dz)));
    const need = Math.max(0, Math.max(0, ground) + 22 * clamp((ground + 2) / 4, 0, 1) - py);
    if (!Number.isFinite(this.camLift)) this.camLift = 0;
    if (Number.isFinite(need)) this.camLift += (need - this.camLift) * Math.min(1, dt * (need > this.camLift ? 8 : 2));
    return py + this.camLift;
  }

  placeCamera(s, waves, dt) {
    // un solo valore non valido (NaN) qui resterebbe per sempre e lo schermo diventerebbe bianco: si riparte puliti
    if (!Number.isFinite(this.zoom)) this.zoom = 1;
    if (!Number.isFinite(this.orbitYaw)) this.orbitYaw = 0;
    if (!Number.isFinite(this.orbitPitch)) this.orbitPitch = 0;
    if (!Number.isFinite(this.camYaw)) this.camYaw = Number.isFinite(s.heading) ? s.heading : 0;
    const x = s.pos.x, z = -s.pos.y, cam = this.camera;
    this.camYaw = norm360(this.camYaw + norm180(s.heading - this.camYaw) * Math.min(1, dt * 0.9));
    // da scuffiati la vista dal timone finirebbe sott'acqua: si guarda da fuori finche' non si e' di nuovo a bordo
    const mode = this.mode === 1 && (s.cap || s.board > 0) ? 0 : this.mode;
    // windsurf in acqua: la vela e' sdraiata, si guarda piu' in basso
    const low = this.low = (this.low || 0) + ((SHAPE.WIND && s.cap && !(s.cap === 2 && s.swim > 0.6) ? 1 : 0) - (this.low || 0)) * Math.min(1, dt * 1.5);
    cam.fov = mode === 1 ? 68 : 52;
    cam.updateProjectionMatrix();
    if (mode === 0) {
      const dist = (SHAPE.WIND ? 10 + 2 * low : 16) * this.zoom, elev = rad(clamp(13 + this.orbitPitch, -5, 80)), yaw = this.camYaw + this.orbitYaw;
      const back = dirVec(yaw);
      const px = x - back.x * dist * Math.cos(elev), pz = z + back.y * dist * Math.cos(elev);
      const py = Math.max(2.5 + dist * Math.sin(elev), waves.sample(px, pz).h + 0.8);
      cam.position.set(px, this.liftOverLand(px, pz, py, dt), pz);
      cam.up.set(0, 1, 0);
      cam.lookAt(x + back.x * 3, SHAPE.WIND ? 1.7 - 1.1 * low : 1.2, z - back.y * 3);
    } else if (mode === 1) {
      const m = this.helmMount;
      if (this.boat.wheel) m.position.set(s.crew * 0.12, 1.95, 3.45); else { const [ex, ey, ez] = SHAPE.HELM_EYE ?? [1, 1.55, 2.45]; m.position.set((SHAPE.HELM_EYE ? -s.mainSide * (0.6 + 0.4 * Math.abs(s.crew)) : s.crew) * ex, ey, ez); }
      m.rotation.set((this.boat.wheel ? -0.34 : -0.07) + rad(this.orbitPitch) * 0.5, rad(-this.orbitYaw), rad(s.heel) * 0.55, 'YXZ');
      m.updateMatrixWorld(true);
      m.matrixWorld.decompose(cam.position, cam.quaternion, new THREE.Vector3());
    } else if (mode === 2) {
      const windward = twaOf(s) >= 0 ? 1 : -1;
      const side = dirVec(s.heading + 90 * windward + this.orbitYaw), fwd = dirVec(s.heading), dist = (SHAPE.WIND ? 10 + 2 * low : 17) * this.zoom;
      const px = x + side.x * dist + fwd.x * 2, pz = z - side.y * dist - fwd.y * 2;
      cam.position.set(px, this.liftOverLand(px, pz, 3 + dist * Math.sin(rad(clamp(8 + this.orbitPitch, -3, 80))), dt), pz);
      cam.up.set(0, 1, 0);
      cam.lookAt(x, SHAPE.WIND ? 2.3 - 2 * low : 3.8, z);
    } else {
      const fx = x + this.topFocus.x, fz = z + this.topFocus.z;
      cam.position.set(fx, 34 * this.zoom, fz + 0.01);       // abbastanza vicino da vedere bene barca e frecce
      cam.up.set(0, 0, -1);
      cam.lookAt(fx, 0, fz);
    }
  }
}
