// Immagini disegnate al volo: vele, scritte su scafo e boma, schiuma, cielo.
// Le coordinate delle tele seguono la convenzione di three.js: v = 0 in basso, v = 1 in alto.
import * as THREE from './vendor/three.module.min.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Le barche delle scuole sono in places.js (boats); qui le loro livree: 'black' e 'white' Sportaction, 'marvelia'.

// Marvelia (Dongo): il blu della croce del guidone, l'arancione della "e" e l'azzurro del sito (logo di marvelia.it)
const MV = { navy: '#222e54', orange: '#e27d45', sky: '#4db1f4' };

/** Il guidone di Marvelia: bianco a coda di rondine, con la croce blu e al centro la "e" arancione rovesciata col
 *  gabbiano azzurro sopra. (x, y) = angolo in alto all'inferitura, h = altezza all'inferitura; largo 1,6 h. */
function drawBurgee(g, x, y, h) {
  const w = h * 1.6;
  g.save();
  g.translate(x, y);
  const shape = () => {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h * 0.3); g.lineTo(w * 0.8, h * 0.5); g.lineTo(w, h * 0.7); g.lineTo(0, h); g.closePath();
  };
  shape(); g.fillStyle = '#ffffff'; g.fill();
  g.save(); shape(); g.clip();
  g.fillStyle = MV.navy;
  g.fillRect(0, h * 0.4, w, h * 0.2);                     // braccio lungo della croce
  g.fillRect(w * 0.26, 0, h * 0.2, h);                     // braccio corto, vicino all'inferitura
  g.restore();
  shape(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = Math.max(1, h * 0.02); g.stroke();
  // la "e" rovesciata, arancione, sull'incrocio, e il gabbiano azzurro sopra
  const cx = w * 0.26 + h * 0.1, cy = h * 0.5;
  g.save(); g.translate(cx, cy); g.scale(-1, 1);
  g.font = `bold ${h * 0.62}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
  g.fillStyle = MV.orange; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('e', 0, h * 0.02);
  g.restore();
  g.strokeStyle = MV.sky; g.lineWidth = h * 0.05; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - h * 0.2, cy - h * 0.3); g.quadraticCurveTo(cx - h * 0.1, cy - h * 0.38, cx, cy - h * 0.29);
  g.quadraticCurveTo(cx + h * 0.1, cy - h * 0.38, cx + h * 0.2, cy - h * 0.3); g.stroke();
  g.restore();
}

/** Una parola centrata in (x, y), con la È nel colore della "e" del logo (MARVÈLIA); le altre lettere in base. */
function brandWord(g, text, x, y, base, accent = MV.orange) {
  const parts = text.split(/(È)/).filter(Boolean);
  let cx = x - parts.reduce((t, p) => t + g.measureText(p).width, 0) / 2;
  g.textAlign = 'left';
  for (const p of parts) { g.fillStyle = p === 'È' ? accent : base; g.fillText(p, cx, y); cx += g.measureText(p).width; }
}

// genoa della Protagonist 7.50 (certificato ORC): inferitura 8,70 m, base 3,83 m (LP 3,59)
const JIB_FOOT = 3.83, LUFF = 8.7;
/** Larghezza della randa (m) alla frazione f dell'inferitura: base 3,40, poi 2,98 / 2,35 / 1,40 / 0,82 a 1/4, 1/2, 3/4, 7/8
 *  e 0,20 in testa (certificato ORC: 18,15 m²). Interpolata dolcemente fra le misure. */
const MAIN_W = [[0, 3.40], [0.25, 2.98], [0.5, 2.35], [0.75, 1.40], [0.875, 0.82], [1, 0.20]];
/** Randa del J/70, dallo stesso certificato di classe: 15,44 m². */
export const J70_MAIN_W = [[0, 2.876], [0.25, 2.57], [0.5, 2.13], [0.75, 1.43], [0.875, 0.88], [1, 0.37]];
/** Randa del 470, dai limiti del regolamento di classe: 9,12 m². */
export const D470_MAIN_W = [[0, 2.6], [0.25, 2.33], [0.5, 1.79], [0.75, 1.05], [0.875, 0.61], [1, 0.14]];
/** Randa del Laser 4000: 10,8 m² su 6 m d'inferitura, molto allunata, con la testa a punta (proporzioni dal piano velico). */
/** La stessa randa nel taglio nuovo della classe 4000: penna squadrata. */
export const R4000_MAIN_W = [[0, 2.6], [0.25, 2.3], [0.5, 1.94], [0.75, 1.42], [0.9, 0.98], [1, 0.56]];
export const L4000_MAIN_W = [[0, 2.6], [0.25, 2.27], [0.5, 1.89], [0.75, 1.37], [0.9, 0.93], [1, 0.08]];
/** Randa del 49er: 16,1 m² su 7,1 m d'inferitura, stretta e alta, con la penna quadra. */
export const S49_MAIN_W = [[0, 2.62], [0.25, 2.55], [0.5, 2.4], [0.75, 2.05], [0.9, 1.62], [1, 1.12]];
/** Vela del Moth: 8,25 m² su 5,1 m d'inferitura sopra il boma, piena di stecche, con la penna quadra. */
export const MOTH_MAIN_W = [[0, 2.12], [0.25, 2.0], [0.5, 1.72], [0.75, 1.3], [0.9, 0.98], [1, 0.62]];
/** Vela dell'iQFOiL: 8 m² su 4,7 m d'inferitura, dal piede dell'albero; piu' larga all'altezza del boma, penna stretta e tonda. */
export const IQ_MAIN_W = [[0, 1.42], [0.1, 1.72], [0.2, 1.95], [0.27, 2.02], [0.4, 1.96], [0.55, 1.77], [0.7, 1.48], [0.85, 1.08], [0.95, 0.72], [1, 0.42]];
export function mainChord(f, W = MAIN_W) {
  const x = Math.min(1, Math.max(0, f));
  let i = 0;
  while (i < W.length - 2 && x > W[i + 1][0]) i++;
  const [f0, w0] = W[i], [f1, w1] = W[i + 1], t = (x - f0) / (f1 - f0);
  // Catmull-Rom tra i punti vicini, per una balumina senza spigoli
  const wm = (W[i - 1] ?? W[i])[1], wp = (W[i + 2] ?? W[i + 1])[1];
  return 0.5 * ((2 * w0) + (-wm + w1) * t + (2 * wm - 5 * w0 + 4 * w1 - wp) * t * t + (-wm + 3 * w0 - 3 * w1 + wp) * t * t * t);
}

/** Logo della scuola in alto sulla randa nera: si carica all'avvio, prima di disegnare le vele. */
let sailLogo = null;
export function loadSailLogo(url = 'img/logo-randa.png') {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { sailLogo = img; resolve(); };
    img.onerror = () => resolve();                     // senza logo la randa resta nera
    img.src = url;
  });
}

const J70_BLUE = '#1c2f7a', SERIF = '"Georgia", "Times New Roman", serif';
/** Vele del J/70: laminato bianco, stecche a tutta larghezza, finestre trasparenti in basso e la scritta J/70 in alto. */
function j70Sail(main) {
  const W = 512, H = 1024, [c, g] = canvas(W, H), yOf = (f) => H * (1 - f);
  g.fillStyle = '#f2f3f3'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(120,130,140,0.16)'; g.lineWidth = 1.5;
  for (let k = -6; k < 12; k++) { g.beginPath(); g.moveTo(W, H); g.lineTo(W * k / 6, 0); g.moveTo(0, H); g.lineTo(W * (k + 3) / 6, 0); g.stroke(); }
  g.fillStyle = '#c9cccf'; for (let k = 1; k < 7; k++) g.fillRect(0, H * k / 7, W, 2);
  g.fillStyle = '#23252a'; for (const f of main ? [0.24, 0.47, 0.7, 0.86] : [0.14, 0.36, 0.6, 0.8]) g.fillRect(6, yOf(f), W - 12, 6);
  g.fillStyle = '#d5d7d9'; g.fillRect(0, 0, 9, H); g.fillRect(W - 8, 0, 8, H); g.fillRect(0, H - 14, W, 14);
  g.fillStyle = 'rgba(120,140,155,0.6)';
  const quad = (p) => { g.beginPath(); p.forEach(([u, f], i) => g[i ? 'lineTo' : 'moveTo'](W * u, yOf(f))); g.closePath(); g.fill(); };
  if (main) { quad([[0.22, 0.05], [0.66, 0.03], [0.24, 0.1]]); quad([[0.08, 0.3], [0.2, 0.3], [0.17, 0.36], [0.08, 0.36]]); quad([[0.23, 0.3], [0.34, 0.3], [0.27, 0.36], [0.21, 0.36]]); }
  else { quad([[0.22, 0.05], [0.6, 0.03], [0.55, 0.08], [0.22, 0.1]]); quad([[0.2, 0.17], [0.55, 0.17], [0.2, 0.27]]); }
  if (main) {
    // la tela segue la corda: si allarga il disegno per restare proporzionato
    const pxH = H / 7.97, wide = (W / mainChord(0.78, J70_MAIN_W)) / pxH;
    g.save(); g.translate(W * 0.5, yOf(0.78)); g.scale(wide, 1);
    g.fillStyle = J70_BLUE; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${0.5 * pxH}px ${SERIF}`; g.fillText('J/70', 0, 0);
    g.restore();
    g.fillStyle = '#e31f1f'; for (const f of [0.24, 0.47, 0.7, 0.86]) g.fillRect(W - 34, yOf(f) - 8, 34, 5);
  }
  return tex(c);
}

/** Vele del 470: tela bianca coi ferzi orizzontali, tre stecche corte (quella in alto a tutta larghezza), finestra in basso
 *  e l'insegna di classe sotto la stecca alta. */
function d470Sail(main) {
  const W = 512, H = 1024, [c, g] = canvas(W * 2, H), yOf = (f) => H * (1 - f);
  g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, W * 2, H);
  g.fillStyle = '#dcdcd6'; for (let k = 1; k < 8; k++) g.fillRect(0, H * k / 8, W * 2, 3);
  for (const back of [false, true]) {
    // a sinistra la faccia di sopravento, a destra l'altra: x = distanza dall'inferitura (0...1)
    const X = (x) => back ? W * 2 - W * x : W * x, rect = (x0, x1, y, h) => g.fillRect(Math.min(X(x0), X(x1)), y, W * (x1 - x0), h);
    g.fillStyle = '#b9bcbd';
    if (main) for (const [f, from] of [[0.28, 0.66], [0.53, 0.6], [0.77, 0]]) rect(from, 1, yOf(f), 8);
    g.fillStyle = '#dedfdd'; rect(0, 0.02, 0, H); rect(0.985, 1, 0, H); rect(0, 1, H - 14, 14);
    g.fillStyle = 'rgba(120,150,170,0.55)';
    if (main) rect(0.12, 0.54, yOf(0.1), H * 0.065); else rect(0.28, 0.72, yOf(0.17), H * 0.08);
    if (!main) continue;
    // la tela segue la corda: si allarga il disegno per restare proporzionato
    const pxH = H / 5.7, put = (text, f, size, color, font) => {
      g.save(); g.translate(X(0.52), yOf(f)); g.scale((W / mainChord(f, D470_MAIN_W)) / pxH, 1);
      g.font = `${font} ${size * pxH}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 0, 0); g.restore();
    };
    put('470', 0.695, 0.42, '#16181c', 'italic 900');
    put('ITA', 0.6, 0.28, '#1c2f7a', 'bold');
  }
  return tex(c);
}

/** Vele del Laser 4000: randa di pellicola con la trama di fibre e i ferzi a raggiera dalla bugna, cinque stecche a tutta
 *  larghezza e nastro rosso sulla balumina; fiocco bianco col nome in rosso e la finestra in basso. */
function l4000Sail(main) {
  const W = 512, H = 1024, [c, g] = canvas(W * 2, H), yOf = (f) => H * (1 - f), RED = '#d3202e';
  g.fillStyle = main ? '#dfe5e8' : '#f6f6f3'; g.fillRect(0, 0, W * 2, H);
  for (const back of [false, true]) {
    const X = (x) => back ? W * 2 - W * x : W * x, rect = (x0, x1, y, h) => g.fillRect(Math.min(X(x0), X(x1)), y, W * (x1 - x0), h);
    const line = (x0, f0, x1, f1) => { g.beginPath(); g.moveTo(X(x0), yOf(f0)); g.lineTo(X(x1), yOf(f1)); g.stroke(); };
    g.save(); g.beginPath(); g.rect(back ? W : 0, 0, W, H); g.clip();
    if (main) {
      g.strokeStyle = 'rgba(85,95,105,0.22)'; g.lineWidth = 1;
      for (let k = -20; k < 40; k++) { line(k / 20, 0, k / 20 + 0.9, 1); line(k / 20, 0, k / 20 - 0.9, 1); }
      g.strokeStyle = 'rgba(70,80,90,0.5)'; g.lineWidth = 2;
      for (const f of [0.08, 0.2, 0.33, 0.47, 0.6]) line(1, 0, 0, f);
      for (const x of [0.2, 0.5, 0.8]) { line(x, 0.6, 0.5, 1); line(1, 0, x, 0.6); }
      g.fillStyle = 'rgba(150,160,168,0.55)'; rect(0, 0.12, 0, H);
      g.fillStyle = 'rgba(200,206,210,0.9)'; g.beginPath(); g.moveTo(X(1), H); g.lineTo(X(0.82), H); g.quadraticCurveTo(X(0.84), yOf(0.09), X(1), yOf(0.1)); g.fill();
    } else {
      g.strokeStyle = 'rgba(120,120,115,0.45)'; g.lineWidth = 2;
      for (let k = 1; k < 8; k++) line(0, k / 8, 1, k / 8 - 0.02);
    }
    g.restore();
    g.fillStyle = '#4a525a';
    if (main) for (const f of [0.17, 0.36, 0.55, 0.73, 0.9]) rect(0, 1, yOf(f), 6); else for (const f of [0.42, 0.62, 0.8]) rect(0.55, 1, yOf(f), 4);
    g.fillStyle = main ? RED : '#dadad5'; rect(0.982, 1, 0, H); g.fillStyle = '#d5d8da'; rect(0, 1, H - 12, 12); rect(0, 0.02, 0, H);
    // la tela segue la corda, che si stringe salendo: si allarga il disegno per restare proporzionato
    const tall = main ? 6.05 : 4.6, pxH = H / tall, wide = (f) => main ? mainChord(f, L4000_MAIN_W) : 1.72 * (1 - f) + 0.05;
    const put = (text, f, size, color, font, x = 0.52) => {
      g.save(); g.translate(X(x), yOf(f)); g.scale((W / wide(f)) / pxH, 1);
      g.font = `${font} ${size * pxH}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 0, 0); g.restore();
    };
    if (main) { put('4000', 0.815, 0.3, '#20242a', 'italic 900'); put('ITA', 0.655, 0.3, '#20242a', 'bold'); put('4313', 0.6, 0.3, '#20242a', 'bold'); } else {
      put('LASER', 0.29, 0.2, RED, 'italic 900', 0.5); put('4000', 0.243, 0.2, RED, 'italic 900', 0.5);
      g.fillStyle = 'rgba(95,110,125,0.6)'; rect(0.25, 0.75, yOf(0.155), H * 0.028);
    }
  }
  return tex(c);
}

/** Gennaker del Laser 4000: turchese in tinta unita, coi ferzi a raggiera che si vedono in trasparenza. */
function l4000Kite() {
  const W = 1024, H = 1024, [c, g] = canvas(W, H);
  const sh = g.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, '#1fa3c4'); sh.addColorStop(0.5, '#35bfdc'); sh.addColorStop(1, '#23abcb');
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(4,70,95,0.4)'; g.lineWidth = 3;
  const ray = (x, y, pts) => { for (const [a, b] of pts) { g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); } };
  for (let k = 0; k <= 8; k++) ray(W * k / 8, 0, [[W * k / 8, H * 0.55]]);
  for (let k = 1; k < 6; k++) { ray(0, H, [[W * k / 6, H * 0.55]]); ray(W, H, [[W * k / 6, H * 0.55]]); }
  for (const y of [0.3, 0.55]) { g.beginPath(); g.moveTo(0, H * y); g.lineTo(W, H * y); g.stroke(); }
  g.fillStyle = '#0f6f8c'; for (const [x, y, r] of [[0, H, 120], [W, H, 120]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#f7f9fa'; g.fillRect(0, 0, 9, H); g.fillRect(W - 9, 0, 9, H); g.fillRect(0, H - 12, W, 12);
  return tex(c);
}

/** La scritta 4000 della classe: 4 rosso e tre zeri larghi e squadrati, tutto inclinato. h = altezza in unita' del disegno, centrata. */
function word4000(g, h, four = '#e0182d', zeros = '#17181b') {
  g.save(); g.transform(1, 0, -0.22, 1, 0, 0); g.translate(-2.05 * h, -h / 2);
  g.lineWidth = 0.24 * h; g.lineJoin = 'round'; g.lineCap = 'butt';
  g.strokeStyle = four; g.beginPath(); g.moveTo(0.62 * h, 0.08 * h); g.lineTo(0.12 * h, 0.66 * h); g.lineTo(0.98 * h, 0.66 * h); g.moveTo(0.68 * h, 0); g.lineTo(0.68 * h, h); g.stroke();
  g.strokeStyle = zeros;
  for (let k = 0; k < 3; k++) { g.beginPath(); g.roundRect((1.2 + k * 1.0) * h, 0.12 * h, 0.76 * h, 0.76 * h, 0.2 * h); g.stroke(); }
  g.restore();
}

/** Vele nuove della classe 4000 (taglio Rooster): randa di pellicola trasparente coi ferzi a raggiera dalla bugna e dalla penna
 *  e quattro stecche; il numero e' leggibile da un lato e rovesciato dall'altro, uno sotto l'altro. Fiocco bianco a ferzi
 *  orizzontali. La trasparenza sta nella tela (alfa), cosi' stecche, rinforzi e scritte restano pieni. */
function r4000Sail(main) {
  const W = 512, H = 1024, [c, g] = canvas(W * 2, H), yOf = (f) => H * (1 - f), RED = '#e0182d', INK = '#17181b';
  g.clearRect(0, 0, W * 2, H); g.fillStyle = main ? 'rgba(214,226,234,0.3)' : '#f7f8f7'; g.fillRect(0, 0, W * 2, H);
  for (const back of [false, true]) {
    const X = (x) => back ? W * 2 - W * x : W * x, rect = (x0, x1, y, h) => g.fillRect(Math.min(X(x0), X(x1)), y, W * (x1 - x0), h);
    const line = (x0, f0, x1, f1) => { g.beginPath(); g.moveTo(X(x0), yOf(f0)); g.lineTo(X(x1), yOf(f1)); g.stroke(); };
    g.save(); g.beginPath(); g.rect(back ? W : 0, 0, W, H); g.clip();
    if (main) {
      // ferzi: dalla bugna fin sotto la terza stecca, poi dalla penna; la striscia lungo l'inferitura e' a parte
      g.strokeStyle = 'rgba(40,50,60,0.6)'; g.lineWidth = 2;
      for (const f of [0.04, 0.12, 0.22, 0.34, 0.48, 0.64]) line(1, 0.02, 0.12, f);
      for (const x of [0.3, 0.52, 0.76]) { line(1, 0.02, x, 0.71); line(x, 0.71, 0.1 + x * 0.5, 1); }
      line(0.12, 0, 0.12, 0.64); line(0.12, 0.64, 0.2, 0.71); line(0.2, 0.71, 0.1, 1);
      g.fillStyle = 'rgba(70,80,90,0.55)'; g.beginPath(); g.moveTo(X(1), H); g.lineTo(X(0.84), H); g.quadraticCurveTo(X(0.86), yOf(0.1), X(1), yOf(0.11)); g.fill();
      g.beginPath(); g.moveTo(X(0), H); g.lineTo(X(0.12), H); g.lineTo(X(0.12), yOf(0.055)); g.lineTo(X(0), yOf(0.065)); g.fill();
      g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(1), 0); g.lineTo(X(0), yOf(0.9)); g.fill();
      g.strokeStyle = '#2a2f35'; g.lineWidth = 9;
      for (const [a, b] of [[0.235, 0.265], [0.49, 0.515], [0.7, 0.725], [0.855, 0.885]]) line(0, a, 1, b);
    } else {
      g.strokeStyle = 'rgba(120,125,130,0.55)'; g.lineWidth = 2;
      for (const f of [0.06, 0.13, 0.2, 0.39, 0.6, 0.81]) line(0, f, 1, f + 0.012);
    }
    g.restore();
    g.fillStyle = main ? 'rgba(60,68,76,0.9)' : '#d9dcde'; rect(0.985, 1, 0, H); rect(0, 1, H - 8, 8);
    g.fillStyle = main ? 'rgba(235,238,240,0.95)' : '#d9dcde'; rect(0, 0.025, 0, H);
    // la tela segue la corda, che si stringe salendo: si allarga il disegno per restare proporzionato
    const tall = main ? 6.05 : 4.6, pxH = H / tall, wide = (f) => main ? mainChord(f, R4000_MAIN_W) : 1.72 * (1 - f) + 0.05;
    const at = (f, x, flip, draw) => { g.save(); g.translate(X(x), yOf(f)); g.scale((W / wide(f)) / pxH * (flip ? -1 : 1), 1); draw(); g.restore(); };
    const put = (text, f, flip, color = INK) => at(f, 0.55, flip, () => {
      g.font = `bold ${0.3 * pxH}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0);
    });
    if (main) {
      at(0.79, 0.5, back, () => word4000(g, 0.2 * pxH));
      put('ITA', 0.655, !back); put('ITA', 0.6, back); put('4683', 0.455, !back, RED); put('4683', 0.4, back, RED);
    } else {
      at(0.27, 0.5, false, () => word4000(g, 0.2 * pxH));
      g.fillStyle = 'rgba(110,125,140,0.6)'; rect(0.25, 0.72, yOf(0.175), H * 0.03);
      g.fillStyle = RED; rect(0.1, 0.17, yOf(0.075), H * 0.026);
    }
  }
  return tex(c);
}

/** Gennaker della versione 4000: azzurro in tinta unita, ferzi a raggiera, inferitura bianca, rinforzi piu' scuri e un quadratino rosso alla mura. */
function r4000Kite() {
  const W = 1024, H = 1024, [c, g] = canvas(W, H), AZURE = '#1b9fdc';
  g.fillStyle = AZURE; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(5,60,110,0.4)'; g.lineWidth = 3;
  const line = (a, b, p, q) => { g.beginPath(); g.moveTo(W * a, H * b); g.lineTo(W * p, H * q); g.stroke(); };
  for (let k = 0; k <= 7; k++) line(k / 7, 0, k / 7, 0.48);
  line(0, 0.48, 1, 0.48); line(0.5, 0.48, 0.5, 1);
  for (const x of [0.12, 0.25, 0.38]) { line(0, 1, x, 0.48); line(1, 1, 1 - x, 0.48); }
  for (const y of [0.6, 0.72, 0.84]) { line(0, 1, 0.5, y); line(1, 1, 0.5, y); }
  // rinforzi: ai due angoli bassi, in penna e i tre tondi dove passa la cima di recupero
  g.fillStyle = 'rgba(8,70,150,0.55)';
  for (const [x, y, r] of [[0, 1, 0.11], [1, 1, 0.11], [0.5, 0.36, 0.024], [0.5, 0.56, 0.024], [0.5, 0.76, 0.024]]) { g.beginPath(); g.arc(W * x, H * y, W * r, 0, 2 * Math.PI); g.fill(); }
  g.fillRect(0, 0, W, H * 0.05);
  for (const x of [0.12, 0.88]) { g.fillStyle = '#e0182d'; g.fillRect(W * x - 20, H * 0.85, 40, 40); }
  g.fillStyle = '#f4f7f8'; g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H); g.fillStyle = '#0f78b4'; g.fillRect(0, H - 10, W, 10);
  return tex(c);
}

/** Vele del 49er di oggi: laminato nero con le stecche verdi fluorescenti per tutta la larghezza, le finestre trasparenti in basso, il
 *  tricolore e ITA in alto. Le finestre della randa stanno nell'alfa del disegno. */
function s49Sail(main) {
  const W = main ? 1024 : 768, H = main ? 2048 : 1536, [c, g] = canvas(W * 2, H), yOf = (f) => H * (1 - f), GREEN = '#8df02a', slope = main ? 0.022 : 0.015;
  const tall = main ? 7.1 : 5.4, pxH = H / tall, wide = (f) => main ? mainChord(f, S49_MAIN_W) : 1.62 * (1 - f) + 0.05;
  const battens = main ? [0.14, 0.29, 0.44, 0.59, 0.735, 0.87] : [0.19, 0.42, 0.65];
  for (const back of [false, true]) {
    const X = (x) => back ? W * 2 - W * x : W * x, line = (x0, f0, x1, f1) => { g.beginPath(); g.moveTo(X(x0), yOf(f0)); g.lineTo(X(x1), yOf(f1)); g.stroke(); };
    const poly = (P, col) => { g.beginPath(); P.forEach(([x, f], k) => k ? g.lineTo(X(x), yOf(f)) : g.moveTo(X(x), yOf(f))); g.closePath(); g.fillStyle = col; g.fill(); };
    g.save(); g.beginPath(); g.rect(back ? W : 0, 0, W, H); g.clip();
    const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, '#1f2328'); sh.addColorStop(1, '#2b3037'); g.fillStyle = sh; g.fillRect(0, 0, W * 2, H);
    // ferzi alternati, trama incrociata del laminato e fibre che partono da bugna e penna
    [0, ...battens, 1].forEach((f, k, a) => { if (k % 2) poly([[0, a[k - 1]], [1, a[k - 1] + slope], [1, f + slope], [0, f]], 'rgba(255,255,255,0.025)'); });
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,0.045)'; for (let k = -30; k < 60; k++) { line(0, k / 60, 1, k / 60 + 0.3); line(0, k / 60 + 0.3, 1, k / 60); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.075)'; for (let k = 1; k < 22; k++) line(1, 0, 0, k / 20); for (let k = 0; k <= 12; k++) line(main ? 0.6 : 0.5, 1, k / 12, 0.3);
    // finestra: sulla randa e' grande e curva, davanti in basso; sul fiocco un trapezio al piede
    const win = () => {
      g.beginPath();
      if (main) { g.moveTo(X(0.06), yOf(0.014)); g.lineTo(X(0.7), yOf(0.014)); g.bezierCurveTo(X(0.62), yOf(0.06), X(0.46), yOf(0.118), X(0.24), yOf(0.128)); g.lineTo(X(0.06), yOf(0.128)); }
      else { g.moveTo(X(0.12), yOf(0.035)); g.lineTo(X(0.74), yOf(0.035)); g.quadraticCurveTo(X(0.7), yOf(0.12), X(0.56), yOf(0.165)); g.lineTo(X(0.14), yOf(0.165)); }
      g.closePath();
    };
    win(); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.restore(); g.fillStyle = 'rgba(178,198,208,0.3)'; g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(235,242,246,0.28)'; g.lineWidth = 1.5; for (let k = -8; k < 14; k++) { line(0, k / 60, 1, k / 60 + 0.24); line(0, k / 60 + 0.24, 1, k / 60); } g.restore();
    win(); g.strokeStyle = '#14161a'; g.lineWidth = 10; g.stroke();
    // rinforzo di bugna a raggiera, con le costole chiare
    const R = main ? 0.27 : 0.24, ry = R * wide(0) * pxH;
    for (const [k, al] of [[1.25, 0.5], [1, 1]]) { g.fillStyle = `rgba(14,16,20,${al})`; g.beginPath(); g.ellipse(X(1), yOf(0), W * R * k, ry * k, 0, 0, 2 * Math.PI); g.fill(); }
    g.strokeStyle = 'rgba(200,208,214,0.32)'; g.lineWidth = 3; for (let k = 1; k < 9; k++) { const a = k / 9 * Math.PI / 2; g.beginPath(); g.moveTo(X(1 - 0.04 * Math.cos(a)), H - ry * 0.15 * Math.sin(a)); g.lineTo(X(1 - R * Math.cos(a)), H - ry * Math.sin(a)); g.stroke(); }
    if (main) {
      // bandiera a tutta corda fra due stecche
      ['#1f9a4a', '#f4f5f4', '#d3232f'].forEach((col, k) => { const a = k / 3, d = (k + 1) / 3; poly([[a, 0.735 + slope * a], [d, 0.735 + slope * d], [d, 0.87 + slope * d], [a, 0.87 + slope * a]], col); });
      g.fillStyle = 'rgba(214,221,226,0.85)'; g.beginPath(); g.ellipse(X(0.075), yOf(0.405), W * 0.035, H * 0.02, 0, 0, 2 * Math.PI); g.fill();      // rinforzo dove la vela tocca la crocetta
    }
    // stecche verdi nelle loro tasche
    for (const f of battens) { g.strokeStyle = '#111317'; g.lineWidth = main ? 26 : 20; line(0, f, 1, f + slope); g.strokeStyle = GREEN; g.lineWidth = main ? 9 : 7; line(0.01, f, 0.985, f + slope); }
    // bordi
    g.fillStyle = '#111317'; const rect = (x0, x1, y, h) => g.fillRect(Math.min(X(x0), X(x1)), y, W * (x1 - x0), h); rect(0, main ? 0.045 : 0.03, 0, H); rect(0.98, 1, 0, H); rect(0, 1, H - 16, 16); rect(0, 1, 0, 22);
    // filetti: due file sul fiocco, tre in balumina sulla randa
    g.lineWidth = 6; for (const f of main ? [0.36, 0.66, 0.93] : [0.28, 0.52, 0.76]) { g.strokeStyle = back ? '#35c257' : '#ee3340'; if (main) line(0.93, f, 0.995, f + 0.002); else line(0.12, f, 0.3, f - 0.004); }
    g.restore();
    // la tela segue la corda, che si stringe salendo: si allarga il disegno per restare proporzionato
    const put = (text, f, h, font, color, x = 0.52, turn = 0) => { g.save(); g.translate(X(x), yOf(f)); g.scale((W / wide(f)) / pxH, 1); g.rotate(turn); g.font = `${font} ${h * pxH}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0); g.restore(); };
    if (main) { put('49er', 0.945, 0.36, 'italic 900', GREEN, 0.5, back ? -Math.PI / 2 : Math.PI / 2); put('ITA', 0.672, 0.6, 'bold', '#f4f5f4', 0.56); }
    else put('49er', 0.31, 0.27, 'italic 900', GREEN, 0.5);
  }
  return tex(c);
}

/** Puntini in rilievo dell'antiscivolo, grigio chiaro. */
function dots(g, x, y, w, h, base = '#bcc2c7') {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 14); g.clip(); g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let j = 0; j * 7 < h; j++) for (let i = 0; i * 8 < w; i++) { g.fillStyle = 'rgba(70,78,86,0.4)'; g.fillRect(x + i * 8 + (j % 2) * 4, y + j * 7, 3, 3); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + i * 8 + (j % 2) * 4, y + j * 7 - 1, 3, 1); }
  g.restore();
}
export function gripTexture() { const [c, g] = canvas(192, 1024); g.fillStyle = '#e4e7e8'; g.fillRect(0, 0, 192, 1024); dots(g, 6, 6, 180, 1012); return tex(c); }

/** Ala del 49er: pannello bianco con le zone antiscivolo e le giunte. u da scafo a bordo, v da prua (in alto) a poppa. */
export function s49Wing() {
  const W = 512, H = 1536, [c, g] = canvas(W, H);
  g.fillStyle = '#f4f5f5'; g.fillRect(0, 0, W, H);
  for (const [y, h] of [[0.05, 0.27], [0.345, 0.27], [0.64, 0.2]]) { dots(g, W * 0.13, H * y, W * 0.5, H * h, '#ccd1d5'); }
  g.strokeStyle = 'rgba(90,98,106,0.35)'; g.lineWidth = 3; g.strokeRect(W * 0.08, H * 0.03, W * 0.6, H * 0.84);
  g.fillStyle = 'rgba(120,128,136,0.25)'; g.fillRect(0, 0, 14, H);
  return tex(c);
}

/** Vela del Moth: pellicola grigia trasparente con la trama dei fili, tasca d'albero nera, stecche passanti, rinforzi scuri in
 *  penna, bugna e lungo la base. Il nome della classe e la nazione, senza numero. */
function mothSail() {
  const W = 1024, H = 2048, [c, g] = canvas(W * 2, H), pxH = H / 5.12, yOf = (f) => H * (1 - f);
  const chord = (f) => mainChord(f, MOTH_MAIN_W), slope = 0.018;               // le stecche salgono un po' verso la balumina
  const battens = [0.13, 0.265, 0.4, 0.535, 0.67, 0.8, 0.915];
  for (const back of [false, true]) {
    const X = (x) => back ? W * 2 - W * x : W * x, line = (x0, f0, x1, f1) => { g.beginPath(); g.moveTo(X(x0), yOf(f0)); g.lineTo(X(x1), yOf(f1)); g.stroke(); };
    const path = (P) => { g.beginPath(); P.forEach(([x, f], k) => k ? g.lineTo(X(x), yOf(f)) : g.moveTo(X(x), yOf(f))); g.closePath(); };
    const poly = (P, col) => { path(P); g.fillStyle = col; g.fill(); };
    g.save(); g.beginPath(); g.rect(back ? W : 0, 0, W, H); g.clip();
    // laminato grigio fumo, un po' diverso da un ferzo all'altro
    g.fillStyle = 'rgba(112,122,130,0.62)'; g.fillRect(0, 0, W * 2, H);
    [0, ...battens, 1].forEach((f, k, a) => { if (k && k % 2) poly([[0, a[k - 1]], [1, a[k - 1] + slope], [1, f + slope], [0, f]], 'rgba(150,160,168,0.2)'); });
    // trama incrociata del laminato e fibre che corrono lungo gli sforzi
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(22,27,32,0.2)';
    for (let k = -30; k < 60; k++) { line(0, k / 60, 1, k / 60 + 0.34); line(0, k / 60 + 0.34, 1, k / 60); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(18,22,26,0.36)';
    for (let k = 0; k <= 26; k++) line(1, 0, 0.05, k / 26);
    for (let k = 0; k <= 18; k++) line(0.6, 1, k / 18, 0);
    const dark = 'rgba(22,24,28,0.96)';
    // rinforzi agli angoli, a scalini tondi
    for (const [r, al] of [[0.34, 0.35], [0.26, 0.55], [0.18, 0.96]]) { g.fillStyle = `rgba(22,24,28,${al})`; g.beginPath(); g.ellipse(X(1), yOf(0), W * r, H * r * 0.42, 0, 0, 2 * Math.PI); g.fill(); g.beginPath(); g.ellipse(X(0.1), yOf(0), W * r, H * r * 0.36, 0, 0, 2 * Math.PI); g.fill(); }
    poly([[0, 1], [1, 1], [1, 0.965], [0.45, 0.945], [0, 0.93]], dark);
    // tasca d'inferitura larga 22 cm a ogni quota, balumina e base bordate
    const edge = Array.from({ length: 21 }, (_, k) => [0.22 * (1 - 0.35 * k / 20) / chord(k / 20), k / 20]); poly([[0, 0], ...edge, [0, 1]], dark);
    poly([[0.982, 0], [1, 0], [1, 1], [0.965, 1]], dark); poly([[0, 0], [1, 0], [1, 0.012], [0, 0.012]], dark);
    // finestre trasparenti in basso
    g.globalCompositeOperation = 'destination-out'; const win = [[0.3, 0.035], [0.72, 0.035], [0.66, 0.108], [0.34, 0.1]], win2 = [[0.3, 0.16], [0.68, 0.17], [0.62, 0.235], [0.33, 0.225]];
    for (const w of [win, win2]) poly(w, 'rgba(0,0,0,0.8)'); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = dark; g.lineWidth = 9; g.lineJoin = 'round'; for (const w of [win, win2]) { path(w); g.stroke(); }
    // fascia bianca col nome della classe
    poly([[0, 0.408], [1, 0.408 + slope], [1, 0.527 + slope], [0, 0.527]], 'rgba(244,246,247,0.95)'); poly([[0, 0], ...edge, [0, 1]], dark);
    // stecche passanti, piu' quelle corte sulla balumina
    for (const f of battens) { g.strokeStyle = dark; g.lineWidth = 17; line(0.02, f, 1, f + slope); g.strokeStyle = 'rgba(96,102,110,0.8)'; g.lineWidth = 2; line(0.06, f + 0.0018, 0.98, f + slope + 0.0018); }
    g.strokeStyle = dark; g.lineWidth = 12; for (const f of [0.332, 0.602, 0.735, 0.858]) line(0.8, f + slope * 0.8, 1, f + slope);
    // filetti segnavento
    g.lineWidth = 5; for (const [x, f] of [[0.42, 0.33], [0.42, 0.6], [0.5, 0.86]]) { g.strokeStyle = back ? '#35b257' : '#e0303c'; line(x, f, x + 0.12, f - 0.004); }
    g.restore();
    const put = (text, f, h, font, color, x) => { g.save(); g.translate(X(x), yOf(f)); g.scale((W / chord(f)) / pxH, 1); g.font = `${font} ${h * pxH}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0); g.restore(); };
    put('MOTH', 0.476, 0.46, 'italic 900', '#d3202e', 0.56); put('ITA', 0.615, 0.42, 'bold', '#f3f5f6', 0.52);
  }
  return tex(c);
}

/** Vela dell'iQFOiL: tasca arancio, pannelli alti rosso scuro trasparente, in basso pellicola quasi incolore coi fili, stecche
 *  arancio passanti; tricolore, nazione e nome della classe. */
function iqSail() {
  const W = 1024, H = 2048, [c, g] = canvas(W * 2, H), pxH = H / 4.71, yOf = (f) => H * (1 - f), chord = (f) => mainChord(f, IQ_MAIN_W);
  const battens = [0.105, 0.225, 0.36, 0.5, 0.64, 0.78, 0.9], drop = 0.022;            // le stecche scendono un po' verso la balumina
  const orange = 'rgba(232,74,28,0.97)';
  for (const back of [false, true]) {
    const X = (x) => back ? W * 2 - W * x : W * x, line = (x0, f0, x1, f1) => { g.beginPath(); g.moveTo(X(x0), yOf(f0)); g.lineTo(X(x1), yOf(f1)); g.stroke(); };
    const path = (P) => { g.beginPath(); P.forEach(([x, f], k) => k ? g.lineTo(X(x), yOf(f)) : g.moveTo(X(x), yOf(f))); g.closePath(); };
    const poly = (P, col) => { path(P); g.fillStyle = col; g.fill(); };
    g.save(); g.beginPath(); g.rect(back ? W : 0, 0, W, H); g.clip();
    g.fillStyle = 'rgba(176,194,206,0.3)'; g.fillRect(0, 0, W * 2, H);
    poly([[0, 0.5], [1, 0.5 - drop], [1, 1], [0, 1]], 'rgba(150,20,26,0.86)');
    poly([[0, 0.64], [1, 0.64 - drop], [1, 0.78 - drop], [0, 0.78]], 'rgba(196,34,32,0.35)');
    poly([[0, 0], [1, 0], [1, 0.105 - drop], [0, 0.105]], 'rgba(214,58,30,0.5)');
    // fili della pellicola
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(240,246,250,0.34)';
    for (let k = -40; k < 60; k++) { line(0, k / 56, 1, k / 56 + 0.3); line(0, k / 56 + 0.3, 1, k / 56); }
    g.strokeStyle = 'rgba(30,36,42,0.2)'; g.lineWidth = 2;
    for (let k = 0; k <= 20; k++) line(1, 0.27, 0.05, k / 20);
    // rinforzo alla bugna, all'altezza del boma, e in penna
    for (const [r, al] of [[0.26, 0.3], [0.18, 0.55], [0.11, 0.95]]) { g.fillStyle = `rgba(210,48,26,${al})`; g.beginPath(); g.ellipse(X(1), yOf(0.268), W * r, H * r * 0.42, 0, 0, 2 * Math.PI); g.fill(); }
    poly([[0, 1], [1, 1], [1, 0.95], [0.4, 0.93], [0, 0.92]], orange);
    // la tasca, larga 24 cm in basso e 12 in alto, e la finestra per il boma
    const edge = Array.from({ length: 25 }, (_, k) => [0.25 * (1 - 0.5 * k / 24) / chord(k / 24), k / 24]);
    poly([[0, 0], ...edge, [0, 1]], orange);
    g.strokeStyle = 'rgba(255,150,90,0.8)'; g.lineWidth = 6; g.beginPath(); edge.forEach(([x, f], k) => k ? g.lineTo(X(x), yOf(f)) : g.moveTo(X(x), yOf(f))); g.stroke();
    poly([[0.976, 0], [1, 0], [1, 1], [0.955, 1]], orange); poly([[0, 0], [1, 0], [1, 0.016], [0, 0.016]], orange);
    for (const f of battens) { g.strokeStyle = orange; g.lineWidth = 20; line(0.02, f, 1, f - drop); g.strokeStyle = 'rgba(255,190,150,0.7)'; g.lineWidth = 3; line(0.1, f + 0.002, 0.98, f - drop + 0.002); }
    g.strokeStyle = 'rgba(24,26,30,0.9)'; g.lineWidth = 9; for (const f of [0.165, 0.43, 0.57, 0.71]) line(0.86, f - drop * 0.86, 1, f - drop);
    // tricolore fra due stecche in alto
    ['#118a43', '#f3f4f3', '#cf2730'].forEach((col, k) => poly([[0.3 + k * 0.2, 0.775 - drop * 0.4], [0.5 + k * 0.2, 0.775 - drop * 0.6], [0.5 + k * 0.2, 0.715 - drop * 0.6], [0.3 + k * 0.2, 0.715 - drop * 0.4]], col));
    g.lineWidth = 5; for (const [x, f] of [[0.45, 0.31], [0.45, 0.56]]) { g.strokeStyle = back ? '#35b257' : '#ffffff'; line(x, f, x + 0.12, f - 0.004); }
    g.restore();
    const put = (text, f, h, font, color, x, ink) => { g.save(); g.translate(X(x), yOf(f)); g.scale((W / chord(f)) / pxH, 1); g.font = `${font} ${h * pxH}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (ink) { g.strokeStyle = ink; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeText(text, 0, 0); } g.fillStyle = color; g.fillText(text, 0, 0); g.restore(); };
    put('ITA', 0.6, 0.34, 'bold', '#f5f6f6', 0.6, '#17191d'); put('iQFOiL', 0.42, 0.38, 'italic 900', '#17191d', 0.57, 'rgba(245,246,246,0.9)');
  }
  return tex(c);
}

/** Coperta dell'iQFOiL: prua azzurra e bianca, antisdrucciolo scuro dal piede dell'albero a poppa, nome della classe. u di traverso, v da poppa a prua. */
export function iqDeck() {
  const W = 512, H = 1184, [c, g] = canvas(W, H);
  g.fillStyle = '#e4e9ec'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1689c4'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.2); g.quadraticCurveTo(W / 2, H * 0.34, 0, H * 0.2); g.fill();
  g.fillStyle = '#12304c'; g.fillRect(0, H * 0.37, W, H * 0.63);
  g.fillStyle = '#20242a'; for (const x of [0.03, 0.55]) { g.beginPath(); g.roundRect(W * x, H * 0.6, W * 0.42, H * 0.38, 28); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 3; for (let y = H * 0.61; y < H * 0.975; y += 12) for (const x of [0.05, 0.57]) { g.beginPath(); g.moveTo(W * x, y); g.lineTo(W * (x + 0.38), y); g.stroke(); }
  g.fillStyle = '#e8501e'; g.fillRect(0, H * 0.365, W, 12);
  g.save(); g.translate(W / 2, H * 0.3); g.font = 'italic 900 84px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#12304c'; g.fillText('iQFOiL', 0, 14); g.restore();
  return tex(c);
}

/** Rete delle ali del Moth: tessuto chiaro a maglia fitta, cuciture e bordi scuri. u da scafo a bordo, v da prua a poppa. */
export function mothNet() {
  const W = 512, H = 768, [c, g] = canvas(W, H);
  g.fillStyle = '#cfd4d7'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(60,68,76,0.28)'; for (let y = 0; y < H; y += 6) for (let x = (y / 6 % 2) * 3; x < W; x += 6) g.fillRect(x, y, 2, 2);
  g.fillStyle = 'rgba(40,46,52,0.88)'; g.fillRect(0, 0, 26, H); g.fillRect(W - 44, 0, 44, H); g.fillRect(0, 0, W, 20); g.fillRect(0, H - 34, W, 34);
  g.strokeStyle = 'rgba(70,78,86,0.75)'; g.lineWidth = 3; for (const [a, b, p, q] of [[0, 0.42, 1, 0.2], [0, 0.42, 1, 0.8]]) { g.beginPath(); g.moveTo(W * a, H * b); g.lineTo(W * p, H * q); g.stroke(); }
  // zona ruvida dove si appoggiano i piedi e ci si siede
  g.fillStyle = 'rgba(38,43,49,0.8)'; g.beginPath(); g.roundRect(W * 0.2, H * 0.3, W * 0.3, H * 0.52, 18); g.fill();
  return tex(c);
}

/** Gennaker del 49er: penna bianca e tricolore a bande verticali, ferzi a raggiera e rinforzi neri. */
function s49Kite() {
  // tricolore a bande e penna bianca; i ferzi partono a raggiera dai tre angoli, con le cuciture doppie e i rinforzi a spicchi
  const W = 2048, H = 2048, [c, g] = canvas(W, H);
  ['#1f9a4a', '#f6f7f6', '#d3232f'].forEach((col, k) => { g.fillStyle = col; g.fillRect(W * k / 3, 0, W / 3 + 1, H); });
  g.fillStyle = '#f6f7f6'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.27); g.quadraticCurveTo(W / 2, H * 0.21, 0, H * 0.27); g.fill();
  const tri = (P, col) => { g.beginPath(); P.forEach(([x, y], k) => k ? g.lineTo(W * x, H * y) : g.moveTo(W * x, H * y)); g.closePath(); g.fillStyle = col; g.fill(); };
  const seam = (a, b, p, q) => { for (const [d, col] of [[-2, 'rgba(20,30,40,0.26)'], [3, 'rgba(255,255,255,0.22)']]) { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(W * a + d, H * b); g.lineTo(W * p + d, H * q); g.stroke(); } };
  const shade = 'rgba(10,20,30,0.05)', N = 10;
  for (let k = 0; k < N; k++) {
    if (k % 2) { tri([[k / N, 0], [(k + 1) / N, 0], [(k + 1) / N, 0.4], [k / N, 0.4]], shade); for (const x of [0, 1]) tri([[x, 1], [k / N, 0.68], [(k + 1) / N, 0.68]], shade); }
    if (k) { seam(k / N, 0, k / N, 0.4); seam(0, 1, k / N, 0.68); seam(1, 1, k / N, 0.68); }
  }
  for (const y of [0.4, 0.54, 0.68]) seam(0, y, 1, y);
  g.fillStyle = '#17181b';
  for (const x of [0, W]) for (const [r, al] of [[230, 0.12], [175, 0.2], [110, 1]]) { g.globalAlpha = al; g.beginPath(); g.arc(x, H, r, 0, 2 * Math.PI); g.fill(); }
  g.globalAlpha = 0.16; g.fillRect(0, 0, W, 90); g.globalAlpha = 1; g.fillRect(0, 0, W, 36);
  // rinforzo tondo a mezza vela, dove tira la cima di recupero
  g.globalAlpha = 0.18; g.beginPath(); g.arc(W / 2, H * 0.54, 62, 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(W / 2, H * 0.54, 24, 0, 2 * Math.PI); g.fill();
  g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H); g.fillRect(0, H - 16, W, 16);
  return tex(c);
}

/** Spinnaker del 470: spalle rosse, pancia bianca con l'insegna, piede blu. */
function d470Kite() {
  const W = 1024, H = 1024, [c, g] = canvas(W, H);
  g.fillStyle = '#f6f6f4'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d8262c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.42); g.quadraticCurveTo(W / 2, H * 0.3, 0, H * 0.42); g.fill();
  g.fillStyle = '#1c3f94'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.8); g.quadraticCurveTo(W / 2, H * 0.72, W, H * 0.8); g.lineTo(W, H); g.fill();
  g.strokeStyle = 'rgba(20,20,40,0.2)'; g.lineWidth = 3;
  for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W * k / 10, H * 0.4); g.stroke(); }
  for (const y of [0.42, 0.55, 0.68, 0.8]) { g.beginPath(); g.moveTo(0, H * y); g.quadraticCurveTo(W / 2, H * (y - 0.1), W, H * y); g.stroke(); }
  g.fillStyle = '#16181c'; g.font = 'italic 900 170px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('470', W / 2, H * 0.55);
  g.fillStyle = '#16181c'; g.fillRect(0, 0, 9, H); g.fillRect(W - 9, 0, 9, H); g.fillRect(0, H - 12, W, 12);
  return tex(c);
}

/** Gennaker del J/70: blu, ferzi che partono da penna, mura e bugna, due bande bianche e la scritta. */
function j70Kite() {
  const W = 1024, H = 1024, [c, g] = canvas(W, H);
  g.fillStyle = '#1f5fd6'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(8,24,80,0.38)'; g.lineWidth = 3;
  const ray = (x, y, pts) => { for (const [a, b] of pts) { g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); } };
  for (let k = 0; k <= 8; k++) ray(W * k / 8, 0, [[W * k / 8, H * 0.62]]);
  for (let k = 1; k < 6; k++) { ray(0, H, [[W * k / 6, H * 0.62]]); ray(W, H, [[W * k / 6, H * 0.62]]); }
  for (const y of [0.2, 0.4, 0.62]) { g.beginPath(); g.moveTo(0, H * y); g.quadraticCurveTo(W / 2, H * (y + 0.03), W, H * y); g.stroke(); }
  g.fillStyle = '#f4f6f8';
  g.beginPath(); g.moveTo(W * 0.2, 0); g.quadraticCurveTo(W * 0.17, H * 0.5, 0, H * 0.93); g.lineTo(0, H * 0.84); g.quadraticCurveTo(W * 0.1, H * 0.45, W * 0.11, 0); g.fill();
  g.beginPath(); g.moveTo(0, H * 0.985); g.quadraticCurveTo(W * 0.3, H * 0.72, W * 0.44, H * 0.7); g.lineTo(W, H * 0.93); g.lineTo(W * 0.44, H * 0.78); g.quadraticCurveTo(W * 0.3, H * 0.8, 0, H * 0.985); g.fill();
  g.font = `bold 150px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('J/70', W * 0.58, H * 0.46);
  g.fillStyle = '#14307c'; g.fillRect(0, 0, 9, H); g.fillRect(W - 9, 0, 9, H); g.fillRect(0, H - 12, W, 12);
  return tex(c);
}

/** Tela delle vele: ferzi, strisce, scritte. main = randa, altrimenti fiocco. */
export function sailTexture(style, main) {
  if (style === 'j70') return j70Sail(main);
  if (style === 'd470') return d470Sail(main);
  if (style === 'l4000') return l4000Sail(main);
  if (style === 'r4000') return r4000Sail(main);
  if (style === 's49') return s49Sail(main);
  if (style === 'moth') return mothSail();
  if (style === 'iqfoil') return iqSail();
  const W = 512, H = 1024;
  const [c, g] = canvas(W, H);
  const black = style === 'black', marv = style === 'marvelia';
  g.fillStyle = black ? '#1b1c1f' : '#f3f3f0';
  g.fillRect(0, 0, W, H);
  if (black) {
    // laminato: fibre diagonali
    g.strokeStyle = 'rgba(70,70,74,0.45)';
    g.lineWidth = 1;
    for (let k = -H; k < W + H; k += 26) {
      g.beginPath(); g.moveTo(k, 0); g.lineTo(k + H * 0.6, H); g.moveTo(k, 0); g.lineTo(k - H * 0.6, H); g.stroke();
    }
  }
  // ferzi
  g.fillStyle = black ? '#2b2c30' : '#d8d8d4';
  for (let k = 1; k < 8; k++) g.fillRect(0, H * k / 8, W, 3);
  // nastri su inferitura, balumina e base
  g.fillStyle = black ? '#38393d' : '#d0d0cc';
  g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); g.fillRect(0, H - 16, W, 16);
  const yOf = (f) => H * (1 - f);

  if (black) {
    // strisce di profilo blu e rossa
    for (const [f, col] of [[0.72, '#3366f2'], [0.45, '#3366f2'], [0.2, '#d92626']]) {
      g.strokeStyle = col; g.lineWidth = 5;
      g.beginPath(); g.moveTo(12, yOf(f));
      g.bezierCurveTo(W * 0.3, yOf(f) - 16, W * 0.55, yOf(f) - 6, W * 0.78, yOf(f) + 6); g.stroke();
    }
  }
  if (main) {
    if (marv) {
      // nastro blu sull'inferitura; il guidone vicino alla penna e MARVÈLIA a meta' altezza, con l'onda azzurra del logo
      g.fillStyle = MV.navy; g.fillRect(0, 0, 6, H);
    } else if (!black) {
      // nastro rosso sull'inferitura e righe nere orizzontali, come sulla randa ITA 09
      g.fillStyle = '#c8302c'; g.fillRect(0, 0, 6, H);
      g.fillStyle = '#151515';
      for (const f of [0.28, 0.5, 0.73]) g.fillRect(W * 0.04, yOf(f), W * 0.9, 5);
    }
    // filetti rossi sulla balumina e tasche delle stecche
    g.fillStyle = '#e31f1f';
    for (const f of [0.25, 0.42, 0.6, 0.78, 0.9]) g.fillRect(W - 40, yOf(f), 36, 5);
    g.fillStyle = black ? '#2b2c30' : '#e2e2de';
    for (const f of [0.22, 0.42, 0.62, 0.82]) g.fillRect(W * 0.62, yOf(f) - 6, W * 0.36, 12);
    if (marv) {
      // la tela segue la corda, che si stringe salendo: si allarga il disegno per restare proporzionato
      const pxH = H / 8.5, wide = (f) => (W / mainChord(f)) / pxH;
      // guidone alto 0,75 m (largo 1,2 m), dove la randa e' larga 1,5 m
      g.save(); g.translate(W * 0.46, yOf(0.74)); g.scale(wide(0.74), 1); drawBurgee(g, -0.6 * pxH, -0.375 * pxH, 0.75 * pxH); g.restore();
      g.save(); g.translate(W * 0.5, yOf(0.5)); g.scale(wide(0.5), 1);
      g.font = `italic bold ${0.42 * pxH}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`; g.textBaseline = 'middle';
      brandWord(g, 'MARVÈLIA', 0, 0, MV.navy);
      g.strokeStyle = MV.sky; g.lineWidth = 0.04 * pxH;
      g.beginPath(); g.moveTo(-0.9 * pxH, 0.3 * pxH);
      g.bezierCurveTo(-0.4 * pxH, 0.22 * pxH, 0.3 * pxH, 0.38 * pxH, 0.9 * pxH, 0.28 * pxH); g.stroke();
      g.restore();
    } else if (sailLogo) {
      // logo vicino alla penna, alto 0,6 m: la tela segue la corda, quindi lo si allarga per restare proporzionato
      const f = 0.8, hM = 0.6, wM = hM * sailLogo.width / sailLogo.height;
      const pxW = W / mainChord(f), pxH = H / 8.5;
      g.drawImage(sailLogo, W * 0.44 - wM * pxW / 2, yOf(f) - hM * pxH / 2, wM * pxW, hM * pxH);
    }
    if (!black && !marv) {
      // la tela segue la corda, che si stringe salendo: le scritte si allargano per restare proporzionate
      const write = (text, f, size, color, font, x = 0.5) => {
        const sx = (W / mainChord(f)) / (H / 8.5);
        g.save();
        g.translate(W * x, yOf(f));
        g.scale(sx, 1);
        g.font = `${size}px ${font}`;
        g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, 0, 0);
        g.restore();
      };
      write('ITA 09', 0.53, 64, '#141414', '600 "Helvetica Neue", Arial, sans-serif', 0.52);
      write('target', 0.24, 52, '#3a3a3a', '500 "Avenir Next", "Helvetica Neue", Arial, sans-serif', 0.6);
      g.fillStyle = '#c9d82b';
      g.beginPath(); g.arc(W * 0.555, yOf(0.24) - 2, 5, 0, Math.PI * 2); g.fill();
    }
  } else if (black || marv) {
    // SPORTACTION.IT (o MARVELIA.IT) in verticale, dall'alto verso il basso, lettere rivolte verso la balumina
    const capH = 72, letterM = 0.36;
    let f = 0.74;
    if (marv) {
      // fiocco Marvelia: bianco con la fascia anti-UV azzurra su balumina e base, scritta blu
      g.fillStyle = MV.sky; g.fillRect(W - 34, 0, 34, H); g.fillRect(0, H - 30, W, 30);
      f = 0.7;
    }
    g.font = 'bold 100px "Helvetica Neue Condensed Black", "HelveticaNeue-CondensedBlack", "Arial Narrow", Impact, sans-serif';
    for (const ch of marv ? 'MARVELIA.IT' : 'SPORTACTION.IT') {
      const adv = g.measureText(ch).width;
      const wM = adv / capH * letterM;
      const chord = JIB_FOOT * (1 - f) + 0.08;
      g.save();
      g.translate(W * 0.5, yOf(f));
      g.rotate(Math.PI / 2);
      g.scale((H / LUFF) * letterM / capH, (W / chord) * letterM / capH);
      g.fillStyle = marv ? MV.navy : '#f7f7f7'; g.textBaseline = 'middle';
      g.fillText(ch, 0, 0);
      g.restore();
      f -= wM / LUFF;
    }
  } else {
    // fiocco bianco: fascia anti-UV blu su balumina e base
    g.fillStyle = '#20408c';
    g.fillRect(W - 34, 0, 34, H); g.fillRect(0, H - 30, W, 30);
  }
  return tex(c);
}

/** Spinnaker della scuola: giallo con la fascia blu, la scritta SPORTACTION.IT e il logo; per Marvelia azzurro con la
 *  fascia blu, MARVELIA.IT e il guidone (u = dall'inferitura alla balumina, v = dalla base alla penna). */
export function spiTexture(style = 'black') {
  if (style === 'j70') return j70Kite();
  if (style === 'd470') return d470Kite();
  if (style === 'l4000') return l4000Kite();
  if (style === 'r4000') return r4000Kite();
  if (style === 's49') return s49Kite();
  const W = 1024, H = 1024;
  const [c, g] = canvas(W, H);
  if (style === 'marvelia') {
    g.fillStyle = MV.sky; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(20,60,110,0.22)'; g.lineWidth = 3;
    for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W * k / 10, H); g.stroke(); }
    for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(0, H * k / 6); g.lineTo(W, H * k / 6); g.stroke(); }
    g.fillStyle = MV.navy;
    g.beginPath(); g.moveTo(0, H * 0.78); g.quadraticCurveTo(W * 0.5, H * 0.5, W, H * 0.66);
    g.lineTo(W, H * 0.8); g.quadraticCurveTo(W * 0.5, H * 0.66, 0, H * 0.92); g.closePath(); g.fill();
    g.font = 'bold 74px "Helvetica Neue", Arial, sans-serif'; g.textBaseline = 'middle';
    g.save(); g.translate(W * 0.5, H * 0.715); g.rotate(-0.05); brandWord(g, 'MARVELIA.IT', 0, 0, '#ffffff'); g.restore();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(W * 0.5, H * 0.3, H * 0.17, 0, Math.PI * 2); g.fill();
    drawBurgee(g, W * 0.5 - H * 0.12, H * 0.3 - H * 0.075, H * 0.15);
    g.fillStyle = MV.navy; g.fillRect(0, 0, 12, H); g.fillRect(W - 12, 0, 12, H); g.fillRect(0, H - 16, W, 16);
    return tex(c);
  }
  g.fillStyle = '#ffc20e'; g.fillRect(0, 0, W, H);
  // ferzi a raggiera dalla penna
  g.strokeStyle = 'rgba(150,100,0,0.22)'; g.lineWidth = 3;
  for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W * k / 10, H); g.stroke(); }
  for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(0, H * k / 6); g.lineTo(W, H * k / 6); g.stroke(); }
  // fascia blu curva, come nel logo
  g.fillStyle = '#0b63a8';
  g.beginPath(); g.moveTo(0, H * 0.78); g.quadraticCurveTo(W * 0.5, H * 0.5, W, H * 0.66);
  g.lineTo(W, H * 0.8); g.quadraticCurveTo(W * 0.5, H * 0.66, 0, H * 0.92); g.closePath(); g.fill();
  g.font = 'bold 74px "Helvetica Neue", Arial, sans-serif'; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(W * 0.5, H * 0.715); g.rotate(-0.05); g.fillText('SPORTACTION.IT', 0, 0); g.restore();
  if (sailLogo) {
    // la A e' gialla come la vela: le si mette dietro un disco bianco
    const h = H * 0.22, w = h * sailLogo.width / sailLogo.height;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(W * 0.5, H * 0.3, h * 0.78, 0, Math.PI * 2); g.fill();
    g.drawImage(sailLogo, W * 0.5 - w / 2, H * 0.3 - h / 2, w, h);
  }
  // nastri sui bordi
  g.fillStyle = 'rgba(11,99,168,0.9)'; g.fillRect(0, 0, 12, H); g.fillRect(W - 12, 0, 12, H); g.fillRect(0, H - 16, W, 16);
  return tex(c);
}

/** Tormentina: tela pesante arancione (si vede bene col brutto tempo), con cuciture e nastri. */
export function stormTexture() {
  const W = 512, H = 1024;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#ff6b10'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d9540a';
  for (let k = 1; k < 6; k++) g.fillRect(0, H * k / 6, W, 4);
  g.fillStyle = '#1f1f1f';
  g.fillRect(0, 0, 14, H); g.fillRect(0, H - 20, W, 20); g.fillRect(W - 12, 0, 12, H);
  return tex(c);
}

/**
 * Scafo: carena nera sotto la linea di galleggiamento e scritte sulle mure.
 * u: meta' sinistra dell'immagine = murata di dritta (prua verso u = 0,5), meta' destra = sinistra.
 * v = (y + 0,45) / 1,6.
 */
export function hullTexture(style) {
  const W = 2048, H = 512;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, W, H);
  const yPx = (y) => H * (1 - (y + 0.45) / 1.6);
  g.fillStyle = '#101114'; g.fillRect(0, yPx(0.05), W, H);
  const sx = (W / 2 / 7.9) / (H / 1.6);
  const put = (text, t, y, font, color) => {
    for (const half of [0, 1]) {
      const u = half === 0 ? 0.5 * (1 - t) : 0.5 + 0.5 * t;
      g.save();
      g.translate(W * u, yPx(y)); g.scale(sx, 1);
      g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 0, 0);
      g.restore();
    }
  };
  if (style === 'j70') {
    // tutto bianco, con una lama blu sotto la falchetta e la scritta verso poppa
    g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2b2f36'; g.fillRect(0, yPx(-0.02), W, H);
    for (const half of [0, 1]) {
      const u = (t) => W * (half === 0 ? 0.5 * (1 - t) : 0.5 + 0.5 * t);
      g.fillStyle = J70_BLUE; g.beginPath(); g.moveTo(u(0), yPx(0.66)); g.lineTo(u(0), yPx(0.56)); g.lineTo(u(0.95), yPx(0.45)); g.lineTo(u(0), yPx(0.66)); g.fill();
    }
    put('J/70', 0.86, 0.3, `bold 74px ${SERIF}`, J70_BLUE);
  } else if (style === 'l4000') {
    // tutto giallo, come se ne vedono tanti, col nome in rosso verso prua e il numero verso poppa
    g.fillStyle = '#f2c21c'; g.fillRect(0, 0, W, H);
    put('LASER 4000', 0.2, 0.3, 'italic 900 52px "Helvetica Neue", Arial, sans-serif', '#d3202e');
    put('ITA 4313', 0.8, 0.26, 'bold 34px "Helvetica Neue", Arial, sans-serif', '#20242a');
  } else if (style === 'r4000') {
    // tutto di un bianco appena grigio, senza scritte, come ITA 4683 nelle foto
    g.fillStyle = '#c3caca'; g.fillRect(0, 0, W, H);
  } else if (style === 's49') {
    // bianco lucido, il fondo grigio chiaro sotto lo spigolo, un filo scuro sulla piega; a prua la nazione e tre lame tricolori
    g.fillStyle = '#f6f7f7'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c3c9cd'; g.fillRect(0, yPx(0.05), W, H); g.fillStyle = '#7f888f'; g.fillRect(0, yPx(0.055), W, 3);
    for (const half of [0, 1]) {
      const u = (q) => W * (half === 0 ? 0.5 * (1 - q) : 0.5 + 0.5 * q);
      ['#1f9a4a', '#d9dddf', '#d3232f'].forEach((col, k) => { const q = 0.2 + k * 0.018; g.fillStyle = col; g.beginPath(); g.moveTo(u(q), yPx(0.12)); g.lineTo(u(q + 0.013), yPx(0.12)); g.lineTo(u(q + 0.053), yPx(0.38)); g.lineTo(u(q + 0.04), yPx(0.38)); g.fill(); });
    }
    put('ITA', 0.115, 0.27, 'bold 66px "Helvetica Neue", Arial, sans-serif', '#17398c');
    put('49er', 0.37, 0.22, 'italic 900 70px "Helvetica Neue", Arial, sans-serif', '#17181b');
  } else if (style === 'moth') {
    // rosso lucido, il fondo scuro e il nome della classe a prua
    g.fillStyle = '#c9202c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#17191d'; g.fillRect(0, yPx(-0.02), W, H);
    g.fillStyle = '#f2f3f3'; g.fillRect(0, yPx(-0.005), W, yPx(-0.02) - yPx(-0.005));
    put('MOTH', 0.36, 0.27, 'italic 900 52px "Helvetica Neue", Arial, sans-serif', '#f5f6f6');
    put('ITA', 0.17, 0.2, 'bold 34px "Helvetica Neue", Arial, sans-serif', '#f5f6f6');
  } else if (style === 'iqfoil') {
    // tavola: azzurra sotto e sui bordi, con un filo chiaro sullo spigolo
    g.fillStyle = '#1689c4'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#14324f'; g.fillRect(0, 0, W, yPx(0.06));
  } else if (style === 'd470') {
    // tutto bianco anche sotto, un filetto rosso e uno blu sotto il bottazzo e il numero verso poppa
    g.fillStyle = '#f6f6f4'; g.fillRect(0, 0, W, H);
    for (const half of [0, 1]) {
      const u = (t) => W * (half === 0 ? 0.5 * (1 - t) : 0.5 + 0.5 * t);
      for (const [y, col] of [[0.265, '#d8262c'], [0.235, '#1c3f94']]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(u(0.02), yPx(y + 0.12)); g.quadraticCurveTo(u(0.4), yPx(y), u(1), yPx(y)); g.lineTo(u(1), yPx(y - 0.018)); g.quadraticCurveTo(u(0.4), yPx(y - 0.018), u(0.02), yPx(y + 0.102)); g.fill();
      }
    }
    put('470', 0.84, 0.14, 'italic 900 48px "Helvetica Neue", Arial, sans-serif', '#16181c');
  } else if (style === 'marvelia') {
    // carena blu, MARVÈLIA a prua con l'onda azzurra del logo sotto, la scuola verso poppa
    g.fillStyle = MV.navy; g.fillRect(0, yPx(0.05), W, H);
    g.fillStyle = MV.sky; g.fillRect(0, yPx(0.12), W, yPx(0.05) - yPx(0.12));
    for (const half of [0, 1]) {
      const u = (t) => half === 0 ? 0.5 * (1 - t) : 0.5 + 0.5 * t;
      g.save(); g.translate(W * u(0.24), yPx(0.6)); g.scale(sx, 1);
      g.font = 'italic bold 64px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; g.textBaseline = 'middle';
      brandWord(g, 'MARVÈLIA', 0, 0, MV.navy);
      g.restore();
    }
    put('Centro Formazione Vela · Dongo', 0.72, 0.45, '500 34px "Avenir Next", Arial, sans-serif', MV.navy);
  } else if (style === 'black') {
    put('SPORTACTION', 0.24, 0.6, 'italic bold 64px "Helvetica Neue", Arial, sans-serif', '#142a6b');
  } else {
    put('SPORTACTION', 0.2, 0.55, 'bold 58px "DIN Condensed", "Arial Narrow", Impact, sans-serif', '#8ea2b4');
    put('pegaso', 0.8, 0.42, '500 40px "Avenir Next", Arial, sans-serif', '#2b6b4a');
  }
  return tex(c);
}

/** Fianco della boa gonfiabile da regata (alta 2,2 m, 1 m di raggio): spicchi, fascia col nome della scuola, linea di
 *  galleggiamento. */
export function markTexture(word = 'SPORTACTION') {
  const W = 2048, H = 512, perM = H / 2.2;
  const [c, g] = canvas(W, H);
  const yPx = (y) => H * (1 - (y + 0.25) / 2.2);                       // y = metri sopra l'acqua
  const body = g.createLinearGradient(0, 0, 0, H);
  body.addColorStop(0, '#ffd23a'); body.addColorStop(0.75, '#ffc20e'); body.addColorStop(1, '#e9a800');
  g.fillStyle = body; g.fillRect(0, 0, W, H);
  // spicchi del gonfiabile
  for (let i = 0; i < 8; i++) {
    const x = W * i / 8;
    const sh = g.createLinearGradient(x, 0, x + W / 8, 0);
    sh.addColorStop(0, 'rgba(120,70,0,0.16)'); sh.addColorStop(0.18, 'rgba(255,255,255,0.05)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.10)'); sh.addColorStop(1, 'rgba(120,70,0,0.10)');
    g.fillStyle = sh; g.fillRect(x, 0, W / 8, H);
  }
  // fascia bianca con la scritta, ripetuta tre volte intorno
  g.fillStyle = '#f7f7f5'; g.fillRect(0, yPx(1.45), W, yPx(1.0) - yPx(1.45));
  const sx = (W / (2 * Math.PI * 1.0)) / perM;
  for (let k = 0; k < 3; k++) {
    g.save();
    g.translate(W * (k + 0.5) / 3, yPx(1.225)); g.scale(sx, 1);
    g.font = 'italic bold 64px "Helvetica Neue", Arial, sans-serif'; g.textBaseline = 'middle';
    brandWord(g, word, 0, 2, word.includes('È') ? MV.navy : '#142a6b');
    g.restore();
  }
  // piede scuro, bagnato
  const foot = g.createLinearGradient(0, yPx(0.25), 0, H);
  foot.addColorStop(0, 'rgba(60,45,10,0)'); foot.addColorStop(1, 'rgba(60,45,10,0.55)');
  g.fillStyle = foot; g.fillRect(0, yPx(0.25), W, H - yPx(0.25));
  return tex(c);
}

/** Boma bianco con la scritta della scuola centrata in "center" (0...1). */
export function boomTexture(center, word = 'SPORTACTION', dark = false) {
  const W = 1024, H = 44;
  const [c, g] = canvas(W, H);
  g.fillStyle = dark ? '#17181b' : '#f2f2f2'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W * center, H / 2);
  g.scale((W / 3.35) / (H / 0.14), 1);
  g.font = 'italic bold 30px "Helvetica Neue", Arial, sans-serif'; g.textBaseline = 'middle';
  brandWord(g, word, 0, 0, dark ? '#f2f2f2' : word.includes('È') ? MV.navy : '#142a6b');
  g.restore();
  return tex(c);
}

/** Goccia di spruzzo. */
export function dropTexture() {
  const [c, g] = canvas(32, 32);
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return tex(c);
}

// --- cielo -----------------------------------------------------------------------------------------
function hash(x, y, z) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
           l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export function fbm(x, y, z) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < 4; i++) { s += a * noise3(x * f, y * f, z * f); a *= 0.5; f *= 2.1; }
  return s / 0.9375;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Direzione (x = est, y = su, z = sud) di un azimut/altezza in gradi. */
export function skyDir(az, el) {
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

/** Cielo equirettangolare con sole e cumuli bassi sull'orizzonte. */
export function skyTexture(sunAz, sunEl, width = 1024) {
  const W = width, H = width / 2;
  const [c, g] = canvas(W, H);
  const img = g.createImageData(W, H);
  const sun = skyDir(sunAz, sunEl);
  for (let y = 0; y < H; y++) {
    const el = 90 - (y + 0.5) / H * 180;
    const e = el * Math.PI / 180, ce = Math.cos(e), se = Math.sin(e);
    for (let x = 0; x < W; x++) {
      // three.js: u = 0,5 guarda verso -Z (nord); azimut crescente verso est (+X)
      const az = ((x + 0.5) / W) * 360 - 90;
      const a = az * Math.PI / 180;
      let r, gg, b;
      if (el >= 0) {
        const t = Math.pow(1 - el / 90, 3.2);
        r = 0.16 + (0.70 - 0.16) * t; gg = 0.38 + (0.80 - 0.38) * t; b = 0.74 + (0.88 - 0.74) * t;
        const band = smooth(1, 4, el) * (1 - smooth(14, 30, el));
        if (band > 0) {
          const cloud = smooth(0.52, 0.72, fbm(Math.cos(a) * 6, Math.sin(a) * 6, el / 7)) * band;
          const shade = (0.78 + 0.22 * smooth(0, 18, el)) * 0.97;
          r += (shade - r) * cloud * 0.92; gg += (shade - gg) * cloud * 0.92; b += (shade * 0.99 - b) * cloud * 0.92;
        }
      } else {
        const k = Math.min(1, -el / 25);
        r = 0.55 + (0.12 - 0.55) * k; gg = 0.64 + (0.18 - 0.64) * k; b = 0.70 + (0.24 - 0.70) * k;
      }
      const dx = Math.sin(a) * ce, dz = -Math.cos(a) * ce;
      const cs = Math.max(0, dx * sun.x + se * sun.y + dz * sun.z);
      const glow = Math.pow(cs, 900) * 6 + Math.pow(cs, 12) * 0.25;
      const i = (y * W + x) * 4;
      img.data[i] = Math.min(255, (r + glow) * 255);
      img.data[i + 1] = Math.min(255, (gg + glow * 0.92) * 255);
      img.data[i + 2] = Math.min(255, (b + glow * 0.75) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = tex(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
