// Pla d'apnea en sec (a casa) amb temporitzador guiat.
// Objectiu de la prova: 15 m en apnea passant per sota d'una tanca, just després d'entrar a l'aigua
// i amb dos exercicis a les cames. En sec s'entrena la tolerància al CO₂ i la calma.
//
// Tipus de sessió:
//   test      → apnea màxima en sec (2 intents). El millor temps ajusta totes les taules.
//   co2       → taula de CO₂: retenció fixa, descans que es va escurçant.
//   o2        → taula d'O₂: descans fix de 2′, retenció que es va allargant.
//   caminant  → apnea caminant a pas tranquil, cronometrada.
//   esforc    → 30″ d'activació suau i retenció asseguda: la prova arriba amb pulsacions altes.

const MAX_PER_DEFECTE = 60;   // segons, fins al primer test

export function creaApnea(ctx) {
  const { store, esc, dataTxt, avui, pla, render } = ctx;

  // ---------- calendari ----------
  // Si l'has moguda d'un dia a un altre, mana el canvi
  function definicio(data) {
    const o = store.llegeix('apneamou', data);
    if (o) return o.def || null;
    return definicioBase(data);
  }
  function mou(origen, desti) {
    if (registre(origen)?.feta || registre(desti)?.feta) return false;
    const d1 = definicio(origen), d2 = definicio(desti);
    store.posa('apneamou', desti, { def: d1 });
    store.posa('apneamou', origen, { def: d2 || null });
    return true;
  }

  function definicioBase(data) {
    const p = pla();
    const set = p.setmanes.find((s) => s.dies.some((d) => d.data === data));
    if (!set) return null;
    const dia = set.dies.find((d) => d.data === data);
    if (dia.abans) return null;
    const w = set.num;
    const i = set.dies.indexOf(dia);
    const desc = set.descarrega;
    const pctCo2 = w <= 5 ? 0.5 : w <= 9 ? 0.55 : 0.6;
    const pctO2 = w <= 5 ? 0.7 : w <= 9 ? 0.8 : 0.85;
    if (w === 1) {
      if (i === 3) return { tipus: 'test' };
      if (i === 5) return { tipus: 'co2', rondes: 6, pct: 0.45 };
      return null;
    }
    if (w === p.setmanes.length) {          // setmana de la prova: poc i suau
      if (i === 0) return { tipus: 'co2', rondes: 6, pct: 0.45 };
      if (i === 2) return { tipus: 'o2', rondes: 6, pct: 0.65 };
      return null;
    }
    if (i === 0) return { tipus: 'co2', rondes: desc ? 6 : 8, pct: pctCo2 };
    if (i === 2) return w === 2 ? { tipus: 'co2', rondes: 6, pct: 0.45 } : { tipus: 'o2', rondes: desc ? 6 : 8, pct: pctO2 };
    if (i === 4) {
      if ([4, 7, 10].includes(w)) return { tipus: 'test' };
      if (desc) return null;
      return w >= 8 ? { tipus: 'esforc', reps: 5 } : { tipus: 'caminant', reps: 4 };
    }
    return null;
  }

  const NOMS = { test: 'Test d\'apnea màxima', co2: 'Taula de CO₂', o2: 'Taula d\'O₂', caminant: 'Apnea caminant', esforc: 'Apnea després d\'esforç' };

  function maxActual(finsA) {
    const tests = store.entrades('marques', 'apnea').filter(([d]) => !finsA || d <= finsA).sort((a, b) => b[0].localeCompare(a[0]));
    return tests.length ? tests[0][1].valor : null;
  }

  // Converteix la definició en fases del temporitzador
  function fases(def, max) {
    const r = (x) => Math.max(10, Math.round(x / 5) * 5);
    const f = [{ tipus: 'respira', dur: 120, text: 'Respira tranquil: inspira 4″, expira 6-8″' }];
    if (def.tipus === 'test') {
      f.push({ tipus: 'lliure', text: 'Aguanta tot el que puguis', ronda: 1 });
      f.push({ tipus: 'descans', dur: 180, text: 'Recupera respirant tranquil' });
      f.push({ tipus: 'lliure', text: 'Segon intent', ronda: 2 });
    } else if (def.tipus === 'co2') {
      const hold = r(max * def.pct);
      for (let k = 0; k < def.rondes; k++) {
        f.push({ tipus: 'aguanta', dur: hold, ronda: k + 1, text: `Aguanta ${hold}″` });
        if (k < def.rondes - 1) f.push({ tipus: 'descans', dur: r(120 - (k * 90) / (def.rondes - 1)), text: 'Respira' });
      }
    } else if (def.tipus === 'o2') {
      for (let k = 0; k < def.rondes; k++) {
        const hold = r(max * (0.5 + ((def.pct - 0.5) * k) / (def.rondes - 1)));
        f.push({ tipus: 'aguanta', dur: hold, ronda: k + 1, text: `Aguanta ${hold}″` });
        if (k < def.rondes - 1) f.push({ tipus: 'descans', dur: 120, text: 'Respira' });
      }
    } else if (def.tipus === 'caminant') {
      for (let k = 0; k < def.reps; k++) {
        f.push({ tipus: 'lliure', ronda: k + 1, text: 'Inspira i camina a pas tranquil aguantant. Atura\'t abans de passar-ho malament' });
        if (k < def.reps - 1) f.push({ tipus: 'descans', dur: 120, text: 'Respira caminant' });
      }
    } else if (def.tipus === 'esforc') {
      const hold = r(max * 0.35);
      for (let k = 0; k < def.reps; k++) {
        f.push({ tipus: 'activa', dur: 30, ronda: k + 1, text: 'Genolls amunt suaus, dret' });
        f.push({ tipus: 'aguanta', dur: hold, ronda: k + 1, text: `Asseu-te i aguanta ${hold}″` });
        if (k < def.reps - 1) f.push({ tipus: 'descans', dur: 90, text: 'Respira' });
      }
    }
    return f;
  }

  function resum(def, max) {
    if (!def) return '';
    const fs = fases(def, max || MAX_PER_DEFECTE).filter((x) => x.tipus !== 'respira');
    const total = fases(def, max || MAX_PER_DEFECTE).reduce((a, x) => a + (x.dur || 60), 0);
    const holds = fs.filter((x) => x.tipus === 'aguanta').map((x) => x.dur);
    const min = Math.round(total / 60);
    if (def.tipus === 'test') return `2 intents · uns ${min}′`;
    if (def.tipus === 'co2') return `${def.rondes} × ${holds[0]}″ · descans de 2′ a 30″ · ${min}′`;
    if (def.tipus === 'o2') return `${def.rondes} rondes de ${holds[0]}″ a ${holds[holds.length - 1]}″ · ${min}′`;
    if (def.tipus === 'caminant') return `${def.reps} repeticions · ${min}′`;
    return `${def.reps} × (30″ activació + ${holds[0]}″) · ${min}′`;
  }

  const temps = (x) => (x >= 60 ? `${Math.floor(x / 60)}′${x % 60 ? `${String(x % 60).padStart(2, '0')}″` : ''}` : `${x}″`);
  // Descripció de cada fase per a la llista pas a pas
  function pas(f) {
    if (f.tipus === 'respira') return `<strong>${temps(f.dur)} de relaxació.</strong> Respiració amb el diafragma (s'infla la panxa, no les espatlles): inspira 4″ pel nas i deixa anar l'aire 6-8″ per la boca.`;
    if (f.tipus === 'descans') return `<strong>${temps(f.dur)} de respiració tranquil·la.</strong> Primer 2-3 respiracions de recuperació (inspira ràpid, aguanta 1″ i expira a poc a poc) i després torna a la respiració lenta.`;
    if (f.tipus === 'activa') return `<strong>${temps(f.dur)} d'activació.</strong> Dret, genolls amunt suaus per pujar una mica les pulsacions.`;
    if (f.tipus === 'aguanta') return `<strong>Apnea de ${temps(f.dur)}.</strong> Agafa aire profundament però sense forçar (2-3″), aguanta ${temps(f.dur)} amb la cara i les espatlles relaxades i, en acabar, deixa anar l'aire a poc a poc.`;
    if (f.tipus === 'lliure' && f.ronda && /camina/.test(f.text)) return `<strong>Apnea caminant ${f.ronda}.</strong> Agafa aire sense forçar i camina a pas tranquil aguantant. Atura't i respira abans de passar-ho malament: prem «Respiro» i s'apunta el temps.`;
    return `<strong>Apnea màxima (intent ${f.ronda}).</strong> Agafa aire sense forçar i aguanta tot el que puguis, relaxat. Quan respiris, prem «Respiro» i s'apunta el temps.`;
  }

  const registre = (data) => store.llegeix('apnea', data);
  const estat = (data) => {
    const r = registre(data);
    if (r?.anulada) return { txt: 'Anul·lada', cls: 'anul' };
    if (r?.feta) return { txt: '✓ Feta', cls: 'ok' };
    if (data === avui()) return { txt: 'Avui', cls: 'avui' };
    if (data < avui()) return { txt: 'No feta', cls: 'falta' };
    return { txt: 'Pendent', cls: '' };
  };

  // Targeta per al calendari principal (franja de nit)
  function xip(data) {
    const def = definicio(data);
    if (!def) return '';
    const e = estat(data);
    const max = maxActual(data);
    const mobil = e.cls !== 'ok' && e.cls !== 'anul';
    return `<a class="sessio-apnea ${e.cls}" href="#/apnea/${data}" ${mobil ? `data-arrossega="apnea|${data}"` : ''}>
      <span class="apnea-cap"><span>APNEA · NIT</span>${e.cls === 'anul' ? '<span aria-hidden="true">✕</span>' : e.cls === 'ok' ? '<span>✓</span>' : ''}</span>
      <span class="apnea-cos">
        ${e.cls === 'ok' ? '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5L9.5 18L20 6"/></svg>' : e.cls === 'anul' ? '<svg class="creu" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg>' : ''}
        <strong>${e.cls === 'anul' ? `<s>${esc(NOMS[def.tipus])}</s>` : esc(NOMS[def.tipus])}</strong>
        <span class="sessio-detall">${esc(resum(def, max))}</span>
        <span class="estat ${e.cls}">${e.txt}</span>
      </span>
    </a>`;
  }

  // ---------- vistes ----------
  function vistaSessio(data) {
    const def = definicio(data);
    const p = pla();
    const set = p.setmanes.find((s) => s.dies.some((d) => d.data === data));
    const dia = set?.dies.find((d) => d.data === data);
    if (!def) return `<a class="tornar" href="#/setmana">‹ Setmana</a><p class="avis info">Aquest dia no hi ha apnea.</p>`;
    const max = maxActual(data) || MAX_PER_DEFECTE;
    const r = registre(data) || {};
    const fs = fases(def, max);
    const resultats = r.resultats || [];
    return `
    <a class="tornar" href="#/setmana/${set.num}">‹ Setmana ${set.num}</a>
    <div class="avis seguretat"><strong>Seguretat:</strong> només en sec, assegut o estirat, mai a l'aigua ni conduint. No hiperventilis abans de retenir. Si et marejes, veus punts o notes formigueig, para i respira. Si tens cap problema de cor o de pressió, consulta-ho abans amb el metge.</div>
    ${r.anulada ? `<div class="avis anul"><span class="creu-txt" aria-hidden="true">✕</span> Sessió anul·lada. <button class="btn petit" data-accio="apnea-anula" data-data="${data}" data-valor="0">Recuperar-la</button></div>` : ''}
    <header class="fitxa" style="--c:var(--apnea)">
      <div class="sessio-cap"><span>APNEA EN SEC · NIT</span><span class="estat ${estat(data).cls}">${estat(data).txt}</span></div>
      <h1>${dia.nom} ${dataTxt(data)} · ${esc(NOMS[def.tipus])}</h1>
      <p>${esc(resum(def, max))}${def.tipus !== 'test' ? ` · calculat amb ${maxActual(data) ? `el teu millor test (${max}″)` : `${MAX_PER_DEFECTE}″ per defecte fins que facis el test`}` : ''}</p>
    </header>

    ${!r.anulada ? `<section class="bloc temporitzador" id="ap-caixa">
      <p class="ap-ronda" id="ap-ronda">${fs.filter((x) => x.ronda).length ? `${fs.filter((x) => x.tipus !== 'respira' && x.tipus !== 'descans' && x.tipus !== 'activa').length} retencions` : ''}</p>
      <p class="ap-fase" id="ap-fase">Preparat</p>
      <p class="ap-temps" id="ap-temps">${fs[1].dur ? `${fs[1].dur}″` : '—'}</p>
      <p class="ap-text" id="ap-text">Seu o estira't en un lloc còmode. Quan premis Començar, tens 2′ per respirar tranquil.</p>
      <div class="ap-barra"><i id="ap-barra"></i></div>
      <div class="botons">
        <button class="btn gran primari" id="ap-boto" data-accio="apnea-comenca" data-data="${data}">Començar</button>
        <button class="btn gran" id="ap-atura" data-accio="apnea-atura" hidden>Aturar</button>
      </div>
    </section>` : ''}

    <section class="bloc">
      <h2>Tota la sessió, pas a pas</h2>
      <p class="ajuda">Durada aproximada: ${Math.round(fs.reduce((a, x) => a + (x.dur || 60), 0) / 60)} minuts. Durant la sessió, el pas que toca queda marcat.</p>
      <ol class="ap-passos" id="ap-passos">${(() => { const vist = new Set(); return fs.map((x, k) => {
        const txt = pas(x); const clau = x.tipus === 'lliure' ? x.text : x.tipus;
        const curt = vist.has(clau) ? txt.replace(/<\/strong>.*$/, '</strong>') : txt; vist.add(clau);
        return `<li data-k="${k}">${curt}</li>`; }).join(''); })()}</ol>
    </section>

    <section class="bloc">
      <h2>Rondes</h2>
      <ol class="ap-llista" id="ap-llista">
        ${fs.filter((x) => x.tipus === 'aguanta' || x.tipus === 'lliure').map((x, k) => {
          const res = resultats[k];
          return `<li>${x.tipus === 'lliure' ? esc(x.text.split('.')[0]) : `Aguanta ${x.dur}″`}${res != null ? ` · <strong class="${res.ok === false ? 'ko' : 'ok'}">${res.temps}″${res.ok === false ? ' (has respirat abans)' : ' ✓'}</strong>` : ''}</li>`;
        }).join('')}
      </ol>
      ${!r.feta && !r.anulada ? `<div class="botons"><button class="btn petit" data-accio="apnea-anula" data-data="${data}" data-valor="1">Anul·lar la sessió</button>
        <button class="btn petit" data-accio="apnea-feta" data-data="${data}">Marcar com a feta sense temporitzador</button></div>` : ''}
      ${r.feta ? `<div class="botons"><button class="btn petit" data-accio="apnea-desfes" data-data="${data}">Desmarcar</button></div>` : ''}
    </section>

    <section class="bloc gris">
      <h2>Com fer-ho</h2>
      <ul class="ap-consells">
        <li>Respira amb el diafragma: la panxa s'infla, les espatlles no es mouen.</li>
        <li>Abans de retenir, una inspiració profunda però sense forçar. <strong>No hiperventilis</strong>: amaga el senyal d'alarma del cos.</li>
        <li>Durant la retenció, relaxa la cara, les espatlles i les mans. Les contraccions del diafragma són normals.</li>
        <li>En acabar cada retenció, fes 2-3 respiracions de recuperació: inspira ràpid, aguanta 1″ i expira poc a poc.</li>
        <li>Millor de nit o 2 hores després de menjar, mai just després d'un entrenament dur.</li>
      </ul>
    </section>`;
  }

  // ---------- temporitzador ----------
  let t = null;          // estat del temporitzador en marxa
  let interval = null;
  let wakeLock = null;

  function so(freq = 880, ms = 180) {
    try {
      const ac = so.ac || (so.ac = new (window.AudioContext || window.webkitAudioContext)());
      const o = ac.createOscillator(); const g = ac.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
      o.start(); o.stop(ac.currentTime + ms / 1000);
    } catch (e) { /* sense so */ }
    try { navigator.vibrate?.(ms > 200 ? [300, 100, 300] : 150); } catch (e) { /* sense vibració */ }
  }

  function comenca(data) {
    const def = definicio(data);
    const max = maxActual(data) || MAX_PER_DEFECTE;
    t = { data, def, fs: fases(def, max), idx: 0, inici: Date.now(), resultats: [] };
    try { navigator.wakeLock?.request('screen').then((w) => { wakeLock = w; }).catch(() => {}); } catch (e) { /* res */ }
    so(660);
    clearInterval(interval);
    interval = setInterval(tic, 200);
    pinta();
  }

  function seguent(resultat) {
    if (resultat) t.resultats.push(resultat);
    t.idx++;
    t.inici = Date.now();
    if (t.idx >= t.fs.length) return acaba();
    const f = t.fs[t.idx];
    so(f.tipus === 'aguanta' || f.tipus === 'lliure' ? 990 : 660, f.tipus === 'aguanta' || f.tipus === 'lliure' ? 320 : 180);
    pinta();
  }

  function tic() {
    if (!t) return;
    const f = t.fs[t.idx];
    const s = (Date.now() - t.inici) / 1000;
    if (f.dur) {
      const queda = Math.ceil(f.dur - s);
      if (queda <= 3 && queda > 0 && queda !== t.ultimAvis) { t.ultimAvis = queda; so(520, 90); }
      if (s >= f.dur) return seguent(f.tipus === 'aguanta' ? { temps: f.dur, ok: true } : null);
    }
    pinta();
  }

  // Botó principal durant una fase: «He respirat» (retenció) o «Respiro» (retenció lliure)
  function boto() {
    if (!t) return;
    const f = t.fs[t.idx];
    const s = Math.round((Date.now() - t.inici) / 1000);
    if (f.tipus === 'aguanta') return seguent({ temps: s, ok: false });
    if (f.tipus === 'lliure') return seguent({ temps: s, ok: true });
    if (f.tipus === 'respira' || f.tipus === 'descans' || f.tipus === 'activa') return seguent(null);
  }

  function acaba(aturat = false) {
    clearInterval(interval); interval = null;
    try { wakeLock?.release(); } catch (e) { /* res */ }
    wakeLock = null;
    if (!t) return;
    const { data, def, resultats } = t;
    t = null;
    if (!aturat || resultats.length) {
      const anterior = store.llegeix('apnea', data) || {};
      store.posa('apnea', data, { ...anterior, feta: !aturat, tipus: def.tipus, resultats });
      if (def.tipus === 'test' && resultats.length) {
        const millor = Math.max(...resultats.map((r) => r.temps));
        const actual = store.llegeix('marques', data, 'apnea');
        if (!actual || millor > actual.valor) store.posa('marques', data, { valor: millor }, 'apnea');
      }
    }
    so(440, 400);
    render();
  }

  function pinta() {
    if (!t) return;
    const $ = (id) => document.getElementById(id);
    if (!$('ap-fase')) return;
    const f = t.fs[t.idx];
    const s = (Date.now() - t.inici) / 1000;
    const noms = { respira: 'Respira', descans: 'Respira', aguanta: 'Aguanta', lliure: 'Aguanta', activa: 'Activa\'t' };
    $('ap-caixa').className = `bloc temporitzador fase-${f.tipus}`;
    $('ap-fase').textContent = noms[f.tipus];
    $('ap-temps').textContent = f.dur ? `${Math.max(0, Math.ceil(f.dur - s))}″` : `${Math.floor(s)}″`;
    $('ap-text').textContent = f.text;
    const rondes = t.fs.filter((x) => x.tipus === 'aguanta' || x.tipus === 'lliure').length;
    $('ap-ronda').textContent = f.ronda ? `Ronda ${f.ronda} de ${Math.max(rondes, f.ronda)}` : 'Preparació';
    $('ap-barra').style.width = f.dur ? `${Math.min(100, (s / f.dur) * 100)}%` : '100%';
    const b = $('ap-boto');
    b.dataset.accio = 'apnea-boto';
    b.textContent = f.tipus === 'aguanta' ? 'He respirat' : f.tipus === 'lliure' ? 'Respiro (atura el temps)' : 'Saltar';
    b.className = 'btn gran ' + (f.tipus === 'lliure' || f.tipus === 'aguanta' ? 'perill' : 'primari');
    $('ap-atura').hidden = false;
    document.querySelectorAll('#ap-passos li').forEach((li) => li.classList.toggle('actiu', Number(li.dataset.k) === t.idx));
  }

  // ---------- accions ----------
  function accio(nom, el) {
    const data = el.dataset.data;
    if (nom === 'apnea-comenca') { comenca(data); return true; }
    if (nom === 'apnea-boto') { boto(); return true; }
    if (nom === 'apnea-atura') { if (confirm('Vols aturar la sessió? Es desaran les rondes fetes.')) acaba(true); return true; }
    if (nom === 'apnea-anula') {
      const r = store.llegeix('apnea', data) || {};
      store.posa('apnea', data, { ...r, anulada: el.dataset.valor === '1' }); render(); return true;
    }
    if (nom === 'apnea-feta') { const r = store.llegeix('apnea', data) || {}; store.posa('apnea', data, { ...r, feta: true }); render(); return true; }
    if (nom === 'apnea-desfes') { const r = store.llegeix('apnea', data) || {}; store.posa('apnea', data, { ...r, feta: false }); render(); return true; }
    return false;
  }

  const enMarxa = () => Boolean(t);
  const atura = () => { if (t) acaba(true); };

  return { vistaSessio, xip, accio, enMarxa, atura, definicio, maxActual, mou };
}
