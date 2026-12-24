// Connexió amb l'Strava.
// L'app demana permís a l'Strava i el Worker de Cloudflare (worker/strava-worker.js) canvia el codi per les
// claus, perquè el secret de l'API no pot anar a la web. Les claus es guarden només en aquest dispositiu.
import { STRAVA_CLIENT_ID, STRAVA_WORKER } from './config.js';

const CLAU = 'pfb-strava';
const CLAU_ESTAT = 'pfb-strava-estat';
const TORNADA = location.origin + location.pathname;   // https://marcrenye.github.io/pla-fisic-bombers/

const llegeix = () => { try { return JSON.parse(localStorage.getItem(CLAU)); } catch { return null; } };
const desa = (t) => localStorage.setItem(CLAU, JSON.stringify(t));

async function post(ruta, cos) {
  const r = await fetch(STRAVA_WORKER.replace(/\/$/, '') + ruta, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cos),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = String(d.error || r.status);
    if (e.includes('client_secret')) throw new Error('Strava: el Client Secret del Worker de Cloudflare no és correcte. Revisa la variable STRAVA_CLIENT_SECRET.');
    if (e.includes('client_id')) throw new Error('Strava: el Client ID del Worker de Cloudflare no és correcte. Revisa la variable STRAVA_CLIENT_ID.');
    if (e.includes('code')) throw new Error('Strava: el permís ha caducat. Torna a prémer «Connectar amb l\'Strava».');
    throw new Error('Strava: ' + e + '. Revisa les variables del Worker i torna a connectar.');
  }
  return d;
}

async function token() {
  const t = llegeix();
  if (!t) throw new Error('No estàs connectat a l\'Strava.');
  if (Date.now() / 1000 < t.expires_at - 120) return t.access_token;
  const nou = await post('/refresh', { refresh_token: t.refresh_token });
  desa({ ...t, ...nou });
  return nou.access_token;
}

async function api(ruta) {
  const r = await fetch(STRAVA_WORKER.replace(/\/$/, '') + '/api/' + ruta, { headers: { Authorization: 'Bearer ' + await token() } });
  if (r.status === 401) { localStorage.removeItem(CLAU); throw new Error('L\'Strava ha tancat la sessió. Torna a connectar.'); }
  if (r.status === 429) throw new Error('L\'Strava diu que hi ha massa consultes. Torna-ho a provar d\'aquí a 15 minuts.');
  if (!r.ok) throw new Error('Error de l\'Strava (' + r.status + ').');
  return r.json();
}

// Tipus de l'Strava que corresponen a cada tipus de sessió del pla
const TIPUS = {
  cursa: ['Run', 'TrailRun', 'VirtualRun', 'Ride', 'VirtualRide'],
  piscina: ['Swim'],
  forca: ['WeightTraining', 'Workout', 'Crossfit', 'HighIntensityIntervalTraining'],
  mobilitat: ['Yoga', 'Pilates', 'Workout'],
  prova: ['Run', 'Swim', 'Workout', 'HighIntensityIntervalTraining'],
};

export const strava = {
  configurat: () => Boolean(STRAVA_CLIENT_ID && STRAVA_WORKER),
  connectat: () => Boolean(llegeix()),
  atleta: () => llegeix()?.athlete?.firstname || '',

  connecta() {
    const estat = Math.random().toString(36).slice(2);
    sessionStorage.setItem(CLAU_ESTAT, estat);
    const p = new URLSearchParams({
      client_id: STRAVA_CLIENT_ID, response_type: 'code', redirect_uri: TORNADA,
      approval_prompt: 'auto', scope: 'read,activity:read_all', state: estat,
    });
    location.href = 'https://www.strava.com/oauth/authorize?' + p;
  },
  desconnecta() { localStorage.removeItem(CLAU); },

  // Si tornem de l'Strava amb ?code=…, el canvia per les claus. Retorna true si ho ha fet.
  async completaConnexio() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return false;
    const neteja = () => history.replaceState(null, '', TORNADA + '#/dades');
    if (q.get('error')) { neteja(); throw new Error('No has donat permís a l\'Strava.'); }
    const esperat = sessionStorage.getItem(CLAU_ESTAT);
    if (esperat && q.get('state') !== esperat) { neteja(); throw new Error('La resposta de l\'Strava no és vàlida. Torna-ho a provar.'); }
    if (!(q.get('scope') || '').includes('activity:read')) { neteja(); throw new Error('Cal marcar el permís per veure les activitats.'); }
    const t = await post('/token', { code: q.get('code') });
    desa(t);
    neteja();
    return true;
  },

  // Activitats entre dues dates (YYYY-MM-DD, ambdues incloses)
  async activitats(des, fins) {
    const ini = Math.floor(new Date(des + 'T00:00:00').getTime() / 1000);
    const fi = Math.floor(new Date(fins + 'T23:59:59').getTime() / 1000);
    return api(`athlete/activities?after=${ini - 1}&before=${fi + 1}&per_page=100`);
  },

  // Tria l'activitat que encaixa amb una sessió: mateix dia, tipus compatible i franja (matí abans de les 15 h)
  tria(activitats, data, franja, tipus) {
    const delDia = activitats.filter((a) => (a.start_date_local || '').slice(0, 10) === data && (TIPUS[tipus] || []).includes(a.sport_type || a.type));
    if (!delDia.length) return null;
    const hora = (a) => Number((a.start_date_local || '').slice(11, 13));
    const franjaOk = delDia.filter((a) => (franja === 'mati' ? hora(a) < 15 : hora(a) >= 15));
    return (franjaOk[0] || delDia[0]);
  },

  // Converteix una activitat en els camps del registre
  aRegistre(a, tipus) {
    const r = { strava: String(a.id), durada: Math.round((a.moving_time || 0) / 60) };
    if (tipus === 'piscina') r.dist = Math.round(a.distance || 0);
    else if (a.distance) r.dist = Math.round(a.distance / 10) / 100;
    if (a.has_heartrate && a.average_heartrate) r.fc = Math.round(a.average_heartrate);
    if (a.has_heartrate && a.max_heartrate) r.fcmax = Math.round(a.max_heartrate);
    r.esport = a.sport_type || a.type;
    return r;
  },
};
