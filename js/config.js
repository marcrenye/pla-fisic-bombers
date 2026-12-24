// Configuració de l'app.
//
// GOOGLE_CLIENT_ID: identificador del client OAuth de Google per guardar les dades a Drive.
// No és secret (Google l'exposa sempre a la web), però només funciona des de les
// adreces autoritzades a Google Cloud (https://marcrenye.github.io).
// Mentre estigui buit, el botó de Drive explica com configurar-lo.
export const GOOGLE_CLIENT_ID = '475979289192-1tvua4ls5upmk2kqfvnv08srk3kldjs2.apps.googleusercontent.com';

// Nom del fitxer de dades que l'app crea al teu Google Drive.
export const FITXER_DRIVE = 'pla-fisic-bombers-dades.json';

// Strava: Client ID de l'app de l'Strava (públic) i adreça del Worker de Cloudflare que guarda el secret.
export const STRAVA_CLIENT_ID = '312072';
export const STRAVA_WORKER = 'https://pla-fisic-strava.marc-xiri.workers.dev';
