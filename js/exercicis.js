// Dibuixos dels exercicis de força: una figura de pals en 2-3 posicions (inici → final), vista de costat.
// Cada posició es defineix amb angles (graus) i es dibuixa en SVG.
//
// Convencions (la figura mira cap a la dreta):
//   t        tronc, des de la vertical cap amunt; positiu = inclinat endavant (90 = horitzontal, cap a la dreta)
//   l1, l2   cama propera / llunyana: [cuixa, canyella], des de la vertical cap avall; positiu = cap endavant
//   a1, a2   braç proper / llunyà: [braç, avantbraç], igual que les cames (180 = amunt)
//   x, y     posició del maluc; amb terra:true la figura es baixa fins que toca el terra
//   ancora   { punt: 'w1', y } mou la figura perquè aquell punt quedi a aquella alçada (p. ex. les mans a la barra)

const TERRA = 134;
const L = { tronc: 32, cap: 9, cuixa: 23, canyella: 23, bras: 16, avantbras: 15 };
const rad = (g) => (g * Math.PI) / 180;
const dir = (g) => [Math.sin(rad(g)), Math.cos(rad(g))];          // des de baix
const mes = (p, g, l) => [p[0] + dir(g)[0] * l, p[1] + dir(g)[1] * l];

function articulacions(p) {
  const t = p.t || 0;
  const h = [p.x || 60, p.y ?? 88];
  const amunt = [Math.sin(rad(t)), -Math.cos(rad(t))];
  const n = [h[0] + amunt[0] * L.tronc, h[1] + amunt[1] * L.tronc];
  const c = [n[0] + amunt[0] * L.cap, n[1] + amunt[1] * L.cap];
  const s = [n[0] - amunt[0] * 3, n[1] - amunt[1] * 3];
  const l1 = p.l1 || [0, 0], l2 = p.l2 || l1;
  const a1 = p.a1 || [0, 0], a2 = p.a2 || a1;
  const k1 = mes(h, l1[0], L.cuixa), f1 = mes(k1, l1[1], L.canyella);
  const k2 = mes(h, l2[0], L.cuixa), f2 = mes(k2, l2[1], L.canyella);
  const e1 = mes(s, a1[0], L.bras), w1 = mes(e1, a1[1], L.avantbras);
  const e2 = mes(s, a2[0], L.bras), w2 = mes(e2, a2[1], L.avantbras);
  let J = { h, n, c, s, k1, f1, k2, f2, e1, w1, e2, w2 };
  let dy = 0, dx = 0;
  if (p.terra) dy = TERRA - Math.max(...Object.entries(J).filter(([k]) => k !== 'c').map(([, v]) => v[1])) - (p.terraMarge || 0);
  if (p.ancora) dy = p.ancora.y - J[p.ancora.punt][1];
  if (p.ancoraX) dx = p.ancoraX.x - J[p.ancoraX.punt][0];
  if (dy || dx) J = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, [v[0] + dx, v[1] + dy]]));
  return J;
}

const f = (n) => Math.round(n * 10) / 10;
const linia = (a, b, cls = '') => `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" class="${cls}"/>`;

// Material
const P = {
  manuella: (w) => `<g class="pes"><rect x="${f(w[0] - 7)}" y="${f(w[1] - 1.5)}" width="14" height="3" rx="1"/><rect x="${f(w[0] - 8)}" y="${f(w[1] - 5)}" width="3.5" height="10" rx="1"/><rect x="${f(w[0] + 4.5)}" y="${f(w[1] - 5)}" width="3.5" height="10" rx="1"/></g>`,
  disc: (s) => `<circle class="pes" cx="${f(s[0] + 3)}" cy="${f(s[1] + 13)}" r="9"/><circle class="forat" cx="${f(s[0] + 3)}" cy="${f(s[1] + 13)}" r="2"/>`,
  calaix: (x0, x1, alt = 24) => `<rect class="moble" x="${x0}" y="${TERRA - alt}" width="${x1 - x0}" height="${alt}" rx="2"/>`,
  banc: (x0, x1, top) => `<rect class="moble" x="${f(x0)}" y="${f(top)}" width="${f(x1 - x0)}" height="5" rx="2"/><line class="moble-l" x1="${f(x0 + 6)}" y1="${f(top + 5)}" x2="${f(x0 + 6)}" y2="${TERRA}"/><line class="moble-l" x1="${f(x1 - 6)}" y1="${f(top + 5)}" x2="${f(x1 - 6)}" y2="${TERRA}"/>`,
  barra: (y = 12) => `<line class="barra" x1="20" y1="${y}" x2="120" y2="${y}"/><line class="moble-l" x1="24" y1="${y}" x2="24" y2="${TERRA}"/><line class="moble-l" x1="116" y1="${y}" x2="116" y2="${TERRA}"/>`,
  politja: (ax, ay, w) => `<circle class="politja" cx="${ax}" cy="${ay}" r="4"/><line class="cable" x1="${ax}" y1="${ay}" x2="${f(w[0])}" y2="${f(w[1])}"/><rect class="pes" x="${f(w[0] - 4)}" y="${f(w[1] - 1.5)}" width="8" height="3" rx="1"/>`,
  tanca: (y) => `<line class="barra" x1="18" y1="${f(y)}" x2="122" y2="${f(y)}"/><line class="moble-l" x1="22" y1="${f(y)}" x2="22" y2="${TERRA}"/><line class="moble-l" x1="118" y1="${f(y)}" x2="118" y2="${TERRA}"/>`,
  fletxa: (a, b) => `<path class="moviment" d="M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}" marker-end="url(#mov)"/>`,
};

function figura(p, extra = () => '') {
  const J = articulacions(p);
  const lluny = `${linia(J.h, J.k2, 'llunya')}${linia(J.k2, J.f2, 'llunya')}${linia(J.s, J.e2, 'llunya')}${linia(J.e2, J.w2, 'llunya')}`;
  const a_prop = `${linia(J.h, J.k1)}${linia(J.k1, J.f1)}`;
  const tronc = p.armilla ? `${linia(J.h, J.n, 'armilla')}` : '';
  const cos = `${linia(J.h, J.n)}${linia(J.s, J.e1)}${linia(J.e1, J.w1)}<circle class="cap" cx="${f(J.c[0])}" cy="${f(J.c[1])}" r="6.5"/>`;
  const [davant, darrere] = extra(J);
  return `${darrere || ''}${lluny}${tronc}${a_prop}${cos}${davant || ''}`;
}

function svg(cos, etiqueta) {
  return `<svg viewBox="0 0 140 140" class="dibuix" role="img" aria-label="${etiqueta}">
    <defs><marker id="mov" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#C2410C"/></marker></defs>
    <line class="terra" x1="4" y1="${TERRA}" x2="136" y2="${TERRA}"/>${cos}</svg>`;
}

// Atalls per al material a les mans
const manuelles = (J) => [`${P.manuella(J.w1)}`, `${P.manuella(J.w2)}`];

// ---------- exercicis ----------
const EX = {
  calaix: {
    nom: 'Pujades al calaix', consells: ['Puja amb tot el peu a sobre del calaix i empeny amb el taló.', 'Tronc recte, sense saltar.', 'Baixa controlant i alterna la cama.'],
    fotos: [
      { t: 10, x: 44, y: 88, l1: [95, -15], l2: [-3, 0], a1: [5, 0], armilla: true, extra: (J) => [P.manuella(J.w1), P.calaix(56, 118) + P.manuella(J.w2)] },
      { t: 0, x: 88, y: 64, l1: [0, 0], l2: [6, -2], a1: [2, 0], armilla: true, extra: (J) => [P.manuella(J.w1), P.calaix(56, 118) + P.manuella(J.w2)] },
    ],
  },
  bulgar: {
    nom: 'Esquat búlgar', consells: ['El peu del darrere, a sobre del banc.', 'Baixa recte fins que el genoll del darrere gairebé toca a terra.', 'El genoll de davant no passa gaire de la punta del peu.'],
    fotos: [
      { t: 5, x: 62, y: 89, l1: [12, -8], l2: [-45, -66], a1: [0, 0], extra: (J) => [P.manuella(J.w1), P.banc(6, 40, 114) + P.manuella(J.w2)] },
      { t: 10, x: 57, y: 106, l1: [78, -6], l2: [-27, -126], a1: [0, 0], extra: (J) => [P.manuella(J.w1), P.banc(6, 40, 114) + P.manuella(J.w2)] },
    ],
  },
  pesmort: {
    nom: 'Pes mort romanès', consells: ['Genolls una mica flexionats i quiets.', 'Tira el maluc enrere amb l\'esquena recta.', 'Les manuelles baixen fregant les cames; puja apretant el cul.'],
    fotos: [
      { t: 0, x: 62, l1: [0, 0], l2: [3, 0], a1: [5, 0], terra: true, extra: manuelles },
      { t: 70, x: 50, l1: [12, -6], l2: [14, -6], a1: [0, 0], terra: true, extra: manuelles },
    ],
  },
  granger: {
    nom: 'Passeig del granger', consells: ['Manuelles pesades als costats, braços estirats.', 'Espatlles enrere i avall, tronc recte.', 'Passes curtes i ràpides.'],
    fotos: [
      { t: 0, x: 50, l1: [22, -2], l2: [-20, -12], a1: [0, 0], a2: [0, 0], terra: true, extra: manuelles },
      { t: 0, x: 75, l1: [-20, -12], l2: [22, -2], a1: [0, 0], terra: true, extra: manuelles },
    ],
  },
  planxa: {
    nom: 'Planxa', consells: ['Colzes sota les espatlles.', 'Cos en línia recta del cap als talons.', 'Panxa i cul apretats, sense aixecar el maluc.'],
    fotos: [{ t: 92, x: 50, l1: [-71, -71], a1: [0, 95], terra: true }],
  },
  planxalat: {
    nom: 'Planxa lateral', consells: ['Colze sota l\'espatlla.', 'Maluc amunt, cos recte.', 'Aguanta i canvia de costat.'],
    fotos: [{ t: 68, x: 60, l1: [-68, -68], a1: [-10, 80], a2: [172, 180], terra: true }],
  },
  dominades: {
    nom: 'Dominades', consells: ['Agafa la barra una mica més ample que les espatlles.', 'Puja fins que la barbeta passa la barra.', 'Baixa a poc a poc fins a estirar els braços (si encara no en fas, només la baixada: 5″).'],
    fotos: [
      { t: 0, x: 62, a1: [178, 180], l1: [-5, -55], ancora: { punt: 'w1', y: 12 }, extra: () => [P.barra(12)] },
      { t: 0, x: 60, a1: [105, -122], l1: [-5, -55], ancora: { punt: 'w1', y: 12 }, extra: () => [P.barra(12)] },
    ],
  },
  jalo: {
    nom: 'Jaló al pit a la politja', consells: ['Agenollat o assegut sota la politja.', 'Estira la barra fins al pit, colzes avall i enrere.', 'Torna amunt a poc a poc.'],
    fotos: [
      { t: -5, x: 60, l1: [0, -90], a1: [172, 178], terra: true, extra: (J) => [P.politja(J.w1[0] + 4, 8, J.w1)] },
      { t: -12, x: 60, l1: [0, -90], a1: [-25, 155], terra: true, extra: (J) => [P.politja(66, 8, J.w1)] },
    ],
  },
  jalobracos: {
    nom: 'Jaló amb els braços estirats', consells: ['Dret, una mica inclinat, davant de la politja alta.', 'Braços estirats: porta la barra de l\'alçada del cap fins a les cuixes.', 'És el gest de la braçada de crol.'],
    fotos: [
      { t: 15, x: 48, l1: [5, 0], l2: [-5, 0], a1: [150, 150], terra: true, extra: (J) => [P.politja(122, 10, J.w1)] },
      { t: 15, x: 48, l1: [5, 0], l2: [-5, 0], a1: [-5, -5], terra: true, extra: (J) => [P.politja(122, 10, J.w1)] },
    ],
  },
  triceps: {
    nom: 'Extensió de tríceps a la politja', consells: ['Colzes enganxats al cos i quiets.', 'Estira els braços cap avall fins al final.', 'Torna a poc a poc fins a l\'alçada del pit.'],
    fotos: [
      { t: 8, x: 52, l1: [5, 0], l2: [-5, 0], a1: [0, 150], terra: true, extra: (J) => [P.politja(98, 10, J.w1)] },
      { t: 8, x: 52, l1: [5, 0], l2: [-5, 0], a1: [0, 8], terra: true, extra: (J) => [P.politja(98, 10, J.w1)] },
    ],
  },
  tricepscap: {
    nom: 'Extensió de tríceps per sobre del cap', consells: ['Agafa una manuella amb les dues mans.', 'Colzes apuntant amunt, al costat del cap.', 'Estira els braços amunt i baixa la manuella darrere el cap.'],
    fotos: [
      { t: 0, x: 62, l1: [0, 0], l2: [4, 0], a1: [175, -15], terra: true, extra: (J) => [P.manuella(J.w1)] },
      { t: 0, x: 62, l1: [0, 0], l2: [4, 0], a1: [178, 180], terra: true, extra: (J) => [P.manuella(J.w1)] },
    ],
  },
  rem: {
    nom: 'Rem amb manuella', consells: ['Un genoll i una mà al banc, esquena recta.', 'Puja la manuella cap al maluc, colze enrere.', 'Baixa a poc a poc fins a estirar el braç.'],
    fotos: [
      { t: 85, x: 60, y: 93, l1: [-20, 15], l2: [0, -90], a1: [0, 0], a2: [8, 0], extra: (J) => [P.manuella(J.w1), P.banc(24, 104, J.k2[1])] },
      { t: 85, x: 60, y: 93, l1: [-20, 15], l2: [0, -90], a1: [-120, 0], a2: [8, 0], extra: (J) => [P.manuella(J.w1), P.banc(24, 104, J.k2[1])] },
    ],
  },
  reminclinat: {
    nom: 'Rem inclinat amb dues manuelles', consells: ['Inclina el tronc endavant amb l\'esquena recta i els genolls una mica flexionats.', 'Porta les manuelles cap al maluc, colzes enrere.', 'Apreta les escàpules a dalt i baixa a poc a poc.'],
    fotos: [
      { t: 65, x: 50, l1: [12, -6], l2: [14, -6], a1: [0, 0], terra: true, extra: manuelles },
      { t: 65, x: 50, l1: [12, -6], l2: [14, -6], a1: [-115, 0], terra: true, extra: manuelles },
    ],
  },
  press: {
    nom: 'Press banca amb manuelles', consells: ['Estirat al banc, peus a terra.', 'Baixa les manuelles fins a l\'alçada del pit, colzes a 45°.', 'Empeny amunt fins a estirar els braços.'],
    fotos: [
      { t: -90, x: 88, l1: [62, 0], a1: [180, 180], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
      { t: -90, x: 88, l1: [62, 0], a1: [-25, 178], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
    ],
  },
  pullover: {
    nom: 'Pullover amb manuella', consells: ['Estirat al banc, una manuella amb les dues mans.', 'Braços gairebé estirats: porta la manuella enrere per sobre del cap.', 'Torna fins a sobre del pit. És el gest de la braçada.'],
    fotos: [
      { t: -90, x: 88, l1: [62, 0], a1: [-75, -85], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
      { t: -90, x: 88, l1: [62, 0], a1: [180, 180], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
    ],
  },
  ocells: {
    nom: 'Ocells inclinat amb manuelles', consells: ['Tronc inclinat endavant, esquena recta.', 'Obre els braços cap als costats amb els colzes una mica flexionats.', 'Pes lleuger: protegeix l\'espatlla per a la natació.'],
    fotos: [
      { t: 70, x: 50, l1: [12, -6], l2: [14, -6], a1: [0, 0], terra: true, extra: manuelles },
      { t: 70, x: 50, l1: [12, -6], l2: [14, -6], a1: [-70, -75], terra: true, extra: manuelles },
    ],
  },
  flexions: {
    nom: 'Flexions', consells: ['Mans una mica més obertes que les espatlles.', 'Cos recte com una planxa.', 'Baixa fins que el pit gairebé toca a terra i empeny.'],
    fotos: [
      { t: 66, x: 55, l1: [-66, -66], a1: [-4, -4], terra: true },
      { t: 84, x: 55, l1: [-80, -80], a1: [-150, 5], terra: true },
    ],
  },
  discos: {
    nom: 'Transport de discos', consells: ['Un disc a sota de cada braç, sense agafar-lo pel forat.', 'Armilla posada.', 'Camina ràpid i segur (a la prova hi ha una barra d\'equilibri).'],
    fotos: [
      { t: 0, x: 50, l1: [22, -2], l2: [-20, -12], a1: [-15, 70], armilla: true, terra: true, extra: (J) => [P.disc(J.s)] },
      { t: 0, x: 75, l1: [-20, -12], l2: [22, -2], a1: [-15, 70], armilla: true, terra: true, extra: (J) => [P.disc(J.s)] },
    ],
  },
  gateig: {
    nom: 'Gateig sota tanques', consells: ['A quatre grapes o reptant.', 'Cap part del cos per sobre de 91 cm.', 'Moviment continu: mà i genoll contraris alhora.'],
    fotos: [{ t: 92, x: 50, l1: [0, -90], l2: [10, -80], a1: [0, 0], a2: [-12, 0], terra: true, extra: (J) => [P.tanca(J.c[1] - 14)] }],
  },
};

// Rotació externa: vista de davant, dibuixada a part
function rotacio(fora) {
  const ma = fora ? [104, 92] : [62, 92];
  return svg(`<circle class="cap" cx="70" cy="30" r="6.5"/><line x1="70" y1="37" x2="70" y2="82"/>
    <line x1="58" y1="44" x2="82" y2="44"/><line x1="58" y1="44" x2="54" y2="74" class="llunya"/><line x1="54" y1="74" x2="56" y2="88" class="llunya"/>
    <line x1="82" y1="44" x2="84" y2="74"/><line x1="84" y1="74" x2="${ma[0]}" y2="${ma[1] - 18}"/>
    <line x1="70" y1="82" x2="62" y2="108"/><line x1="62" y1="108" x2="62" y2="134"/><line x1="70" y1="82" x2="78" y2="108"/><line x1="78" y1="108" x2="78" y2="134"/>
    <circle class="politja" cx="20" cy="74" r="4"/><line class="cable" x1="20" y1="74" x2="${ma[0]}" y2="${ma[1] - 18}"/>`, fora ? 'Rotació externa: final' : 'Rotació externa: inici');
}

const RECONEIX = [
  [/pujades al calaix/i, 'calaix'], [/búlgar/i, 'bulgar'], [/pes mort/i, 'pesmort'], [/granger|manuelles a la mà/i, 'granger'],
  [/planxa lateral/i, 'planxalat'], [/planxa(?! lateral)/i, 'planxa'], [/dominades/i, 'dominades'], [/jaló al pit/i, 'jalo'],
  [/jalons? (amb )?(els )?braços estirats/i, 'jalobracos'], [/tríceps a la politja/i, 'triceps'], [/tríceps per sobre/i, 'tricepscap'],
  [/rem inclinat/i, 'reminclinat'], [/rems? amb manuella/i, 'rem'], [/press banca/i, 'press'], [/pullover/i, 'pullover'],
  [/ocells/i, 'ocells'], [/rotació externa/i, 'rotacio'], [/flexions/i, 'flexions'], [/discos/i, 'discos'], [/gateig/i, 'gateig'],
];

// Exercicis que surten en un pas (pot ser més d'un)
export function exercicisDelPas(text) {
  const vists = new Set();
  return RECONEIX.filter(([re, id]) => re.test(text) && !vists.has(id) && vists.add(id)).map(([, id]) => id);
}

export function dibuixos(id) {
  if (id === 'rotacio') {
    return { nom: 'Rotació externa d\'espatlla', consells: ['Colze enganxat al cos, a 90°.', 'Gira l\'avantbraç cap a fora sense separar el colze.', 'Pes molt lleuger i lent.'],
      svgs: [rotacio(false), rotacio(true)] };
  }
  const e = EX[id];
  if (!e) return null;
  return {
    nom: e.nom, consells: e.consells,
    svgs: e.fotos.map((p, i) => svg(figura(p, p.extra ? (J) => p.extra(J) : () => []), `${e.nom}: ${e.fotos.length > 1 ? (i === 0 ? 'inici' : 'final') : 'posició'}`)),
  };
}

export const TOTS = [...Object.keys(EX), 'rotacio'];
