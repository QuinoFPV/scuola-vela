// Computer: i comandi principali come pulsanti a sinistra, ognuno col tasto della tastiera che fa la stessa cosa. Chi gioca
// per la prima volta puo' usare il mouse e intanto impara i tasti. Sui telefoni ci sono gia' i pulsanti a dito.
import { twaOf } from './physics.js';

const $ = (id) => document.getElementById(id);
/** [codice, tasto scritto, nome, tipo]: hold = vale finche' si tiene premuto, man = solo con le vele manuali. */
const KEYS = [
  ['KeyH', 'H', 'ISTRUZIONI'], ['Tab', 'TAB', 'NASCONDI TASTI'],
  ['ArrowLeft', '←', 'TIMONE', 'hold'], ['ArrowRight', '→', 'TIMONE', 'hold'],
  ['Digit9', '9', 'PRONTI A VIRARE?'], ['Digit8', '8', 'PRONTI AD ABBATTERE?'],
  ['KeyQ', 'Q', 'CAZZA RANDA', 'hold man'], ['KeyA', 'A', 'LASCA RANDA', 'hold man'],
  ['KeyW', 'W', 'CAZZA FIOCCO', 'hold man'], ['KeyS', 'S', 'LASCA FIOCCO', 'hold man'],
  ['Space', 'SPAZIO', 'VELE IN BANDO'], ['KeyT', 'T', 'VELE AUTO'],
  ['KeyZ', 'Z', 'RIDUCI VELE'], ['KeyX', 'X', 'AUMENTA VELE'],
  ['KeyE', 'E', 'ISSA SPI'], ['KeyC', 'C', 'CAMBIA VISTA'],
  ['Enter', 'INVIO', 'UOMO A MARE'], ['Digit0', '0', 'GAVITELLO'],
  ['Period', '.', 'PONTILE'], ['KeyR', 'R', 'MOVIOLA'],
  ['KeyP', 'P', 'PAUSA'], ['Escape', 'ESC', 'MENU'],
];
/** Se la finestra e' bassa spariscono in quest'ordine: restano sulla tastiera e nelle istruzioni (H), che non spariscono mai. */
const DROP = ['KeyR', 'KeyP', 'KeyX', 'KeyZ', 'KeyE', 'KeyC', 'Period', 'Digit0', 'KeyT', 'Escape', 'Enter',
  'Space', 'Digit9', 'Digit8', 'KeyS', 'KeyW', 'KeyA', 'KeyQ', 'ArrowLeft', 'ArrowRight'];
const ROW = 29, STORE = 'scuolaVela.tasti';

export class KeyPanel {
  /** command(codice) come dalla tastiera; keys: l'insieme dei tasti tenuti premuti. */
  constructor(command, keys) {
    this.el = $('keys'); this.items = {}; this.tipsH = 0; this.sign = '';
    try { this.off = localStorage.getItem(STORE) === '0'; } catch { this.off = false; }
    for (const [code, cap, name, kind = ''] of KEYS) {
      const b = document.createElement('button');
      b.innerHTML = `<kbd>${cap}</kbd><span>${name}</span>`; b.tabIndex = -1; b.dataset.code = code;
      this.el.append(b);
      this.items[code] = { b, text: b.lastChild, man: kind.includes('man') };
      // senza fuoco sul pulsante: la barra spaziatrice resta "vele in bando"
      b.addEventListener('mousedown', (e) => e.preventDefault());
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
    const { b, text: t } = this.items[code];
    if (t.textContent !== text) t.textContent = text;
    b.classList.toggle('on', on); b.classList.toggle('dim', dim);
  }

  refresh(sim, lesson) {
    const s = sim.shown, twa = Math.abs(twaOf(s)), quiet = !sim.talking, c = sim.call, busy = !!(sim.gav?.moored || sim.pier?.phase === 'moored' || sim.replay !== null);
    this.fit(sim, lesson);
    for (const code in this.items) this.items[code].b.classList.toggle('held', this.keys.has(code));
    this.set('Digit9', c?.kind === 'tack' ? (c.ready ? 'ORA VIRA!' : 'ASPETTA…') : 'PRONTI A VIRARE?', c?.kind === 'tack', busy || quiet);
    this.set('Digit8', c?.kind === 'gybe' ? (c.ready ? 'ORA ABBATTI!' : 'ASPETTA…') : quiet ? 'RANDA AL CENTRO' : 'PRONTI AD ABBATTERE?', c?.kind === 'gybe', busy || (quiet && !sim.autoTrim));
    this.set('Space', s.bando ? 'RIPRENDI SCOTTE' : 'VELE IN BANDO', !!s.bando);
    this.set('KeyT', sim.autoTrim ? 'VELE AUTO' : 'VELE MANUALI', !sim.autoTrim);
    this.set('KeyE', s.spi ? 'AMMAINA SPI' : 'ISSA SPI', !!s.spi, !s.spi && twa <= 75);
    this.set('Enter', sim.mob ? 'ANNULLA' : 'UOMO A MARE', !!sim.mob);
    this.set('Digit0', sim.gav?.moored ? 'MOLLA GAVITELLO' : 'GAVITELLO', !!sim.gav, !!sim.mob);
    this.set('Period', sim.pier?.phase === 'moored' ? 'MOLLA LE CIME' : 'PONTILE', !!sim.pier, !!sim.mob);
    this.set('KeyR', sim.replay !== null ? 'DIRETTA' : 'MOVIOLA', sim.replay !== null);
    this.set('KeyP', sim.paused ? 'RIPARTI' : 'PAUSA', sim.paused);
    this.set('Tab', this.off ? 'MOSTRA TASTI' : 'NASCONDI TASTI');
  }

  /** Quanti tasti e su quante colonne: lo spazio fra gli strumenti e il riquadro dell'istruttore. Di quel riquadro si tiene
   *  l'altezza massima vista, cosi' i tasti non cambiano posto a ogni consiglio. */
  fit(sim, lesson) {
    const state = `${innerWidth}x${innerHeight} ${sim.autoTrim} ${sim.settings.aids} ${!!lesson} ${this.off}`;
    if (state !== this.state) { this.state = state; this.tipsH = 0; }
    this.tipsH = Math.max(this.tipsH, $('tips').offsetHeight);
    const top = $('instruments').getBoundingClientRect().bottom + 8, room = $('controls').getBoundingClientRect().top - 8 - (this.tipsH ? this.tipsH + 10 : 0) - top;
    const sign = `${state} ${Math.round(top)} ${Math.round(room)}`;
    if (sign === this.sign) return;
    this.sign = sign;
    const codes = Object.keys(this.items).filter((k) => sim.autoTrim ? !this.items[k].man : true);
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
    for (const k in this.items) this.items[k].b.style.display = show.includes(k) ? '' : 'none';
  }
}
