// Cloudflare Worker per connectar l'app amb l'Strava.
// Guarda el secret de l'API de l'Strava (que no pot anar a la web) i fa tres coses:
//   POST /token    { code }           → canvia el codi d'autorització per les claus d'accés
//   POST /refresh  { refresh_token }  → renova la clau d'accés quan caduca (cada 6 hores)
//   GET  /api/...                      → passa les consultes a l'API de l'Strava (www.strava.com/api/v3/...)
//
// Variables que cal posar a Cloudflare (Settings → Variables and Secrets):
//   STRAVA_CLIENT_ID      (Text)    el Client ID de l'app de l'Strava
//   STRAVA_CLIENT_SECRET  (Secret)  el Client Secret de l'app de l'Strava
//   ORIGEN                (Text)    https://marcrenye.github.io

export default {
  async fetch(request, env) {
    const origen = env.ORIGEN || 'https://marcrenye.github.io';
    const cors = {
      'Access-Control-Allow-Origin': origen,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    };
    const json = (dades, estat = 200) =>
      new Response(JSON.stringify(dades), { status: estat, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.headers.get('Origin') && request.headers.get('Origin') !== origen) return json({ error: 'origen no permès' }, 403);

    const url = new URL(request.url);

    if (request.method === 'POST' && (url.pathname === '/token' || url.pathname === '/refresh')) {
      let cos;
      try { cos = await request.json(); } catch { return json({ error: 'cos invàlid' }, 400); }
      const params = new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET });
      if (url.pathname === '/token') {
        if (!cos.code) return json({ error: 'falta el codi' }, 400);
        params.set('code', cos.code);
        params.set('grant_type', 'authorization_code');
      } else {
        if (!cos.refresh_token) return json({ error: 'falta la clau de renovació' }, 400);
        params.set('refresh_token', cos.refresh_token);
        params.set('grant_type', 'refresh_token');
      }
      const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', body: params });
      const d = await r.json();
      if (!r.ok) {
        // p. ex. «Authorization Error (client_secret invalid)»: diu quin camp ha fallat
        const detall = (d.errors || []).map((e) => `${e.field} ${e.code}`).join(', ');
        return json({ error: (d.message || 'error de l\'Strava') + (detall ? ` (${detall})` : '') }, r.status);
      }
      return json({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at,
        athlete: d.athlete ? { id: d.athlete.id, firstname: d.athlete.firstname } : undefined });
    }

    if (request.method === 'GET' && url.pathname.startsWith('/api/')) {
      const auth = request.headers.get('Authorization');
      if (!auth) return json({ error: 'falta la clau' }, 401);
      const desti = 'https://www.strava.com/api/v3/' + url.pathname.slice(5) + url.search;
      const r = await fetch(desti, { headers: { Authorization: auth } });
      return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    return json({ ok: true, servei: 'pla-fisic-strava' });
  },
};
