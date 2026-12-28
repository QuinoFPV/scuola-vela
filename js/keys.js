// Computer: i comandi principali come pulsanti a sinistra, ognuno col tasto della tastiera che fa la stessa cosa. Chi gioca
// per la prima volta puo' usare il mouse e intanto impara i tasti. Sui telefoni ci sono gia' i pulsanti a dito.
import { twaOf, kiteText, windText, Spec } from './physics.js';
import { WINDS } from './sim.js';

const $ = (id) => document.getElementById(id);
/** [codice, tasto scritto, nome, tipo]: hold = vale finche' si tiene premuto, rep = si ripete, man = solo con le vele manuali.
 *  Solo comandi: gli esercizi stanno tutti dietro a LEZIONI GUIDATE. */
const KEYS = [
  ['KeyH', 'H', 'ISTRUZIONI'], ['KeyL', 'L', 'LEZIONI GUIDATE'],
  ['ArrowLeft', '←', 'TIMONE', 'hold'], ['ArrowRight', '→', 'TIMONE', 'hold'],
  ['KeyB', 'B', 'TIMONE'], ['KeyT', 'T', 'VELE AUTO'],
  ['Digit9', '9', 'PRONTI A VIRARE?'], ['Digit8', '8', 'PRONTI AD ABBATTERE?'],
  ['KeyQ', 'Q', 'CAZZA RANDA', 'hold man'], ['KeyA', 'A', 'LASCA RANDA', 'hold man'],
  ['KeyW', 'W', 'CAZZA FIOCCO', 'hold man'], ['KeyS', 'S', 'LASCA FIOCCO', 'hold man'],
  ['Space', 'SPAZIO', 'VELE IN BANDO'], ['KeyE', 'E', 'ISSA SPI'],
  ['KeyZ', 'Z', 'RIDUCI VELE'], ['KeyX', 'X', 'AUMENTA VELE'],
  ['WindDown', '1', 'VENTO −'], ['WindUp', '2', 'VENTO +'],
  ['ZoomOut', '−', 'ZOOM LONTANO', 'rep'], ['ZoomIn', '+', 'ZOOM VICINO', 'rep'],
  ['KeyC', 'C', 'CAMBIA VISTA'], ['KeyR', 'R', 'MOVIOLA'],
  ['KeyP', 'P', 'PAUSA'], ['Escape', 'ESC', 'MENU'],
  ['Tab', 'TAB', 'NASCONDI TASTI'],
];
/** Se la finestra e' bassa spariscono in quest'ordine: restano sulla tastiera e nelle istruzioni (H), che non spariscono mai. */
const DROP = ['KeyR', 'KeyP', 'KeyC', 'KeyX', 'KeyZ', 'KeyE', 'KeyT', 'Escape', 'ZoomOut', 'ZoomIn', 'KeyB', 'WindDown', 'WindUp',
  'Space', 'Digit9', 'Digit8', 'KeyS', 'KeyW', 'KeyA', 'KeyQ', 'ArrowLeft', 'ArrowRight', 'KeyL', 'Tab'];
/** Su tre colonne i tasti in coppia restano sulla stessa riga: con le vele automatiche e con le manuali. */
const ORDER3 = [['KeyH', 'KeyL', 'Tab', 'ArrowLeft', 'ArrowRight', 'KeyB', 'Digit9', 'Digit8', 'Space', 'KeyZ', 'KeyX', 'KeyT',
  'WindDown', 'WindUp', 'KeyE', 'ZoomOut', 'ZoomIn', 'KeyC', 'KeyR', 'KeyP', 'Escape'],
['KeyH', 'KeyL', 'Tab', 'ArrowLeft', 'ArrowRight', 'KeyB', 'Digit9', 'Digit8', 'Space', 'KeyQ', 'KeyA', 'KeyT', 'KeyW', 'KeyS', 'KeyE',
  'KeyZ', 'KeyX', 'KeyC', 'WindDown', 'WindUp', 'KeyR', 'ZoomOut', 'ZoomIn', 'KeyP', 'Escape']];
/** Senza fiocco, spi, terzaroli e deriva mobile (Moth) questi non servono. */
const JIB_KEYS = ['KeyW', 'KeyS', 'KeyE', 'KeyZ', 'KeyX'];
/** Sul windsurf non si chiamano le manovre e non c'e' una barra da scegliere. */
const BOAT_KEYS = ['Digit9', 'Digit8', 'KeyB'];
const ROW = 29, STORE = 'scuolaVela.tasti';

/** L'esercizio in corso: [comando che lo annulla o molla gli ormeggi, scritta]. LEZIONI GUIDATE diventa questo tasto. In
 *  lezione gli esercizi li guida l'istruttore: l'allievo puo' solo mollare gli ormeggi. */
export function exerciseKey(sim, lesson) {
  if (sim.pier?.phase === 'moored') return ['Period', 'MOLLA LE CIME'];
  if (sim.gav?.moored) return ['Digit0', 'MOLLA GAVITELLO'];
  if (lesson) return null;
  if (sim.mob) return ['Enter', 'ANNULLA UOMO A MARE'];
  if (sim.pier) return ['Period', 'ANNULLA PONTILE'];
  return sim.gav ? ['Digit0', 'ANNULLA GAVITELLO'] : null;
}
/** Il vento un gradino sotto (-1) o sopra (+1): [tasto, nodi], o null se non ce n'e' piu'. */
export const windStep = (sim, d) => { const i = sim.settings.windIndex + d; return WINDS[i] ? [String(i + 1), WINDS[i][1]] : null; };

export class KeyPanel {
  /** command(codice) come dalla tastiera; keys: l'insieme dei tasti tenuti premuti. */
  constructor(command, keys) {
    this.el = $('keys'); this.items = {}; this.tipsH = 0; this.sign = '';
    try { this.off = localStorage.getItem(STORE) === '0'; } catch { this.off = false; }
    for (const [code, cap, name, kind = ''] of KEYS) {
      const b = document.createElement('button');
      b.innerHTML = `<kbd>${cap}</kbd><span>${name}</span>`; b.tabIndex = -1; b.dataset.code = code;
      this.el.append(b);
      this.items[code] = { b, text: b.lastChild, cap: b.firstChild, man: kind.includes('man') };
      // senza fuoco sul pulsante: la barra spaziatrice resta "vele in bando"
      b.addEventListener('mousedown', (e) => e.preventDefault());
      if (kind.includes('rep')) {
        let t = 0;
        const stop = () => clearTimeout(t), go = (ms) => { command(code); t = setTimeout(() => go(70), ms); };
        b.addEventListener('pointerdown', (e) => { if (!e.button) { stop(); go(350); } });
        for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
        continue;
      }
      if (!kind.includes('hold')) { b.addEventListener('click', () => command(code)); continue; }
      const up = () => { if (this.down === code) { this.down = null; keys.delete(code); } };
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        try { b.setPointerCapture(e.pointerId); } catch { /* puntatore gia' sparito */ }
        this.down = code; keys.add(code);
      });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
    }
    this.keys = keys;
  }

  toggle() {
    this.off = !this.off; this.sign = '';
    try { localStorage.setItem(STORE, this.off ? '0' : '1'); } catch { /* vale solo adesso */ }
  }

  set(code, text, on = false, dim = false) {
    const { b, text: t } = this.items[code]; text = windText(text);
    if (t.textContent !== text) t.textContent = text;
    b.classList.toggle('on', on); b.classList.toggle('dim', dim);
  }

  refresh(sim, lesson) {
    const s = sim.shown, twa = Math.abs(twaOf(s)), quiet = !sim.talking, c = sim.call, busy = !!(sim.gav?.moored || sim.pier?.phase === 'moored' || sim.replay !== null);
    this.fit(sim, lesson);
    for (const code in this.items) this.items[code].b.classList.toggle('held', this.keys.has(code));
    if (s.cap) this.set('Digit9', s.cap === 1 ? 'RADDRIZZA LA BARCA' : 'SI RADDRIZZA…', true);
    else this.set('Digit9', c?.kind === 'tack' ? (c.ready ? 'ORA VIRA!' : 'ASPETTA…') : 'PRONTI A VIRARE?', c?.kind === 'tack', busy || quiet);
    this.set('Digit8', c?.kind === 'gybe' ? (c.ready ? 'ORA ABBATTI!' : 'ASPETTA…') : quiet ? 'RANDA AL CENTRO' : 'PRONTI AD ABBATTERE?', c?.kind === 'gybe', busy || (quiet && !sim.autoTrim));
    if (Spec.windsurf && s.cap) this.set('Space', s.cap === 1 ? 'RIPARTI' : 'SI RIPARTE…', true);
    else this.set('Space', s.bando ? 'RIPRENDI SCOTTE' : 'VELE IN BANDO', !!s.bando && !s.cap, !!s.cap);
    // il 470 non ha terzaroli: gli stessi due tasti muovono la deriva
    if (Spec.cbLift) { this.set('KeyZ', 'ALZA DERIVA', s.cbSet > 0, !!s.cap || s.cbSet === 1); this.set('KeyX', 'ABBASSA DERIVA', false, !!s.cap || s.cbSet === 0); }
    else { this.set('KeyZ', 'RIDUCI VELE'); this.set('KeyX', 'AUMENTA VELE'); }
    for (const [k, side] of [['ArrowLeft', 'SINISTRA'], ['ArrowRight', 'DRITTA']]) this.set(k, Spec.windsurf ? `PRUA A ${side}` : 'TIMONE');
    this.set('KeyQ', 'CAZZA RANDA'); this.set('KeyA', 'LASCA RANDA');
    this.set('KeyT', sim.autoTrim ? 'VELE AUTO' : 'VELE MANUALI', !sim.autoTrim);
    this.set('KeyE', kiteText(s.spi ? 'AMMAINA SPI' : 'ISSA SPI'), !!s.spi, !!s.cap || (!s.spi && twa <= 75));
    const ex = exerciseKey(sim, lesson);
    this.set('KeyL', ex ? ex[1] : 'LEZIONI GUIDATE', !!ex);
    this.set('KeyB', ['BARRA SEMPLICE', 'BARRA REALE', 'RUOTA'][sim.settings.steering]);
    // il tasto disegnato e' il numero che da' quel vento
    for (const [code, d, sign] of [['WindDown', -1, '−'], ['WindUp', 1, '+']]) {
      const w = windStep(sim, d);
      this.set(code, w ? `VENTO ${sign}  ${w[1]} NODI` : `VENTO ${sign}`, false, !w);
      const cap = w ? w[0] : '·', k = this.items[code].cap;
      if (k.textContent !== cap) k.textContent = cap;
    }
    this.set('KeyR', sim.replay !== null ? 'DIRETTA' : 'MOVIOLA', sim.replay !== null);
    this.set('KeyP', sim.paused ? 'RIPARTI' : 'PAUSA', sim.paused);
    this.set('Tab', this.off ? 'MOSTRA TASTI' : 'NASCONDI TASTI');
  }

  /** Quanti tasti e su quante colonne: lo spazio fra gli strumenti e il riquadro dell'istruttore. Di quel riquadro si tiene
   *  l'altezza massima vista, cosi' i tasti non cambiano posto a ogni consiglio. */
  fit(sim, lesson) {
    const state = `${!!Spec.solo} ${!!Spec.windsurf} ${innerWidth}x${innerHeight} ${sim.autoTrim} ${sim.settings.aids} ${!!lesson} ${this.off}`;
    if (state !== this.state) { this.state = state; this.tipsH = 0; }
    this.tipsH = Math.max(this.tipsH, $('tips').offsetHeight);
    const top = $('instruments').getBoundingClientRect().bottom + 8, room = $('controls').getBoundingClientRect().top - 8 - (this.tipsH ? this.tipsH + 10 : 0) - top;
    const sign = `${state} ${Math.round(top)} ${Math.round(room)}`;
    if (sign === this.sign) return;
    this.sign = sign;
    const codes = Object.keys(this.items).filter((k) => (!sim.autoTrim || !this.items[k].man) && !(Spec.solo && JIB_KEYS.includes(k)) && !(Spec.windsurf && BOAT_KEYS.includes(k)));
    let show = this.off ? ['Tab'] : codes, cols = 2;
    if (!this.off) {
      const fits = () => Math.ceil(show.length / cols) * ROW - 4 <= room;
      if (!fits()) cols = 3;
      for (const k of DROP) { if (fits()) break; show = show.filter((x) => x !== k); }
    }
    // neanche una riga (finestra bassissima, in lezione): in alto, accanto agli strumenti
    const aside = room < ROW - 4;
    this.el.style.top = aside ? '20px' : `${top}px`;
    this.el.style.left = aside ? '356px' : '';
    this.el.className = this.off ? 'off' : `c${cols}`;
    for (const k in this.items) { const { b } = this.items[k]; b.style.display = show.includes(k) ? '' : 'none'; b.style.order = cols === 3 ? ORDER3[sim.autoTrim ? 0 : 1].indexOf(k) : ''; }
  }
}
