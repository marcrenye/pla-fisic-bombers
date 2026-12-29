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
const L = { tronc: 32, cap: 9, cuixa: 23, canyella: 23, bras: 18, avantbras: 17 };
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
const pt = (p) => `${f(p[0])} ${f(p[1])}`;

// Colors de la figura: el costat llunyà, més clar
const C = {
  pell: '#E3A97E', pellL: '#F1D0B4', samarreta: '#2F6DB5', samarretaL: '#A9C3E6',
  pantalo: '#2D3142', pantaloL: '#9EA1B3', sabata: '#16161B', sabataL: '#B4B4BE',
  cabell: '#3B2A20', armilla: '#F07F1E', reflex: '#FFF3B0',
  ferro: '#33333B', ferroClar: '#6B6B76', fusta: '#C98F55', fustaClara: '#E2B37C', fustaFosca: '#8E5F33',
  coixi: '#2E2E38', metall: '#8C8C96', cable: '#1D5FA8', accent: '#D9480F',
};
const tros = (a, b, color, w) => `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const n = Math.hypot(dx, dy) || 1; return [dx / n, dy / n]; };

// Material
const P = {
  manuella: (w, vert = false) => {
    // Vista de costat: dos discos i el mànec
    const [x, y] = w;
    if (vert) return `<g><rect x="${f(x - 2)}" y="${f(y - 9)}" width="4" height="18" rx="1.5" fill="${C.ferroClar}"/>
      <rect x="${f(x - 6)}" y="${f(y - 12)}" width="12" height="5" rx="1.5" fill="${C.ferro}"/><rect x="${f(x - 6)}" y="${f(y + 7)}" width="12" height="5" rx="1.5" fill="${C.ferro}"/></g>`;
    return `<g><rect x="${f(x - 9)}" y="${f(y - 1.6)}" width="18" height="3.2" rx="1.5" fill="${C.ferroClar}"/>
      <rect x="${f(x - 11)}" y="${f(y - 6.5)}" width="5" height="13" rx="1.6" fill="${C.ferro}"/><rect x="${f(x + 6)}" y="${f(y - 6.5)}" width="5" height="13" rx="1.6" fill="${C.ferro}"/></g>`;
  },
  disc: (c) => `<g><circle cx="${f(c[0])}" cy="${f(c[1])}" r="11" fill="${C.ferro}"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="7.5" fill="none" stroke="${C.ferroClar}" stroke-width="1.5"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="2.2" fill="#FAF9F6"/></g>`,
  calaix: (x0, x1, alt = 24) => {
    const top = TERRA - alt, d = 6;
    return `<g><path d="M${x0} ${top} L${x0 + d} ${top - d} L${x1 + d} ${top - d} L${x1} ${top} Z" fill="${C.fustaClara}"/>
      <path d="M${x1} ${top} L${x1 + d} ${top - d} L${x1 + d} ${TERRA - d} L${x1} ${TERRA} Z" fill="${C.fustaFosca}"/>
      <rect x="${x0}" y="${top}" width="${x1 - x0}" height="${alt}" fill="${C.fusta}"/>
      <rect x="${(x0 + x1) / 2 - 7}" y="${top + alt / 2 - 3}" width="14" height="6" rx="3" fill="${C.fustaFosca}"/></g>`;
  },
  banc: (x0, x1, top) => `<g><rect x="${f(x0 + 6)}" y="${f(top + 4)}" width="3.5" height="${f(TERRA - top - 4)}" fill="${C.metall}"/><rect x="${f(x1 - 9.5)}" y="${f(top + 4)}" width="3.5" height="${f(TERRA - top - 4)}" fill="${C.metall}"/>
    <rect x="${f(x0 + 2)}" y="${TERRA - 3}" width="12" height="3" rx="1" fill="${C.metall}"/><rect x="${f(x1 - 14)}" y="${TERRA - 3}" width="12" height="3" rx="1" fill="${C.metall}"/>
    <rect x="${f(x0)}" y="${f(top)}" width="${f(x1 - x0)}" height="6" rx="3" fill="${C.coixi}"/></g>`,
  barra: (y = 12) => `<g><rect x="22" y="${y}" width="4" height="${TERRA - y}" fill="${C.metall}"/><rect x="114" y="${y}" width="4" height="${TERRA - y}" fill="${C.metall}"/>
    <line x1="18" y1="${y}" x2="122" y2="${y}" stroke="${C.ferro}" stroke-width="3.5" stroke-linecap="round"/></g>`,
  politja: (ax, ay, w) => `<g><rect x="${ax + 6}" y="${ay - 6}" width="6" height="${TERRA - ay + 6}" fill="${C.metall}"/>
    <circle cx="${ax}" cy="${ay}" r="5" fill="#fff" stroke="${C.cable}" stroke-width="2"/>
    <line x1="${ax}" y1="${ay}" x2="${f(w[0])}" y2="${f(w[1])}" stroke="${C.cable}" stroke-width="1.6"/>
    <rect x="${f(w[0] - 6)}" y="${f(w[1] - 1.8)}" width="12" height="3.6" rx="1.5" fill="${C.ferro}"/></g>`,
  tanca: (y) => `<g><rect x="20" y="${f(y)}" width="3.5" height="${f(TERRA - y)}" fill="${C.metall}"/><rect x="116" y="${f(y)}" width="3.5" height="${f(TERRA - y)}" fill="${C.metall}"/>
    <rect x="16" y="${f(y - 2)}" width="108" height="5" rx="2" fill="#F2C230"/><rect x="34" y="${f(y - 2)}" width="10" height="5" fill="${C.ferro}"/><rect x="62" y="${f(y - 2)}" width="10" height="5" fill="${C.ferro}"/><rect x="90" y="${f(y - 2)}" width="10" height="5" fill="${C.ferro}"/></g>`,
  paret: (x) => `<g><rect x="${x}" y="8" width="${140 - x}" height="${TERRA - 8}" fill="#DCD5C8"/><line x1="${x}" y1="8" x2="${x}" y2="${TERRA}" stroke="#B9B0A0" stroke-width="2"/></g>`,
  pal: (w) => `<g><circle cx="${f(w[0])}" cy="${f(w[1])}" r="3.6" fill="#B07A3C" stroke="#6E4A20" stroke-width="1.2"/></g>`,
  estora: (x0, x1) => `<rect x="${x0}" y="${TERRA - 3}" width="${x1 - x0}" height="3" rx="1.5" fill="#5B8A72"/>`,
  fletxaCorba: (a, b, costat = 1) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const c = [m[0] - ((b[1] - a[1]) / d) * d * 0.4 * costat, m[1] + ((b[0] - a[0]) / d) * d * 0.4 * costat];
    return `<path d="M${pt(a)} Q${pt(c)} ${pt(b)}" stroke="${C.accent}" stroke-width="2.4" fill="none" stroke-linecap="round" marker-end="url(#mov)"/>`;
  },
  cercle: (h) => `<ellipse cx="${f(h[0])}" cy="${f(h[1] + 2)}" rx="15" ry="6" fill="none" stroke="${C.accent}" stroke-width="2" stroke-dasharray="4 3"/>
    <path d="M${f(h[0] + 13)} ${f(h[1] + 5.5)} l5 -1.5 l-1 5" fill="none" stroke="${C.accent}" stroke-width="2" stroke-linecap="round"/>`,
  fletxa: (a, b) => `<path d="M${pt(a)} L${pt(b)}" stroke="${C.accent}" stroke-width="2.4" fill="none" stroke-linecap="round" marker-end="url(#mov)"/>`,
};

function figura(p, extra = () => [], fantasma = false) {
  const J = articulacions(p);
  const t = p.t || 0;
  const amunt = [Math.sin(rad(t)), -Math.cos(rad(t))];
  const davant = [Math.cos(rad(t)), Math.sin(rad(t))];
  const peu = (k, fp, color) => { const d = unit(k, fp); const aTerra = Math.abs(fp[1] - TERRA) < 6 && Math.abs(d[1]) > 0.5;
    const v = aTerra ? [1, 0] : [d[1], -d[0]]; return tros(fp, [fp[0] + v[0] * 7, fp[1] + v[1] * 7], color, 5.5); };
  const cama = (k, fp, prop) => `${tros(J.h, k, prop ? C.pantalo : C.pantaloL, 9)}${tros(k, fp, prop ? C.pell : C.pellL, 6.8)}${peu(k, fp, prop ? C.sabata : C.sabataL)}`;
  const bras = (e, w, prop) => `${tros(J.s, e, prop ? C.samarreta : C.samarretaL, 7)}${tros(e, w, prop ? C.pell : C.pellL, 5.6)}<circle cx="${f(w[0])}" cy="${f(w[1])}" r="3.1" fill="${prop ? C.pell : C.pellL}"/>`;
  // Cap: cabell a la part del darrere i un ull a la part de davant
  const c = J.c;
  const darrere = [c[0] - davant[0] * 7.5, c[1] - davant[1] * 7.5];
  const cap = `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="7.5" fill="${C.pell}"/>
    <path d="M${pt([c[0] + amunt[0] * 7.5, c[1] + amunt[1] * 7.5])} A7.5 7.5 0 0 0 ${pt([c[0] - amunt[0] * 7.5, c[1] - amunt[1] * 7.5])} L${pt(darrere)} Z" fill="${C.cabell}"/>
    <path d="M${pt([c[0] + amunt[0] * 7.5, c[1] + amunt[1] * 7.5])} A7.5 7.5 0 0 0 ${pt([c[0] - amunt[0] * 7.5, c[1] - amunt[1] * 7.5])}" fill="${C.cabell}"/>
    <circle cx="${f(c[0] + davant[0] * 4.2 + amunt[0] * 1.2)}" cy="${f(c[1] + davant[1] * 4.2 + amunt[1] * 1.2)}" r="1.2" fill="#1B1B1F"/>`;
  const tronc = `${tros(J.h, J.n, C.samarreta, 14)}<circle cx="${f(J.h[0])}" cy="${f(J.h[1])}" r="6.5" fill="${C.pantalo}"/>`
    + (p.armilla ? `${tros([J.h[0] + amunt[0] * 6, J.h[1] + amunt[1] * 6], [J.n[0] - amunt[0] * 2, J.n[1] - amunt[1] * 2], C.armilla, 16)}
      ${tros([J.h[0] + amunt[0] * 14 - davant[0] * 7, J.h[1] + amunt[1] * 14 - davant[1] * 7], [J.h[0] + amunt[0] * 14 + davant[0] * 7, J.h[1] + amunt[1] * 14 + davant[1] * 7], C.reflex, 2.6)}` : '');
  const coll = tros(J.n, [J.n[0] + amunt[0] * 4, J.n[1] + amunt[1] * 4], C.pell, 5);
  const [dav, darr, mig] = extra(J);
  const cos = `${darr || ''}${bras(J.e2, J.w2, false)}${cama(J.k2, J.f2, false)}${coll}${tronc}${cap}${mig || ''}${cama(J.k1, J.f1, true)}${bras(J.e1, J.w1, true)}${dav || ''}`;
  return fantasma ? `<g opacity="0.16">${cos}</g>` : cos;
}

function svg(cos, etiqueta) {
  return `<svg viewBox="0 0 140 140" class="dibuix" role="img" aria-label="${etiqueta}">
    <defs><marker id="mov" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${C.accent}"/></marker></defs>
    <rect x="0" y="${TERRA}" width="140" height="${140 - TERRA}" fill="#E9E4DA"/><line x1="0" y1="${TERRA}" x2="140" y2="${TERRA}" stroke="#CFC8BB" stroke-width="1.5"/>${cos}</svg>`;
}

// Atalls per al material a les mans
const manuelles = (J) => [`${P.manuella(J.w1)}`, `${P.manuella(J.w2)}`];

// ---------- exercicis ----------
const EX = {
  calaix: {
    mou: 'h',
    nom: 'Pujades al calaix', consells: ['Puja amb tot el peu a sobre del calaix i empeny amb el taló.', 'Tronc recte, sense saltar.', 'Baixa controlant i alterna la cama.'],
    fotos: [
      { t: 10, x: 44, y: 88, l1: [95, -15], l2: [-3, 0], a1: [5, 0], armilla: true, extra: (J) => [P.manuella(J.w1), P.calaix(56, 118) + P.manuella(J.w2)] },
      { t: 0, x: 88, y: 64, l1: [0, 0], l2: [6, -2], a1: [2, 0], armilla: true, extra: (J) => [P.manuella(J.w1), P.calaix(56, 118) + P.manuella(J.w2)] },
    ],
  },
  bulgar: {
    mou: 'h',
    nom: 'Esquat búlgar', consells: ['El peu del darrere, a sobre del banc.', 'Baixa recte fins que el genoll del darrere gairebé toca a terra.', 'El genoll de davant no passa gaire de la punta del peu.'],
    fotos: [
      { t: 5, x: 62, y: 89, l1: [12, -8], l2: [-45, -66], a1: [0, 0], extra: (J) => [P.manuella(J.w1), P.banc(6, 40, 114) + P.manuella(J.w2)] },
      { t: 10, x: 57, y: 106, l1: [78, -6], l2: [-27, -126], a1: [0, 0], extra: (J) => [P.manuella(J.w1), P.banc(6, 40, 114) + P.manuella(J.w2)] },
    ],
  },
  pesmort: {
    mou: 'n',
    nom: 'Pes mort romanès', consells: ['Genolls una mica flexionats i quiets.', 'Tira el maluc enrere amb l\'esquena recta.', 'Les manuelles baixen fregant les cames; puja apretant el cul.'],
    fotos: [
      { t: 0, x: 62, l1: [0, 0], l2: [3, 0], a1: [5, 0], terra: true, extra: manuelles },
      { t: 70, x: 50, l1: [12, -6], l2: [14, -6], a1: [0, 0], terra: true, extra: manuelles },
    ],
  },
  granger: {
    mou: 'h',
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
    mou: 'n',
    nom: 'Dominades', consells: ['Agafa la barra una mica més ample que les espatlles.', 'Puja fins que la barbeta passa la barra.', 'Baixa a poc a poc fins a estirar els braços (si encara no en fas, només la baixada: 5″).'],
    fotos: [
      { t: 0, x: 62, a1: [178, 180], l1: [-5, -55], ancora: { punt: 'w1', y: 12 }, extra: () => [P.barra(12)] },
      { t: 0, x: 60, a1: [105, -122], l1: [-5, -55], ancora: { punt: 'w1', y: 12 }, extra: () => [P.barra(12)] },
    ],
  },
  jalo: {
    mou: 'w1',
    nom: 'Jaló al pit a la politja', consells: ['Agenollat o assegut sota la politja.', 'Estira la barra fins al pit, colzes avall i enrere.', 'Torna amunt a poc a poc.'],
    fotos: [
      { t: -5, x: 60, l1: [0, -90], a1: [172, 178], terra: true, extra: (J) => [P.politja(J.w1[0] + 4, 8, J.w1)] },
      { t: -12, x: 60, l1: [0, -90], a1: [-25, 155], terra: true, extra: (J) => [P.politja(66, 8, J.w1)] },
    ],
  },
  jalobracos: {
    mou: 'w1',
    nom: 'Jaló amb els braços estirats', consells: ['Dret, una mica inclinat, davant de la politja alta.', 'Braços estirats: porta la barra de l\'alçada del cap fins a les cuixes.', 'És el gest de la braçada de crol.'],
    fotos: [
      { t: 15, x: 48, l1: [5, 0], l2: [-5, 0], a1: [150, 150], terra: true, extra: (J) => [P.politja(122, 10, J.w1)] },
      { t: 15, x: 48, l1: [5, 0], l2: [-5, 0], a1: [-5, -5], terra: true, extra: (J) => [P.politja(122, 10, J.w1)] },
    ],
  },
  triceps: {
    mou: 'w1',
    nom: 'Extensió de tríceps a la politja', consells: ['Colzes enganxats al cos i quiets.', 'Estira els braços cap avall fins al final.', 'Torna a poc a poc fins a l\'alçada del pit.'],
    fotos: [
      { t: 8, x: 52, l1: [5, 0], l2: [-5, 0], a1: [0, 150], terra: true, extra: (J) => [P.politja(98, 10, J.w1)] },
      { t: 8, x: 52, l1: [5, 0], l2: [-5, 0], a1: [0, 8], terra: true, extra: (J) => [P.politja(98, 10, J.w1)] },
    ],
  },
  tricepscap: {
    mou: 'w1',
    nom: 'Extensió de tríceps per sobre del cap', consells: ['Agafa una manuella amb les dues mans.', 'Colzes apuntant amunt, al costat del cap.', 'Estira els braços amunt i baixa la manuella darrere el cap.'],
    fotos: [
      { t: 0, x: 62, l1: [0, 0], l2: [4, 0], a1: [175, -15], terra: true, extra: (J) => [P.manuella(J.w1)] },
      { t: 0, x: 62, l1: [0, 0], l2: [4, 0], a1: [178, 180], terra: true, extra: (J) => [P.manuella(J.w1)] },
    ],
  },
  rem: {
    mou: 'w1',
    nom: 'Rem amb manuella', consells: ['Un genoll i una mà al banc, esquena recta.', 'Puja la manuella cap al maluc, colze enrere.', 'Baixa a poc a poc fins a estirar el braç.'],
    fotos: [
      { t: 85, x: 60, y: 93, l1: [-20, 15], l2: [0, -90], a1: [0, 0], a2: [8, 0], extra: (J) => [P.manuella(J.w1), P.banc(24, 104, J.k2[1])] },
      { t: 85, x: 60, y: 93, l1: [-20, 15], l2: [0, -90], a1: [-120, 0], a2: [8, 0], extra: (J) => [P.manuella(J.w1), P.banc(24, 104, J.k2[1])] },
    ],
  },
  reminclinat: {
    mou: 'w1',
    nom: 'Rem inclinat amb dues manuelles', consells: ['Inclina el tronc endavant amb l\'esquena recta i els genolls una mica flexionats.', 'Porta les manuelles cap al maluc, colzes enrere.', 'Apreta les escàpules a dalt i baixa a poc a poc.'],
    fotos: [
      { t: 65, x: 50, l1: [12, -6], l2: [14, -6], a1: [0, 0], terra: true, extra: manuelles },
      { t: 65, x: 50, l1: [12, -6], l2: [14, -6], a1: [-115, 0], terra: true, extra: manuelles },
    ],
  },
  press: {
    mou: 'w1',
    nom: 'Press banca amb manuelles', consells: ['Estirat al banc, peus a terra.', 'Baixa les manuelles fins a l\'alçada del pit, colzes a 45°.', 'Empeny amunt fins a estirar els braços.'],
    fotos: [
      { t: -90, x: 88, l1: [62, 0], a1: [180, 180], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
      { t: -90, x: 88, l1: [62, 0], a1: [-62, 180], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
    ],
  },
  pullover: {
    mou: 'w1',
    nom: 'Pullover amb manuella', consells: ['Estirat al banc, una manuella amb les dues mans.', 'Braços gairebé estirats: porta la manuella enrere per sobre del cap.', 'Torna fins a sobre del pit. És el gest de la braçada.'],
    fotos: [
      { t: -90, x: 88, l1: [62, 0], a1: [-75, -85], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
      { t: -90, x: 88, l1: [62, 0], a1: [180, 180], terra: true, extra: (J) => [P.manuella(J.w1), P.banc(34, 100, J.h[1] + 4)] },
    ],
  },
  ocells: {
    mou: 'w1',
    nom: 'Ocells inclinat amb manuelles', consells: ['Tronc inclinat endavant, esquena recta.', 'Obre els braços cap als costats amb els colzes una mica flexionats.', 'Pes lleuger: protegeix l\'espatlla per a la natació.'],
    fotos: [
      { t: 70, x: 50, l1: [12, -6], l2: [14, -6], a1: [0, 0], terra: true, extra: manuelles },
      { t: 70, x: 50, l1: [12, -6], l2: [14, -6], a1: [-70, -75], terra: true, extra: manuelles },
    ],
  },
  flexions: {
    mou: 'n',
    nom: 'Flexions', consells: ['Mans una mica més obertes que les espatlles.', 'Cos recte com una planxa.', 'Baixa fins que el pit gairebé toca a terra i empeny.'],
    fotos: [
      { t: 66, x: 55, l1: [-66, -66], a1: [-4, -4], terra: true },
      { t: 84, x: 55, l1: [-80, -80], a1: [-150, 5], terra: true },
    ],
  },
  discos: {
    mou: 'h',
    nom: 'Transport de discos', consells: ['Un disc a sota de cada braç, sense agafar-lo pel forat.', 'Armilla posada.', 'Camina ràpid i segur (a la prova hi ha una barra d\'equilibri).'],
    fotos: [
      { t: 0, x: 50, l1: [22, -2], l2: [-20, -12], a1: [-15, 70], armilla: true, terra: true, extra: (J) => ['', '', P.disc([J.s[0] + 2, J.s[1] + 17])] },
      { t: 0, x: 75, l1: [-20, -12], l2: [22, -2], a1: [-15, 70], armilla: true, terra: true, extra: (J) => ['', '', P.disc([J.s[0] + 2, J.s[1] + 17])] },
    ],
  },
  esprint: {
    nom: 'Esprint', consells: ['Inclina\'t una mica endavant.', 'Braços forts, colzes a 90°.', 'Passes curtes i ràpides els primers metres.'],
    fotos: [
      { t: 18, x: 55, l1: [-35, -95], l2: [45, 10], a1: [45, 110], a2: [-40, 60], terra: true },
      { t: 18, x: 75, l1: [55, 10], l2: [-30, -100], a1: [-40, 60], a2: [45, 110], terra: true },
    ],
  },
  gateig: {
    nom: 'Gateig sota tanques', consells: ['A quatre grapes o reptant.', 'Cap part del cos per sobre de 91 cm.', 'Moviment continu: mà i genoll contraris alhora.'],
    fotos: [{ t: 92, x: 50, l1: [0, -90], l2: [10, -80], a1: [0, 0], a2: [-12, 0], terra: true, extra: (J) => [P.tanca(J.c[1] - 14)] }],
  },
  // ---------- mobilitat i core ----------
  cerclesmaluc: {
    nom: 'Cercles de maluc', consells: ['Dret, peus a l\'amplada de les espatlles i mans a la cintura.', 'Dibuixa cercles grans amb el maluc, sense moure gaire les espatlles.', 'Fes la meitat del temps cap a un costat i l\'altra meitat cap a l\'altre.'],
    fotos: [
      { t: -10, x: 70, l1: [-10, 0], l2: [-6, 0], a1: [-35, 95], a2: [-35, 95], terra: true },
      { t: 12, x: 56, l1: [10, 0], l2: [14, 0], a1: [-20, 85], a2: [-20, 85], terra: true, extra: (J) => [P.cercle(J.h)] },
    ],
  },
  balanceig: {
    mou: 'f1', arc: -1,
    nom: 'Balanceig de cama', consells: ['De costat a una paret, aguanta\'t amb una mà.', 'Balanceja la cama endavant i enrere, relaxada i amb la cama gairebé estirada.', 'Comença suau i fes el moviment més gran a poc a poc. Després, l\'altra cama.'],
    fotos: [
      { t: 0, x: 76, l1: [55, 45], l2: [0, 0], a1: [-5, 5], a2: [72, 100], terra: true, extra: () => ['', P.paret(112)] },
      { t: 6, x: 76, l1: [-38, -42], l2: [0, 0], a1: [-5, 5], a2: [72, 100], terra: true, extra: () => ['', P.paret(112)] },
    ],
  },
  flexormaluc: {
    mou: 'h',
    nom: 'Estirament del flexor del maluc', consells: ['Un genoll a terra (posa-hi una tovallola) i l\'altre peu davant, com un cavaller.', 'Tronc recte i cul apretat: porta el maluc endavant fins que notis estirar la part de davant de la cuixa del darrere.', 'No arquegis l\'esquena. Aguanta i canvia de cama.'],
    fotos: [
      { t: 0, x: 58, l1: [-12, -92], l2: [85, 0], a1: [30, 55], a2: [30, 55], terra: true, extra: () => ['', P.estora(20, 70)] },
      { t: -4, x: 66, l1: [-38, -92], l2: [70, -12], a1: [30, 55], a2: [30, 55], terra: true, extra: () => ['', P.estora(20, 70)] },
    ],
  },
  esquatprofund: {
    mou: 'h',
    nom: 'Esquat profund aguantat', consells: ['Peus una mica més oberts que les espatlles, puntes cap a fora.', 'Baixa tan avall com puguis amb els talons a terra i el pit amunt.', 'Pots empènyer els genolls cap a fora amb els colzes. Respira i relaxa\'t a baix.'],
    fotos: [
      { t: 0, x: 62, l1: [0, 0], l2: [3, 0], a1: [90, 90], a2: [90, 90], terra: true },
      { t: 32, x: 52, l1: [112, -28], l2: [114, -26], a1: [60, 110], a2: [60, 110], terra: true },
    ],
  },
  turmell: {
    mou: 'k1',
    nom: 'Turmell: genoll a la paret', consells: ['De cara a la paret, un peu a un pam de la paret i l\'altre enrere.', 'Porta el genoll de davant cap a la paret sense aixecar el taló.', 'Si toques fàcilment, allunya una mica el peu. Fes-ho amb les dues cames.'],
    fotos: [
      { t: 0, x: 78, l1: [22, -6], l2: [-28, -12], a1: [70, 100], a2: [70, 100], terra: true, extra: () => ['', P.paret(112)] },
      { t: 6, x: 84, l1: [58, -32], l2: [-30, -20], a1: [62, 100], a2: [62, 100], terra: true, extra: () => ['', P.paret(112)] },
    ],
  },
  pont: {
    mou: 'h',
    nom: 'Pont de glutis', consells: ['Estirat d\'esquena, genolls doblegats i peus a terra.', 'Puja el maluc apretant el cul fins que el cos faci una línia de les espatlles als genolls.', 'Aguanta a dalt 2-3″ i baixa a poc a poc.'],
    fotos: [
      { t: -90, x: 72, y: 128, l1: [138, 12], l2: [138, 12], a1: [90, 90], a2: [90, 90], terra: true, extra: () => ['', P.estora(16, 124)] },
      { t: -68, x: 74, y: 112, l1: [112, 2], l2: [112, 2], a1: [80, 90], a2: [80, 90], terra: true, extra: () => ['', P.estora(16, 124)] },
    ],
  },
  pal: {
    mou: 'w1', arc: 1,
    nom: 'Pas del pal per sobre del cap', consells: ['Agafa un pal o una tovallola amb les mans ben separades.', 'Amb els braços estirats, passa el pal per sobre del cap fins al darrere i torna.', 'Si costa, obre més les mans. Sense dolor i sense arquejar l\'esquena.'],
    fotos: [
      { t: 0, x: 62, l1: [0, 0], l2: [3, 0], a1: [22, 22], a2: [22, 22], terra: true, extra: (J) => [P.pal(J.w1)] },
      { t: 0, x: 62, l1: [0, 0], l2: [3, 0], a1: [196, 196], a2: [196, 196], terra: true, extra: (J) => [P.pal(J.w1)] },
    ],
  },
  birddog: {
    mou: 'w1',
    nom: 'Bird-dog', consells: ['A quatre grapes: mans sota les espatlles i genolls sota el maluc.', 'Estira alhora un braç endavant i la cama contrària enrere, sense girar el maluc.', 'Aguanta 2″, torna i canvia de costat. Esquena plana com una taula.'],
    fotos: [
      { t: 90, x: 50, l1: [0, -90], l2: [0, -90], a1: [0, 0], a2: [0, 0], terra: true, extra: () => ['', P.estora(16, 124)] },
      { t: 90, x: 50, l1: [0, -90], l2: [-90, -90], a1: [92, 92], a2: [0, 0], terra: true, extra: () => ['', P.estora(16, 124)] },
    ],
  },
};

// Rotació externa: vista de davant, dibuixada a part
function rotacio(fora) {
  const ma = fora ? [106, 76] : [70, 80];
  const cos = `<rect x="14" y="56" width="6" height="${TERRA - 56}" fill="${C.metall}"/>
    <circle cx="20" cy="74" r="5" fill="#fff" stroke="${C.cable}" stroke-width="2"/><line x1="20" y1="74" x2="${ma[0]}" y2="${ma[1]}" stroke="${C.cable}" stroke-width="1.6"/>
    ${tros([62, 90], [61, 112], C.pantalo, 9)}${tros([61, 112], [61, 130], C.pell, 6.8)}${tros([61, 130], [55, 131], C.sabata, 5.5)}
    ${tros([78, 90], [79, 112], C.pantalo, 9)}${tros([79, 112], [79, 130], C.pell, 6.8)}${tros([79, 130], [85, 131], C.sabata, 5.5)}
    ${tros([70, 46], [70, 86], C.samarreta, 22)}<rect x="59" y="84" width="22" height="9" rx="4" fill="${C.pantalo}"/>
    ${tros([56, 46], [53, 66], C.samarreta, 7)}${tros([53, 66], [54, 86], C.pell, 5.6)}
    ${tros([84, 46], [88, 66], C.samarreta, 7)}${tros([88, 66], ma, C.pell, 5.6)}<circle cx="${ma[0]}" cy="${ma[1]}" r="3.1" fill="${C.pell}"/>
    <rect x="${ma[0] - 2}" y="${ma[1] - 6}" width="4" height="12" rx="1.5" fill="${C.ferro}"/>
    ${tros([70, 36], [70, 42], C.pell, 5)}<circle cx="70" cy="28" r="8" fill="${C.pell}"/><path d="M62 27 A8 8 0 0 1 78 27 Z" fill="${C.cabell}"/>
    <circle cx="67" cy="30" r="1.1" fill="#1B1B1F"/><circle cx="73" cy="30" r="1.1" fill="#1B1B1F"/>
    ${fora ? P.fletxa([74, 96], [100, 92]) : ''}`;
  return svg(cos, fora ? 'Rotació externa: final' : 'Rotació externa: inici');
}

const RECONEIX = [
  [/pujades al calaix/i, 'calaix'], [/búlgar/i, 'bulgar'], [/pes mort/i, 'pesmort'], [/granger|manuelles a la mà/i, 'granger'],
  [/planxa lateral/i, 'planxalat'], [/planxa(?! lateral)/i, 'planxa'], [/dominades/i, 'dominades'], [/jaló al pit/i, 'jalo'],
  [/jalons? (amb )?(els )?braços estirats/i, 'jalobracos'], [/tríceps a la politja/i, 'triceps'], [/tríceps per sobre/i, 'tricepscap'],
  [/rem inclinat/i, 'reminclinat'], [/rems? amb manuella/i, 'rem'], [/press banca/i, 'press'], [/pullover/i, 'pullover'],
  [/ocells/i, 'ocells'], [/rotació externa/i, 'rotacio'], [/flexions/i, 'flexions'], [/discos/i, 'discos'], [/gateig/i, 'gateig'], [/esprint/i, 'esprint'],
  [/cercles de maluc/i, 'cerclesmaluc'], [/balanceig/i, 'balanceig'], [/flexor del maluc/i, 'flexormaluc'], [/esquat profund/i, 'esquatprofund'],
  [/genoll a la paret/i, 'turmell'], [/pont de glutis/i, 'pont'], [/pas del pal/i, 'pal'], [/bird-dog/i, 'birddog'],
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
  const ext = (p) => (p.extra ? (J) => p.extra(J) : () => []);
  const svgs = e.fotos.map((p, i) => {
    let cos = figura(p, ext(p));
    if (i > 0) {
      // Posició final: la inicial en fantasma al darrere i una fletxa amb el moviment
      const p0 = e.fotos[0];
      let fletxa = '';
      if (e.mou) {
        const a = articulacions(p0)[e.mou], b = articulacions(p)[e.mou];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d > 8) { const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; const a2 = [a[0] + u[0] * 3, a[1] + u[1] * 3], b2 = [b[0] - u[0] * 6, b[1] - u[1] * 6]; fletxa = e.arc ? P.fletxaCorba(a2, b2, e.arc) : P.fletxa(a2, b2); }
      }
      cos = figura(p0, ext(p0), true) + cos + fletxa;
    }
    return svg(cos, `${e.nom}: ${e.fotos.length > 1 ? (i === 0 ? 'inici' : 'final') : 'posició'}`);
  });
  return { nom: e.nom, consells: e.consells, svgs };
}

export const TOTS = [...Object.keys(EX), 'rotacio'];
