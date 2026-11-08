// I laghi del simulatore: dove sono i dati, la base della scuola, i nomi dei venti. Si sceglie dal menu (riga LAGO) o
// dall'indirizzo (?lago=dongo); la scelta resta per le volte dopo.

/** Per ogni lago: data cartella dei dati (fatti da tools/prepara_lago.py, Iseo dalla versione Mac); base quale base
 *  disporre in lake.js; winds i due venti, come [nome, quando, gradi rispetto all'asse del lago] (180 = da sud);
 *  boats le barche da scegliere (la prima e' quella con cui si parte), con la livrea disegnata in textures.js. */
const SPORTACTION = [{ name: 'SPORTACTION NERA', sails: 'black' }, { name: 'SPORTACTION BIANCA · ITA 09', sails: 'white' }];
export const PLACES = {
  iseo: {
    id: 'iseo', data: 'data/', name: "ISEO · CASTRO", lake: "LAGO D'ISEO", base: 'castro',
    where: "Lago d'Iseo, base Sportaction di Castro", loading: "Carico il lago d'Iseo…",
    photos: 'Sentinel-2 cloudless 2016 di EOX IT Services, s2maps.eu (CC BY 4.0, dati Copernicus)',
    winds: [['ORA', 'da sud, pomeriggio', 180], ['SOVER', 'da nord, mattina', 0]],
    boats: SPORTACTION,
  },
  dongo: {
    id: 'dongo', data: 'data/dongo/', name: 'COMO · DONGO', lake: 'LAGO DI COMO', base: 'dongo',
    where: 'Lago di Como, centro Marvèlia di Dongo', loading: 'Carico il Lago di Como…',
    photos: 'contiene dati Copernicus Sentinel-2 modificati (2022-2025)',
    winds: [['BREVA', 'da sud, pomeriggio', 180], ['TIVANO', 'da nord, mattina', 0]],
    boats: [{ name: 'MARVÈLIA', sails: 'marvelia' }, ...SPORTACTION],
  },
};
export const PLACE_IDS = Object.keys(PLACES);

/** Il lago scelto: quello dell'indirizzo (che resta anche per le volte dopo), poi l'ultimo scelto, poi Iseo. */
export function currentPlace() {
  let id = null;
  try { id = new URLSearchParams(location.search).get('lago'); } catch { /* fuori dal browser */ }
  if (PLACES[id]) { try { localStorage.setItem('scuolaVela.lago', id); } catch { /* vale solo adesso */ } return PLACES[id]; }
  try { id = localStorage.getItem('scuolaVela.lago'); } catch { id = null; }
  return PLACES[id] ?? PLACES.iseo;
}

/** Cambia lago: i dati sono altri, quindi si ricarica la pagina (col lago nell'indirizzo, da poter mandare ad altri). */
export function choosePlace(id) {
  try { localStorage.setItem('scuolaVela.lago', id); } catch { /* resta nell'indirizzo */ }
  const u = new URL(location.href);
  u.searchParams.set('lago', id);
  location.href = u.toString();
}
