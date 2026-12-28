// Strumenti e indicazioni sopra la scena: pannelli HTML e piccoli disegni su canvas.
import { exerciseKey, windStep } from './keys.js';
import { Vector3 } from './vendor/three.module.min.js';
import { rad, clamp, len, sub, bearing, idealSheets, speedKn, twaOf, leeway, vmg, byLee, norm180, SAIL_PLANS, Spec, kiteText, windText, boardText } from './physics.js';
import { offered } from './lessons.js';
import { Coach, WINDS, DIRECTIONS, STEERING, MARK_NAMES, MARK_NEAR, MARK_FAR } from './sim.js';
import { CAMERAS } from './world.js';
import { VOICE_MODES } from './voice.js';
/** Quota di volo del Moth, arrotondata a 5 cm. */
const flyCm = (s) => Math.round(s.fly * 20) * 5;

const COLORS = { good: '#73ff80', warn: '#ffd94d', bad: '#ff6b61', info: '#ffffff' };
const $ = (id) => document.getElementById(id);

function hiDPI(canvas, w, h, maxK = 4) {
  const k = Math.min(window.devicePixelRatio || 1, maxK);
  canvas.width = w * k; canvas.height = h * k;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  const g = canvas.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  return g;
}

/** Come sta inclinato l'albero del windsurf, che fa da timone. */
function rakeText(s) {
  const a = s.rudder * (s.awa >= 0 ? 1 : -1) * 0.55;
  return Math.abs(a) < 1 ? 'Albero dritto' : `Albero ${a > 0 ? 'indietro' : 'avanti'} ${Math.abs(a).toFixed(0)}° (${a > 0 ? 'orza' : 'poggia'})`;
}

export class HUD {
  constructor(lake, touch = false) {
    this.lake = lake;
    this.touch = touch;                      // telefono o tablet: comandi a dito, niente nomi dei tasti
    const k = touch ? 2 : 4;                 // sui telefoni (3x) basta il doppio
    this.dial = hiDPI($('dial'), 270, 290, k);
    this.map = hiDPI($('map'), 200, 220, k);
    this.tell = hiDPI($('tellCanvas'), 226, 96, k);
    this.helm = hiDPI($('helmCanvas'), 230, 104, k);
    this.menuRow = 1;                            // il vento: la riga 0 (il lago) ricarica la pagina
    this.textTime = -1;
    this.phone = matchMedia('(max-height: 520px)');       // telefono in orizzontale: strumenti ridotti
    this.ptr = { el: $('markPtr'), tag: $('markTag'), v: new Vector3(), shown: false, size: 0, text: null, b: null, t: 0, side: 1, mob: false };
    addEventListener('resize', () => { this.ptr.size = 0; this.ptr.text = null; this.panels = null; });
    this.falseTack = false;
  }

  /** Scrive solo se cambia: sui telefoni ogni ritocco della pagina costa. */
  /** Le scritte fisse accanto alla scotta e nell'allarme: sul windsurf la vela si apre e si chiude. */
  dress() {
    if (this.dressed === !!Spec.windsurf) return;
    this.dressed = !!Spec.windsurf;
    this.fixed ??= [...document.querySelectorAll('.bar:first-child label, .bar:first-child i, .sheet:first-child label, .sheet:first-child button, #alarm span')].map((el) => [el, el.textContent]);
    for (const [el, text] of this.fixed) el.textContent = windText(text);
  }

  static put(id, text, prop = 'textContent') {
    const el = $(id); text = windText(text);
    if (el[prop] !== text) el[prop] = text;
    return el;
  }

  refresh(sim, world, time) {
    this.dress();
    const s = sim.shown, aids = sim.settings.aids, twa = twaOf(s);
    if (this.touch) this.refreshTouch(sim, s, world);
    // i testi bastano 10 volte al secondo
    const text = !this.touch || time - this.textTime > 0.1 || time < this.textTime;
    if (text) this.textTime = time;
    const key = (k) => this.touch ? '' : ` (${k})`;
    // false mure: in poppa con la randa dalla parte del vento (un po' di isteresi, se no in poppa piena lampeggia a caso)
    this.falseTack = byLee(s) > (this.falseTack ? 0.5 : 2);
    $('alarm').classList.toggle('on', this.falseTack);
    // strumenti
    const tack = this.falseTack ? 'FALSE MURE' : Coach.tack(twa);
    HUD.put('spd', `${speedKn(s).toFixed(1)} nodi`);
    const pos = HUD.put('posail', s.cap ? (Spec.windsurf ? 'IN ACQUA' : 'SCUFFIA') : Coach.pointOfSail(twa) + (tack ? '  ·  ' + tack : ''));
    pos.style.color = Math.abs(twa) < 34 || this.falseTack ? COLORS.bad : '#99d9ff';
    const v = vmg(s);
    const m = sim.marks[sim.nextMark];
    let lap = 'Giro delle boe: parte alla boa di bolina';
    if (sim.lapStart !== null) {
      const t = (sim.time - sim.lapStart) | 0;
      lap = `Giro in corso  ${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`;
      if (sim.lastLap !== null) lap += `   ultimo ${(sim.lastLap / 60) | 0}:${String((sim.lastLap | 0) % 60).padStart(2, '0')}`;
    }
    const clock = (t) => `${(t / 60) | 0}:${String((t | 0) % 60).padStart(2, '0')}`;
    const mob = sim.mobShown, gav = sim.gavShown, where = (p) => `${len(sub(p, s.pos)).toFixed(0)} m a ${String(bearing(sub(p, s.pos)).toFixed(0)).padStart(3, '0')}°`;
    const next = mob ? `<b style="color:#ff9a4d">UOMO A MARE${sim.mob ? ' ' + clock(sim.time - sim.mob.t0) : ''}</b> · ${where(mob)}`
      : sim.mooredShown ? '<b style="color:#4dff66">ORMEGGIATI AL GAVITELLO</b>'
      : sim.dockedShown ? '<b style="color:#4dff66">ORMEGGIATI AL PONTILE</b>'
      : sim.pier ? `<b style="color:#ffd23f">PONTILE${sim.pier.phase === 'in' ? ' ' + clock(sim.time - sim.pier.t0) : ' · PARTENZA'}</b> · ${where(sim.pier.plan.spot)}`
      : sim.gav ? `<b style="color:#ffd23f">GAVITELLO ${clock(sim.time - sim.gav.t0)}</b> · ${where(gav)}`
      : `Prossima: ${MARK_NAMES[sim.nextMark].toLowerCase()}  ${where(m)}`;
    if (text) $('lines').innerHTML = [
      `Vento reale  ${s.tws.toFixed(0)} nodi · ${Math.abs(twa).toFixed(0)}° dalla prua`,
      `Vento apparente  ${s.aws.toFixed(0)} nodi · ${Math.abs(s.awa).toFixed(0)}°`,
      `Prua ${String(s.heading.toFixed(0)).padStart(3, '0')}°   VMG ${Math.abs(v).toFixed(1)} nodi ${v >= 0 ? 'verso il vento' : 'sottovento'}`,
      `Scarroccio ${Math.abs(leeway(s)).toFixed(0)}°   ${Spec.windsurf ? rakeText(s) : `Timone ${s.rudder.toFixed(0)}°`}`,
      ...(Spec.foil ? [s.fly > 0.2 ? `<b style="color:#4dff66">IN VOLO</b> · scafo a ${flyCm(s)} cm dall'acqua` : 'Scafo in acqua · si vola da 8 nodi di vento'] : []),
      `Vele: ${s.backMain ? `RANDA SCONTRATA A ${s.backMain > 0 ? 'DRITTA' : 'SINISTRA'}${key('K')}` : s.bando ? 'IN BANDO' + key('SPAZIO') : (sim.autoTrim ? 'AUTOMATICHE' : 'MANUALI') + key('T')}${s.farfalla ? '   ·   A FARFALLA' + key('Y') : ''}${s.cappa ? '   ·   FIOCCO IN CAPPA' + key('U') : ''}${s.spi ? kiteText(s.spiUp < 1 ? '   ·   SPI IN ISSATA' : '   ·   SPI') + key('E') : s.spiUp > 0 ? kiteText('   ·   SPI IN AMMAINATA') : ''}${Spec.cbLift ? `   ·   deriva ${boardText(s).toLowerCase()}` : Spec.solo ? '' : `   ·   ${SAIL_PLANS[clamp(s.reef, 0, 3)]}${key(s.reef === 0 ? 'Z' : s.reef === 3 ? 'X' : 'Z/X')}`}`,
      next,
      lap,
      ...(sim.lastMob !== null ? [`Uomo a mare: recuperato in ${clock(sim.lastMob)}`] : []),
      ...(sim.lastGav !== null ? [`Gavitello: preso in ${clock(sim.lastGav)}`] : []),
      ...(sim.lastPier !== null ? [`Pontile: attraccati in ${clock(sim.lastPier)}`] : []),
    ].map((l) => `<div>${windText(l)}</div>`).join('');

    this.drawDial(s, aids);
    this.drawMap(sim, s, time);
    this.drawPointer(sim, s, world, time);
    // scotte
    const ideal = idealSheets(s);
    for (const [id, val, idl, luff, ang] of [['main', s.mainSheet, ideal.main, s.mainLuff, s.mainAngle], ['jib', s.jibSheet, ideal.jib, s.jibLuff, s.jibAngle]]) {
      $(id + 'Fill').style.width = `${Math.max(2, val * 100)}%`;
      const mk = $(id + 'Ideal');
      mk.style.left = `${idl * 100}%`;
      mk.style.display = aids && !sim.autoTrim ? 'block' : 'none';
      const lab = $(id + 'Val');
      lab.textContent = luff > 0.35 ? 'SBATTE' : `${Math.abs(ang).toFixed(0)}°`;
      lab.style.color = luff > 0.35 ? COLORS.bad : '#fff';
    }
    if (!this.touch) this.drawHelm(s, sim.settings.steering === 2);
    // consigli e filetti
    $('tips').style.display = aids ? 'block' : 'none';
    $('tell').style.display = aids && !Spec.solo ? 'block' : 'none';
    if (aids && text) {
      // sui telefoni i tasti Z e X sono i pulsanti RIDUCI e AUMENTA
      let tips = Coach.tips(s, this.lake, sim.mob, sim.gav, sim.pier).map(([t, tone]) => `<li style="color:${COLORS[tone]}">${this.keyless(t)}</li>`);
      // in lezione la tappa da fare viene prima di tutto, con la barretta che si riempie mentre la si tiene
      const L = this.lesson;
      if (L && !L.done) {
        const st = L.step, fill = st.hold ? Math.min(1, L.hold / st.hold) : 0;
        tips = [`<li class="lstep"><small>LEZIONE ${L.n} · TAPPA ${L.i + 1} DI ${L.steps.length}</small><b>${kiteText(st.title)}</b> ${this.keyless(kiteText(st.text))}`
          + `${st.hold ? `<span class="lbar"><i style="width:${(fill * 100).toFixed(0)}%"></i></span>` : ''}</li>`, ...tips.slice(0, 2)];
      }
      HUD.put('tipList', tips.join(''), 'innerHTML');
      HUD.put('tipsTitle', L && !L.done ? `LEZIONE ${L.n} · ${L.def.title.toUpperCase()}` : "L'ISTRUTTORE DICE");
    }
    if (aids && !Spec.solo) {
      const [t, tone] = Coach.telltales(s, sim.gav, sim.pier);
      const verdict = $('tellVerdict');
      verdict.textContent = t; verdict.style.color = COLORS[tone];
      this.drawTelltales(s, time);
    }
    // messaggi
    const age = sim.time - sim.messageTime;
    const msg = $('message');
    msg.textContent = this.keyless(sim.message);
    msg.style.color = COLORS[sim.tone];
    msg.style.opacity = clamp(4 - age, 0, 1);
    const st = $('status');
    if (sim.replay !== null) st.textContent = `◀◀  MOVIOLA  ${(sim.historySpan[1] - sim.replay).toFixed(1)} s fa  ·  ${this.touch ? 'DIRETTA per tornare in mare' : 'R per tornare in diretta, P pausa'}`;
    else if (this.heard && time - this.heard.at < 3 && !sim.paused) st.textContent = `🎤 «${this.heard.text.slice(-48)}»`;
    else if (sim.paused) st.textContent = this.touch ? 'PAUSA  ·  tocca RIPARTI per continuare' : 'PAUSA  ·  trascina col tasto destro per girare intorno alla barca  ·  P per ripartire';
    else st.textContent = '';
    // coi tasti cliccabili in vista qui sotto basta dire cosa fa il mouse
    if (!this.touch) $('footer').textContent = windText(this.keyPanel && !this.keyPanel.off ? `Vista: ${CAMERAS[world.mode]}   ·   mouse: trascina per il timone, tasto destro per girare intorno, rotella per lo zoom` : `Vista: ${CAMERAS[world.mode]} (C)   ·   ${sim.talking ? '9 pronti a virare   ·   8 ad abbattere   ·   ' : sim.autoTrim ? '8 randa al centro per abbattere   ·   ' : ''}L lezioni guidate   ·   H istruzioni   ·   ESC menu`);
  }

  /** Freccione giallo verso la prossima boa (con gli aiuti). Da lontano sta sopra la boa e la indica; se la boa e'
   *  fuori dallo schermo scivola su un ovale intorno al centro e punta verso di lei. Avvicinandosi sfuma e lascia
   *  il posto alla freccia antioraria sull'acqua. Con l'uomo a mare diventa arancione e indica il salvagente anche
   *  senza aiuti: e' il braccio di chi a prua non lo perde di vista. Nell'esercizio del gavitello indica il gavitello. */
  drawPointer(sim, s, world, time) {
    const P = this.ptr, mob = sim.mobShown, dock = sim.pier?.phase === 'in' ? sim.pier.plan.spot : null;
    const gav = dock ?? (sim.gav && !sim.mooredShown ? sim.gavShown : null);
    const m = mob ?? gav ?? sim.marks[sim.nextMark], dist = len(sub(m, s.pos));
    const [near, far] = mob || gav ? [12, 20] : [MARK_NEAR, MARK_FAR];
    // ormeggiati al gavitello non c'e' niente da indicare
    const k = (sim.mooredShown || (sim.pier && !dock)) && !mob ? 0 : mob || gav || sim.settings.aids ? clamp((dist - near) / (far - near), 0, 1) : 0;
    if (!!mob !== P.mob) {
      P.mob = !!mob;
      P.el.classList.toggle('mob', P.mob); P.tag.classList.toggle('mob', P.mob);
    }
    if ((k > 0) !== P.shown) {
      P.shown = k > 0;
      P.el.style.display = P.tag.style.display = P.shown ? 'block' : 'none';
      P.b = null;
    }
    if (!P.shown) return;
    const dt = clamp(time - P.t, 0, 0.1);
    P.t = time;
    if (!P.size) P.size = P.el.offsetWidth;
    const text = `${mob ? 'SALVAGENTE' : dock ? 'PONTILE' : gav ? 'GAVITELLO' : MARK_NAMES[sim.nextMark]}|${dist < 1000 ? `${Math.round(dist / 5) * 5} m` : `${(dist / 1000).toFixed(1)} km`}`;
    if (text !== P.text) {
      const [name, d] = text.split('|');
      $('markName').textContent = name;
      $('markDist').textContent = d;
      P.lw = P.tag.offsetWidth; P.lh = P.tag.offsetHeight;
      P.text = P.lw ? text : null;                         // nascosto non si misura: si riprova
    }
    const W = innerWidth, H = innerHeight, A = P.size || 50;
    // sul telefono la parte libera dello schermo sta tra i pulsanti in alto e quelli in basso
    const small = this.touch && this.phone.matches, top = small ? A * 1.3 + 86 : A * 2.2, low = small ? H * 0.6 : H * 0.95;
    // la cima della boa sullo schermo; se e' dietro la telecamera la proiezione si capovolge
    const v = P.v.set(m.x, mob ? 0.8 : gav ? 0.6 : 2.4, -m.y).project(world.camera), behind = v.z > 1;
    const sx = (1 + (behind ? -v.x : v.x)) / 2 * W, sy = (1 - (behind ? -v.y : v.y)) / 2 * H;
    const inside = !behind && sx > W * 0.05 && sx < W * 0.95 && sy > top && sy < low;
    // sopra la boa (b = 0) o sul bordo (b = 1): si passa dall'uno all'altro in un quarto di secondo
    P.b = P.b === null ? +!inside : clamp(P.b + (inside ? -dt : dt) * 4, 0, 1);
    const cy = small ? H * 0.42 : H / 2;
    let dx = sx - W / 2, dy = sy - cy;
    const L = Math.hypot(dx, dy);
    if (L < 1) { dx = 0; dy = 1; } else { dx /= L; dy /= L; }
    let r = 1 / Math.hypot(dx / (W * 0.4), dy / (H * (this.touch ? 0.32 : 0.36)));     // sui telefoni sopra c'e' la fila di pulsanti
    r = Math.max(Math.min(W, H) * (small ? 0.05 : 0.18), this.clearOfPanels(W / 2, cy, dx, dy, r, A * (small ? 0.72 : 0.55)));
    const ex = W / 2 + dx * r, ey = cy + dy * r, ea = Math.atan2(dy, dx) * 180 / Math.PI;
    const bx = clamp(sx, 0, W), by = clamp(sy, 0, H) - A * 0.61 - 4;
    const b = P.b * P.b * (3 - 2 * P.b);
    const x = bx + (ex - bx) * b, y = by + (ey - by) * b, a = 90 + norm180(ea - 90) * b;
    // la freccia avanza e torna indietro nella direzione in cui punta
    const c = Math.cos(rad(a)), sn = Math.sin(rad(a)), nudge = A * 0.07 * (1 + Math.sin(time * 3.4));
    P.el.style.transform = `translate(${(x + c * nudge - A / 2).toFixed(1)}px, ${(y + sn * nudge - A / 2).toFixed(1)}px) rotate(${a.toFixed(1)}deg)`;
    // la targhetta: accanto alla freccia sopra la boa (dalla parte dove c'e' posto), dietro la coda sul bordo
    if (sx > W * 0.75) P.side = -1; else if (sx < W * 0.65) P.side = 1;
    const lw = P.lw || 120, lh = P.lh || 40, back = A * 0.45 + Math.abs(c) * lw / 2 + Math.abs(sn) * lh / 2 + 4;
    const nx = x + P.side * (A * 0.42 + lw / 2 + 8), tx = x - c * back, ty = y - sn * back;
    const lx = clamp(nx + (tx - nx) * b, lw / 2 + 4, W - lw / 2 - 4), ly = clamp(y + (ty - y) * b, lh / 2 + (small ? 88 : 4), H - lh / 2 - 4);
    P.tag.style.transform = `translate(${(lx - lw / 2).toFixed(1)}px, ${(ly - lh / 2).toFixed(1)}px)`;
    const op = k.toFixed(2);
    if (P.el.style.opacity !== op) P.el.style.opacity = P.tag.style.opacity = op;
  }

  /** Sul bordo la freccia non deve finire sotto un pannello: la si avvicina al centro finche' ne esce.
   *  I riquadri dei pannelli si rileggono una volta al secondo. */
  clearOfPanels(cx, cy, dx, dy, r, pad) {
    const now = performance.now();
    if (!this.panels || now - this.panelsT > 1000) {
      this.panelsT = now;
      this.panels = ['instruments', 'keys', 'dial', 'map', 'tips', 'tell', 'controls', 'tiller', 'sheets', 'tbar', 'extra']
        .map((id) => $(id)).filter((el) => el.offsetParent !== null).map((el) => el.getBoundingClientRect());
    }
    // lungo il raggio dal centro: [entrata, uscita] nella fascia di ogni asse
    const slab = (c, d, lo, hi) => d ? [Math.min((lo - c) / d, (hi - c) / d), Math.max((lo - c) / d, (hi - c) / d)]
      : c > lo && c < hi ? [-Infinity, Infinity] : [Infinity, -Infinity];
    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.panels) {
        const [ax, bx] = slab(cx, dx, b.left - pad, b.right + pad), [ay, by] = slab(cy, dy, b.top - pad, b.bottom + pad);
        const enter = Math.max(ax, ay), exit = Math.min(bx, by);
        if (enter < exit && r > enter && enter > 0) r = enter;
      }
    }
    return r;
  }

  /** Sui telefoni i tasti diventano i nomi dei pulsanti. */
  keyless(t) {
    if (!this.touch) return t;
    return t.replace(/ \(Z\)/i, Spec.cbLift ? '' : ' (RIDUCI)').replace(/ \(X\)/i, Spec.cbLift ? '' : ' (AUMENTA)').replace(/ \(SPAZIO\)/i, '').replace(/ \(K\)/i, '').replace(/ \(Y\)/i, '').replace(/ \(E\)/i, '').replace(/ \(U\)/i, '').replace(/ \([0.]\)/, '').replace(/ \([89]\)/, '').replace(/ \([QAWS]\)/g, '').replace(/ \(T\)/, ' (VELE AUTO)');
  }

  /** Comandi a dito: posizione della barra, scotte, pulsanti che cambiano scritta, dati essenziali. */
  refreshTouch(sim, s, world) {
    const steering = sim.settings.steering;
    // la barra vera si sposta al contrario della pala del timone
    const f = clamp(s.rudder / Spec.rudderMax * (steering === 1 ? -1 : 1), -1, 1) * 0.5 + 0.5;
    $('tillerKnob').style.left = `calc(26px + (100% - 52px) * ${f.toFixed(4)})`;
    HUD.put('tillerLabel', ['BARRA: LA PRUA VA DOVE SPOSTI IL DITO', 'BARRA VERA: SPINGI E LA PRUA VA DALL\'ALTRA PARTE', 'RUOTA: COME UN VOLANTE'][steering]);
    document.body.classList.toggle('auto-trim', sim.autoTrim);
    if (!sim.autoTrim) {
      const ideal = idealSheets(s), show = sim.settings.aids ? 'block' : 'none';
      // la barra piena = scotta cazzata, come il pulsante in alto
      $('tMainFill').style.width = `${(1 - s.mainSheet) * 100}%`;
      $('tJibFill').style.width = `${(1 - s.jibSheet) * 100}%`;
      Object.assign($('tMainIdeal').style, { left: `${(1 - ideal.main) * 100}%`, display: show });
      Object.assign($('tJibIdeal').style, { left: `${(1 - ideal.jib) * 100}%`, display: show });
    }
    HUD.put('tTrim', sim.autoTrim ? 'VELE AUTO' : 'VELE MAN.').classList.toggle('on', !sim.autoTrim);
    HUD.put('tReefIn', Spec.cbLift ? 'ALZA DERIVA' : 'RIDUCI').classList.toggle('on', !!Spec.cbLift && s.cbSet > 0);
    HUD.put('tReefOut', Spec.cbLift ? 'GIÙ DERIVA' : 'AUMENTA');
    HUD.put('tBando', s.bando ? 'RIPRENDI LE SCOTTE' : 'VELE IN BANDO').classList.toggle('on', s.bando);
    $('tBando').style.display = '';
    HUD.put('tBack', s.backMain ? 'MOLLA IL BOMA' : 'SCONTRA RANDA').classList.toggle('on', !!s.backMain);
    // pulsanti che servono solo in certe andature: spi dal traverso in giu', farfalla in poppa, randa scontrata da fermi
    const twa = Math.abs(twaOf(s));
    const spiB = HUD.put('tSpi', kiteText(s.spi ? 'AMMAINA SPI' : 'ISSA SPI'));
    spiB.classList.toggle('on', !!s.spi);
    spiB.style.display = !Spec.solo && (s.spi || twa > 75) ? '' : 'none';
    const wing = HUD.put('tWing', s.farfalla ? 'TOGLI FARFALLA' : 'FARFALLA');
    wing.classList.toggle('on', s.farfalla);
    wing.style.display = Spec.solo ? 'none' : s.farfalla || (twa > 145 && !s.spi) ? '' : 'none';
    $('tBack').style.display = Spec.windsurf ? 'none' : s.backMain || twa < 75 ? '' : 'none';
    const cappa = HUD.put('tCappa', s.cappa ? 'LIBERA FIOCCO' : 'FIOCCO IN CAPPA');
    cappa.classList.toggle('on', !!s.cappa);
    cappa.style.display = Spec.solo ? 'none' : s.cappa || (twa < 130 && !s.spi && !s.backMain) ? '' : 'none';
    HUD.put('tPause', sim.paused ? 'RIPARTI' : 'PAUSA').classList.toggle('on', sim.paused);
    // la chiamata della manovra: un pulsante per la virata e uno per l'abbattuta, sempre tutti e due. Con la modalita'
    // vocale spenta resta solo quello dell'abbattuta, che fa cazzare la randa al centro (con le vele automatiche)
    const quiet = !sim.talking;
    for (const [id, kind, ask, go] of [['tCall', 'tack', 'PRONTI A VIRARE?', 'PRONTI! ORA VIRA'],
      ['tCallG', 'gybe', quiet ? 'RANDA AL CENTRO' : 'PRONTI AD ABBATTERE?', quiet ? 'ORA ABBATTI' : 'PRONTI! ORA ABBATTI']]) {
      const mine = sim.call?.kind === kind;
      const b = HUD.put(id, !mine ? ask : sim.call.ready ? go : `«${ask}»`);
      b.classList.toggle('on', mine);
      b.style.display = sim.gav?.moored || sim.pier?.phase === 'moored' || sim.replay !== null || Spec.windsurf || (quiet && (kind === 'tack' || !sim.autoTrim)) ? 'none' : '';
    }
    // da scuffiati i due pulsanti blu diventano uno solo, che raddrizza la barca
    if (s.cap && sim.replay === null) {
      const b = HUD.put('tCall', Spec.windsurf ? (s.cap === 1 ? 'RIPARTI' : 'SI RIPARTE…') : s.cap === 1 ? 'RADDRIZZA LA BARCA' : 'SI RADDRIZZA…');
      b.classList.add('on'); b.style.display = ''; $('tCallG').style.display = 'none';
      for (const id of ['tSpi', 'tCappa', 'tBack', 'tWing']) $(id).style.display = 'none';
      $('tBando').classList.remove('on'); if (Spec.windsurf) $('tBando').style.display = 'none';
    }
    // lezioni ed esercizi dietro a un pulsante solo; durante un esercizio lo annulla o molla gli ormeggi
    const ex = exerciseKey(sim, this.lesson);
    HUD.put('tLess', ex ? ex[1] : 'LEZIONI GUIDATE').classList.toggle('on', !!ex);
    for (const [id, d, sign] of [['tWindDn', -1, '−'], ['tWindUp', 1, '+']]) {
      const w = windStep(sim, d);
      HUD.put(id, w ? `VENTO\u00a0${sign} ${w[1]}\u00a0NODI` : `VENTO\u00a0${sign}`).style.opacity = w ? '' : '.5';
    }
    HUD.put('tSteer', ['TIMONE: SEMPLICE', 'TIMONE: REALE', 'TIMONE: RUOTA'][steering]);
    HUD.put('tReplay', sim.replay !== null ? 'DIRETTA' : 'MOVIOLA').classList.toggle('on', sim.replay !== null);
    const lap = sim.lapStart !== null ? `  ·  giro ${((sim.time - sim.lapStart) / 60) | 0}:${String(((sim.time - sim.lapStart) | 0) % 60).padStart(2, '0')}` : '';
    const mob = sim.mobShown, gav = sim.pier ? sim.pier.plan.spot : sim.gav ? sim.gavShown : null, m = mob ?? gav ?? sim.marks[sim.nextMark];
    const heel = `${Math.abs(s.heel).toFixed(0)}°`;
    HUD.put('mini', this.phone.matches ? `Vento ${s.tws.toFixed(0)} nodi · ${Spec.foil && s.fly > 0.2 ? `VOLA ${flyCm(s)} cm` : `sband. ${heel}`}\n${!mob && sim.dockedShown ? 'Ormeggiati al pontile' : `${mob ? 'Salvagente' : sim.pier ? 'Pontile' : gav ? 'Gavitello' : 'Boa'} a ${len(sub(m, s.pos)).toFixed(0)} m${lap}`}` : `${Spec.foil && s.fly > 0.2 ? `IN VOLO, ${flyCm(s)} cm · ` : ''}Sbandamento ${heel}`);
    $('mini').style.color = Math.abs(s.heel) > 25 ? COLORS.bad : '';
  }

  /** Rosa del vento: la barca vista dall'alto, vento reale e apparente, angolo morto. */
  drawDial(s, aids) {
    const g = this.dial, R = 105, cx = 135, cy = 132;
    g.clearRect(0, 0, 270, 290);
    g.save(); g.translate(cx, cy);
    g.fillStyle = 'rgba(8,18,31,0.62)'; g.beginPath(); g.arc(0, 0, R + 22, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
    // canvas: y verso il basso, angoli in senso orario; la barca punta in alto
    const ang = (a) => rad(a) - Math.PI / 2;
    if (aids) {
      g.fillStyle = 'rgba(255,51,51,0.22)';
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, ang(twaOf(s) - 34), ang(twaOf(s) + 34)); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(235,235,235,0.9)';
    g.beginPath(); g.moveTo(0, -44); g.bezierCurveTo(15, -22, 17, 6, 15, 34); g.lineTo(-15, 34); g.bezierCurveTo(-17, 6, -15, -22, 0, -44); g.fill();
    const boom = (px, py, a, l, w) => {
      g.strokeStyle = '#f28c1a'; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(rad(a)) * l, py + Math.cos(rad(a)) * l); g.stroke();
    };
    boom(0, -8, s.mainAngle, 38, 4);
    if (s.jibFurl < 0.5 && !Spec.solo) boom(0, -42, s.jibAngle, 32, 3);
    if (s.spiUp > 0.2) {
      // lo spi: una vela gialla gonfia davanti alla prua
      g.strokeStyle = s.spiLuff > 0.5 ? 'rgba(255,194,14,0.5)' : '#ffc20e'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.arc(0, -50, 26 * s.spiUp, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    }
    for (const [a, color, label] of [[twaOf(s), '#59b3ff', 'REALE'], [s.awa, '#ffd933', 'APPARENTE']]) {
      g.save(); g.rotate(rad(a));
      g.strokeStyle = color; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -R - 18); g.lineTo(0, -R + 46); g.moveTo(-9, -R + 32); g.lineTo(0, -R + 48); g.lineTo(9, -R + 32); g.stroke();
      g.fillStyle = color; g.textAlign = 'center';
      // sul telefono la rosa e' meno di meta': al posto del nome basta l'iniziale accanto alla freccia
      if (this.phone.matches && this.touch) { g.font = 'bold 26px "Avenir Next", sans-serif'; g.fillText(label[0], 20, -R + 14); }
      else { g.font = 'bold 11px "Avenir Next", sans-serif'; g.fillText(label, 0, -R - 24); }
      g.restore();
    }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `600 ${this.phone.matches && this.touch ? 21 : 13}px "Avenir Next", sans-serif`; g.textAlign = 'center';
    g.fillText(`VENTO ${s.tws.toFixed(0)} NODI DA ${String(s.twd.toFixed(0)).padStart(3, '0')}°`, cx, 282);
  }

  /** Mappa del lago intorno alla barca (nord in alto), con boe, base e scia. */
  drawMap(sim, s, time) {
    const g = this.map, R = 95, cx = 100, cy = 100, k = R / 1600;
    g.clearRect(0, 0, 200, 220);
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    g.fillStyle = 'rgba(56,77,51,0.94)'; g.fillRect(0, 0, 200, 200);
    const P = (p) => [cx + (p.x - s.pos.x) * k, cy - (p.y - s.pos.y) * k];
    this.lake.rings.forEach((ring, i) => {
      g.beginPath();
      ring.forEach((p, j) => { const [x, y] = P(p); if (j) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath();
      g.fillStyle = i === 0 ? '#1f527a' : 'rgb(56,77,51)';
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.stroke();
    });
    if (sim.track.length) {
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.beginPath();
      sim.track.forEach((p, j) => { const [x, y] = P(p); if (j) g.lineTo(x, y); else g.moveTo(x, y); });
      const [x, y] = P(s.pos); g.lineTo(x, y); g.stroke();
    }
    const [bx, by] = P({ x: 0, y: 0 });
    g.fillStyle = '#ff6650'; g.fillRect(bx - 3.5, by - 3.5, 7, 7);
    // le boe dell'Universita': un puntino giallo cerchiato di rosso, da evitare
    if (this.lake.station) { const [x, y] = P(this.lake.station[0]); g.fillStyle = '#ffd400'; g.strokeStyle = '#e0281e'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.stroke(); }
    sim.marks.forEach((m, i) => {
      const [x, y] = P(m);
      // freccia antioraria: la boa si lascia a sinistra
      const a0 = 0.6, a1 = a0 - 4.6, r = 10;
      g.strokeStyle = i === sim.nextMark ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.45)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(x, y, r, a0, a1, true); g.stroke();
      const hx = x + r * Math.cos(a1), hy = y + r * Math.sin(a1), tx = Math.sin(a1), ty = -Math.cos(a1);
      g.fillStyle = g.strokeStyle;
      g.beginPath(); g.moveTo(hx + tx * 4, hy + ty * 4); g.lineTo(hx - ty * 3 - tx * 1.5, hy + tx * 3 - ty * 1.5); g.lineTo(hx + ty * 3 - tx * 1.5, hy - tx * 3 - ty * 1.5); g.fill();
      g.fillStyle = '#ffcc1a'; g.strokeStyle = '#000'; g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); g.stroke();
      if (i === sim.nextMark) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * (1 + 0.15 * Math.sin(time * 4)), 0, 7); g.stroke(); }
    });
    {
      // il gavitello della scuola: pallino bianco col centro arancione, che pulsa durante l'esercizio
      const [x, y] = P(sim.gavShown);
      g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#ff7a1f'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill();
      if (sim.gav && !sim.gav.moored) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * (1 + 0.15 * Math.sin(time * 4)), 0, 7); g.stroke(); }
    }
    if (sim.pier && sim.pier.phase !== 'moored') {
      // il posto al pontile: un quadratino verde che pulsa
      const [x, y] = P(sim.pier.plan.spot);
      g.strokeStyle = '#4dff66'; g.lineWidth = 2; const q = 5 * (1 + 0.15 * Math.sin(time * 4)); g.strokeRect(x - q, y - q, 2 * q, 2 * q);
    }
    const mob = sim.mobShown;
    if (mob) {
      // il salvagente: pallino arancione che lampeggia
      const [x, y] = P(mob);
      g.fillStyle = '#ff7a1f'; g.strokeStyle = '#000'; g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = `rgba(255,122,31,${(0.5 + 0.5 * Math.sin(time * 6)).toFixed(2)})`; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke();
    }
    g.restore();
    g.save(); g.translate(cx, cy); g.rotate(rad(s.heading));
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 12px "Avenir Next", sans-serif'; g.textAlign = 'center';
    g.fillText('N', cx, cy - R + 16);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `${this.phone.matches && this.touch ? 17 : 11}px "Avenir Next", sans-serif`;
    g.fillText(`${this.lake.place?.lake ?? "LAGO D'ISEO"} · 3 km`, cx, 214);
  }

  /** Barra (vista dall'alto) o ruota, e inclinometro. */
  drawHelm(s, wheel) {
    const g = this.helm;
    g.clearRect(0, 0, 230, 104);
    g.fillStyle = '#fff'; g.font = 'bold 13px "Avenir Next", sans-serif'; g.textAlign = 'center';
    g.fillText(wheel ? 'RUOTA' : Spec.windsurf ? 'ALBERO' : 'BARRA', 55, 16); g.fillText('SBANDAMENTO', 170, 16);
    if (wheel) {
      const a0 = -Math.PI / 2 + rad(s.rudder) * 4;
      g.strokeStyle = '#d9d9d9'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.arc(55, 58, 30, 0, 7); g.stroke();
      for (let k = 0; k < 3; k++) { const a = a0 + k * 2 * Math.PI / 3; g.beginPath(); g.moveTo(55, 58); g.lineTo(55 + Math.cos(a) * 30, 58 + Math.sin(a) * 30); g.stroke(); }
      g.beginPath(); g.moveTo(55 + Math.cos(a0) * 30, 58 + Math.sin(a0) * 30); g.lineTo(55 + Math.cos(a0) * 38, 58 + Math.sin(a0) * 38); g.stroke();
    } else {
      // la barra si muove al contrario della pala del timone
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(15, 86, 80, 4);
      // sul windsurf e' l'albero visto di fianco, con la prua a destra: indietro si orza, avanti si poggia
      const ta = Spec.windsurf ? -rad(s.rudder * (s.awa >= 0 ? 1 : -1)) : -rad(s.rudder);
      if (Spec.windsurf) { g.fillStyle = '#fff'; g.font = '10px "Avenir Next", sans-serif'; g.fillText('ORZA', 14, 80); g.fillText('POGGIA', 98, 80); }
      g.strokeStyle = '#cc9959'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(55, 88); g.lineTo(55 + Math.sin(ta) * 56, 88 - Math.cos(ta) * 56); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 3;
    g.beginPath(); g.arc(170, 30, 50, Math.PI / 2 - 0.9, Math.PI / 2 + 0.9); g.stroke();
    for (const lim of [-25, 25]) {
      const a = Math.PI / 2 - rad(lim) * 2;
      g.strokeStyle = 'rgba(255,77,77,0.9)';
      g.beginPath(); g.moveTo(170 + 44 * Math.cos(a), 30 + 44 * Math.sin(a)); g.lineTo(170 + 56 * Math.cos(a), 30 + 56 * Math.sin(a)); g.stroke();
    }
    const ha = Math.PI / 2 - rad(clamp(s.heel, -60, 60)) * 2;
    g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(170, 30); g.lineTo(170 + 48 * Math.cos(ha), 30 + 48 * Math.sin(ha)); g.stroke();
    g.fillStyle = Math.abs(s.heel) > 25 ? COLORS.bad : '#fff'; g.font = 'bold 15px "Avenir Next", sans-serif';
    g.fillText(`${Math.abs(s.heel).toFixed(0)}°`, 170, 66);
  }

  /** Filetti del fiocco ingranditi: dritti, alzati (sopravento) o cadenti (sottovento). */
  drawTelltales(s, time) {
    const g = this.tell;
    g.clearRect(0, 0, 226, 96);
    g.font = `${this.phone.matches && this.touch ? 15 : 9}px "Avenir Next", sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText('SOPRAVENTO', 58, 10); g.fillText('SOTTOVENTO', 168, 10);
    for (let i = 0; i < 6; i++) {
      const windward = i < 3, k = i % 3;
      const stall = windward ? clamp((6 - s.jibAlpha) / 6, 0, 1) : clamp((s.jibAlpha - 22) / 10, 0, 1);
      const off = Math.abs(s.awa) > 120 || s.jibLuff > 0.5 ? 1 : stall;
      const x0 = windward ? 18 : 128, y0 = 26 + k * 24;
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x0, 16); g.lineTo(x0, 90); g.stroke();
      g.strokeStyle = windward === (s.jibSide < 0) ? '#33d94d' : '#f23333';
      g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0);
      let px = x0, py = y0;
      for (let j = 1; j <= 6; j++) {
        const wig = off * Math.sin(time * 21 + j * 1.3 + i * 2) * 1.1;
        const a = wig + off * (windward ? 0.9 : -1.1);
        px += Math.cos(a) * 12; py -= Math.sin(a) * 12;
        g.lineTo(px, py);
      }
      g.stroke();
    }
  }

  // --- menu e aiuto ---------------------------------------------------------------------------
  menuRows(st) {
    const winds = this.lake.winds ?? DIRECTIONS;
    return [
      ['LAGO', this.lake.place?.name ?? "ISEO · CASTRO"],
      ['VENTO', `${WINDS[st.windIndex][0]}  ${WINDS[st.windIndex][1]} NODI`],
      ['RAFFICHE E SALTI', st.gusts ? 'SÌ' : 'NO (vento costante)'],
      ['DIREZIONE', `${winds[st.windFrom][0]} (${winds[st.windFrom][1]})`],
      ['TIMONE', Spec.windsurf ? 'NON C\'È: SI INCLINA LA VELA' : STEERING[st.steering]],
      ['BARCA', this.lake.place.boats[st.boat].name],
      ['AIUTI ISTRUTTORE', st.aids ? 'SÌ' : 'NO'],
      ['TRIANGOLO DEI VENTI', st.triangle ? 'SÌ (frecce sull\'acqua)' : 'NO'],
      ['ARIA SPORCA', st.dirtyAir ? 'SÌ (scia sottovento)' : 'NO'],
      ['MODALITÀ VOCALE', VOICE_MODES[st.voices ?? 0]],
      // solo con la deriva: le altre barche non scuffiano
      ...(Spec.windsurf ? [['CADUTE', st.capsize ? 'SÌ (e si riparte)' : 'NO']] : Spec.dinghy ? [['SCUFFIA', st.capsize ? 'SÌ (e si raddrizza)' : 'NO']] : []),
    ];
  }
  /** L'elenco delle lezioni guidate, col voto migliore di ognuna. */
  showLessons(list, progress, onPick) {
    const mmss = (s) => `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
    $('lessonList').innerHTML = list.map((l, i) => {
      const p = progress[l.id];
      if (!offered(l)) return '';
      return `<div class="lcard" data-i="${i}"><span class="num">${i + 1}</span><div><h3>${l.title}${l.key ? ` <kbd class="desk">${l.key}</kbd>` : ''}</h3><p>${l.boat ? l.goal : windText(l.goal)}</p></div>`
        + `<div class="lstars">${p ? '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars) : '☆☆☆'}<small>${p ? 'in ' + mmss(p.time) : 'da fare'}</small></div></div>`;
    }).join('');
    for (const c of $('lessonList').querySelectorAll('.lcard')) c.onclick = () => onPick(+c.dataset.i);
  }

  showMenu(st, onChange) {
    const rows = this.menuRows(st);
    this.menuRow = Math.min(this.menuRow, rows.length - 1);
    $('menuRows').classList.toggle('six', rows.length > 10);
    $('menuRows').innerHTML = rows.map(([a, b], i) =>
      `<div class="row${i === this.menuRow ? ' sel' : ''}" data-i="${i}"><span>${a}</span><span><b data-d="-1">◀</b> ${b} <b data-d="1">▶</b></span></div>`).join('');
    // le frecce cambiano avanti o indietro; toccando il resto della riga si va avanti
    for (const row of $('menuRows').querySelectorAll('.row')) {
      row.onclick = (e) => { this.menuRow = +row.dataset.i; onChange(this.menuRow, +(e.target.dataset.d || 1)); };
    }
  }
}
