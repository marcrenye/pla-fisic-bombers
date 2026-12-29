// Sincronització amb Google Drive.
// Fa servir l'abast `drive.file`: l'app només veu i toca el fitxer que ella mateixa crea.
import { GOOGLE_CLIENT_ID, FITXER_DRIVE } from './config.js';
import { store } from './store.js';

const ABAST = 'https://www.googleapis.com/auth/drive.file';
const CLAU_FITXER = 'pfb-drive-fitxer';
const CLAU_CONNECTAT = 'pfb-drive-connectat';

let token = null;
let caducitat = 0;
let clientToken = null;
const CLAU_DARRERA = 'pfb-drive-darrera';
// Estat que es mostra a la targeta (igual que a l'app de tests)
let estat = { ocupat: false, error: '', pendent: false };
const escoltes = [];
let temporitzador = null;
let sincronitzant = false;
let tornaAFer = false;

function posaEstat(canvis) {
  estat = { ...estat, ...canvis };
  escoltes.forEach((f) => f(drive.info()));
}

export const drive = {
  configurat: () => Boolean(GOOGLE_CLIENT_ID),
  connectat: () => localStorage.getItem(CLAU_CONNECTAT) === '1',
  info: () => ({ ...estat, connectat: drive.connectat(), darrera: Number(localStorage.getItem(CLAU_DARRERA)) || 0 }),
  enEstat: (f) => escoltes.push(f),
  connecta: () => demanaToken(true).then(() => sincronitza(true)),
  desconnecta() {
    if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token);
    token = null;
    localStorage.removeItem(CLAU_CONNECTAT);
    localStorage.removeItem(CLAU_DARRERA);
    posaEstat({ ocupat: false, error: '', pendent: false });
  },
  sincronitza: () => sincronitza(true),
  // Com a l'app de tests: amb el primer toc, si el permís de Google ha caducat, el renova i sincronitza
  toca() {
    if (!drive.configurat() || !drive.connectat() || drive.teToken() || sincronitzant) return;
    sincronitza(true);
  },
  teToken: () => Boolean(token && Date.now() < caducitat - 60000),
};

// Si ja està connectat, carreguem el servei de Google d'entrada perquè el primer toc pugui renovar el permís
if (GOOGLE_CLIENT_ID && localStorage.getItem(CLAU_CONNECTAT) === '1') setTimeout(() => carregaGis().catch(() => {}), 0);

function carregaGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = ok;
    s.onerror = () => ko(new Error('No s\'ha pogut carregar el servei de Google.'));
    document.head.appendChild(s);
  });
}

async function demanaToken(interactiu) {
  if (!GOOGLE_CLIENT_ID) throw new Error('Falta configurar el client de Google (js/config.js).');
  if (token && Date.now() < caducitat - 60000) return token;
  await carregaGis();
  return new Promise((ok, ko) => {
    clientToken = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: ABAST,
      callback: (r) => {
        if (r.error) { ko(new Error('Google no ha donat permís: ' + r.error)); return; }
        token = r.access_token;
        caducitat = Date.now() + (r.expires_in || 3600) * 1000;
        localStorage.setItem(CLAU_CONNECTAT, '1');
        ok(token);
      },
      error_callback: () => ko(new Error('No s\'ha pogut connectar')),
    });
    clientToken.requestAccessToken({ prompt: interactiu ? 'consent' : '' });
  });
}

async function api(url, opcions = {}) {
  const r = await fetch(url, { ...opcions, headers: { Authorization: 'Bearer ' + token, ...(opcions.headers || {}) } });
  if (r.status === 401) { token = null; throw new Error('Sessió caducada: torna a sincronitzar'); }
  if (!r.ok) throw new Error('Error en sincronitzar (' + r.status + ')');
  return r;
}

async function buscaFitxer() {
  const desat = localStorage.getItem(CLAU_FITXER);
  if (desat) return desat;
  const q = encodeURIComponent(`name='${FITXER_DRIVE}' and trashed=false`);
  const r = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`);
  const { files } = await r.json();
  if (files && files.length) { localStorage.setItem(CLAU_FITXER, files[0].id); return files[0].id; }
  return null;
}

async function puja(id, contingut) {
  if (id) {
    await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: contingut,
    });
    return id;
  }
  const limit = 'pfb' + Math.random().toString(36).slice(2);
  const meta = { name: FITXER_DRIVE, mimeType: 'application/json', description: 'Dades de l\'app Pla físic Bombers' };
  const cos = `--${limit}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${limit}\r\nContent-Type: application/json\r\n\r\n${contingut}\r\n--${limit}--`;
  const r = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${limit}` }, body: cos,
  });
  const { id: nou } = await r.json();
  localStorage.setItem(CLAU_FITXER, nou);
  return nou;
}

async function sincronitza(perUsuari = false) {
  if (sincronitzant) { tornaAFer = true; return; }
  // Sense un toc de l'usuari, el navegador bloqueja la finestra de Google:
  // si no tenim permís vigent, queda pendent fins al proper toc.
  if (!perUsuari && !drive.teToken()) { posaEstat({ pendent: true }); return; }
  sincronitzant = true;
  posaEstat({ ocupat: true, error: '' });
  try {
    await demanaToken(false);
    let id = await buscaFitxer();
    if (id) {
      try {
        const r = await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
        store.fusiona(await r.json());
      } catch (e) {
        if (String(e.message).includes('404')) { localStorage.removeItem(CLAU_FITXER); id = null; } else throw e;
      }
    }
    await puja(id, store.exporta());
    localStorage.setItem(CLAU_DARRERA, String(Date.now()));
    posaEstat({ ocupat: false, pendent: false, error: '' });
  } catch (e) {
    posaEstat({ ocupat: false, error: e.message || 'Error en sincronitzar' });
  } finally {
    sincronitzant = false;
    if (tornaAFer) { tornaAFer = false; sincronitza(false); }
  }
}

// Com a l'app de tests: cada vegada que es desa una dada, se sincronitza al cap d'un segon i mig.
store.enCanvi((origen) => {
  if (origen !== 'local' || !drive.configurat() || !drive.connectat()) return;
  clearTimeout(temporitzador);
  if (!drive.teToken()) { posaEstat({ pendent: true }); return; }
  temporitzador = setTimeout(() => sincronitza(false), 1500);
});
