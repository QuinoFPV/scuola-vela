// I laghi del simulatore: dove sono i dati, la base della scuola, i nomi dei venti. Si sceglie dal menu (riga LAGO) o
// dall'indirizzo (?lago=dongo); senza indicazioni si apre Iseo.

/** Per ogni lago: data cartella dei dati (fatti da tools/prepara_lago.py, Iseo dalla versione Mac); base quale base
 *  disporre in lake.js; winds i due venti, come [nome, quando, gradi rispetto all'asse del lago] (180 = da sud);
 *  boats le barche da scegliere (la prima e' quella con cui si parte), con la livrea disegnata in textures.js e, se non e' la
 *  Protagonist, la fisica (spec, in physics.js). */
const SPORTACTION = [{ name: 'SPORTACTION NERA', sails: 'black' }, { name: 'SPORTACTION BIANCA · ITA 09', sails: 'white' }];
const J70 = { name: 'J/70 · GENNAKER', sails: 'j70', spec: 'j70' };
const D470 = { name: '470 · DERIVA COL TRAPEZIO', sails: 'd470', spec: 'd470' };
const L4000 = { name: 'LASER 4000 · GENNAKER', sails: 'l4000', spec: 'l4000' };
const R4000 = { name: '4000 · VELE ROOSTER', sails: 'r4000', spec: 'l4000' };       // stessa barca, vele nuove della classe
const MOTH = { name: 'MOTH · VOLA SUI FOIL', sails: 'moth', spec: 'moth' };
const IQFOIL = { name: 'WINDSURF IQFOIL · VOLA SUL FOIL', sails: 'iqfoil', spec: 'iqfoil' };
const S49 = { name: '49ER · DOPPIO TRAPEZIO', sails: 's49', spec: 's49' };
export const PLACES = {
  iseo: {
    id: 'iseo', data: 'data/', name: "ISEO · CASTRO", lake: "LAGO D'ISEO", base: 'castro',
    where: "Lago d'Iseo, base Sportaction di Castro", loading: "Carico il lago d'Iseo…",
    photos: 'Sentinel-2 cloudless 2016 di EOX IT Services, s2maps.eu (CC BY 4.0, dati Copernicus)',
    winds: [['ORA', 'da sud, pomeriggio', 180], ['SOVER', 'da nord, mattina', 0]],
    boats: [...SPORTACTION, J70, D470, L4000, R4000, S49, MOTH, IQFOIL],
  },
  dongo: {
    id: 'dongo', data: 'data/dongo/', name: 'COMO · DONGO', lake: 'LAGO DI COMO', base: 'dongo',
    where: 'Lago di Como, centro Marvèlia di Dongo', loading: 'Carico il Lago di Como…',
    photos: 'contiene dati Copernicus Sentinel-2 modificati (2022-2025)',
    winds: [['BREVA', 'da sud, pomeriggio', 180], ['TIVANO', 'da nord, mattina', 0]],
    boats: [{ name: 'MARVÈLIA', sails: 'marvelia' }, ...SPORTACTION, J70, D470, L4000, R4000, S49, MOTH, IQFOIL],
  },
};
export const PLACE_IDS = Object.keys(PLACES);

/** Il lago scelto: quello dell'indirizzo, altrimenti sempre Iseo (la scelta non si ricorda: lo vuole la scuola). */
export function currentPlace() {
  let id = null;
  try { id = new URLSearchParams(location.search).get('lago'); } catch { /* fuori dal browser */ }
  return PLACES[id] ?? PLACES.iseo;
}

/** Cambia lago: i dati sono altri, quindi si ricarica la pagina (col lago nell'indirizzo, da poter mandare ad altri). */
export function choosePlace(id) {
  const u = new URL(location.href);
  u.searchParams.set('lago', id);
  location.href = u.toString();
}
