// Scuola di Vela — versione web. Avvio, comandi, menu e ciclo di gioco.
import * as THREE from './vendor/three.module.min.js';
import { Lake } from './lake.js';
import { Simulation, WINDS } from './sim.js';
import { World } from './world.js';
import { HUD } from './hud.js';
import { KeyPanel, exerciseKey } from './keys.js';
import { Audio } from './audio.js';
import { Voice } from './voice.js';
import { Ear } from './listen.js';
import { renderHelp } from './help.js';
import { LESSONS, offered, LessonRun, placeForLesson, lessonWindIndex, loadProgress } from './lessons.js';
import { loadSailLogo } from './textures.js';
import { currentPlace, choosePlace, PLACE_IDS } from './places.js';
import { clamp, norm180, twaOf, speedKn, Spec, useSpec, clearCapsize, kiteText } from './physics.js';

const $ = (id) => document.getElementById(id);

// telefono o tablet: comandi a dito e grafica piu' leggera (?touch=1 o ?touch=0 per provarlo)
const params = new URLSearchParams(location.search);
const PLACE = currentPlace();                  // il lago: Iseo (Castro) o Como (Dongo)
const BOATS = PLACE.boats;                     // le barche della scuola di quel lago
$('loadText').textContent = PLACE.loading;
$('placeSub').textContent = PLACE.where;
$('placePhotos').textContent = PLACE.photos;
const TOUCH = params.has('touch') ? params.get('touch') !== '0' : matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', TOUCH);

async function loadData() {
  const files = ['terrain.bin', 'lake.bin', 'info.json', 'horizon.bin', 'trees.bin', 'houses.bin'];
  let done = 0;
  const cache = {};
  await Promise.all([loadSailLogo(), ...files.map(async (f) => {
    const r = await fetch(PLACE.data + f);
    if (!r.ok) throw new Error('manca ' + PLACE.data + f);
    cache[f] = await r.arrayBuffer();
    done++;
    $('loadBar').style.width = `${done / files.length * 70}%`;
  })]);
  return Lake.load(async (name) => cache[name], PLACE);
}

async function main() {
  const lake = await loadData();
  $('loadText').textContent = 'Preparo il lago…';
  await new Promise((r) => setTimeout(r, 30));

  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // su Retina 1,5x basta e alleggerisce molto; sui telefoni scende da sola se i fotogrammi non bastano
  const maxRatio = Math.min(window.devicePixelRatio, 1.5), minRatio = Math.min(window.devicePixelRatio, 1);
  let ratio = maxRatio;
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = TOUCH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  const sim = new Simulation(lake);
  sim.settings.boat = 0;
  sim.settings.windIndex = 0;                  // si parte con 6 nodi; nel menu, riga VENTO, si cambia
  sim.applyWind(); sim.reset();
  sim.autoTrim = true;                         // si parte sempre con le vele regolate in automatico
  const world = new World(renderer, lake, { light: TOUCH });
  // cambia barca: disegno e fisica insieme. le altre barche hanno solo la barra, e le derive non hanno terzaroli
  function setBoat(i) {
    const st = sim.settings, B = BOATS[i];
    st.boat = i;
    useSpec(B.spec);
    clearCapsize(sim.boat);
    sim.boat.cb = sim.boat.cbSet = 0;
    Object.assign(sim.boat, { fly: 0, flyRate: 0, lift: 0, vent: 0, flying: false });
    if (Spec.solo) Object.assign(sim.boat, { spi: 0, spiUp: 0, jibFurl: 0, farfalla: false, cappa: 0 });
    document.body.classList.toggle('windsurf', !!Spec.windsurf);
    if (Spec.windsurf) { st.steering = 0; Object.assign(sim, { gav: null, pier: null, call: null }); Object.assign(sim.boat, { backMain: 0 }); }
    document.body.classList.toggle('solo', !!Spec.solo);      // una vela sola: via i comandi del fiocco
    world.setBoat(B.sails);
    if (B.spec && st.steering === 2) st.steering = 0;
    if (Spec.dinghy) sim.boat.reef = 0;
  }
  const steerings = () => Spec.windsurf ? 1 : BOATS[sim.settings.boat].spec ? 2 : 3;
  setBoat(0);                                    // a Dongo si parte con la barca di Marvelia
  const hud = new HUD(lake, TOUCH);
  const audio = new Audio();
  const voice = new Voice();
  sim.settings.voices = voice.mode;
  // modalita' vocale: voci, microfono e chiamate delle manovre si accendono e si spengono tutti insieme
  function setVoiceMode(m) {
    voice.setMode(m);
    sim.settings.voices = m;
    ear.enabled = voice.on;
    if (voice.on) ear.start(true); else { ear.stop(); sim.call = null; }
    showMic();
  }
  const showSound = () => {
    $('sound').classList.toggle('muted', audio.muted);
    $('sound').title = (audio.muted ? 'Audio spento: tocca per accenderlo' : 'Audio acceso: tocca per spegnerlo') + (TOUCH ? '' : ' (M)');
  };
  showSound();
  // l'allievo da' i comandi al microfono; le parole capite compaiono sopra la barca. I comandi a voce non sono
  // interruttori come i tasti: "vele in bando" mette in bando, non toglie (cosi' se l'eco ripete un ordine non lo annulla)
  let deniedSaid = false;
  const ear = new Ear((k) => {
    if (overlay || sim.paused || sim.replay !== null || !voice.on) return;
    const b = sim.boat;
    if (k.startsWith('sheet:')) { const [, sail, d] = k.split(':'); sim.trimBy(sail, +d); return; }
    switch (k) {
      case 'tack': case 'gybe': sim.announce(k, true); break;
      case 'goTack': sim.helmGo('tack'); break;
      case 'goGybe': sim.helmGo('gybe'); break;
      case 'bandoOn': if (!b.bando) sim.toggleBando(); break;
      case 'bandoOff': if (b.bando) sim.toggleBando(); break;
      case 'spiUp': if (!b.spi) sim.toggleSpi(); break;
      case 'spiDown': if (b.spi) sim.toggleSpi(); break;
      case 'wingOn': if (!b.farfalla) sim.toggleFarfalla(); break;
      case 'wingOff': if (b.farfalla) sim.toggleFarfalla(); break;
      case 'backOn': if (!b.backMain) sim.toggleBackMain(0); break;
      case 'backOff': if (b.backMain) sim.toggleBackMain(0); break;
      case 'cappaOn': if (!b.cappa) sim.toggleCappa(); break;
      case 'cappaOff': if (b.cappa) sim.toggleCappa(); break;
      case 'mob': if (!sim.mob) sim.manOverboard(true); break;
      case 'gav': if (!sim.gav) sim.mooring(); break;
      case 'pier': if (!sim.pier) sim.docking(); break;
      case 'pierOff': if (sim.pier?.phase === 'moored') sim.docking(); break;
      case 'gavOff': if (sim.gav?.moored) sim.mooring(); break;
      case 'right': sim.right(); break;
      case 'boardUp': sim.centreboard(1, true); break;
      case 'boardHalf': sim.centreboard(sim.boat.cbSet > 0.5 ? -1 : 1, false); break;
      case 'boardDown': sim.centreboard(-1, true); break;
      case 'reefIn': sim.reef(1); break;
      case 'reefOut': sim.reef(-1); break;
      case 'auto': if (!sim.autoTrim) command('KeyT'); break;
      case 'manual': if (sim.autoTrim) command('KeyT'); break;
    }
  }, (text) => { hud.heard = { text, at: performance.now() / 1000 }; }, showMic, () => voice.recent());
  function showMic() {
    $('talk').classList.toggle('off', !voice.on);
    $('tVoice').textContent = voice.on ? 'VOCE SÌ' : 'VOCE NO';
    $('tVoice').classList.toggle('off', !voice.on);
    $('talk').title = voice.on ? 'Modalità vocale accesa: voci, microfono e chiamate (tocca per spegnere tutto)' : 'Modalità vocale spenta (tocca per accenderla)';
    $('instruments').classList.toggle('voiceoff', !voice.on);       // il microfono sparisce, il fumetto prende il suo posto
    const b = $('mic');
    b.classList.toggle('on', ear.listening);
    b.classList.toggle('wait', ear.wanted && !ear.listening);
    b.classList.toggle('na', !ear.supported || ear.denied);
    b.title = !ear.supported ? 'Questo browser non sa ascoltare: usa Safari o Chrome'
      : ear.denied ? 'Microfono non concesso: permettilo nelle impostazioni del browser'
      : ear.blocked ? 'Tocca lo schermo per riaccendere il microfono'
      : ear.wanted ? 'Ti ascolto: «pronti a virare?», «vele in bando», «cazza la randa»... (tocca per spegnere)' : 'Comandi a voce: tocca per accendere il microfono';
    if (ear.denied && !deniedSaid) { deniedSaid = true; sim.say('MICROFONO NON CONCESSO: PERMETTILO NELLE IMPOSTAZIONI DEL BROWSER', 'warn'); }
  }
  ear.enabled = voice.on;
  showMic();
  $('loadBar').style.width = '100%';

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    world.camera.aspect = w / h;
    world.camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  // Safari su iPhone aggiorna le misure un attimo dopo la rotazione o quando la sua barra sparisce
  window.addEventListener('orientationchange', () => setTimeout(resize, 400));
  window.visualViewport?.addEventListener('resize', resize);
  resize();

  // --- comandi ------------------------------------------------------------------------------
  const keys = new Set();
  let overlay = 'menu', helpReturn = 'menu', mouseTarget = null, drag = null, demo = 0;
  let centering = false;                       // freccia giu': la barra va al centro, esattamente a zero, anche con un tocco
  const show = (kind) => {
    overlay = kind;
    document.body.classList.toggle('sailing', !kind);
    $('menu').style.display = kind === 'menu' ? 'flex' : 'none';
    $('help').style.display = kind === 'help' ? 'flex' : 'none';
    $('lessons').style.display = kind === 'lessons' ? 'flex' : 'none';
    $('lessonEnd').style.display = kind === 'lessonEnd' ? 'flex' : 'none';
    if (kind === 'lessons') hud.showLessons(LESSONS, loadProgress(), (i) => startLesson(LESSONS[i]));
    if (kind === 'help') { renderHelp($('helpBody'), $('helpNav'), TOUCH, voice.on); document.querySelector('.help').scrollTop = 0; }
    $('credits').style.visibility = kind === 'help' ? 'hidden' : '';      // sul telefono finirebbe sopra l'aiuto
    if (kind === 'menu') hud.showMenu(sim.settings, changeSetting);
  };
  function changeSetting(row0, d) {
    const st = sim.settings;
    // il lago: i dati sono altri, si ricarica la pagina
    if (row0 === 0) { choosePlace(PLACE_IDS[(PLACE_IDS.indexOf(PLACE.id) + (d > 0 ? 1 : PLACE_IDS.length - 1)) % PLACE_IDS.length]); return; }
    const row = row0 - 1;
    if (row === 0) { st.windIndex = (st.windIndex + d + WINDS.length) % WINDS.length; sim.applyWind(); }
    if (row === 1) { st.gusts = !st.gusts; sim.applyWind(); }
    if (row === 2) { st.windFrom = (st.windFrom + 1) % 2; sim.reset(); world.wake.reset(); }
    if (row === 3) { const n = steerings(); st.steering = (st.steering + (d > 0 ? 1 : n - 1)) % n; }
    if (row === 4) setBoat((st.boat + (d > 0 ? 1 : BOATS.length - 1)) % BOATS.length);
    if (row === 5) st.aids = !st.aids;
    if (row === 6) st.triangle = !st.triangle;
    if (row === 7) st.dirtyAir = !st.dirtyAir;
    if (row === 9) st.capsize = !st.capsize;
    if (row === 8) setVoiceMode((voice.mode + (d > 0 ? 1 : 2)) % 3);
    show('menu');
  }
  // a tutto schermo e in orizzontale dove il browser lo permette (Android, iPad); l'iPhone lo fa dalla schermata Home
  const fullscreen = () => {
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!TOUCH || !req || document.fullscreenElement || document.webkitFullscreenElement) return;
    Promise.resolve(req.call(el, { navigationUI: 'hide' })).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  };
  // --- lezioni guidate: impostazioni proprie (10 nodi, vento costante, aiuti), rimesse com'erano quando si esce ---------
  let lesson = null, lessonSaved = null, boatSaved = null;
  function restoreBoat() {
    if (!boatSaved) return;
    setBoat(boatSaved[0]); sim.settings.steering = boatSaved[1]; boatSaved = null;
  }
  function startLesson(def) {
    if (!offered(def)) return;
    const st = sim.settings;
    lessonSaved ??= { windIndex: st.windIndex, gusts: st.gusts, aids: st.aids, capsize: st.capsize };
    // la lezione del gennaker si fa col J/70, quella della scuffia col 470; le altre con la barca che c'era
    if (def.boat) { boatSaved ??= [st.boat, st.steering]; setBoat(BOATS.findIndex((b) => b.spec === def.boat)); } else restoreBoat();
    Object.assign(st, { windIndex: lessonWindIndex(def), gusts: false, aids: true, capsize: true });
    fullscreen(); audio.start(); voice.unlock(); ear.start(true);
    sim.paused = false; sim.replay = null;
    sim.reset();
    sim.autoTrim = true;                       // si parte sempre con le vele regolate in automatico
    sim.forceCalls = true;                     // le chiamate fanno parte della lezione
    placeForLesson(sim, def);
    sim.lines.length = 0;                      // niente "si esce dalla base": parla l'istruttore della lezione
    sim.say(`LEZIONE ${LESSONS.indexOf(def) + 1}: ${def.title.toUpperCase()}`, 'info');
    world.orbitYaw = 0; world.orbitPitch = 0; world.zoom = 1; world.wake.reset();
    lesson = hud.lesson = new LessonRun(sim, def);
    show('');
  }
  function endLesson() {
    if (lessonSaved) { Object.assign(sim.settings, lessonSaved); sim.applyWind(); lessonSaved = null; }
    restoreBoat();
    lesson = hud.lesson = null;
    sim.forceCalls = false;
  }
  function showLessonEnd() {
    const L = lesson, i = LESSONS.indexOf(L.def), errs = L.errors(sim), t = Math.round(L.elapsed);
    const mmss = (s) => `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
    $('leTitle').textContent = `LEZIONE ${i + 1} FINITA: ${L.def.title.toUpperCase()}`;
    $('leStars').textContent = '★'.repeat(L.stars) + '☆'.repeat(3 - L.stars);
    $('leInfo').textContent = `Tempo ${mmss(t)} · tre stelle senza errori e sotto ${mmss(L.def.par)}${L.best ? ' · il tuo voto migliore' : ''}`;
    $('leErrors').innerHTML = errs.length ? errs.map(([label, n]) => `<li>${n} ${kiteText(label)}</li>`).join('') : '<li class="ok">Nessun errore</li>';
    $('leNext').style.display = i < LESSONS.length - 1 ? '' : 'none';
    sim.paused = true;
    show('lessonEnd');
  }
  const lessonAgain = () => startLesson(lesson.def);
  const lessonNext = () => startLesson(LESSONS.find((l, i) => i > LESSONS.indexOf(lesson.def) && offered(l)) ?? lesson.def);
  // l'elenco di lezioni ed esercizi: dal menu, o dal mare (L). Dal mare il gioco aspetta e, senza scegliere, riprende com'era
  let listFrom = 'menu', wasPaused = false;
  const openLessons = (from) => {
    listFrom = from;
    if (!from) { wasPaused = sim.paused; sim.paused = true; }
    $('lessonsBack').firstChild.textContent = from ? 'TORNA AL MENU' : 'TORNA IN MARE';
    show('lessons');
  };
  const closeLessons = () => { if (!listFrom) sim.paused = wasPaused; show(listFrom); };
  /** Esercizio libero (uomo a mare, gavitello, pontile): dal mare comincia dov'e' la barca, dal menu davanti alla base. */
  const startExercise = (code) => {
    if (listFrom) startSailing(); else { endLesson(); sim.paused = false; sim.replay = null; show(''); }
    const now = exerciseKey(sim, null);          // uno lasciato aperto da una lezione
    if (now?.[0] === code) return;
    if (now) command(now[0]);
    command(code);
  };
  for (const b of document.querySelectorAll('#freeEx button')) b.onclick = () => startExercise(b.dataset.k);
  const lessonList = () => { sim.paused = false; endLesson(); openLessons('menu'); };
  $('lessonsBtn').onclick = () => openLessons('menu');
  $('lessonsBack').onclick = closeLessons;
  $('leAgain').onclick = lessonAgain;
  $('leNext').onclick = lessonNext;
  $('leList').onclick = lessonList;

  const startSailing = () => {
    endLesson();
    fullscreen();
    audio.start();
    voice.unlock();
    ear.start(true);                           // se era acceso l'altra volta (Safari lo accende solo da un tocco)
    sim.reset();
    sim.autoTrim = true;                       // si parte sempre con le vele regolate in automatico (T per il manuale)
    world.orbitYaw = 0; world.orbitPitch = 0; world.zoom = 1; world.wake.reset();
    show('');
  };
  $('startBtn').onclick = startSailing;
  $('helpBtn').onclick = (e) => { e.preventDefault(); helpReturn = 'menu'; show('help'); };
  $('closeHelp').onclick = () => show(helpReturn);      // in mare si resta in pausa, come con P: si riparte quando si e' pronti

  function command(code) {
    const st = sim.settings;
    switch (code) {
      case 'Escape': sim.paused = false; sim.replay = null; endLesson(); show('menu'); break;
      case 'KeyH': sim.paused = true; helpReturn = ''; show('help'); break;
      case 'Tab': keyPanel?.toggle(); break;           // tasti cliccabili a sinistra: via e di nuovo
      case 'Space': sim.toggleBando(); break;          // vele in bando: scotte libere, di nuovo per riprenderle
      case 'KeyK': sim.toggleBackMain(0); break;       // randa scontrata dal lato dov'e' il boma, di nuovo per mollarla
      case 'KeyY': sim.toggleFarfalla(); break;        // andatura a farfalla, di nuovo per riportare il fiocco
      case 'KeyE': sim.toggleSpi(); break;             // spinnaker: issa / ammaina
      case 'KeyU': sim.toggleCappa(); break;           // fiocco in cappa / libero
      case 'Enter': case 'NumpadEnter': sim.manOverboard(); break;   // uomo a mare: salvagente in acqua, di nuovo per annullare
      case 'Digit0': case 'Numpad0': sim.mooring(); break;          // gavitello: rientro e ormeggio, di nuovo per annullare o mollarlo
      case 'Period': case 'NumpadDecimal': sim.docking(); break;    // pontile: attracco, di nuovo per annullare o mollare le cime
      case 'Digit9': case 'Numpad9': voice.unlock(); sim.announce('tack'); break;   // "pronti a virare?"
      case 'Digit8': case 'Numpad8': voice.unlock(); sim.announce('gybe'); break;   // "pronti ad abbattere?"
      case 'ArrowDown': case 'ArrowUp': centering = true; break;
      case 'KeyJ': sim.toggleBackMain(-(sim.boat.mainSide || 1)); break;      // ... dal lato opposto
      case 'KeyL': { const ex = exerciseKey(sim, lesson); if (ex) command(ex[0]); else openLessons(''); break; }   // lezioni ed esercizi, o fine dell'esercizio
      case 'WindDown': case 'WindUp': { const n = st.windIndex + (code === 'WindUp' ? 2 : 0); if (n >= 1 && n <= WINDS.length) command('Digit' + n); break; }
      case 'ZoomIn': case 'ZoomOut': world.zoom = clamp(world.zoom * (code === 'ZoomIn' ? 1 / 1.12 : 1.12), 0.35, 5); break;
      case 'KeyF': st.triangle = !st.triangle; sim.say(st.triangle ? 'TRIANGOLO DEI VENTI: REALE, APPARENTE E VELOCITÀ DELLA BARCA' : 'TRIANGOLO DEI VENTI NASCOSTO', 'info'); break;
      case 'KeyO': st.dirtyAir = !st.dirtyAir; sim.say(st.dirtyAir ? "ARIA SPORCA: IL VENTO DISTURBATO CHE LE VELE LASCIANO SOTTOVENTO" : 'ARIA SPORCA NASCOSTA', 'info'); break;
      case 'KeyT':
        sim.autoTrim = !sim.autoTrim;
        sim.boat.bando = false;
        sim.say(sim.autoTrim ? "VELE AUTOMATICHE: L'ALLIEVO PENSA SOLO AL TIMONE" : TOUCH ? 'VELE MANUALI: CAZZA E LASCA IN BASSO A DESTRA' : Spec.solo ? 'VELE MANUALI: Q CAZZA E A LASCA LA RANDA' : 'VELE MANUALI: Q/A RANDA, W/S FIOCCO', 'info');
        break;
      case 'KeyC': world.mode = (world.mode + 1) % 4; world.orbitYaw = 0; world.orbitPitch = 0; world.zoom = 1; break;
      case 'KeyP': sim.paused = !sim.paused; break;
      case 'KeyR': if (sim.replay === null) sim.startReplay(); else sim.stopReplay(); break;
      case 'KeyI': st.aids = !st.aids; sim.say(st.aids ? "AIUTI DELL'ISTRUTTORE ATTIVI" : 'AIUTI DISATTIVATI', 'info'); break;
      case 'KeyM': audio.setMuted(!audio.muted); showSound(); break;
      case 'Digit7': case 'Numpad7':
        voice.toggle(); setVoiceMode(voice.mode);
        sim.say(voice.on ? 'MODALITÀ VOCALE ACCESA' : 'MODALITÀ VOCALE SPENTA', 'info');
        break;
      case 'KeyZ': if (Spec.cbLift) sim.centreboard(1); else sim.reef(1); break;                 // riduce la tela: terzaroli, poi tormentina (col 470 alza la deriva)
      case 'KeyX': if (Spec.cbLift) sim.centreboard(-1); else sim.reef(-1); break;                // la aumenta (col 470 abbassa la deriva)
      case 'KeyG': st.gusts = !st.gusts; sim.applyWind(); sim.say(st.gusts ? 'RAFFICHE E SALTI DI VENTO' : 'VENTO COSTANTE', 'info'); break;
      case 'KeyB':
        if (Spec.windsurf) { sim.say('NIENTE TIMONE: SI ORZA CON LA VELA INDIETRO, SI POGGIA CON LA VELA AVANTI', 'info'); break; }
        st.steering = (st.steering + 1) % steerings();
        sim.say(['BARRA SEMPLICE: LA FRECCIA INDICA DOVE VA LA PRUA', 'BARRA REALE: SPINGI A SINISTRA E LA PRUA VA A DRITTA', 'RUOTA: SI GIRA COME UN VOLANTE'][st.steering], 'info');
        break;
      case 'KeyV':
        if (lesson?.def.boat) { sim.say(`QUESTA LEZIONE SI FA COL ${lesson.def.boat === 'j70' ? 'J/70' : '470'}`, 'info'); break; }
        setBoat((st.boat + 1) % BOATS.length); sim.say('BARCA: ' + BOATS[st.boat].name, 'info'); break;
      case 'KeyD': st.windFrom = (st.windFrom + 1) % 2; if (lesson) lessonAgain(); else { sim.reset(); world.wake.reset(); } break;
      case 'KeyN': if (lesson) lessonAgain(); else { sim.reset(); world.wake.reset(); } break;   // in lezione: la ricomincia
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': case 'Digit6':
        st.windIndex = +code.slice(5) - 1; sim.applyWind(); sim.say(`VENTO ${WINDS[st.windIndex][0]}: ${WINDS[st.windIndex][1]} NODI`, 'info'); break;
    }
  }

  const keyPanel = TOUCH ? null : new KeyPanel(command, keys);      // i tasti cliccabili a sinistra, solo sul computer
  hud.keyPanel = keyPanel;
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab' && !overlay) e.preventDefault();
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (overlay === 'help') {
      if (e.code === 'KeyH' || e.code === 'Escape') show(helpReturn);
      return;
    }
    if (overlay === 'lessons') {
      const n = +e.code.replace(/^(Digit|Numpad)/, '');
      if (n >= 1 && n <= LESSONS.length) startLesson(LESSONS[n - 1]);
      const keyed = LESSONS.find((l) => l.key && e.code === 'Key' + l.key);
      if (keyed) { startLesson(keyed); return; }
      if (['Enter', 'Digit0', 'Period'].includes(e.code)) { e.preventDefault(); startExercise(e.code); }
      if (e.code === 'Escape' || e.code === 'KeyL') closeLessons();
      return;
    }
    if (overlay === 'lessonEnd') {
      if (e.code === 'KeyR') lessonAgain();
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (LESSONS.indexOf(lesson.def) < LESSONS.length - 1) lessonNext(); else lessonAgain(); }
      if (e.code === 'KeyL' || e.code === 'Escape') lessonList();
      return;
    }
    if (overlay === 'menu') {
      const rows = hud.menuRows(sim.settings).length;
      if (e.code === 'KeyL') { openLessons('menu'); return; }
      if (e.code === 'ArrowUp') { hud.menuRow = (hud.menuRow + rows - 1) % rows; show('menu'); }
      if (e.code === 'ArrowDown') { hud.menuRow = (hud.menuRow + 1) % rows; show('menu'); }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') changeSetting(hud.menuRow, e.code === 'ArrowRight' ? 1 : -1);
      if (e.code === 'Enter' || e.code === 'Space') startSailing();
      if (e.code === 'KeyH') { helpReturn = 'menu'; show('help'); }
      return;
    }
    // zoom: conta il segno scritto sul tasto, che cambia posto da una tastiera all'altra (con Cmd e Ctrl ingrandisce il browser)
    const plus = e.key === '+' || (e.key === '=' && e.code === 'Equal');
    if (plus || e.key === '-') { if (!e.metaKey && !e.ctrlKey) command(plus ? 'ZoomIn' : 'ZoomOut'); return; }
    keys.add(e.code);
    if (e.repeat) return;
    command(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, rudder: sim.boat.rudder, button: e.button }; });
  window.addEventListener('mousemove', (e) => {
    if (!drag || overlay) return;
    if (drag.button === 2) {
      world.orbitYaw += (e.clientX - drag.x) * 0.4;
      world.orbitPitch = clamp(world.orbitPitch + (e.clientY - drag.y) * 0.3, -10, 75);
      drag.x = e.clientX; drag.y = e.clientY;
    } else {
      const invert = sim.settings.steering === 1 ? -1 : 1;
      mouseTarget = clamp(drag.rudder + (e.clientX - drag.x) / 160 * 30 * invert, -Spec.rudderMax, Spec.rudderMax);
    }
  });
  window.addEventListener('mouseup', () => { drag = null; mouseTarget = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    // a scatti esponenziali: anche una rotella velocissima non porta lo zoom a zero o sotto
    if (Number.isFinite(e.deltaY)) world.zoom = clamp(world.zoom * Math.exp(clamp(e.deltaY, -400, 400) * 0.001), 0.35, 5);
  }, { passive: false });

  // --- comandi a dito ---------------------------------------------------------------------------
  // il dito resta "agganciato" al comando anche se esce dal suo riquadro
  const capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* puntatore gia' sparito */ } };
  // scena: un dito gira intorno alla barca, due dita avvicinano o allontanano
  const fingers = new Map();
  let pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();                                // niente finti clic del mouse dopo il tocco
    capture(canvas, e);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    fingers.set(e.pointerId, cur);
    if (overlay) return;
    if (fingers.size === 1) {
      world.orbitYaw += (cur.x - prev.x) * 0.4;
      world.orbitPitch = clamp(world.orbitPitch + (cur.y - prev.y) * 0.3, -10, 75);
    } else if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch && d > 1) world.zoom = clamp(world.zoom * pinch / d, 0.35, 5);
      pinch = d;
    }
  });
  const lift = (e) => { fingers.delete(e.pointerId); pinch = null; };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  document.addEventListener('gesturestart', (e) => e.preventDefault());      // Safari: niente zoom della pagina

  // barra del timone: il dito sposta la barra, che resta dove la si lascia
  const tiller = $('tiller');
  let tillerSet = null, tillerDown = false;
  const tillerAt = (e) => {
    const r = tiller.getBoundingClientRect(), pad = 26;
    let v = clamp((e.clientX - r.left - pad) / (r.width - 2 * pad) * 2 - 1, -1, 1);
    if (Math.abs(v) < 0.06) v = 0;
    tillerSet = v * Spec.rudderMax * (sim.settings.steering === 1 ? -1 : 1);
  };
  tiller.addEventListener('pointerdown', (e) => { e.preventDefault(); capture(tiller, e); tillerDown = true; tiller.classList.add('held'); tillerAt(e); });
  tiller.addEventListener('pointermove', (e) => { if (tillerDown) tillerAt(e); });
  const tillerUp = () => { tillerDown = false; tiller.classList.remove('held'); };
  tiller.addEventListener('pointerup', tillerUp);
  tiller.addEventListener('pointercancel', tillerUp);

  // scotte: cazza e lasca finché si tiene premuto
  const held = { main: 0, jib: 0 };
  for (const b of document.querySelectorAll('#sheets [data-hold]')) {
    const sail = b.dataset.hold, d = +b.dataset.d;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); capture(b, e); held[sail] = d; b.classList.add('held'); });
    const off = () => { if (held[sail] === d) held[sail] = 0; b.classList.remove('held'); };
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
  }
  // la barra dei pulsanti fa le veci dei tasti; toccando gli strumenti si vedono tutti i dati
  // Col dito il comando parte quando lo si alza dal pulsante, senza aspettare il "click": sull'iPhone il click del secondo
  // dito non arriva se il primo sta tenendo la barra. Col mouse resta il click
  const tap = (el, fn) => {
    let at = -1e4, id = null;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { id = e.pointerId; capture(el, e); } });
    el.addEventListener('pointercancel', () => { id = null; });
    el.addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return;
      id = null;
      const r = el.getBoundingClientRect(), m = 12;      // dito scivolato via: ci ha ripensato
      if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) return;
      at = performance.now();
      fn();
    });
    el.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() - at > 700) fn(); });
  };
  for (const b of document.querySelectorAll('#tbar button[data-k], #extra button, #sheets .acts button, #sheets .calls button')) tap(b, () => command(b.dataset.k));
  // via tutti i pulsanti per guardare la barca e il lago: restano la barra, gli strumenti e questo per rimetterli
  tap($('tHide'), () => {
    const off = document.body.classList.toggle('nokeys');
    $('tHide').textContent = off ? 'MOSTRA TASTI' : 'NASCONDI TASTI';
  });
  // senza fuoco sul pulsante: la barra spaziatrice resta "vele in bando" e non riaccende l'audio
  $('sound').addEventListener('mousedown', (e) => e.preventDefault());
  tap($('sound'), () => command('KeyM'));    // senza aprire gli strumenti
  // se il browser ha spento il microfono e vuole un tocco per riaccenderlo, va bene qualunque tocco o tasto
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { if (ear.blocked) ear.start(true); }, true);
  tap($('ask'), () => command('KeyH'));      // telefono e tablet: istruzioni anche in mare
  $('talk').addEventListener('mousedown', (e) => e.preventDefault());
  tap($('talk'), () => command('Digit7'));
  $('mic').addEventListener('mousedown', (e) => e.preventDefault());
  tap($('mic'), () => {
    if (!ear.supported) { sim.say('QUESTO BROWSER NON SA ASCOLTARE: USA SAFARI O CHROME', 'warn'); return; }
    deniedSaid = false;
    ear.toggle();
    sim.say(ear.wanted ? "MICROFONO ACCESO: DAI I COMANDI A VOCE (L'ELENCO È NELL'AIUTO)" : 'MICROFONO SPENTO', 'info');
  });
  $('instruments').addEventListener('click', () => { if (TOUCH) $('instruments').classList.toggle('open'); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ear.stop(); else ear.start();
    if (!audio.ctx) return;
    if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume();
  });

  function controls() {
    const c = { tiller: 0, tillerFine: false, tillerTarget: mouseTarget, main: 0, jib: 0 };
    const invert = sim.settings.steering === 1 ? -1 : 1;
    if (keys.has('ArrowLeft')) c.tiller -= invert;
    if (keys.has('ArrowRight')) c.tiller += invert;
    c.tillerFine = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (tillerSet !== null) {
      c.tillerTarget = tillerSet;
      if (!tillerDown && Math.abs(sim.boat.rudder - tillerSet) < 0.5) tillerSet = null;     // arrivata: resta li'
    }
    // la barra va al centro finche' non arriva a zero; la si riprende con le frecce, il mouse o il dito
    if (keys.has('ArrowLeft') || keys.has('ArrowRight') || mouseTarget !== null || tillerDown) centering = false;
    if (centering) {
      c.tillerTarget = 0;
      if (sim.boat.rudder === 0) centering = false;
    }
    c.main += held.main; c.jib += held.jib;
    if (keys.has('KeyQ')) c.main += 1;
    if (keys.has('KeyA')) c.main -= 1;
    if (keys.has('KeyW')) c.jib += 1;
    if (keys.has('KeyS')) c.jib -= 1;
    const pad = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p) : null;
    if (pad) {
      const x = pad.axes[0] || 0;
      if (Math.abs(x) > 0.12) { c.tillerTarget = x * 30 * invert; centering = false; }
      c.main += (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
      if (pad.buttons[5]?.pressed) c.jib += 1;
      if (pad.buttons[4]?.pressed) c.jib -= 1;
    }
    return c;
  }

  // --- ciclo ------------------------------------------------------------------------------
  show('menu');
  $('loading').style.display = 'none';
  let last = performance.now(), fpsT = 0, frames = 0, fastWindows = 0;
  function frame(now) {
    const raw = (now - last) / 1000;
    const dt = clamp(raw, 0, 0.05);                       // il primo fotogramma puo' arrivare "prima" dell'avvio
    last = now;
    let c = controls();
    if (overlay === 'menu') {
      // dietro al menu la barca naviga da sola
      demo += dt;
      c = { tillerTarget: clamp(norm180(twaOf(sim.boat) - 70) * 1.2 - sim.boat.r * 0.8, -20, 20) };
      world.orbitYaw = 35 + Math.sin(demo * 0.05) * 50;
    }
    sim.update(dt, c);
    world.update(sim, dt, now / 1000);
    voice.update(sim, !overlay && !sim.paused && sim.replay === null && !document.hidden, audio.muted);
    // la lezione controlla la tappa; finita, un attimo per sentire l'istruttore e poi il voto
    if (lesson && !overlay && !sim.paused && sim.replay === null) {
      lesson.update(sim);
      if (lesson.done && sim.time - lesson.last > 2) showLessonEnd();
    }
    if (sim.events.some((e) => e.type === 'shrine')) audio.bell();
    for (const e of sim.events) if (e.type === 'gybe' || e.type === 'tack') audio.boom(e.type === 'gybe' && e.violent);
    const s = sim.shown, quiet = sim.paused || sim.replay !== null;
    audio.set({ aws: quiet ? 0 : s.aws, speed: quiet ? 0 : speedKn(s), luff: quiet ? 0 : Math.max(s.mainLuff, Spec.solo ? 0 : s.jibLuff * (1 - s.jibFurl), s.spiLuff * s.spiUp), winching: !Spec.dinghy && ((c.main || 0) > 0 || (c.jib || 0) > 0) }, dt);
    hud.refresh(sim, world, now / 1000);
    keyPanel?.refresh(sim, lesson);
    renderer.render(world.scene, world.camera);
    frames++; fpsT += Math.max(0, raw);
    if (fpsT > 2) {
      const fps = window.__fps = frames / fpsT;
      frames = 0; fpsT = 0;
      // telefoni e tablet: meno pixel se la scena non sta dietro ai 60 fotogrammi, di nuovo di piu' se avanza
      if (TOUCH && !document.hidden) {
        if (fps < 40 && ratio > minRatio) { ratio = Math.max(minRatio, ratio * 0.85); renderer.setPixelRatio(ratio); fastWindows = 0; }
        else if (fps > 56 && ratio < maxRatio && ++fastWindows >= 3) { ratio = Math.min(maxRatio, ratio * 1.1); renderer.setPixelRatio(ratio); fastWindows = 0; }
        window.__ratio = ratio;
      }
    }
    requestAnimationFrame(frame);
  }
  window.__sim = sim; window.__world = world; window.__voice = voice; window.__ear = ear; window.__lesson = () => lesson;
  requestAnimationFrame(frame);
}

main().catch((e) => {
  console.error(e);
  $('loadText').textContent = 'Errore: ' + e.message + ' (serve un server web: vedi LEGGIMI)';
});
