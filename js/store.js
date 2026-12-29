// Dades de l'usuari: canvis al pla, registres, pulsacions en repòs, tests i marques.
// Es guarden al navegador (localStorage) i, si està connectat, a Google Drive.
// Cada entrada porta `ts` (moment de l'última modificació) per poder fusionar
// les dades de diversos dispositius: guanya sempre l'entrada més recent.

const CLAU = 'pfb-dades-v1';

function buit() {
  return { v: 1, canvis: {}, registre: {}, repos: {}, tests: {}, marques: {}, festius: {}, apnea: {}, apneamou: {}, pes: {}, creatina: {}, betaalanina: {}, recordatoris: {}, descansos: {}, actualitzat: 0 };
}

let dades = carrega();
const escoltes = [];

function carrega() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAU));
    if (d && d.v === 1) return { ...buit(), ...d };
  } catch (e) { /* dades malmeses: comencem de nou */ }
  return buit();
}

function desa(origen) {
  dades.actualitzat = Date.now();
  try { localStorage.setItem(CLAU, JSON.stringify(dades)); } catch (e) { /* sense espai */ }
  escoltes.forEach((f) => f(origen));
}

export const store = {
  get: () => dades,
  enCanvi: (f) => escoltes.push(f),

  // Posa una entrada en un mapa de primer nivell (o de segon, per a `marques`).
  posa(mapa, clau, valor, submapa) {
    const desti = submapa ? ((dades[mapa] ||= {})[submapa] ||= {}) : (dades[mapa] ||= {});
    desti[clau] = { ...valor, ts: Date.now() };
    desa('local');
  },
  esborra(mapa, clau, submapa) {
    const desti = submapa ? ((dades[mapa] ||= {})[submapa] ||= {}) : (dades[mapa] ||= {});
    desti[clau] = { esborrat: true, ts: Date.now() };
    desa('local');
  },
  // Llegeix una entrada (null si no hi és o està esborrada).
  llegeix(mapa, clau, submapa) {
    const font = submapa ? ((dades[mapa] || {})[submapa] || {}) : (dades[mapa] || {});
    const e = font[clau];
    return e && !e.esborrat ? e : null;
  },
  entrades(mapa, submapa) {
    const font = submapa ? ((dades[mapa] || {})[submapa] || {}) : (dades[mapa] || {});
    return Object.entries(font).filter(([, e]) => e && !e.esborrat);
  },

  // Fusiona dades d'una altra font (Drive o un fitxer importat).
  fusiona(altres) {
    if (!altres || altres.v !== 1) throw new Error('El fitxer no és de l\'app del pla físic.');
    const abans = JSON.stringify({ ...dades, actualitzat: 0 });
    dades = fusionaObj(dades, altres);
    // Només es torna a pintar si de veritat ha arribat alguna cosa nova
    if (JSON.stringify({ ...dades, actualitzat: 0 }) !== abans) desa('fusio');
  },
  substitueix(noves) {
    if (!noves || noves.v !== 1) throw new Error('El fitxer no és de l\'app del pla físic.');
    dades = { ...buit(), ...noves };
    desa('fusio');
  },
  exporta: () => JSON.stringify(dades, null, 1),
};

function fusionaObj(a, b) {
  const out = { ...a };
  for (const [k, vb] of Object.entries(b || {})) {
    const va = a ? a[k] : undefined;
    if (vb && typeof vb === 'object' && !Array.isArray(vb)) {
      if ('ts' in vb || (va && typeof va === 'object' && 'ts' in va)) {
        out[k] = !va || (vb.ts || 0) > (va.ts || 0) ? vb : va;   // entrada: guanya la més recent
      } else {
        out[k] = fusionaObj(va || {}, vb);                        // mapa: fusiona clau a clau
      }
    } else if (va === undefined) {
      out[k] = vb;
    }
  }
  out.v = 1;
  out.actualitzat = Math.max(a?.actualitzat || 0, b?.actualitzat || 0);
  return out;
}
