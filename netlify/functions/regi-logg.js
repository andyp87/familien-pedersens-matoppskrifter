// Besøkslogg for regi-porteføljen (nineofive.no/regi).
//
// POST { film, lenke }  → lagrer én linje: hva som ble åpnet, og hvilken
//                         personlig lenke (?g=navn) besøket kom fra.
// GET  + Bearer-token   → returnerer loggen. Databasen (RLS) slipper bare
//                         brukere i regi_logg_lesere gjennom.
//
// Lagrer bevisst INGEN IP-adresse, nettleserinfo eller cookies.
// URL og anon-nøkkel er offentlige (samme som i frontend); tilgangen styres
// av RLS-reglene i db/migration-07-regi-logg.sql.

const SUPABASE_URL = 'https://hfktoxmjudaopjsbvram.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhma3RveG1qdWRhb3Bqc2J2cmFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4MDAyNTUsImV4cCI6MjA5NTM3NjI1NX0.riZHTmNJpA0yDyzA6WHzFfVxtpf5z8aT-NCkuSEKSJQ';
const TABELL = SUPABASE_URL + '/rest/v1/regi_logg';

// Bare disse verdiene lagres. Alt annet avvises, så loggen ikke kan fylles med søppel.
const FILMER = new Set([
  'besok',
  '386304359', '224070604', '224073160', '314736929', '356646230', '356838118',
  '163810633', '421603190', '224074234', '224073189', '163810627', '353525947',
  '224073213', '258099945', '224073242', '224073291', '258098183'
]);
const ROBOT = /bot|crawl|spider|slurp|preview|monitor|headless|curl|wget/i;

exports.handler = async function (event) {
  if (event.httpMethod === 'POST') return lagre(event);
  if (event.httpMethod === 'GET') return les(event);
  return { statusCode: 405, body: 'Method Not Allowed' };
};

async function lagre(event) {
  const h = event.headers || {};
  if (ROBOT.test(h['user-agent'] || '')) return svar(204);
  let body = event.body || '';
  if (body.length > 400) return svar(400);
  if (event.isBase64Encoded) body = Buffer.from(body, 'base64').toString('utf8');

  let film, lenke;
  try { ({ film, lenke } = JSON.parse(body || '{}')); } catch (e) { return svar(400); }
  film = String(film || '');
  lenke = String(lenke || '').toLowerCase();
  if (!FILMER.has(film)) return svar(400);
  if (!/^[a-z0-9-]{0,24}$/.test(lenke)) lenke = '';

  try {
    const r = await fetch(TABELL, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON,
        Authorization: 'Bearer ' + SUPABASE_ANON,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ film: film, lenke: lenke })
    });
    return svar(r.ok ? 204 : 502);
  } catch (e) {
    return svar(502);
  }
}

async function les(event) {
  const h = event.headers || {};
  const token = (h.authorization || h.Authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return svar(401);

  try {
    const r = await fetch(TABELL + '?select=tid,film,lenke&order=tid.desc&limit=1000', {
      headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + token }
    });
    if (r.status === 401 || r.status === 403) return svar(401);
    if (!r.ok) return svar(502);
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: JSON.stringify(await r.json())
    };
  } catch (e) {
    return svar(502);
  }
}

function svar(kode) {
  return { statusCode: kode, headers: { 'Cache-Control': 'no-store' }, body: '' };
}
