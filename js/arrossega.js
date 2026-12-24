// Arrossegar sessions dins la setmana (i a una altra setmana).
// Mòbil: mantén premuda la targeta mig segon i arrossega-la. Ordinador: clica i arrossega.
// Mentre arrossegues, a dalt i a baix surten «‹ Setmana anterior» i «Setmana següent ›»:
// si t'hi atures un moment, canvia de setmana i pots deixar la sessió en un dia d'aquella setmana.
//
// Elements:
//   [data-arrossega="clau"]          targeta que es pot moure (clau = data|franja o apnea|data)
//   [data-desti="data|franja"]        lloc on es pot deixar una sessió d'entrenament
//   [data-dia="data"]                 dia on es pot deixar una sessió d'apnea

export function iniciaArrossegar({ enDeixar, setmanaActual, canviaSetmana }) {
  let candidat = null;     // { el, clau, x0, y0, temps, tactil }
  let actiu = null;        // { clau, fantasma, dx, dy, objectiu, zona, tempsZona }
  let zones = null;
  let rafScroll = null;
  let ultim = { x: 0, y: 0 };

  const esApnea = (clau) => clau.startsWith('apnea|');

  function crearZones() {
    zones = document.createElement('div');
    zones.className = 'zones-setmana';
    zones.innerHTML = '<div class="zona-setmana anterior" data-zona="-1">‹ Setmana anterior</div><div class="zona-setmana seguent" data-zona="1">Setmana següent ›</div>';
    document.body.appendChild(zones);
  }

  function comenca(x, y) {
    const { el, clau } = candidat;
    const r = el.getBoundingClientRect();
    const f = el.cloneNode(true);
    f.classList.add('fantasma');
    f.style.width = `${r.width}px`;
    document.body.appendChild(f);
    actiu = { clau, fantasma: f, dx: x - r.left, dy: y - r.top, objectiu: null, zona: null, tempsZona: 0 };
    el.classList.add('origen-arrossegat');
    document.body.classList.add('arrossegant');
    crearZones();
    try { navigator.vibrate?.(30); } catch (e) { /* res */ }
    mou(x, y);
    autoScroll();
  }

  function objectiuSota(x, y) {
    actiu.fantasma.style.display = 'none';
    const sota = document.elementFromPoint(x, y);
    actiu.fantasma.style.display = '';
    if (!sota) return { el: null, zona: null };
    const zona = sota.closest('[data-zona]');
    if (zona) return { el: null, zona: Number(zona.dataset.zona) };
    const el = esApnea(actiu.clau) ? sota.closest('[data-dia]') : sota.closest('[data-desti]');
    return { el, zona: null };
  }

  function mou(x, y) {
    ultim = { x, y };
    actiu.fantasma.style.transform = `translate(${x - actiu.dx}px, ${y - actiu.dy}px) rotate(-2deg)`;
    const { el, zona } = objectiuSota(x, y);
    document.querySelectorAll('.objectiu-arrossega').forEach((e) => e.classList.remove('objectiu-arrossega'));
    if (el) el.classList.add('objectiu-arrossega');
    actiu.objectiu = el;
    // Zona de canvi de setmana: si t'hi estàs 0,6″, canvia
    zones.querySelectorAll('.zona-setmana').forEach((z) => z.classList.toggle('activa', Number(z.dataset.zona) === zona));
    if (zona !== actiu.zona) { actiu.zona = zona; actiu.tempsZona = Date.now(); }
    else if (zona && Date.now() - actiu.tempsZona > 600) {
      const n = setmanaActual() + zona;
      actiu.tempsZona = Date.now() + 400;   // pausa abans d'un altre salt
      canviaSetmana(n);
    }
  }

  function autoScroll() {
    cancelAnimationFrame(rafScroll);
    const pas = () => {
      if (!actiu) return;
      const marge = 90;
      if (ultim.y < marge + 50) window.scrollBy(0, -10);
      else if (ultim.y > window.innerHeight - marge - 50) window.scrollBy(0, 10);
      if (actiu.zona) mou(ultim.x, ultim.y);
      rafScroll = requestAnimationFrame(pas);
    };
    rafScroll = requestAnimationFrame(pas);
  }

  function acaba(deixar) {
    cancelAnimationFrame(rafScroll);
    if (actiu) {
      const desti = deixar && actiu.objectiu ? (actiu.objectiu.dataset.desti || `apnea|${actiu.objectiu.dataset.dia}`) : null;
      actiu.fantasma.remove();
      document.querySelectorAll('.objectiu-arrossega, .origen-arrossegat').forEach((e) => e.classList.remove('objectiu-arrossega', 'origen-arrossegat'));
      document.body.classList.remove('arrossegant');
      zones?.remove(); zones = null;
      const origen = actiu.clau;
      actiu = null;
      document.body.dataset.acabaDarrossegar = '1';
      setTimeout(() => { delete document.body.dataset.acabaDarrossegar; }, 80);
      if (desti && desti !== origen) enDeixar(origen, desti);
    }
    clearTimeout(candidat?.temps);
    candidat = null;
  }

  // ---------- tàctil ----------
  document.addEventListener('touchstart', (ev) => {
    const el = ev.target.closest('[data-arrossega]');
    if (!el || ev.touches.length > 1 || ev.target.closest('button, input, textarea, select')) return;
    const t = ev.touches[0];
    candidat = { el, clau: el.dataset.arrossega, x0: t.clientX, y0: t.clientY, tactil: true };
    candidat.temps = setTimeout(() => { if (candidat) comenca(candidat.x0, candidat.y0); }, 450);
  }, { passive: true });

  document.addEventListener('touchmove', (ev) => {
    const t = ev.touches[0];
    if (actiu) { ev.preventDefault(); mou(t.clientX, t.clientY); return; }
    if (candidat && Math.hypot(t.clientX - candidat.x0, t.clientY - candidat.y0) > 10) { clearTimeout(candidat.temps); candidat = null; }
  }, { passive: false });

  document.addEventListener('touchend', (ev) => { if (actiu) ev.preventDefault(); acaba(true); });
  document.addEventListener('touchcancel', () => acaba(false));
  document.addEventListener('contextmenu', (ev) => { if (actiu || candidat) ev.preventDefault(); });

  // ---------- ratolí ----------
  document.addEventListener('mousedown', (ev) => {
    if (ev.button !== 0) return;
    const el = ev.target.closest('[data-arrossega]');
    if (!el || ev.target.closest('button, input, textarea, select')) return;
    candidat = { el, clau: el.dataset.arrossega, x0: ev.clientX, y0: ev.clientY };
  });
  document.addEventListener('mousemove', (ev) => {
    if (actiu) { ev.preventDefault(); mou(ev.clientX, ev.clientY); return; }
    if (candidat && !candidat.tactil && Math.hypot(ev.clientX - candidat.x0, ev.clientY - candidat.y0) > 6) comenca(ev.clientX, ev.clientY);
  });
  document.addEventListener('mouseup', () => acaba(true));
  // Evita l'arrossegament natiu del navegador (enllaços i imatges), que talla els moviments del ratolí
  document.addEventListener('dragstart', (ev) => { if (ev.target.closest?.('[data-arrossega]')) ev.preventDefault(); });
  // Si s'ha arrossegat, el clic final no ha d'obrir l'enllaç
  document.addEventListener('click', (ev) => { if (document.body.dataset.acabaDarrossegar) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && actiu) acaba(false); });

  return { arrossegant: () => Boolean(actiu) };
}
