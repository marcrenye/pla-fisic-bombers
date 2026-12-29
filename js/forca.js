// Comptador guiat de les sessions de força: sèries, descansos entre sèries i entre exercicis, voltes dels circuits.
// L'estat en marxa es desa a localStorage perquè, si surts de l'app, en tornar continuï on eres.

const CLAU_LOCAL = 'pfb-forca-en-marxa';
const DESC = { principal: 90, accessori: 60, exercici: 120, circuitEx: 0 };

export function creaForca({ store, esc, render, dibuixos, darrerPes, estructura }) {
  // ---------- descansos desats (es recorden per a les properes sessions) ----------
  const llegeixDesc = (clau, defecte) => { const v = store.llegeix('descansos', clau); return v && Number.isFinite(v.s) ? v.s : defecte; };
  const desaDesc = (clau, s) => store.posa('descansos', clau, { s });
  const clauSerie = (e, est) => `serie:${est?.clauDesc ? `${est.clauDesc}-` : ''}${e.id}`;
  const defSerie = (e) => e.descans ?? (e.tipus === 'accessori' ? DESC.accessori : DESC.principal);
  const descSerie = (e, est) => llegeixDesc(clauSerie(e, est), defSerie(e));
  const clauExercici = (est) => (est?.clauDesc ? `exercici:${est.clauDesc}` : 'exercici');
  const defExercici = (est) => est?.descansExercici ?? DESC.exercici;
  const descExercici = (est) => llegeixDesc(clauExercici(est), defExercici(est));
  // Noms dels dos costats d'un exercici per temps
  const COSTATS = { sentit: ['Cap a un costat', 'Cap a l\'altre costat'], cama: ['Cama dreta', 'Cama esquerra'], costat: ['Costat dret', 'Costat esquerre'], 'braç': ['Braç dret', 'Braç esquerre'] };
  const CANVI = { sentit: 'Canvia de sentit', cama: 'Canvia de cama', costat: 'Canvia de costat', 'braç': 'Canvia de braç' };
  const descCircuitEx = () => llegeixDesc('circuit-exercici', DESC.circuitEx);
  const clauVolta = (titol) => `volta:${titol.split('·')[0].trim()}`;
  const descVolta = (est, titol) => llegeixDesc(clauVolta(titol), est.descansVolta || 120);

  // Canvis de sèries o voltes abans de començar (només per a aquesta sessió)
  const ajustos = {};
  const seriesDe = (clau, ei, e) => ajustos[clau]?.series?.[ei] ?? e.series;
  const voltesDe = (clau, est) => ajustos[clau]?.voltes ?? est.voltes;

  // ---------- format ----------
  const mmss = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  const durTxt = (s) => (s >= 60 ? `${Math.floor(s / 60)}′${s % 60 ? `${String(s % 60).padStart(2, '0')}″` : ''}` : `${s}″`);
  function objectiuTxt(e) {
    if (e.unitat === 'temps') return `${e.segons}″${e.costat ? (e.costat === 'sentit' ? ' cada sentit' : e.costat === 'cama' ? ' per cama' : ' per costat') : ''}`;
    if (e.unitat === 'dist') return e.objectiu;
    const m = e.objectiu.match(/^(\d+(?:-\d+)?)( per (?:cama|braç))?$/);
    return m ? `${m[1]} repeticions${m[2] || ''}` : e.objectiu;
  }
  function notaCostat(e) {
    if (!e.costat || e.unitat === 'temps') return '';
    if (e.id === 'calaix') return 'Alterna les cames: la meitat de les pujades amb cada una.';
    return e.costat === 'cama' ? 'Fes-les totes amb una cama i després amb l\'altra.' : 'Fes-les totes amb un braç i després amb l\'altre.';
  }

  // ---------- passos de la sessió ----------
  function passos(clau, est, titol) {
    const ps = [];
    const exs = est.exercicis;
    const serie = (ei, e, extra) => {
      if (e.unitat === 'temps' && e.costat) {
        const [c1, c2] = COSTATS[e.costat] || COSTATS.costat;
        const parell = ps.length;
        ps.push({ t: 'serie', ei, ...extra, costatTxt: c1, primer: true });
        ps.push({ t: 'descans', dur: 5, motiu: 'costat', seg: ei, txt: CANVI[e.costat] || CANVI.costat });
        ps.push({ t: 'serie', ei, ...extra, costatTxt: c2, segon: true, parell });
      } else ps.push({ t: 'serie', ei, ...extra });
    };
    if (est.auto) ps.push({ t: 'descans', dur: 5, motiu: 'inici', seg: 0, txt: 'Prepara\'t' });
    if (est.mode === 'circuit') {
      const V = voltesDe(clau, est);
      for (let v = 1; v <= V; v++) {
        exs.forEach((e, ei) => {
          serie(ei, e, { volta: v, V });
          if (ei < exs.length - 1 && descCircuitEx() > 0) ps.push({ t: 'descans', dur: descCircuitEx(), motiu: 'exercici', seg: ei + 1 });
        });
        if (v < V) ps.push({ t: 'descans', dur: descVolta(est, titol), motiu: 'volta', seg: 0 });
      }
    } else {
      exs.forEach((e, ei) => {
        const n = seriesDe(clau, ei, e);
        for (let k = 1; k <= n; k++) {
          serie(ei, e, { k, n });
          if (k < n) ps.push({ t: 'descans', dur: descSerie(e, est), motiu: 'serie', seg: ei });
        }
        if (ei < exs.length - 1) ps.push({ t: 'descans', dur: descExercici(est), motiu: 'exercici', seg: ei + 1 });
      });
    }
    return ps;
  }

  // ---------- estat en marxa ----------
  let st = null;
  try { st = JSON.parse(localStorage.getItem(CLAU_LOCAL) || 'null'); } catch (e) { st = null; }
  const desa = () => { try { if (st) localStorage.setItem(CLAU_LOCAL, JSON.stringify(st)); else localStorage.removeItem(CLAU_LOCAL); } catch (e) { /* res */ } };
  let interval = null;
  let wakeLock = null;

  function so(freq = 880, ms = 180) {
    try {
      const ac = so.ac || (so.ac = new (window.AudioContext || window.webkitAudioContext)());
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(); const g = ac.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
      o.start(); o.stop(ac.currentTime + ms / 1000);
    } catch (e) { /* sense so */ }
    try { navigator.vibrate?.(ms > 200 ? [300, 100, 300] : 120); } catch (e) { /* sense vibració */ }
  }
  const demanaPantalla = () => { try { navigator.wakeLock?.request('screen').then((w) => { wakeLock = w; }).catch(() => {}); } catch (e) { /* res */ } };
  const arrenca = () => { clearInterval(interval); interval = setInterval(tic, 250); demanaPantalla(); };
  document.addEventListener('visibilitychange', () => { if (st && document.visibilityState === 'visible') { demanaPantalla(); tic(); } });

  function comenca(data, franja, s) {
    const clau = `${data}|${franja}`;
    const est = estructura(s);
    if (!est) return;
    const ara = Date.now();
    st = { clau, data, franja, titol: s.titol, est, np: (s.passos || []).length, ps: passos(clau, est, s.titol), idx: 0, inici: ara, fase: ara, compte: null, extra: 0,
      voltaInici: ara, voltes: [], fetes: [] };
    desa(); so(660); arrenca(); render();
    document.getElementById('fc')?.scrollIntoView({ block: 'start' });
  }

  // Passa al pas següent; «quan» és el moment en què acaba el pas actual (per si l'app era tancada)
  function seguent(quan = Date.now(), marcaFeta = false) {
    const p = st.ps[st.idx];
    if (marcaFeta && p.t === 'serie') st.fetes.push(st.idx);
    // Final de volta d'un circuit: l'últim exercici de la volta
    if (st.est.mode === 'circuit' && p.t === 'serie' && p.ei === st.est.exercicis.length - 1 && !p.primer) {
      st.voltes.push(Math.round((quan - st.voltaInici) / 1000));
    }
    st.idx++;
    st.fase = quan; st.compte = null; st.extra = 0; st.avis = null;
    if (st.idx >= st.ps.length) return acaba(quan);
    const n = st.ps[st.idx];
    if (st.est.mode === 'circuit' && n.t === 'serie' && n.ei === 0 && (n.primer || !n.costatTxt)) st.voltaInici = quan;
    // El segon costat comença sol; a la mobilitat, tots els exercicis per temps comencen sols
    if (n.t === 'serie' && (n.segon || (st.est.auto && st.est.exercicis[n.ei].unitat === 'temps'))) st.compte = quan;
    so(n.t === 'serie' ? 990 : 660, n.t === 'serie' ? 320 : 180);
    desa(); render();
  }

  // A la mobilitat, en arribar a un exercici per temps el compte comença sol
  function autoCompte() {
    const p = st.ps[st.idx];
    if (p?.t === 'serie' && st.est.auto && st.est.exercicis[p.ei].unitat === 'temps') st.compte = Date.now();
  }

  function tic() {
    if (!st) return;
    const p = st.ps[st.idx];
    const ara = Date.now();
    if (p.t === 'descans') {
      const fi = st.fase + (p.dur + st.extra) * 1000;
      const queda = Math.ceil((fi - ara) / 1000);
      if (queda <= 3 && queda > 0 && queda !== st.avis) { st.avis = queda; so(520, 90); }
      if (ara >= fi) return seguent(fi);
    } else if (p.t === 'serie' && st.compte) {
      const e = st.est.exercicis[p.ei];
      const fi = st.compte + e.segons * 1000;
      const queda = Math.ceil((fi - ara) / 1000);
      if (queda <= 3 && queda > 0 && queda !== st.avis) { st.avis = queda; so(520, 90); }
      if (ara >= fi) return seguent(fi, true);
    }
    pinta();
  }

  function acaba(quan = Date.now(), parcial = false) {
    clearInterval(interval); interval = null;
    try { wakeLock?.release(); } catch (e) { /* res */ }
    wakeLock = null;
    if (!st) return;
    const segons = Math.round((quan - st.inici) / 1000);
    const series = st.fetes.filter((i) => !st.ps[i].primer).length;
    const r = store.llegeix('registre', st.clau) || {};
    store.posa('registre', st.clau, {
      ...r, feta: true, durada: Math.max(1, Math.round(segons / 60)),
      passos: parcial ? r.passos : Array.from({ length: st.np }, () => true),
      forca: { inici: st.inici, fi: quan, segons, series, total: st.ps.filter((p) => p.t === 'serie' && !p.primer).length, voltes: st.voltes, parcial,
        // Per veure-ho al resum i, si s'ha acabat a mitges, poder-la reprendre (també des d'un altre dispositiu)
        estat: { est: st.est, ps: st.ps, fetes: st.fetes, idx: st.idx, voltes: st.voltes, titol: st.titol, np: st.np } },
    });
    st = null; desa();
    so(440, 400);
    render();
    document.querySelector('.fc-resum')?.scrollIntoView({ block: 'start' });
  }

  // ---------- vistes ----------
  const comptador = (k, valor, etiqueta, pas = 15) => `<div class="fc-pas" role="group" aria-label="${esc(etiqueta)}">
      <button type="button" class="btn petit" data-accio="fc-ajust" data-k="${k}" data-d="${-pas}" aria-label="Menys">−</button>
      <span>${valor}</span>
      <button type="button" class="btn petit" data-accio="fc-ajust" data-k="${k}" data-d="${pas}" aria-label="Més">+</button></div>`;

  function preparacio(data, franja, s, est) {
    const clau = `${data}|${franja}`;
    const circuit = est.mode === 'circuit';
    return `<section class="bloc fc-prep">
      <div class="titol-bloc"><h2>Comptador guiat</h2></div>
      <p class="ajuda">Revisa les sèries i els descansos abans de començar. Els descansos que canviïs es recordaran per a les properes sessions.</p>
      ${est.nota ? `<p class="fc-nota">${esc(est.nota)}</p>` : ''}
      <div class="fc-config">
        ${circuit ? `
          <div class="fc-fila"><div><strong>Voltes</strong><small>${est.exercicis.length} exercicis per volta</small></div>${comptador(`voltes|${clau}`, voltesDe(clau, est), 'Voltes', 1)}</div>
          <div class="fc-fila"><div><strong>Descans entre voltes</strong></div>${comptador(`desc|${clauVolta(s.titol)}|${est.descansVolta || 120}`, durTxt(descVolta(est, s.titol)), 'Descans entre voltes')}</div>
          <div class="fc-fila"><div><strong>Descans entre exercicis</strong><small>${descCircuitEx() ? '' : 'Ara: seguits, sense descans'}</small></div>${comptador('circuit-exercici', durTxt(descCircuitEx()), 'Descans entre exercicis')}</div>
          <ol class="fc-llista-ex">${est.exercicis.map((e) => `<li>${esc(e.nom)} · <strong>${esc(objectiuTxt(e))}</strong></li>`).join('')}</ol>`
        : `${est.exercicis.map((e, ei) => `<div class="fc-ex">
            <div class="fc-ex-nom"><strong>${ei + 1}. ${esc(e.nom)}</strong><small>${esc(objectiuTxt(e))}</small></div>
            <div class="fc-fila"><span>Sèries</span>${comptador(`series|${clau}|${ei}`, seriesDe(clau, ei, e), 'Sèries', 1)}</div>
            ${seriesDe(clau, ei, e) > 1 ? `<div class="fc-fila"><span>Descans entre sèries</span>${comptador(`desc|${clauSerie(e, est)}|${defSerie(e)}`, durTxt(descSerie(e, est)), 'Descans entre sèries', est.auto ? 5 : 15)}</div>` : ''}
          </div>`).join('')}
          <div class="fc-fila fc-global"><div><strong>Descans entre exercicis</strong></div>${comptador(`desc|${clauExercici(est)}|${defExercici(est)}`, durTxt(descExercici(est)), 'Descans entre exercicis', est.auto ? 5 : 15)}</div>`}
      </div>
      <button class="btn gran primari fc-comenca" type="button" data-accio="fc-comenca" data-data="${data}" data-franja="${franja}">Començar la sessió</button>
    </section>`;
  }

  function resum(r, data, franja) {
    const f = r.forca;
    const pot = f.parcial && f.estat && f.series < f.total;
    return `<section class="bloc fc-resum">
      <h2 class="${pot ? 'mitges' : ''}">${f.parcial && f.series < f.total ? 'Sessió feta a mitges' : '✓ Sessió feta'}</h2>
      <div class="fc-xifres">
        <div><span>Temps total</span><strong>${mmss(f.segons)}</strong></div>
        <div><span>Sèries fetes</span><strong>${f.series} / ${f.total}</strong></div>
      </div>
      ${f.estat ? `<h3 class="fc-h3">${f.estat.est.mode === 'circuit' ? 'Voltes' : 'Cada exercici'}</h3>${llista(f.estat, false)}` : ''}
      ${!f.estat && f.voltes?.length ? `<p><strong>Temps de cada volta:</strong> ${f.voltes.map((v, i) => `${i + 1}a: ${mmss(v)}`).join(' · ')}</p>` : ''}
      ${pot ? `<button class="btn gran primari" type="button" data-accio="fc-repren" data-data="${data}" data-franja="${franja}">Reprendre on ho vas deixar</button>
        <p class="ajuda">Continua a la sèrie on et vas quedar. El temps total segueix comptant des de ${mmss(f.segons)}.</p>` : ''}
    </section>`;
  }

  // Llista de la sessió: cada exercici amb les sèries fetes i les que falten (o cada volta, als circuits)
  function llista(x = st, actiu = true) {
    const est = x.est;
    const fet = new Set(x.fetes);
    const actual = x.ps[x.idx];
    const ara = (i) => i === x.idx || (actual?.t === 'descans' && i === x.idx + 1);
    // Als exercicis per temps amb dos costats, el punt és el del segon costat: compta com a fet quan s'acaben tots dos
    const marca = (i) => (fet.has(i) ? 'fet' : actiu && (ara(i) || (x.ps[i].segon && x.idx >= x.ps[i].parell && x.idx < i)) ? 'ara' : '');
    const series = (filtre) => x.ps.map((p, i) => [p, i]).filter(([p]) => p.t === 'serie' && !p.primer && filtre(p));
    const fila = (nom, ll) => {
      const fetes = ll.filter(([, i]) => fet.has(i)).length;
      const falten = ll.length - fetes;
      return `<li><span class="fc-li-nom">${esc(nom)}</span> <span class="fc-punts">${ll.map(([p, i]) => `<i class="${marca(i)}"${est.mode === 'circuit' ? ` title="${esc(est.exercicis[p.ei].nom)}"` : ''}></i>`).join('')}</span>
        <span class="fc-compte ${falten ? '' : 'complet'}">${fetes}/${ll.length}${falten && !actiu ? ` · en falten ${falten}` : ''}</span></li>`;
    };
    if (est.mode === 'circuit') {
      const V = x.ps.reduce((m, p) => Math.max(m, p.volta || 0), 0);
      return `<ol class="fc-llista">${Array.from({ length: V }, (_, v) => fila(`Volta ${v + 1}${x.voltes[v] != null ? ` · ${mmss(x.voltes[v])}` : ''}`, series((p) => p.volta === v + 1))).join('')}</ol>`;
    }
    return `<ol class="fc-llista">${est.exercicis.map((e, ei) => fila(e.nom, series((p) => p.ei === ei))).join('')}</ol>`;
  }

  function pantalla() {
    const p = st.ps[st.idx];
    const est = st.est;
    const total = `<div class="fc-sup"><span>Temps total <strong id="fc-total">${mmss((Date.now() - st.inici) / 1000)}</strong></span>
      <button class="btn petit" type="button" data-accio="fc-atura">Acabar aquí</button></div>`;
    if (p.t === 'descans') {
      const seg = st.ps[st.idx + 1];
      const e = est.exercicis[seg.ei];
      const d = dibuixos(e.id);
      const titol = p.txt || (p.motiu === 'serie' ? 'Descans entre sèries' : p.motiu === 'volta' ? 'Descans entre voltes' : est.auto ? 'Següent exercici' : 'Descans · canvi d\'exercici');
      const quin = est.mode === 'circuit' ? `Volta ${seg.volta} de ${seg.V} · ${e.nom}` : `${e.nom}${seg.n > 1 ? ` · sèrie ${seg.k} de ${seg.n}` : ''}${seg.costatTxt ? ` · ${seg.costatTxt.toLowerCase()}` : ''}`;
      return `<section class="bloc fc fc-descans" id="fc">
        ${total}
        <p class="fc-fase">${titol}</p>
        <p class="fc-gran" id="fc-temps">${mmss(p.dur + st.extra - (Date.now() - st.fase) / 1000)}</p>
        <div class="fc-barra"><i id="fc-barra"></i></div>
        <p class="fc-seg">Següent: <strong>${esc(quin)}</strong> · ${esc(objectiuTxt(e))}</p>
        ${d ? `<div class="fc-dibuixos petits">${d.svgs.join('')}</div>` : ''}
        <div class="botons fc-botons">
          <button class="btn gran primari" type="button" data-accio="fc-salta">Saltar el descans</button>
          <button class="btn gran" type="button" data-accio="fc-mes30">+30″</button>
        </div>
        ${p.motiu !== 'inici' ? `<button class="btn petit fc-desfes" type="button" data-accio="fc-desfes">‹ No l'he acabada: tornar-hi</button>` : ''}
      </section>`;
    }
    const e = est.exercicis[p.ei];
    const d = dibuixos(e.id);
    const clauPes = `${e.pas}:${e.id}`;
    const r = store.llegeix('registre', st.clau) || {};
    const darrer = e.pes ? darrerPes(e.id, st.data) : null;
    const on = est.mode === 'circuit'
      ? `Volta ${p.volta} de ${p.V} · exercici ${p.ei + 1} de ${est.exercicis.length}`
      : `Exercici ${p.ei + 1} de ${est.exercicis.length}${p.n > 1 ? ` · <strong>Sèrie ${p.k} de ${p.n}</strong>` : ''}`;
    const temps = e.unitat === 'temps';
    return `<section class="bloc fc fc-serie" id="fc">
      ${total}
      <p class="fc-on">${on}</p>
      <h2 class="fc-nom">${esc(e.nom)}</h2>
      ${p.costatTxt ? `<p class="fc-costat">${p.costatTxt}</p>` : ''}
      ${temps ? `<p class="fc-gran" id="fc-temps">${st.compte ? mmss(e.segons - (Date.now() - st.compte) / 1000) : mmss(e.segons)}</p>
        <div class="fc-barra"><i id="fc-barra"></i></div>`
        : `<p class="fc-obj">${esc(objectiuTxt(e))}</p>`}
      ${notaCostat(e) ? `<p class="fc-nota">${notaCostat(e)}</p>` : ''}
      ${d ? `<div class="fc-dibuixos">${d.svgs.map((x, k) => `${k ? '<span class="fletxa-pas" aria-hidden="true">→</span>' : ''}${x}`).join('')}</div>
        <details class="fc-consells"><summary>Com es fa</summary><ul>${d.consells.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
      ${e.pes ? `<label class="pes-input fc-pes"><span>Pes per manuella</span>
        <span class="pes-camp"><input inputmode="decimal" data-accio="pes" data-clau="${st.clau}" data-pes="${clauPes}" value="${esc(r.pesos?.[clauPes] ?? '')}" placeholder="${darrer ? darrer[1] : '—'}"> kg</span>
        ${darrer ? `<small>La darrera vegada: ${darrer[1]} kg</small>` : ''}</label>` : ''}
      <div class="botons fc-botons">
        ${temps && !st.compte ? `<button class="btn gran primari" type="button" data-accio="fc-compte">Comença (${e.segons}″)</button>`
          : `<button class="btn gran primari fc-acabat" type="button" data-accio="fc-acabat">Acabat ✓</button>`}
      </div>
      ${est.mode === 'series' && p.k < p.n ? `<button class="btn petit fc-desfes" type="button" data-accio="fc-salta-ex">Saltar la resta d'aquest exercici</button>` : ''}
    </section>`;
  }

  function pinta() {
    if (!st) return;
    const $ = (id) => document.getElementById(id);
    if (!$('fc')) return;
    const ara = Date.now();
    $('fc-total').textContent = mmss((ara - st.inici) / 1000);
    const p = st.ps[st.idx];
    if (p.t === 'descans') {
      const dur = p.dur + st.extra; const passat = (ara - st.fase) / 1000;
      $('fc-temps').textContent = mmss(dur - passat);
      $('fc-barra').style.width = `${Math.min(100, (passat / dur) * 100)}%`;
    } else if (st.compte) {
      const e = st.est.exercicis[p.ei]; const passat = (ara - st.compte) / 1000;
      $('fc-temps').textContent = mmss(e.segons - passat);
      $('fc-barra').style.width = `${Math.min(100, (passat / e.segons) * 100)}%`;
    }
  }

  // Bloc de la vista del dia
  function bloc(data, franja, s) {
    const clau = `${data}|${franja}`;
    const r = store.llegeix('registre', clau) || {};
    if (st && st.clau === clau) {
      if (!interval) arrenca();
      return `${pantalla()}<section class="bloc"><h2>Tota la sessió</h2>${llista()}</section>`;
    }
    if (r.feta && r.forca) return resum(r, data, franja);
    if (r.feta) return '';
    const est = estructura(s);
    if (!est) return '';
    if (st) return `<div class="avis info"><span>Tens una altra sessió de força en marxa.</span><a class="btn petit" href="#/dia/${st.data}/${st.franja}">Tornar-hi</a></div>`;
    return preparacio(data, franja, s, est);
  }

  // Avís per a la setmana si hi ha una sessió en marxa
  const avisEnMarxa = () => (st ? `<div class="avis info"><span>🏋️ Tens la sessió <strong>${esc(st.titol)}</strong> en marxa.</span><a class="btn petit" href="#/dia/${st.data}/${st.franja}">Tornar-hi</a></div>` : '');

  // ---------- accions ----------
  function accio(nom, el, sessioDe) {
    if (nom === 'fc-ajust') {
      const [tipus, a, b, c] = el.dataset.k.split('|');
      const d = Number(el.dataset.d);
      if (tipus === 'series') { const [cl, ei] = [`${a}|${b}`, Number(c)]; const [data, franja] = [a, b];
        const e = estructura(sessioDe(data, franja)).exercicis[ei];
        ajustos[cl] = ajustos[cl] || { series: {} }; ajustos[cl].series = ajustos[cl].series || {};
        ajustos[cl].series[ei] = Math.min(10, Math.max(1, seriesDe(cl, ei, e) + d)); }
      else if (tipus === 'voltes') { const cl = `${a}|${b}`; const est = estructura(sessioDe(a, b));
        ajustos[cl] = ajustos[cl] || {}; ajustos[cl].voltes = Math.min(10, Math.max(1, voltesDe(cl, est) + d)); }
      else if (tipus === 'desc') desaDesc(a, Math.min(900, Math.max(0, llegeixDesc(a, Number(b)) + d)));
      else if (tipus === 'circuit-exercici') desaDesc('circuit-exercici', Math.min(300, Math.max(0, descCircuitEx() + d)));
      render(); return true;
    }
    if (nom === 'fc-comenca') { const { data, franja } = el.dataset; comenca(data, franja, sessioDe(data, franja)); return true; }
    if (nom === 'fc-repren') {
      const { data, franja } = el.dataset;
      const clau = `${data}|${franja}`;
      const f = store.llegeix('registre', clau)?.forca;
      if (!f?.estat || st) return true;
      const ara = Date.now();
      st = { ...f.estat, clau, data, franja, inici: ara - f.segons * 1000, fase: ara, compte: null, extra: 0, voltaInici: ara, avis: null };
      // Després d'una aturada no cal fer el descans: es torna directament a la sèrie
      while (st.idx < st.ps.length && st.ps[st.idx].t === 'descans') st.idx++;
      if (st.ps[st.idx]?.segon) { const pp = st.ps[st.idx].parell; st.fetes = st.fetes.filter((x) => x !== pp); st.idx = pp; }
      if (st.est.auto && st.ps[st.idx]?.t === 'serie' && st.est.exercicis[st.ps[st.idx].ei].unitat === 'temps') st.compte = ara;
      desa(); so(660); arrenca(); render();
      document.getElementById('fc')?.scrollIntoView({ block: 'start' });
      return true;
    }
    if (!st) return false;
    if (nom === 'fc-acabat') { seguent(Date.now(), true); return true; }
    if (nom === 'fc-compte') { st.compte = Date.now(); st.avis = null; so(990, 200); desa(); render(); return true; }
    if (nom === 'fc-salta') { seguent(Date.now()); return true; }
    if (nom === 'fc-mes30') { st.extra += 30; desa(); pinta(); return true; }
    if (nom === 'fc-desfes') {
      // Torna a la sèrie anterior (desfà el darrer «Acabat»)
      let i = st.idx - 1;
      while (i >= 0 && st.ps[i].t !== 'serie') i--;
      if (i < 0) return true;
      st.fetes = st.fetes.filter((x) => x !== i);
      if (st.ps[i].segon) { const pp = st.ps[i].parell; st.fetes = st.fetes.filter((x) => x !== pp); i = pp; }
      st.idx = i; st.fase = Date.now(); st.compte = null; st.extra = 0; autoCompte();
      desa(); render(); return true;
    }
    if (nom === 'fc-salta-ex') {
      const ei = st.ps[st.idx].ei;
      let i = st.idx;
      while (i < st.ps.length && !(st.ps[i].t === 'serie' && st.ps[i].ei > ei)) i++;
      if (i >= st.ps.length) { acaba(Date.now()); return true; }
      st.idx = i; st.fase = Date.now(); st.compte = null; st.extra = 0; autoCompte();
      so(990, 320); desa(); render(); return true;
    }
    if (nom === 'fc-atura') {
      if (confirm('Vols acabar la sessió aquí? Es desarà el temps i les sèries que portes, i després la podràs reprendre on la deixes.')) acaba(Date.now(), true);
      return true;
    }
    return false;
  }
  if (st) arrenca();
  const enMarxa = () => Boolean(st);
  const enMarxaA = (clau) => st?.clau === clau;
  return { bloc, accio, avisEnMarxa, enMarxa, enMarxaA, pinta };
}
