import { store } from './store.js';
import { drive } from './drive.js';
import { strava } from './strava.js';
import { creaApnea } from './apnea.js';
import { creaForca } from './forca.js';
import { exercicisDelPas, dibuixos } from './exercicis.js';
import { iniciaArrossegar } from './arrossega.js';

const VERSIO = '2.10';
const $app = document.getElementById('app');
let pla = null;
let obert = null;            // sessió amb el panell «Canviar» obert (clau data|franja)
let intercanvi = null;       // sessió que s'està intercanviant
let menuAnula = null;
let missatgeMou = null;      // avís després d'arrossegar una sessió        // dia amb el menú «Anul·lar» obert

// ---------- utilitats ----------
const MESOS = ['gen', 'feb', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des'];
const FRANGES = { mati: 'Matí', tarda: 'Tarda' };
const TIPUS = {
  cursa: { nom: 'Cursa', color: 'var(--cursa)' },
  piscina: { nom: 'Piscina', color: 'var(--piscina)' },
  forca: { nom: 'Força', color: 'var(--forca)' },
  mobilitat: { nom: 'Mobilitat', color: 'var(--mobilitat)' },
  prova: { nom: 'Prova', color: 'var(--prova)' },
  descans: { nom: 'Descans', color: 'var(--descans)' },
};

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const avui = () => iso(new Date());
const dataTxt = (s) => { const [, m, d] = s.split('-').map(Number); return `${d} ${MESOS[m - 1]}`; };
const diesEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const mmss = (s) => { if (s == null || isNaN(s)) return '—'; const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const llegeixTemps = (t) => {
  const m = String(t).trim().match(/^(\d+)[:.,'′](\d{1,2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(String(t).replace(',', '.'));
  return isNaN(n) ? null : n;
};
const num = (v) => { const n = Number(String(v).replace(',', '.')); return v === '' || isNaN(n) ? null : n; };

function nota(ex, segons) {
  if (segons == null) return null;
  for (const [n, max] of pla.barem[ex]) if (segons <= max) return n;
  return 0;
}

// ---------- pla + canvis ----------
function tots() { return pla.setmanes.flatMap((s) => s.dies.map((d) => ({ ...d, setmana: s.num }))); }
function dia(data) { return tots().find((d) => d.data === data); }
function setmanaDe(data) {
  const s = pla.setmanes.find((s) => s.dies.some((d) => d.data === data));
  if (s) return s.num;
  return data < pla.setmanes[0].inici ? 1 : pla.setmanes.length;
}
// Anul·lacions per dia: { mati: bool, tarda: bool } (les antigues { festiu: true } valen per a tot el dia)
function anulacio(data) {
  const e = store.llegeix('festius', data);
  if (!e) return { mati: false, tarda: false };
  return e.festiu ? { mati: true, tarda: true } : { mati: Boolean(e.mati), tarda: Boolean(e.tarda) };
}
const anulada = (data, franja) => anulacio(data)[franja];
function anula(data, quina, valor) {
  const a = anulacio(data);
  if (quina === 'dia') { a.mati = valor; a.tarda = valor; } else a[quina] = valor;
  if (!a.mati && !a.tarda) store.esborra('festius', data); else store.posa('festius', data, a);
}
const esFestiu = (data) => { const a = anulacio(data); return a.mati && a.tarda; };
function sessio(data, franja) {
  const c = store.llegeix('canvis', `${data}|${franja}`);
  const original = dia(data)?.[franja];
  const s = c ? { ...c.sessio, canviada: true, original } : original;
  if (s && s.tipus !== 'descans' && anulada(data, franja)) {
    return { tipus: 'descans', dur: false, titol: s.titol, detall: 'Anul·lada', passos: [], anulada: true, tipusOriginal: s.tipus };
  }
  return s;
}
const feta = (data, franja) => Boolean(store.llegeix('registre', `${data}|${franja}`)?.feta);
const carregaCames = (s) => s.dur && (s.tipus === 'cursa' || s.tipus === 'prova' || /^Força (A|C)/.test(s.titol));

// Sessions equivalents per als canvis
const EQUIV = {
  cursaZ2: { tipus: 'cursa', dur: false, titol: 'Z2 50′', detall: '130-145 ppm, mai per sobre de 150',
    passos: ['Escalfament · 10′ en Z1', 'Part principal · 50′ a 130-145 ppm', 'Tornada a la calma · 5′ caminant'] },
  cursaDura: { tipus: 'cursa', dur: true, titol: 'VO2 llarg', detall: '5 × 3′ a 170-180 ppm, rec. 2-3′',
    passos: ['Escalfament · 15′ i 4 acceleracions', 'Part principal · 5 × 3′ a 170-180 ppm, 2-3′ de trot', 'Tornada a la calma · 10′'] },
  piscinaZ2: { tipus: 'piscina', dur: false, titol: 'Z2 + tècnica', detall: '1.800 m · tocar paret, salvament, surar',
    passos: ['400 m suaus', '6 × 100 m crol còmode tocant la paret', '4 × 25 m de crol de salvament', '4 × 30-45″ surant amb mans fora', '200 m suaus'] },
  piscinaDura: { tipus: 'piscina', dur: true, titol: 'Intensitat', detall: '8-10 × 50 m ràpids + apnea',
    passos: ['400 m suaus', '8-10 × 50 m ràpids, 1′ de descans', '4-6 × 12-15 m d\'apnea (sempre acompanyat)', '200 m suaus'] },
  descans: { tipus: 'descans', dur: false, titol: 'Descans', detall: 'Sessió saltada', passos: [] },
  // Fins al 31 de desembre, a la piscina només crol
  piscinaZ2Crol: { tipus: 'piscina', dur: false, titol: 'Crol continu', detall: '1.500 m de crol seguits, a ritme còmode',
    passos: ['1.500 m de crol continu a ritme còmode (Z2). Tocant la paret amb la mà, sense tombarella'] },
  piscinaDuraCrol: { tipus: 'piscina', dur: false, titol: 'Crol continu', detall: '1.500 m de crol seguits, a ritme còmode',
    passos: ['1.500 m de crol continu a ritme còmode (Z2). Tocant la paret amb la mà, sense tombarella'] },
};
const NOMES_CROL_FINS = '2026-12-31';

function opcions(data, franja, s) {
  const o = [];
  if (s.tipus === 'piscina') o.push({ id: s.dur ? 'cursaDura' : 'cursaZ2', label: 'Fa sol: cursa', hint: s.dur ? 'Intensitat a la piscina → VO2 llarg corrent' : 'Piscina Z2 → cursa Z2 50′' });
  if (s.tipus === 'cursa') o.push({ id: s.dur ? 'piscinaDura' : 'piscinaZ2', label: 'Plou: piscina', hint: data <= NOMES_CROL_FINS ? 'Cursa → piscina, només crol' : (s.dur ? 'Sèries → 8-10 × 50 m ràpids' : 'Cursa Z2 → piscina Z2 + tècnica') });
  if (s.tipus !== 'descans') o.push({ id: 'intercanvi', label: 'Intercanviar', hint: 'Amb una altra sessió d\'aquesta setmana' });
  if (s.tipus !== 'descans') o.push({ id: 'anula', label: 'Anul·lar-la', hint: 'Avui no la faràs (festiu, imprevist…)' });
  if (s.canviada) o.push({ id: 'original', label: 'Tornar al pla', hint: `Original: ${s.original.titol}` });
  return o;
}

function aplicaOpcio(data, franja, id) {
  const clau = `${data}|${franja}`;
  if (id === 'original') { store.esborra('canvis', clau); obert = null; return; }
  if (id === 'intercanvi') { intercanvi = clau; return; }
  if (id === 'anula') { anula(data, franja, true); obert = null; return; }
  const crol = data <= NOMES_CROL_FINS && EQUIV[id + 'Crol'];
  store.posa('canvis', clau, { sessio: crol || EQUIV[id] });
  obert = null;
}

function fesIntercanvi(desti) {
  const [d1, f1] = intercanvi.split('|');
  const [d2, f2] = desti.split('|');
  const s1 = sessio(d1, f1);
  const s2 = sessio(d2, f2);
  const net = ({ canviada, original, ...r }) => r;
  store.posa('canvis', intercanvi, { sessio: net(s2) });
  store.posa('canvis', desti, { sessio: net(s1) });
  intercanvi = null;
  obert = null;
}

function avisos(setmana) {
  const out = [];
  const dies = setmana.dies;
  for (let i = 1; i < dies.length; i++) {
    const a = ['mati', 'tarda'].some((f) => carregaCames(sessio(dies[i - 1].data, f)));
    const b = ['mati', 'tarda'].some((f) => carregaCames(sessio(dies[i].data, f)));
    if (a && b) out.push(`${dies[i - 1].nom} i ${dies[i].nom.toLowerCase()} tenen sessions dures de cames seguides. Intenta deixar un dia suau entremig.`);
  }
  const dures = dies.flatMap((d) => ['mati', 'tarda'].map((f) => sessio(d.data, f))).filter((s) => s.dur && s.tipus === 'cursa').length;
  if (dures > 3) out.push(`Aquesta setmana tens ${dures} sessions dures de cursa. Amb 2 o 3 n'hi ha prou.`);
  return out;
}

// ---------- components ----------
function estatSessio(data, franja, s) {
  if (s.tipus === 'descans') return { txt: '', cls: '' };
  if (feta(data, franja)) return { txt: '✓ Feta', cls: 'ok' };
  if (data === avui()) return { txt: 'Avui', cls: 'avui' };
  if (data < avui()) return { txt: 'No feta', cls: 'falta' };
  return { txt: 'Pendent', cls: '' };
}

// Capçalera de color de cada sessió (com la de l'apnea)
function capcal(tipus, franja, s, extra = '') {
  const t = TIPUS[tipus] || TIPUS.descans;
  const etiqueta = s && tipus !== 'descans' && !s.anulada ? `<span class="intensitat ${s.dur ? 'dur' : 'suau'}">${s.dur ? 'DUR' : 'SUAU'}</span>` : '';
  return `<div class="sessio-capcal ${tipus}"><span>${t.nom.toUpperCase()} · ${FRANGES[franja].toUpperCase()}${s?.test ? ' · TEST' : ''}</span>${extra}${etiqueta}</div>`;
}

function targetaSessio(d, franja) {
  const s = sessio(d.data, franja);
  const t = TIPUS[s.tipus] || TIPUS.descans;
  const clau = `${d.data}|${franja}`;
  const e = estatSessio(d.data, franja, s);
  const triant = intercanvi && intercanvi !== clau;
  const potIntercanviar = triant && s.tipus !== 'descans' && !feta(d.data, franja);
  const panell = obert === clau && !intercanvi;
  if (s.anulada) {
    const to = TIPUS[s.tipusOriginal] || TIPUS.descans;
    return `<article class="sessio anulada" style="--c:${to.color}">
      <div class="sessio-capcal anul"><span>${to.nom.toUpperCase()} · ${FRANGES[franja].toUpperCase()}</span><span aria-hidden="true">✕</span></div>
      <div class="sessio-cos">
      <svg class="creu" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg>
      <p class="sessio-titol"><s>${esc(s.titol)}</s></p>
      <div class="sessio-peu"><span class="estat anul">Anul·lada</span>
        <button class="btn petit" data-accio="anula" data-data="${d.data}" data-franja="${franja}" data-valor="0">Recuperar</button></div>
      </div>
    </article>`;
  }
  if (d.abans) return `<article class="sessio abans"><div class="sessio-cos"><div class="sessio-cap"><span>${FRANGES[franja]}</span></div><p class="sessio-detall">Abans de començar el pla</p></div></article>`;
  const mobil = !feta(d.data, franja) && s.tipus !== 'descans' && !intercanvi;
  return `
  <article class="sessio ${s.tipus} ${feta(d.data, franja) ? 'feta' : ''}" style="--c:${t.color}" data-desti="${clau}" ${mobil ? `data-arrossega="${clau}"` : ''}>
    ${capcal(s.tipus, franja, s)}
    <div class="sessio-cos">
    ${feta(d.data, franja) && s.tipus !== 'descans' ? '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5L9.5 18L20 6"/></svg>' : ''}
    <a class="sessio-titol" href="#/dia/${d.data}/${franja}">${esc(s.titol)}</a>
    ${s.detall ? `<p class="sessio-detall">${esc(s.detall)}</p>` : ''}
    ${s.canviada ? `<p class="canviada">Canviada · abans: ${esc(s.original.titol)}</p>` : ''}
    <div class="sessio-peu">
      <span class="estat ${e.cls}">${e.txt}</span>
      ${potIntercanviar ? `<button class="btn petit primari" data-accio="intercanvia" data-clau="${clau}">Posar aquí</button>`
        : (s.tipus !== 'descans' || s.canviada) && !feta(d.data, franja) && !intercanvi
          ? `<button class="btn petit" data-accio="obre" data-clau="${clau}" aria-expanded="${panell}">Canviar</button>` : ''}
    </div>
    ${panell ? `<div class="opcions">${opcions(d.data, franja, s).map((o) => `
      <button class="opcio" data-accio="opcio" data-clau="${clau}" data-id="${o.id}"><strong>${o.label}</strong><span>${esc(o.hint)}</span></button>`).join('')}</div>` : ''}
    </div>
  </article>`;
}

function grafica(punts, { invers = false, fmt = (v) => v, alt = 220, color = 'var(--cursa)', buit = 'Encara no hi ha dades.' } = {}) {
  if (!punts.length) return `<p class="buit">${buit}</p>`;
  const W = 720, H = alt, L = 56, R = 16, T = 16, B = 32;
  const xs = punts.map((p) => Date.parse(p.x));
  const ys = punts.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 864e5 * 3; x1 += 864e5 * 3; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const marge = (y1 - y0) * 0.15 || 5; y0 -= marge; y1 += marge;
  const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const Y = (y) => (invers ? T + ((y - y0) / (y1 - y0)) * (H - T - B) : H - B - ((y - y0) / (y1 - y0)) * (H - T - B));
  const ticks = [0, 0.5, 1].map((f) => y0 + f * (y1 - y0));
  const pts = punts.map((p) => `${X(Date.parse(p.x)).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="grafica" role="img">
    ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="graella"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${fmt(t)}</text>`).join('')}
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5"/>
    ${punts.map((p) => `<circle cx="${X(Date.parse(p.x))}" cy="${Y(p.y)}" r="4" fill="var(--fons-targeta)" stroke="${color}" stroke-width="2"><title>${dataTxt(p.x)}: ${fmt(p.y)}</title></circle>`).join('')}
    <text x="${L}" y="${H - 8}">${dataTxt(punts[0].x)}</text>
    <text x="${W - R}" y="${H - 8}" text-anchor="end">${dataTxt(punts[punts.length - 1].x)}</text>
  </svg>`;
}

function botoFestiu(d) {
  if (d.abans) return '';
  const a = anulacio(d.data);
  if (a.mati && a.tarda) return `<div class="festiu-barra"><span><span class="creu-txt" aria-hidden="true">✕</span> Dia anul·lat</span><button class="btn petit" data-accio="anula" data-data="${d.data}" data-franja="dia" data-valor="0">Recuperar el dia</button></div>`;
  const pot = ['mati', 'tarda'].filter((f) => !a[f] && !feta(d.data, f) && sessio(d.data, f).tipus !== 'descans');
  if (!pot.length) return '';
  const obertAra = menuAnula === d.data;
  return `<div class="anula-dia">
    <button class="btn petit festiu-boto" data-accio="menu-anula" data-data="${d.data}" aria-expanded="${obertAra}">Anul·lar…</button>
    ${obertAra ? `<div class="anula-menu">
      <button class="opcio" data-accio="anula" data-data="${d.data}" data-franja="dia" data-valor="1"><strong>Tot el dia</strong><span>Festiu o dia lliure</span></button>
      ${pot.includes('mati') ? `<button class="opcio" data-accio="anula" data-data="${d.data}" data-franja="mati" data-valor="1"><strong>Només el matí</strong><span>${esc(sessio(d.data, 'mati').titol)}</span></button>` : ''}
      ${pot.includes('tarda') ? `<button class="opcio" data-accio="anula" data-data="${d.data}" data-franja="tarda" data-valor="1"><strong>Només la tarda</strong><span>${esc(sessio(d.data, 'tarda').titol)}</span></button>` : ''}
    </div>` : ''}
  </div>`;
}

// ---------- pesos de força ----------
const SENSE_PES = new Set(['planxa', 'planxalat', 'flexions', 'gateig', 'dominades', 'esprint']);
const ambPes = (text) => exercicisDelPas(text).filter((id) => !SENSE_PES.has(id));
// Historial: { id: [[data, kg], ...] } a partir dels registres
function historialPesos() {
  const h = {};
  for (const [k, r] of store.entrades('registre')) {
    if (!r.pesos) continue;
    const [data, franja] = k.split('|');
    for (const [clauPes, kg] of Object.entries(r.pesos)) {
      const id = clauPes.split(':')[1];
      const v = num(kg);
      if (id && v) (h[id] ||= []).push([data, v]);
    }
  }
  Object.values(h).forEach((l) => l.sort((a, b) => a[0].localeCompare(b[0])));
  return h;
}
function darrerPes(id, abansDe) {
  const l = (historialPesos()[id] || []).filter(([d]) => d < abansDe);
  return l.length ? l[l.length - 1] : null;
}

// ---------- Strava ----------
let missatgeStrava = null;
async function importaSessions(sessions, forca = false) {
  // sessions: [[data, franja], ...] → importa les que encara no estan fetes (o totes, si forca)
  const pendents = sessions.filter(([d, f]) => (forca || !feta(d, f)) && !['descans', 'forca', 'mobilitat'].includes(sessio(d, f).tipus) && d <= avui());
  if (!pendents.length) return { fetes: 0, cap: true };
  const dates = pendents.map(([d]) => d).sort();
  const acts = await strava.activitats(dates[0], dates[dates.length - 1]);
  const propies = new Set(pendents.map(([d, f]) => `${d}|${f}`));
  const usades = new Set(store.entrades('registre').filter(([k]) => !propies.has(k)).map(([, r]) => r.strava).filter(Boolean));
  let fetes = 0;
  for (const [d, f] of pendents) {
    const s = sessio(d, f);
    const a = strava.tria(acts.filter((x) => !usades.has(String(x.id))), d, f, s.tipus);
    if (!a) continue;
    const r = store.llegeix('registre', `${d}|${f}`) || {};
    const nou = strava.aRegistre(a, s.tipus);
    if (r.fc && !nou.fc) nou.fc = r.fc;            // les pulsacions escrites a mà no es perden
    store.posa('registre', `${d}|${f}`, { ...r, ...nou, feta: true });
    usades.add(String(a.id));
    fetes++;
  }
  return { fetes };
}
async function accioStrava(sessions, quin, forca = false) {
  try {
    missatgeStrava = { text: 'Buscant a l\'Strava…', cls: 'info' }; render();
    const r = await importaSessions(sessions, forca);
    missatgeStrava = r.fetes ? { text: `Importades ${r.fetes} ${r.fetes === 1 ? 'sessió' : 'sessions'} de l'Strava.`, cls: 'ok' }
      : { text: r.cap ? 'No hi ha sessions pendents fins avui.' : `No he trobat cap activitat de l'Strava que encaixi ${quin}.`, cls: 'info' };
  } catch (e) { missatgeStrava = { text: e.message, cls: '' }; }
  render();
}
const avisStrava = () => (missatgeStrava ? `<div class="avis ${missatgeStrava.cls}">${esc(missatgeStrava.text)}</div>` : '');

// ---------- vistes ----------
// ---------- creatina ----------
const CREATINA_INICI = '2026-12-30';
const CREATINA_CARREGA_FINS = '2027-01-26';
function creatina(data) {
  if (data < CREATINA_INICI) return null;
  const dosi = data <= CREATINA_CARREGA_FINS ? { g: '5 g', txt: 'un cacet i mig' } : { g: '3,5 g', txt: 'un cacet' };
  return { ...dosi, presa: !!store.llegeix('creatina', data) };
}
// Primera presa: el sopar del 30/12 (les pastilles van arribar aquell vespre); l'esmorzar, des de l'endemà
const BETA_INICI = '2026-12-30';
// Des de l'1/1/2027 (petició d'en Marc), les 2 de l'esmorzar es reparteixen: 1 a l'esmorzar i 1 al dinar
const BETA_REPARTIT = '2027-01-01';
const BETA_PRESES = (data) => (data === BETA_INICI ? ['sopar'] : data >= BETA_REPARTIT ? ['esmorzar', 'dinar', 'sopar'] : ['esmorzar', 'sopar']);
const betaPastilles = (data, m) => (data >= BETA_REPARTIT && m !== 'sopar' ? 1 : 2);
const BETA_FI = '2027-03-31';
const COMPRA_BETA = '2027-01-15';
function xipSuplement({ accio, data, presa, titol, detall, cls = '' }) {
  const pot = data <= avui();
  return `<button class="xip-sup ${cls} ${presa ? 'presa' : ''}" type="button" data-accio="${accio}" data-data="${data}" ${pot ? '' : 'disabled'} aria-pressed="${presa}">
    <span class="caixa" aria-hidden="true">${presa ? '✓' : ''}</span>
    <span><strong>${titol}</strong> <small>${detall}</small></span>
  </button>`;
}
// ---------- FC en repòs ----------
// El normal és la mediana de les últimes 7 mesures dels 14 dies anteriors (cal tenir-ne almenys 3)
function reposNormal(data) {
  const t = Date.parse(data);
  const vals = store.entrades('repos').filter(([x, e]) => x < data && t - Date.parse(x) <= 14 * 864e5 && Number(e.valor))
    .sort((a, b) => a[0].localeCompare(b[0])).slice(-7).map(([, e]) => Number(e.valor)).sort((a, b) => a - b);
  if (vals.length < 3) return null;
  const m = Math.floor(vals.length / 2);
  return vals.length % 2 ? vals[m] : Math.round((vals[m - 1] + vals[m]) / 2);
}
function reposEstat(data) {
  const valor = Number(store.llegeix('repos', data)?.valor) || null;
  const normal = reposNormal(data);
  const dif = valor && normal ? valor - normal : null;
  return { valor, normal, dif, alta: dif != null && dif >= 5 };
}
function xipRepos(data) {
  if (data > avui() || data < pla.comenca) return '';
  const r = reposEstat(data);
  return `<label class="xip-sup repos ${r.valor ? 'presa' : ''} ${r.alta ? 'alta' : ''}">
    <span class="caixa" aria-hidden="true">${r.valor ? '✓' : ''}</span>
    <span class="repos-txt"><strong>FC en repòs</strong> <small>${r.alta ? `+${r.dif} sobre el normal · avui només Z2 suau` : r.normal ? `normal: ${r.normal} ppm` : 'en llevar-te'}</small></span>
    <span class="repos-camp"><input inputmode="numeric" data-accio="repos" data-data="${data}" value="${r.valor ?? ''}" placeholder="—" aria-label="FC en repòs del ${dataTxt(data)}"> ppm</span>
  </label>`;
}

function xipCreatina(data) {
  const c = creatina(data);
  const xips = [];
  const rep = xipRepos(data);
  if (rep) xips.push(rep);
  if (c) xips.push(xipSuplement({ accio: 'creatina', data, presa: c.presa, titol: `Creatina ${c.g}`, detall: c.txt }));
  if (data >= BETA_INICI && data <= BETA_FI) {
    BETA_PRESES(data).forEach((m) => xips.push(xipSuplement({ accio: `beta-${m}`, data, presa: !!store.llegeix('betaalanina', `${data}|${m}`),
      titol: 'Beta-alanina', detall: `${m} · ${betaPastilles(data, m)}`, cls: 'beta' })));
  }
  if (data === COMPRA_BETA) {
    const fet = !!store.llegeix('recordatoris', 'compra-beta');
    xips.push(`<button class="xip-sup compra ${fet ? 'presa' : ''}" type="button" data-accio="compra-beta" aria-pressed="${fet}">
      <span class="caixa" aria-hidden="true">${fet ? '✓' : ''}</span><span><strong>Comprar 2 pots de beta-alanina</strong> <small>el primer s'acaba el 29 de gener</small></span></button>`);
  }
  return xips.length ? `<div class="suplements">${xips.join('')}</div>` : '';
}
function avisCompra() {
  if (avui() < COMPRA_BETA || avui() > '2027-01-29' || store.llegeix('recordatoris', 'compra-beta')) return '';
  return `<div class="avis"><span>🛒 <strong>Recordatori:</strong> compra 2 pots més de beta-alanina (Crown Slow Absorption, 120 pastilles). El primer s'acaba el 29 de gener.</span>
    <button class="btn petit" data-accio="compra-beta">Ja els he comprat</button></div>`;
}

function vistaSetmana(n) {
  const s = pla.setmanes[n - 1];
  const fi = s.dies[s.dies.length - 1].data;
  const falten = diesEntre(avui(), pla.prova);
  const sessions = s.dies.filter((d) => !d.abans).flatMap((d) => ['mati', 'tarda'].map((f) => [d.data, f, sessio(d.data, f)])).filter(([, , x]) => x.tipus !== 'descans');
  const fetes = sessions.filter(([d, f]) => feta(d, f)).length;
  const dures = sessions.filter(([, , x]) => x.dur).length;
  const av = avisos(s);
  return `
  ${targetaSync()}
  <header class="cap">
    <div>
      <p class="etiqueta">Setmana ${s.num} de ${pla.setmanes.length} · ${esc(s.fase)}${s.descarrega ? ' · <span class="descarrega">Descàrrega</span>' : ''}</p>
      <h1>${dataTxt(s.inici)} – ${dataTxt(fi)}</h1>
    </div>
    <div class="cap-dreta">
      <div class="compte"><span>Prova física (prevista)</span><strong>${dataTxt(pla.prova)} · ${falten > 0 ? `falten ${falten} dies` : falten === 0 ? 'és avui!' : 'feta'}</strong></div>
      <nav class="nav-setmana" aria-label="Canviar de setmana">
        <a class="btn icona" href="#/setmana/${Math.max(1, n - 1)}" aria-label="Setmana anterior">‹</a>
        <a class="btn" href="#/setmana/${setmanaDe(avui())}">Avui</a>
        <a class="btn icona" href="#/setmana/${Math.min(pla.setmanes.length, n + 1)}" aria-label="Setmana següent">›</a>
      </nav>
    </div>
  </header>
  <p class="ajuda pista-arrossega">Per moure una sessió, mantén-la premuda i arrossega-la a un altre dia. Si la portes a «Setmana següent», canvia de setmana.</p>
  ${intercanvi ? `<div class="avis info">Tria a quina sessió vols posar «${esc(sessio(...intercanvi.split('|')).titol)}» i prem <strong>Posar aquí</strong>. <button class="btn petit" data-accio="cancela">Cancel·lar</button></div>` : ''}
  ${(() => { const e = reposEstat(avui()); return e.alta && s.dies.some((d) => d.data === avui()) ? `<div class="avis"><span>❤️ <strong>FC en repòs alta avui: ${e.valor} ppm (+${e.dif} sobre el teu normal).</strong> Encara no t'has recuperat del tot: si avui tens una sessió dura, canvia-la per Z2 suau o descansa.</span></div>` : ''; })()}
  ${forca.avisEnMarxa()}
  ${avisCompra()}
  ${av.map((a) => `<div class="avis">${esc(a)}</div>`).join('')}
  ${avisStrava()}
  ${missatgeMou ? `<div class="avis ${missatgeMou.cls}">${esc(missatgeMou.text)}</div>` : ''}
  ${strava.configurat() && strava.connectat() && s.inici <= avui() ? `<div class="botons"><button class="btn strava" data-accio="strava-setmana" data-setmana="${s.num}">Importar la setmana de l'Strava</button></div>` : ''}
  <div class="setmana">
    ${s.dies.map((d) => `
    <section class="dia ${d.data === avui() ? 'es-avui' : ''} ${d.abans ? 'abans' : ''} ${esFestiu(d.data) ? 'festiu' : ''}" ${d.abans ? '' : `data-dia="${d.data}"`}>
      <h2>${d.nom} <span>${dataTxt(d.data)}</span></h2>
      ${xipCreatina(d.data)}
      ${botoFestiu(d)}
      ${targetaSessio(d, 'mati')}
      ${targetaSessio(d, 'tarda')}
      ${apnea.xip(d.data)}
    </section>`).join('')}
  </div>
  <div class="resum">
    <div class="xifra"><span>Sessions fetes</span><strong>${fetes} / ${sessions.length}</strong><div class="barra"><i style="width:${sessions.length ? (fetes / sessions.length) * 100 : 0}%"></i></div></div>
    <div class="xifra"><span>Sessions dures</span><strong>${dures} de ${sessions.length}</strong><small>Al voltant d'un 20-35 % de la feina; la resta, suau.</small></div>
    <div class="xifra"><span>Millor apnea en sec</span><strong>${apnea.maxActual() ? `${apnea.maxActual()}″` : '—'}</strong><small>Els tests d'apnea ajusten les taules soles.</small></div>
    ${(() => { const dies = s.dies.filter((d) => creatina(d.data) && d.data <= avui()); if (!dies.length) return '';
      const preses = dies.filter((d) => creatina(d.data).presa).length;
      const betaDies = dies.filter((d) => d.data >= BETA_INICI);
      const betaPreses = betaDies.reduce((a, d) => a + BETA_PRESES(d.data).filter((m) => store.llegeix('betaalanina', `${d.data}|${m}`)).length, 0);
      const betaTxt = betaDies.length ? ` · Beta-alanina ${betaPreses} / ${betaDies.reduce((a, d) => a + BETA_PRESES(d.data).length, 0)} preses` : '';
      return `<div class="xifra"><span>Suplements</span><strong>Creatina ${preses} / ${dies.length} dies</strong><small>${betaTxt ? betaTxt.slice(3) + '. ' : ''}${avui() <= CREATINA_CARREGA_FINS ? `Fins al ${dataTxt(CREATINA_CARREGA_FINS)}, 5 g al dia. Després, 3,5 g.` : '3,5 g al dia (un cacet), també el dia de la prova.'}</small></div>`; })()}
    ${(() => { const r = reposEstat(avui()); return `<div class="xifra ${r.alta ? 'alerta' : ''}"><span>FC en repòs avui</span><strong>${r.valor ?? '—'} ppm</strong><small>${r.alta ? `+${r.dif} sobre el teu normal (${r.normal}): avui només Z2 suau.` : r.normal ? `El teu normal: ${r.normal} ppm.` : 'El normal sortirà quan en tinguis 3 dies.'}</small></div>`; })()}
  </div>`;
}

function vistaDia(data, franja) {
  const d = dia(data);
  if (!d) return `<p>Aquest dia no és al pla. <a href="#/setmana/${setmanaDe(avui())}">Torna a la setmana</a>.</p>`;
  if (d.abans) return `<a class="tornar" href="#/setmana/${d.setmana}">‹ Setmana ${d.setmana}</a><p class="avis info">Aquest dia és abans de començar el pla (${dataTxt(pla.comenca)}).</p>`;
  const s = sessio(data, franja);
  const t = TIPUS[s.anulada ? s.tipusOriginal : s.tipus] || TIPUS.descans;
  const clau = `${data}|${franja}`;
  const r = store.llegeix('registre', clau) || {};
  const passos = r.passos || [];
  const repos = store.llegeix('repos', data);
  const zona = s.tipus === 'cursa' ? (s.dur ? [170, 180, 'Sèries a 170-180 ppm (Z4 alta-Z5)'] : [130, 145, 'Objectiu: 130-145 ppm (Z2)']) : null;
  const altra = franja === 'mati' ? 'tarda' : 'mati';
  return `
  <a class="tornar" href="#/setmana/${d.setmana}">‹ Setmana ${d.setmana}</a>
  ${s.anulada ? `<div class="avis anul"><span class="creu-txt" aria-hidden="true">✕</span> Aquesta sessió està anul·lada. <button class="btn petit" data-accio="anula" data-data="${data}" data-franja="${franja}" data-valor="0">Recuperar-la</button></div>`
    : (!d.abans && !r.feta && s.tipus !== 'descans' ? `<div class="botons"><button class="btn petit" data-accio="anula" data-data="${data}" data-franja="${franja}" data-valor="1">Anul·lar aquesta sessió</button><button class="btn petit" data-accio="anula" data-data="${data}" data-franja="dia" data-valor="1">Anul·lar tot el dia</button></div>` : '')}
  <header class="fitxa" style="--c:${t.color}">
    ${s.anulada ? `<div class="sessio-capcal anul"><span>${t.nom.toUpperCase()} · ${FRANGES[franja].toUpperCase()}</span><span aria-hidden="true">✕</span></div>` : capcal(s.tipus, franja, s)}
    <h1>${d.nom} ${dataTxt(data)} · ${esc(s.titol)}</h1>
    ${s.detall ? `<p>${esc(s.detall)}</p>` : ''}
    ${s.canviada ? `<p class="canviada">Canviada · al pla hi havia: ${esc(s.original.titol)}</p>` : ''}
    ${zona ? `<div class="zones"><div class="zones-barra">${Object.entries(pla.zones).map(([z, [a, b]]) => `<i class="${z}" style="flex:${Math.min(b, 190) - Math.max(a, 100)}"></i>`).join('')}</div>
      <p><strong>${zona[2]}</strong> · Z1 ≤120 · Z2 121-150 · Z3 151-165 · Z4 166-179 · Z5 ≥180</p></div>` : ''}
    <a class="petit-enllac" href="#/dia/${data}/${altra}">Veure la sessió de la ${FRANGES[altra].toLowerCase()} ›</a>
  </header>

  ${GUIADES.has(s.tipus) && !s.anulada ? forca.bloc(data, franja, s) : ''}

  ${s.passos?.length && !(GUIADES.has(s.tipus) && forca.enMarxaA(clau)) ? `<section class="bloc">
    <h2>Què has de fer</h2>
    ${s.passos.map((p, i) => `<div class="pas-caixa">
      <label class="pas"><input type="checkbox" data-accio="pas" data-clau="${clau}" data-i="${i}" ${passos[i] ? 'checked' : ''}><span>${esc(p)}</span></label>
      ${s.tipus === 'forca' ? ambPes(p).map((id) => {
        const darrer = darrerPes(id, data);
        const nom = dibuixos(id)?.nom || id;
        return `<label class="pes-input"><span>${esc(nom)}: pes per manuella</span>
          <span class="pes-camp"><input inputmode="decimal" data-accio="pes" data-clau="${clau}" data-pes="${i}:${id}" value="${esc(r.pesos?.[`${i}:${id}`] ?? '')}" placeholder="${darrer ? darrer[1] : '—'}"> kg</span>
          ${darrer ? `<small>La darrera vegada: ${darrer[1]} kg (${dataTxt(darrer[0])})</small>` : ''}</label>`;
      }).join('') : ''}
      ${exercicisDelPas(p).map((id) => { const d = dibuixos(id); return d ? `<details class="com-es-fa"><summary>Com es fa: ${esc(d.nom)}</summary>
        <div class="dibuixos">${d.svgs.map((x, k) => `${k ? '<span class="fletxa-pas" aria-hidden="true">→</span>' : ''}<figure>${x}<figcaption>${d.svgs.length > 1 ? (k === 0 ? 'Inici' : 'Final') : 'Posició'}</figcaption></figure>`).join('')}</div>
        <ul>${d.consells.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''; }).join('')}
    </div>`).join('')}
  </section>` : ''}

  ${s.tipus !== 'descans' && !s.anulada ? `<section class="bloc">
    <div class="titol-bloc"><h2>Com ha anat</h2>
      ${!GUIADES.has(s.tipus) && strava.configurat() ? (!strava.connectat()
        ? `<button class="btn strava" type="button" data-accio="strava-connecta">Connectar l'Strava per importar</button>`
        : data <= avui() ? `<button class="btn strava" type="button" data-accio="strava-sessio" data-clau="${clau}">Importar de Strava</button>`
        : `<button class="btn strava" type="button" disabled>Importar de Strava</button>`) : ''}</div>
    ${!GUIADES.has(s.tipus) && strava.configurat() && strava.connectat() && data > avui() ? `<p class="ajuda">Podràs importar-la de l'Strava a partir del ${dataTxt(data)}, quan l'hagis feta.</p>` : ''}
    ${!GUIADES.has(s.tipus) ? avisStrava() : ''}
    ${GUIADES.has(s.tipus) ? `<p class="ajuda">La durada s'apunta sola amb el comptador guiat. També la pots escriure a mà.</p>` : ''}
    ${r.strava ? `<p class="ajuda">Dades de l'Strava (${esc(r.esport || '')}${r.fcmax ? ` · FC màx. ${r.fcmax}` : ''}) · <a href="https://www.strava.com/activities/${esc(r.strava)}" target="_blank" rel="noopener">obrir a l'Strava</a></p>` : ''}
    ${s.tipus === 'piscina' && r.strava && !r.fc ? `<p class="ajuda">L'Strava no té les pulsacions de la natació: si les vols, mira-les a Mi Fitness i escriu-les a FC mitjana.</p>` : ''}
    ${s.tipus === 'cursa' && !s.dur && Number(r.fc) > 150 ? `<div class="avis">FC mitjana ${esc(r.fc)} ppm: per sobre de la Z2 (fins a 150). La propera sessió suau, baixa el ritme fins a 130-145 ppm.</div>` : ''}
    <form class="registre" data-form="registre" data-clau="${clau}">
      <div class="camps">
        <label>Durada (min)<input name="durada" inputmode="decimal" value="${esc(r.durada ?? '')}"></label>
        ${['cursa', 'piscina'].includes(s.tipus) ? `<label>Distància (${s.tipus === 'piscina' ? 'm' : 'km'})<input name="dist" inputmode="decimal" value="${esc(r.dist ?? '')}"></label>` : ''}
        ${['cursa', 'piscina', 'prova'].includes(s.tipus) ? `<label>FC mitjana (ppm)<input name="fc" inputmode="numeric" value="${esc(r.fc ?? '')}"></label>` : ''}
      </div>
      <fieldset class="sensacions"><legend>Sensacions</legend>
        ${['Molt dur', 'Dur', 'Normal', 'Bé', 'Molt bé'].map((txt, i) => `<label><input type="radio" name="sensacio" value="${i + 1}" ${Number(r.sensacio) === i + 1 ? 'checked' : ''}><span>${txt}</span></label>`).join('')}
      </fieldset>
      <label>Notes<textarea name="notes" rows="3" placeholder="Molèsties, temps, com t'has trobat…">${esc(r.notes ?? '')}</textarea></label>
      <div class="botons">
        <button class="btn gran primari" type="submit">${r.feta ? 'Desar els canvis' : 'Marcar com a feta'}</button>
        ${r.feta ? `<button class="btn gran" type="button" data-accio="desfes" data-clau="${clau}">Desmarcar</button>` : ''}
      </div>
      ${s.test ? `<p class="nota-test">És una sessió de test: apunta el temps a <a href="#/evolucio">Evolució</a>.</p>` : ''}
    </form>
  </section>` : ''}

  ${franja === 'mati' ? `<section class="bloc">
    <h2>FC en repòs avui</h2>
    <form class="en-linia" data-form="repos" data-data="${data}">
      <label>En llevar-te, abans d'aixecar-te<input name="valor" inputmode="numeric" value="${esc(repos?.valor ?? '')}" placeholder="ppm"></label>
      <button class="btn primari" type="submit">Desar</button>
    </form>
    ${(() => { const e = reposEstat(data); return e.alta ? `<div class="avis"><span><strong>+${e.dif} ppm sobre el teu normal (${e.normal}).</strong> Encara no t'has recuperat: avui fes només Z2 suau o descansa.</span></div>`
      : `<p class="ajuda">${e.normal ? `El teu normal: ${e.normal} ppm. ` : ''}Si un dia surt 5 ppm o més per sobre del normal, l'app t'avisarà: aquell dia, només Z2 suau.</p>`; })()}
  </section>` : ''}

  ${!r.feta && !s.anulada && (s.tipus !== 'descans' || s.canviada) ? `<section class="bloc gris">
    <h2>Avui no et va bé?</h2>
    <div class="opcions fila">${opcions(data, franja, s).map((o) => `
      <button class="opcio" data-accio="opcio-dia" data-clau="${clau}" data-id="${o.id}"><strong>${o.label}</strong><span>${esc(o.hint)}</span></button>`).join('')}</div>
  </section>` : ''}`;
}

const MARQUES = [
  { id: 'dominades', nom: 'Dominades seguides', unitat: '', millor: 'max' },
  { id: 'crol100', nom: '100 m crol sense impuls', unitat: 'temps', millor: 'min' },
  { id: 'cinquanta', nom: 'Millor 50 m (sèries)', unitat: 'temps', millor: 'min' },
  { id: 'calaix', nom: 'Volta del circuit de calaix', unitat: 'temps', millor: 'min' },
  { id: 'apnea', nom: 'Apnea en sec (màxim, segons)', unitat: '', millor: 'max' },
];

// ---------- pes corporal ----------
const FI_DEFICIT = '2027-02-15';
function dilluns(data) { const d = new Date(data + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
function seccioPes() {
  const punts = store.entrades('pes').map(([x, e]) => ({ x, y: Number(e.kg) })).filter((p) => p.y).sort((a, b) => a.x.localeCompare(b.x));
  // Mitjana mòbil de 7 dies (els registres dels 7 dies anteriors, inclòs el dia)
  const mitj = punts.map((p) => {
    const t = Date.parse(p.x);
    const fin = punts.filter((q) => Date.parse(q.x) <= t && t - Date.parse(q.x) < 7 * 864e5);
    return { x: p.x, y: fin.reduce((a, q) => a + q.y, 0) / fin.length };
  });
  // Mitjanes per setmana (de dilluns a diumenge)
  const set = {};
  punts.forEach((p) => { (set[dilluns(p.x)] ||= []).push(p.y); });
  const setmanes = Object.entries(set).sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ d, m: v.reduce((a, b) => a + b, 0) / v.length, n: v.length }));
  const kg = (v, dec = 1) => v.toFixed(dec).replace('.', ',');
  let estat = '';
  const ara = mitj[mitj.length - 1];
  const abans = ara && [...mitj].reverse().find((p) => Date.parse(ara.x) - Date.parse(p.x) >= 7 * 864e5);
  if (abans) {
    const dies = (Date.parse(ara.x) - Date.parse(abans.x)) / 864e5;
    const dif = ((ara.y - abans.y) / dies) * 7;
    const txt = `<span>Ritme: <strong>${dif > 0 ? '+' : ''}${kg(dif, 2)} kg per setmana</strong> (mitjana de 7 dies).`;
    if (avui() >= FI_DEFICIT) estat = `<div class="avis info">${txt} Ja és la fase de manteniment: menja el que gastes i intenta que el pes es mantingui fins a les proves.</span></div>`;
    else if (dif < -0.5) estat = `<div class="avis">${txt} Baixes massa de pressa: menja una mica més (un hidrat al dinar o al berenar) per no perdre múscul ni força.</span></div>`;
    else if (dif <= -0.25) estat = `<div class="avis ok">${txt} Ritme correcte: l'objectiu és entre −0,25 i −0,5 kg per setmana.</span></div>`;
    else estat = `<div class="avis info">${txt} Per sota de l'objectiu (−0,25 a −0,5 kg per setmana). Si fa 2-3 setmanes que no baixa, retalla una mica (menys galetes o menys pa al sopar). Si prens creatina, les primeres setmanes el pes puja per l'aigua: mira també la cintura.</span></div>`;
  } else if (punts.length) estat = `<p class="ajuda">El ritme setmanal sortirà quan tinguis pesades d'almenys 7 dies.</p>`;
  const W = 720, H = 220, L = 56, R = 16, T = 16, B = 32;
  let svg = `<p class="buit">Apunta el pes 2-3 cops per setmana, al matí, en dejú i després d'anar al lavabo.</p>`;
  if (punts.length) {
    const xs = punts.map((p) => Date.parse(p.x)); const ys = punts.map((p) => p.y);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5 * 3; x1 += 864e5 * 3; }
    let y0 = Math.min(...ys) - 0.5, y1 = Math.max(...ys) + 0.5;
    const X = (x) => L + ((Date.parse(x) - x0) / (x1 - x0)) * (W - L - R);
    const Y = (y) => H - B - ((y - y0) / (y1 - y0)) * (H - T - B);
    const ticks = [0, 0.5, 1].map((f) => y0 + f * (y1 - y0));
    svg = `<svg viewBox="0 0 ${W} ${H}" class="grafica" role="img" aria-label="Evolució del pes">
      ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="graella"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${kg(t)}</text>`).join('')}
      ${punts.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.5" fill="var(--vora)" stroke="#9A968C" stroke-width="1"><title>${dataTxt(p.x)}: ${kg(p.y)} kg</title></circle>`).join('')}
      <polyline points="${mitj.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--forca)" stroke-width="3"/>
      <text x="${L}" y="${H - 8}">${dataTxt(punts[0].x)}</text>
      <text x="${W - R}" y="${H - 8}" text-anchor="end">${dataTxt(punts[punts.length - 1].x)}</text>
    </svg>
    <p class="llegenda"><span><span class="punt-gris"></span> Cada pesada</span><span><span class="linia-forca"></span> Mitjana dels últims 7 dies (la que compta)</span></p>`;
  }
  const ult = [...punts].reverse().slice(0, 8);
  return `<section class="bloc">
    <h2>Pes corporal</h2>
    <p class="ajuda">Objectiu: baixar 0,25-0,5 kg per setmana fins al ${dataTxt(FI_DEFICIT)}, i després mantenir el pes fins a les proves. Fixa't en la mitjana, no en una pesada sola.</p>
    <form class="en-linia" data-form="pes">
      <label>Data<input name="data" type="date" value="${avui()}"></label>
      <label>Pes (kg)<input name="kg" inputmode="decimal" placeholder="${punts.length ? kg(punts[punts.length - 1].y) : '65,0'}"></label>
      <button class="btn primari" type="submit">Afegir</button>
    </form>
    ${estat}
    ${svg}
    ${setmanes.length ? `<div class="taula-caixa"><table><thead><tr><th>Setmana del</th><th>Mitjana</th><th>Canvi</th><th>Pesades</th></tr></thead><tbody>
      ${setmanes.slice(-6).reverse().map((w, i, arr) => { const prev = arr[i + 1]; const dif = prev ? w.m - prev.m : null;
        return `<tr><td>${dataTxt(w.d)}</td><td>${kg(w.m)} kg</td><td>${dif == null ? '—' : `${dif > 0 ? '+' : ''}${kg(dif, 2)} kg`}</td><td>${w.n}</td></tr>`; }).join('')}
    </tbody></table></div>` : ''}
    ${ult.length ? `<details><summary>Últimes pesades</summary><ul class="llista-pes">${ult.map((p) => `<li>${dataTxt(p.x)}: <strong>${kg(p.y)} kg</strong> <button class="btn petit" data-accio="esborra-pes" data-data="${p.x}" aria-label="Esborrar el pes del ${dataTxt(p.x)}">✕</button></li>`).join('')}</ul></details>` : ''}
  </section>`;
}

function vistaEvolucio() {
  const z2 = [
    ...pla.historic.map(([x, y]) => ({ x, y })),
    ...store.entrades('registre')
      .map(([k, r]) => { const [data, franja] = k.split('|'); return { data, franja, r, s: sessio(data, franja) }; })
      .filter(({ r, s }) => r.feta && s.tipus === 'cursa' && !s.dur && num(r.dist) && num(r.durada))
      .map(({ data, r }) => ({ x: data, y: (num(r.durada) * 60) / num(r.dist) })),
  ].sort((a, b) => a.x.localeCompare(b.x));
  const repos = store.entrades('repos').map(([x, e]) => ({ x, y: Number(e.valor) })).filter((p) => p.y).sort((a, b) => a.x.localeCompare(b.x));
  const tests = store.entrades('tests').sort((a, b) => b[0].localeCompare(a[0]));
  const compliment = pla.setmanes.filter((s) => s.inici <= avui() && s.dies.some((d) => !d.abans && d.data <= avui())).map((s) => {
    const ses = s.dies.filter((d) => !d.abans).flatMap((d) => ['mati', 'tarda'].map((f) => [d.data, f, sessio(d.data, f)])).filter(([, , x]) => x.tipus !== 'descans');
    const fetes = ses.filter(([d, f]) => feta(d, f)).length;
    return { num: s.num, pct: ses.length ? Math.round((fetes / ses.length) * 100) : 0 };
  });
  return `
  <header class="cap"><div><p class="etiqueta">Evolució</p><h1>Com vas</h1></div></header>
  ${seccioPes()}
  <div class="dues">
    <section class="bloc ample">
      <h2>Ritme de les curses suaus (min/km)</h2>
      <p class="ajuda">Més amunt = més ràpid. Fins al 23 de desembre, ritme mitjà de l'Strava; després, les curses Z2 que apuntes aquí.</p>
      ${grafica(z2, { invers: true, fmt: (v) => mmss(v) })}
    </section>
    <section class="bloc">
      <h2>FC en repòs</h2>
      ${grafica(repos, { fmt: (v) => Math.round(v), color: 'var(--piscina)', alt: 200, buit: 'Apunta-la cada matí a la sessió del matí.' })}
    </section>
  </div>

  <section class="bloc">
    <h2>Tests dels 3 exercicis</h2>
    <p class="ajuda">Temps en minuts:segons (p. ex. 4:15). La nota surt del barem «resta de persones». Per al 5: 4:35 · 2:41 · 3:23. Per al 7: 4:11 · 2:17 · 2:59.</p>
    <form class="en-linia" data-form="test">
      <label>Data<input name="data" type="date" value="${avui()}"></label>
      <label>Ex. 1 vegetació<input name="ex1" placeholder="m:ss"></label>
      <label>Ex. 2 estructural<input name="ex2" placeholder="m:ss"></label>
      <label>Ex. 3 aquàtic<input name="ex3" placeholder="m:ss"></label>
      <button class="btn primari" type="submit">Afegir</button>
    </form>
    ${tests.length ? `<div class="taula-caixa"><table>
      <thead><tr><th>Data</th><th>Ex. 1</th><th>Ex. 2</th><th>Ex. 3</th><th>Mitjana*</th><th></th></tr></thead>
      <tbody>${tests.map(([data, t]) => {
        const n = ['ex1', 'ex2', 'ex3'].map((e) => nota(e, t[e]));
        const valides = n.filter((x) => x != null);
        return `<tr><td>${dataTxt(data)}</td>${['ex1', 'ex2', 'ex3'].map((e, i) => `<td>${mmss(t[e])}${n[i] != null ? ` <span class="nota n${Math.floor(n[i])}">${n[i]}</span>` : ''}</td>`).join('')}
          <td><strong>${valides.length === 3 ? (valides.reduce((a, b) => a + b, 0) / 3).toFixed(2) : '—'}</strong></td>
          <td><button class="btn petit" data-accio="esborra-test" data-data="${data}" aria-label="Esborrar el test del ${dataTxt(data)}">✕</button></td></tr>`;
      }).join('')}</tbody></table></div><p class="ajuda">* Només quan hi ha els tres temps. Cal un 5 per aprovar.</p>` : '<p class="buit">Encara no hi ha cap test.</p>'}
  </section>

  ${(() => {
    const h = historialPesos();
    const ids = Object.keys(h);
    if (!ids.length) return '';
    return `<section class="bloc"><h2>Pesos de força</h2><p class="ajuda">Kg per manuella, tal com els apuntes a cada sessió.</p>
      <div class="taula-caixa"><table><thead><tr><th>Exercici</th><th>Darrer</th><th>Màxim</th><th>Evolució</th></tr></thead><tbody>
      ${ids.sort().map((id) => { const l = h[id]; const ult = l[l.length - 1]; const max = Math.max(...l.map((x) => x[1]));
        return `<tr><td>${esc(dibuixos(id)?.nom || id)}</td><td>${ult[1]} kg <small>(${dataTxt(ult[0])})</small></td><td>${max} kg</td><td>${l.slice(-6).map((x) => x[1]).join(' → ')}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
  })()}
  <section class="bloc">
    <h2>Marques</h2>
    <div class="marques">${MARQUES.map((m) => {
      const v = store.entrades('marques', m.id).sort((a, b) => a[0].localeCompare(b[0]));
      const vals = v.map(([, e]) => e.valor);
      const millor = vals.length ? (m.millor === 'max' ? Math.max(...vals) : Math.min(...vals)) : null;
      const fmt = (x) => (m.unitat === 'temps' ? mmss(x) : x);
      return `<div class="marca">
        <h3>${m.nom}</h3>
        <p class="gran">${vals.length ? fmt(vals[vals.length - 1]) : '—'}</p>
        <p class="ajuda">${vals.length ? `Millor: ${fmt(millor)} · ${vals.length} registres` : 'Sense registres'}</p>
        <form class="en-linia petit" data-form="marca" data-id="${m.id}" data-unitat="${m.unitat}">
          <input name="valor" aria-label="Nou valor de ${m.nom}" placeholder="${m.unitat === 'temps' ? 'm:ss' : 'nombre'}">
          <button class="btn petit primari" type="submit">Afegir</button>
        </form>
      </div>`;
    }).join('')}</div>
  </section>

  <section class="bloc">
    <h2>Compliment per setmana</h2>
    ${compliment.length ? `<div class="barres">${compliment.map((c) => `<div class="barra-v"><span>${c.pct}%</span><i style="height:${Math.max(c.pct, 2)}%"></i><small>S${c.num}</small></div>`).join('')}</div>` : `<p class="buit">El pla comença el ${dataTxt(pla.comenca)}.</p>`}
  </section>`;
}

function vistaDades() {
  return `
  <header class="cap"><div><p class="etiqueta">Dades</p><h1>Sincronització i còpies</h1></div></header>
  <section class="bloc">
    <h2>Google Drive</h2>
    ${drive.configurat() ? `
      <p>Les dades es desen en un fitxer <code>pla-fisic-bombers-dades.json</code> al teu Drive, i així el PC i la tablet tenen el mateix. L'app només pot veure aquest fitxer.</p>
      ${targetaSync()}
      ${drive.connectat() ? `<p class="ajuda">Cada vegada que desis una dada, se sincronitza sola. <button class="enllac" data-accio="drive-desconnecta">Desconnectar</button></p>` : ''}` : `
      <p>Encara falta un pas de configuració: crear un client de Google perquè l'app pugui desar a Drive. Quan el tinguis, s'escriu a <code>js/config.js</code> i aquest botó s'activa.</p>`}
  </section>
  <section class="bloc">
    <h2>Còpia manual</h2>
    <p>Descarrega les dades o importa-les en un altre dispositiu. En importar, es fusionen: de cada registre es queda el més recent.</p>
    <div class="botons">
      <button class="btn" data-accio="exporta">Descarregar còpia</button>
      <label class="btn">Importar còpia<input type="file" accept="application/json" data-accio="importa" hidden></label>
    </div>
  </section>
  <section class="bloc">
    <h2>Strava</h2>
    ${avisStrava()}
    ${!strava.configurat() ? `<p>Falta configurar el servidor de Cloudflare que connecta amb l'Strava.</p>`
      : strava.connectat() ? `<p class="estat-drive ok">Connectat${strava.atleta() ? ` com a ${esc(strava.atleta())}` : ''}.</p>
        <p class="ajuda">A cada sessió hi ha el botó «Importar de Strava», i a la setmana, «Importar la setmana». Omple la durada, la distància i la FC mitjana i marca la sessió com a feta. La connexió és d'aquest dispositiu: al mòbil i al PC l'has de fer un cop a cadascun.</p>
        <div class="botons"><button class="btn" data-accio="strava-desconnecta">Desconnectar l'Strava</button></div>`
      : `<p>Connecta l'Strava per importar la durada, la distància i les pulsacions de cada sessió.</p>
        <div class="botons"><button class="btn strava" data-accio="strava-connecta">Connectar amb l'Strava</button></div>`}
  </section>
  <p class="ajuda">Versió ${VERSIO}</p>`;
}

// ---------- encaminament ----------
function render() {
  const [, vista, a, b] = (location.hash || '').split('/');
  let html;
  if (vista === 'dia' && a) html = vistaDia(a, b === 'tarda' ? 'tarda' : 'mati');
  else if (vista === 'evolucio') html = vistaEvolucio();
  else if (vista === 'dades') html = vistaDades();
  else if (vista === 'apnea' && a) html = apnea.vistaSessio(a);
  else if (vista === 'apnea-setmana' || vista === 'apnea') { location.hash = '#/setmana'; return; }
  else {
    const n = Math.min(Math.max(Number(a) || setmanaDe(avui()), 1), pla.setmanes.length);
    html = vistaSetmana(n);
  }
  $app.innerHTML = html;
  // Al mòbil, la setmana d'avui s'obre directament al dia d'avui
  if (!vista || vista === 'setmana') {
    const elAvui = document.querySelector('.dia.es-avui');
    if (elAvui && window.innerWidth <= 600 && !obert && !intercanvi && !render.fet) { elAvui.scrollIntoView({ block: 'start' }); window.scrollBy(0, -100); }
    render.fet = true;
  }
  const actiu = !vista || vista === 'dia' || vista.startsWith('apnea') ? 'setmana' : vista;
  document.querySelectorAll('.menu a').forEach((el) => el.classList.toggle('actiu', el.dataset.vista === actiu));
  pintaEstatDrive();
  const v = document.getElementById('versio'); if (v) v.textContent = `v${VERSIO}`;
}

// Targeta de sincronització, igual que a l'app de tests
const horaSync = (ms) => new Date(ms).toLocaleString('ca-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function targetaSync() {
  if (!drive.configurat()) return '';
  const i = drive.info();
  const sub = i.error ? `<span class="msg">${esc(i.error)}</span>`
    : !i.connectat ? 'Per tenir-ho a tots els dispositius'
    : i.ocupat ? 'Sincronitzant…'
    : i.pendent ? 'Pendent de sincronitzar'
    : i.darrera ? `Sincronitzat: ${horaSync(i.darrera)}` : 'Sense sincronitzar';
  return `<div class="synctop ${i.connectat ? 'on' : ''} ${i.ocupat ? 'busy' : ''} ${i.pendent && !i.ocupat ? 'pend' : ''}" id="synctop"><i class="dot" aria-hidden="true"></i>
    <div class="st"><b>${i.connectat ? 'Drive connectat' : 'Drive no connectat'}</b><span class="l2">${sub}</span></div>
    <button class="btn ${i.connectat ? 'primari' : ''} sb" type="button" data-accio="sync" ${i.ocupat ? 'disabled' : ''}>${i.ocupat ? 'Sincronitzant…' : i.connectat ? 'Sincronitzar' : 'Connectar'}</button></div>`;
}
function pintaEstatDrive() {
  const t = document.getElementById('synctop');
  if (t) t.outerHTML = targetaSync();
  const el = document.getElementById('drive-estat');
  if (!el) return;
  const i = drive.info();
  el.hidden = !drive.configurat();
  el.textContent = !i.connectat ? 'Drive no connectat' : i.ocupat ? 'Sincronitzant…' : i.error ? 'Error en sincronitzar'
    : i.pendent ? 'Pendent de sincronitzar' : i.darrera ? `Sincronitzat ${new Date(i.darrera).toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' })}` : 'Sense sincronitzar';
  el.className = 'pastilla ' + (!i.connectat ? '' : i.ocupat ? 'treballant' : i.error ? 'error' : i.pendent ? 'pendent' : 'ok');
}

const apnea = creaApnea({ store, esc, dataTxt, avui, pla: () => pla, render });
// Estructura dels exercicis d'una sessió de força (les sessions canviades d'abans no la porten: la busquem al pla)
function estructura(s) {
  if (s?.forca) return s.forca;
  for (const w of pla.setmanes) for (const d of w.dies) for (const f of ['mati', 'tarda']) {
    const x = d[f];
    if (x.forca && x.titol === s?.titol && x.detall === s?.detall) return x.forca;
  }
  return null;
}
// Sessions amb comptador guiat (sense importar de l'Strava)
const GUIADES = new Set(['forca', 'mobilitat']);
const forca = creaForca({ store, esc, render, dibuixos, darrerPes, estructura });

// Arrossegar sessions entre dies i setmanes
const nomDia = (data) => { const d = dia(data); return d ? `${d.nom.toLowerCase()} ${dataTxt(data)}` : dataTxt(data); };
const arrossegar = iniciaArrossegar({
  setmanaActual: () => { const [, v, a] = (location.hash || '').split('/'); return v === 'setmana' && Number(a) ? Number(a) : setmanaDe(avui()); },
  canviaSetmana: (n) => { if (n >= 1 && n <= pla.setmanes.length) location.hash = `#/setmana/${n}`; },
  enDeixar(origen, desti) {
    if (origen.startsWith('apnea|')) {
      const [, d1] = origen.split('|'); const [, d2] = desti.split('|');
      missatgeMou = apnea.mou(d1, d2) ? { text: `Apnea moguda al ${nomDia(d2)}.`, cls: 'ok' } : { text: 'Aquesta apnea ja està feta i no es pot moure.', cls: '' };
    } else {
      const [d2, f2] = desti.split('|');
      if (feta(d2, f2)) { missatgeMou = { text: 'Allà hi ha una sessió ja feta: no s\'hi pot posar res.', cls: '' }; }
      else if (anulada(d2, f2)) { missatgeMou = { text: 'Aquell lloc està anul·lat: recupera\'l abans de moure-hi una sessió.', cls: '' }; }
      else {
        const hiHavia = sessio(d2, f2);
        intercanvi = origen; fesIntercanvi(desti);
        missatgeMou = { text: `Sessió moguda al ${nomDia(d2)} (${FRANGES[f2].toLowerCase()})${hiHavia.tipus !== 'descans' ? `; «${hiHavia.titol}» passa al seu lloc` : ''}.`, cls: 'ok' };
      }
    }
    render();
  },
});

// ---------- esdeveniments ----------
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-accio]');
  // Com a l'app de tests: el primer toc renova el permís de Google si ha caducat i sincronitza
  if (ev.target.closest('a[href^="#/"], [data-accio], button')) drive.toca();
  if (ev.target.closest('#drive-estat') && drive.configurat() && drive.connectat()) {
    ev.preventDefault(); drive.sincronitza(); return;
  }
  if (!el || el.tagName === 'INPUT') return;
  const { accio, clau, id } = el.dataset;
  if (accio.startsWith('apnea-') && apnea.accio(accio, el)) return;
  if (accio.startsWith('fc-') && forca.accio(accio, el, sessio)) return;
  if (accio === 'obre') { obert = obert === clau ? null : clau; render(); }
  else if (accio === 'opcio') { const [d, f] = clau.split('|'); aplicaOpcio(d, f, id); render(); }
  else if (accio === 'opcio-dia') {
    const [d, f] = clau.split('|'); aplicaOpcio(d, f, id);
    if (id === 'intercanvi') location.hash = `#/setmana/${setmanaDe(d)}`; else render();
  }
  else if (accio === 'intercanvia') { fesIntercanvi(clau); render(); }
  else if (accio === 'cancela') { intercanvi = null; render(); }
  else if (accio === 'strava-connecta') strava.connecta();
  else if (accio === 'strava-desconnecta') { strava.desconnecta(); missatgeStrava = null; render(); }
  else if (accio === 'strava-sessio') { const [d, f] = clau.split('|'); accioStrava([[d, f]], 'amb aquesta sessió', true); }
  else if (accio === 'strava-setmana') {
    const set = pla.setmanes[Number(el.dataset.setmana) - 1];
    accioStrava(set.dies.filter((d) => !d.abans).flatMap((d) => [[d.data, 'mati'], [d.data, 'tarda']]), 'aquesta setmana');
  }
  else if (accio === 'menu-anula') { menuAnula = menuAnula === el.dataset.data ? null : el.dataset.data; render(); }
  else if (accio === 'anula') {
    anula(el.dataset.data, el.dataset.franja, el.dataset.valor === '1');
    menuAnula = null; obert = null; render();
  }
  else if (accio === 'desfes') { const r = store.llegeix('registre', clau); store.posa('registre', clau, { ...r, feta: false }); render(); }
  else if (accio === 'creatina') {
    const dd = el.dataset.data;
    if (store.llegeix('creatina', dd)) store.esborra('creatina', dd); else store.posa('creatina', dd, { presa: true });
    render();
  }
  else if (accio === 'beta-esmorzar' || accio === 'beta-dinar' || accio === 'beta-sopar') {
    const k = `${el.dataset.data}|${accio.slice(5)}`;
    if (store.llegeix('betaalanina', k)) store.esborra('betaalanina', k); else store.posa('betaalanina', k, { presa: true });
    render();
  }
  else if (accio === 'compra-beta') {
    if (store.llegeix('recordatoris', 'compra-beta')) store.esborra('recordatoris', 'compra-beta'); else store.posa('recordatoris', 'compra-beta', { fet: true });
    render();
  }
  else if (accio === 'esborra-pes') { if (confirm('Vols esborrar aquesta pesada?')) { store.esborra('pes', el.dataset.data); render(); } }
  else if (accio === 'esborra-test') { if (confirm('Vols esborrar aquest test?')) { store.esborra('tests', el.dataset.data); render(); } }
  else if (accio === 'sync') { if (drive.connectat()) drive.sincronitza(); else drive.connecta().catch(() => {}); }
  else if (accio === 'drive-desconnecta') { drive.desconnecta(); render(); }
  else if (accio === 'exporta') {
    const blob = new Blob([store.exporta()], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `pla-fisic-${avui()}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  }
});

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  drive.toca();
  if (el.dataset.accio === 'repos') {
    const v = num(el.value);
    if (v && v >= 30 && v <= 120) store.posa('repos', el.dataset.data, { valor: Math.round(v) });
    else if (!el.value.trim()) store.esborra('repos', el.dataset.data);
    else { alert('Escriu les pulsacions en repòs (entre 30 i 120).'); return; }
    render();
    return;
  }
  if (el.dataset.accio === 'pes') {
    const r = store.llegeix('registre', el.dataset.clau) || {};
    const pesos = { ...(r.pesos || {}) };
    if (num(el.value)) pesos[el.dataset.pes] = num(el.value); else delete pesos[el.dataset.pes];
    store.posa('registre', el.dataset.clau, { ...r, pesos });
    return;
  }
  if (el.dataset.accio === 'pas') {
    const r = store.llegeix('registre', el.dataset.clau) || {};
    const passos = [...(r.passos || [])];
    passos[Number(el.dataset.i)] = el.checked;
    store.posa('registre', el.dataset.clau, { ...r, passos });
  } else if (el.dataset.accio === 'importa' && el.files[0]) {
    try { store.fusiona(JSON.parse(await el.files[0].text())); alert('Dades importades.'); render(); }
    catch (e) { alert(e.message || 'No s\'ha pogut llegir el fitxer.'); }
  }
});

document.addEventListener('submit', (ev) => {
  const f = ev.target;
  if (!f.dataset.form) return;
  ev.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'registre') {
    const r = store.llegeix('registre', f.dataset.clau) || {};
    store.posa('registre', f.dataset.clau, { ...r, ...v, feta: true });
  } else if (f.dataset.form === 'repos') {
    if (num(v.valor)) store.posa('repos', f.dataset.data, { valor: num(v.valor) }); else store.esborra('repos', f.dataset.data);
  } else if (f.dataset.form === 'pes') {
    const kg = num(v.kg);
    if (!v.data || !kg || kg < 30 || kg > 200) { alert('Escriu un pes vàlid en kg (p. ex. 64,8).'); return; }
    store.posa('pes', v.data, { kg: Math.round(kg * 10) / 10 });
  } else if (f.dataset.form === 'test') {
    const t = { ex1: llegeixTemps(v.ex1), ex2: llegeixTemps(v.ex2), ex3: llegeixTemps(v.ex3) };
    if (!v.data || [t.ex1, t.ex2, t.ex3].every((x) => x == null)) { alert('Posa la data i almenys un temps.'); return; }
    store.posa('tests', v.data, t);
  } else if (f.dataset.form === 'marca') {
    const valor = f.dataset.unitat === 'temps' ? llegeixTemps(v.valor) : num(v.valor);
    if (valor == null) { alert('Escriu un valor vàlid.'); return; }
    store.posa('marques', avui(), { valor }, f.dataset.id);
  }
  render();
});

window.addEventListener('hashchange', () => { if (!arrossegar?.arrossegant()) missatgeMou = null; apnea.atura(); obert = null; menuAnula = null; missatgeStrava = null; render.fet = false; window.scrollTo(0, 0); render(); });
store.enCanvi((origen) => { if (origen === 'fusio') render(); });
drive.enEstat(pintaEstatDrive);

// ---------- inici ----------
fetch(`data/pla.json?v=${VERSIO}`)
  .then((r) => r.json())
  .then(async (p) => {
    pla = p;
    try { if (await strava.completaConnexio()) missatgeStrava = { text: 'Strava connectat!', cls: 'ok' }; }
    catch (e) { missatgeStrava = { text: e.message, cls: '' }; }
    render();
    if (drive.configurat() && drive.connectat()) pintaEstatDrive();
  })
  .catch((e) => { console.error(e); $app.innerHTML = '<p class="avis">No s\'ha pogut carregar el pla. Torna-ho a provar.</p>'; });

// App instal·lable i sense connexió
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}));
}

// Botó «Actualitza» (com a l'app de tests): torna a carregar l'última versió.
// No surt durant una apnea, perquè es perdria; la sessió de força sí, perquè continua on era.
{
  const b = document.getElementById('actu');
  if (b) {
    b.onclick = () => {
      if (apnea.enMarxa()) return;
      b.classList.add('gira');
      const recarrega = () => location.reload();
      navigator.serviceWorker?.getRegistration().then((r) => (r ? r.update() : null)).catch(() => {}).finally(recarrega);
      setTimeout(recarrega, 2500);
    };
    setInterval(() => { b.hidden = apnea.enMarxa(); }, 1000);
  }
}
