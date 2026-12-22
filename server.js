// Nikolaus-Fahrplan: kleiner Server mit SQLite-Datenbank, ohne externe Abhängigkeiten.
'use strict';
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = +process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PASSWORD = process.env.APP_PASSWORD || '';
const TLS_CERT = process.env.TLS_CERT || '', TLS_KEY = process.env.TLS_KEY || '';
// The database holds names and addresses of families with children: never serve it without a password.
if (PASSWORD.length < 10) {
  console.error('APP_PASSWORD fehlt oder ist kürzer als 10 Zeichen. Bitte ein langes Passwort setzen, z. B. in der Datei .env (siehe README).');
  process.exit(1);
}
const NOMINATIM = (process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/, '');
const CONTACT = process.env.NOMINATIM_CONTACT || '';
// Road routes (OSRM API). Default: FOSSGIS server (Germany, light use, at most 1 request/s). ROUTING_URL=off disables it.
const ROUTING = (process.env.ROUTING_URL || '').trim().replace(/\/$/, '') || 'https://routing.openstreetmap.de/routed-car';
const ROUTING_ON = ROUTING !== 'off' && /^https?:\/\//.test(ROUTING);
if (ROUTING !== 'off' && !ROUTING_ON) console.warn('Hinweis: ROUTING_URL muss mit http:// oder https:// beginnen. Straßenrouten sind ausgeschaltet.');
else if (/^http:\/\//.test(ROUTING) && !/^http:\/\/(localhost|127\.|\[::1\]|[a-z0-9-]+(:\d+)?(\/|$))/i.test(ROUTING)) console.warn('Hinweis: ROUTING_URL ohne HTTPS. Die Koordinaten der Halte gehen unverschlüsselt über das Netz; http nur auf diesem Rechner oder im selben Docker-Netz verwenden.');
const ROUTING_FOSSGIS = ROUTING_ON && /^https:\/\/routing\.openstreetmap\.de\//.test(ROUTING + '/');
const UA = `nikolaus-fahrplan/1.0${CONTACT ? ' (' + CONTACT + ')' : ''}`;
const PUBLIC = path.join(__dirname, 'public');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';

fs.mkdirSync(DATA_DIR, { recursive: true });
let db;
try { db = new DatabaseSync(path.join(DATA_DIR, 'nikolaus.db')); }
catch (e) { console.error(`Datenbank in ${DATA_DIR} kann nicht geöffnet werden. Ist der Ordner beschreibbar (Benutzer node, UID 1000)?`); throw e; }
db.exec(`PRAGMA journal_mode=WAL;
PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS tours (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, date TEXT, data TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS geocache (q TEXT PRIMARY KEY, result TEXT, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS routecache (k TEXT PRIMARY KEY, result TEXT NOT NULL, at INTEGER NOT NULL);`);
// Cached road routes trace the families' houses: keep them at most 30 days and 200 rows (also cleared when a tour is deleted).
const ROUTE_TTL = 30 * 864e5;
function pruneRoutes() {
  db.prepare('DELETE FROM routecache WHERE at < ?').run(Date.now() - ROUTE_TTL);
  db.exec('DELETE FROM routecache WHERE k NOT IN (SELECT k FROM routecache ORDER BY at DESC LIMIT 200)');
}
pruneRoutes();
setInterval(pruneRoutes, 3600e3).unref();
if (!db.prepare('PRAGMA table_info(tours)').all().some(c => c.name === 'rev')) db.exec('ALTER TABLE tours ADD COLUMN rev INTEGER NOT NULL DEFAULT 0');
// Remarks after a visit live in their own table, so several phones can write them at once without conflicts.
db.exec('CREATE TABLE IF NOT EXISTS remarks (tour INTEGER NOT NULL, fam TEXT NOT NULL, text TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (tour, fam))');
// Times in ms, no content: 'backup' = last backup saved, 'deleted' = last time a tour or remark was deleted.
db.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL)');
const metaTime = k => db.prepare('SELECT v FROM meta WHERE k = ?').get(k)?.v ?? null;
const noteTime = (k, at) => db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = MAX(v, excluded.v)').run(k, at);
// Reminder: due when something changed since the last backup and that is over a week ago. Without any backup only
// tours with real families count, and the week starts when the first of them was created. Sample tours never count.
function backupStatus() {
  const last = metaTime('backup');
  const tours = db.prepare('SELECT data, created, updated FROM tours').all().map(t => { let d = null; try { d = JSON.parse(t.data); } catch {} return { ...t, sample: !!d?.sample, fams: Array.isArray(d?.fams) && d.fams.length > 0 }; }).filter(t => !t.sample);
  const real = tours.filter(t => t.fams);
  const newest = Math.max(metaTime('deleted') || 0, db.prepare('SELECT MAX(updated) AS at FROM remarks').get().at || 0, ...tours.map(t => t.updated));
  const changed = last == null ? real.length > 0 : newest > last;
  return { last, changed, due: changed && Date.now() - (last ?? Math.min(...real.map(t => t.created))) > 7 * 864e5 };
}
// Time of a backup as written in the file; null when missing or nonsense, never in the future.
const backupTime = v => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return t > 0 ? Math.min(t, Date.now()) : null; };
// Older tours kept remarks inside their data: move them over once and remove them from the data,
// otherwise a remark deleted later would come back with the next start.
function migrateRemarks() {
  for (const t of db.prepare('SELECT id, data FROM tours').all()) {
    let d; try { d = JSON.parse(t.data); } catch { continue; }
    const fams = Array.isArray(d?.fams) ? d.fams : [];
    const obj = f => f && typeof f === 'object';
    if (!fams.some(f => obj(f) && 'after' in f)) continue;
    for (const f of fams) if (obj(f) && f.id != null && f.after && String(f.after).trim()) db.prepare('INSERT OR IGNORE INTO remarks (tour, fam, text, updated) VALUES (?, ?, ?, ?)').run(t.id, String(f.id), String(f.after).trim().slice(0, 500), Date.now());
    // A family without id cannot get a row in remarks: leave its text where it is.
    d.fams = fams.map(f => { if (!obj(f) || f.id == null) return f; const { after, ...rest } = f; return rest; });
    db.prepare('UPDATE tours SET data = ? WHERE id = ?').run(JSON.stringify(d), t.id);
  }
}
migrateRemarks();
const remarksOf = id => Object.fromEntries(db.prepare('SELECT fam, text FROM remarks WHERE tour = ?').all(id).map(r => [r.fam, r.text]));
// Earlier remarks for the families of one tour, from at most the five most recent other tours.
function history(id) {
  const tours = db.prepare('SELECT id, name, date, data FROM tours WHERE id != ? AND id IN (SELECT DISTINCT tour FROM remarks) ORDER BY COALESCE(NULLIF(date, \'\'), created) DESC, id DESC LIMIT 5').all(id);
  const out = [];
  for (const t of tours) {
    let fams = []; try { fams = JSON.parse(t.data).fams || []; } catch {}
    fams = Array.isArray(fams) ? fams.filter(f => f && typeof f === 'object') : [];
    const byId = Object.fromEntries(fams.map(f => [f.id, f]));
    for (const r of db.prepare('SELECT fam, text FROM remarks WHERE tour = ?').all(t.id)) {
      const f = byId[r.fam]; if (f) out.push({ tour: t.id, tourName: t.name, fam: r.fam, name: f.name || '', addr: f.addr || '', text: r.text });
    }
  }
  return out;
}

// Security headers for every response. API answers and other files get a CSP that allows nothing;
// HTML pages get their own CSP from htmlCsp() below.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  // Origin only, so the map tile server still sees which site asks (OSM tile policy), but never a path.
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
// The page has one inline <script>; allow exactly that script by its hash, plus scripts from this server.
// Browsers hash the text after turning CRLF into LF, so do the same (e.g. a Windows checkout).
// Styles stay 'unsafe-inline': the page and Leaflet set style attributes in generated HTML.
function htmlCsp(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n?/g, '\n'), 'utf8').digest('base64')}'`);
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://tile.openstreetmap.org",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
};
// Errors carry a status and never the body text: a JSON error message may quote names and addresses.
const httpError = (status, msg) => Object.assign(new Error(msg), { status });
const readBody = (req, limit = 5e6) => new Promise((ok, fail) => {
  let n = 0; const chunks = [];
  req.on('data', c => { n += c.length; if (n > limit) { fail(httpError(413, 'Daten zu groß.')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { ok(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { fail(httpError(400, 'Ungültige Daten.')); } });
  req.on('error', () => fail(httpError(400, 'Übertragung abgebrochen.')));
});
// Tour data must be an object; remarks never live in it (they have their own table).
function tourData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw httpError(400, 'Ungültige Tourdaten.');
  if (Array.isArray(d.fams)) d.fams = d.fams.map(f => { if (!f || typeof f !== 'object') return f; const { after, ...rest } = f; return rest; });
  return JSON.stringify(d);
}
const summary = r => { let fams = 0, kids = 0, teams = 0; try { const d = JSON.parse(r.data); fams = d.fams?.length || 0; kids = (Array.isArray(d.fams) ? d.fams : []).reduce((a, f) => a + (+f?.kids || 0), 0); teams = d.teams?.length || 0; } catch {} return { id: r.id, name: r.name, date: r.date, created: r.created, updated: r.updated, rev: r.rev, fams, kids, teams }; };

function authorized(req) {
  const m = /^Basic (.+)$/.exec(req.headers.authorization || '');
  if (!m) return false;
  const pw = Buffer.from(m[1], 'base64').toString('utf8').split(':').slice(1).join(':');
  const a = crypto.createHash('sha256').update(pw).digest(), b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

// Slow down password guessing: after 10 wrong tries from one address, refuse that address for 15 minutes.
// IPv6 clients usually own a whole /64, so count the /64 as one address.
function lockKey(ip) {
  ip = String(ip).replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.split('%')[0].split('::');
  const h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = ip.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return full.slice(0, 4).map(g => parseInt(g, 16) || 0).map(g => g.toString(16)).join(':') + '::/64';
}
const failed = new Map();
const blocked = ip => { const f = failed.get(ip); return !!f && f.n >= 10 && Date.now() - f.at < 15 * 60e3; };
function noteFailure(ip) {
  const f = failed.get(ip);
  const fresh = !f || Date.now() - f.at > 15 * 60e3;
  failed.set(ip, { n: fresh ? 1 : f.n + 1, at: Date.now() });
  // Forget only expired entries; clearing everything would let someone with many addresses reset the lock.
  if (failed.size > 10000) for (const [k, v] of failed) if (Date.now() - v.at > 15 * 60e3) failed.delete(k);
  // Still too many (a flood of fresh addresses): drop the oldest, so memory stays bounded.
  while (failed.size > 10000) failed.delete(failed.keys().next().value);
}

// Address lookups are cached in the database. Drop every cached lookup that no tour needs any more,
// so deleted tours leave no addresses behind. Keys must match what the browser sends to /api/geocode.
function pruneGeocache() {
  const keep = new Set();
  const key = (a, o) => { a = String(a || ''); o = String(o || '').trim(); if (!a.trim()) return null; return (o && !/\d{5}/.test(a) ? a + ', ' + o : a).slice(0, 300).trim().toLowerCase(); };
  for (const t of db.prepare('SELECT data FROM tours').all()) {
    let d = {}; try { d = JSON.parse(t.data) || {}; } catch {}
    const ort = d.set?.ort || '';
    // Skip broken entries (e.g. from a damaged backup) instead of failing at every start.
    const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
    for (const f of list(d.fams)) {
      keep.add(key(f.addr, f.ort || ort));
      if (f.orig) keep.add(key(f.orig.addr, f.orig.ort || ort));
    }
    for (const tm of list(d.teams)) keep.add(key(tm.start, ort));
  }
  const del = db.prepare('DELETE FROM geocache WHERE q = ?');
  let n = 0;
  db.exec('BEGIN');
  try {
    for (const { q } of db.prepare('SELECT q FROM geocache').all()) if (q.startsWith('rev:') || !keep.has(q)) { del.run(q); n++; }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  if (n) db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  return n;
}
pruneGeocache();

// Nominatim allows at most one request per second: queue them, cache every answer.
let geoChain = Promise.resolve(), lastGeo = 0, geoQueued = 0;
function nominatim(key, url, pick) {
  const hit = db.prepare('SELECT result, at FROM geocache WHERE q = ?').get(key);
  if (hit && (hit.result !== 'null' || Date.now() - hit.at < 7 * 864e5)) { try { return Promise.resolve(JSON.parse(hit.result)); } catch {} }
  // At one lookup per second, a long queue only means waiting minutes; the page retries later anyway.
  if (geoQueued >= 50) return Promise.reject(httpError(503, 'Adresssuche ausgelastet.'));
  geoQueued++;
  const job = geoChain.then(async () => {
    const wait = lastGeo + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastGeo = Date.now();
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw httpError(502, 'Adresssuche nicht erreichbar.');
    const out = pick(await r.json());
    db.prepare('INSERT OR REPLACE INTO geocache (q, result, at) VALUES (?, ?, ?)').run(key, JSON.stringify(out), Date.now());
    return out;
  });
  geoChain = job.catch(() => {});
  return job.catch(e => { throw e.status ? e : httpError(502, 'Adresssuche nicht erreichbar.'); }).finally(() => { geoQueued--; });
}
function geocode(q) {
  return nominatim(q.trim().toLowerCase(), `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=1&accept-language=de&q=${encodeURIComponent(q)}`, j => {
    const h = j[0];
    return h ? { ll: [+(+h.lat).toFixed(6), +(+h.lon).toFixed(6)], q: h.address?.house_number ? 'ok' : 'street', road: h.address?.road || h.address?.pedestrian || '' } : null;
  });
}
// Address at a map point, e.g. after a marker was dragged. Cached per ~1 m grid cell.
function reverse(lat, lon) {
  const la = lat.toFixed(5), lo = lon.toFixed(5);
  return nominatim(`rev:${la},${lo}`, `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=de&lat=${la}&lon=${lo}`, h => {
    const a = h && h.address;
    if (!a) return null;
    return { road: a.road || a.pedestrian || a.footway || a.path || '', no: a.house_number || '', plz: a.postcode || '', city: a.city || a.town || a.village || a.municipality || '' };
  });
}

// Road route through the stops of one team, from an OSRM server. Only coordinates leave the server, no names or
// addresses. Answers are cached under a hash of the rounded points; the routing server gets at most one request per second.
let routeChain = Promise.resolve(), lastRoute = 0, routeQueued = 0;
const routeJobs = new Map(); // same route asked twice at once (two phones): one request upstream
function roadRoute(pts) {
  const p = pts.map(([la, lo]) => [+(+la).toFixed(5), +(+lo).toFixed(5)]);
  const key = crypto.createHash('sha256').update(JSON.stringify(p)).digest('hex');
  const hit = db.prepare('SELECT result FROM routecache WHERE k = ? AND at > ?').get(key, Date.now() - ROUTE_TTL);
  if (hit) { try { return Promise.resolve(JSON.parse(hit.result)); } catch {} }
  if (routeJobs.has(key)) return routeJobs.get(key);
  // At one request per second a longer queue only means long waits; the page falls back to straight lines.
  if (routeQueued >= 8) return Promise.reject(httpError(503, 'Routenberechnung ausgelastet.'));
  routeQueued++;
  const job = routeChain.then(async () => {
    const wait = lastRoute + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastRoute = Date.now();
    const r = await fetch(`${ROUTING}/route/v1/driving/${p.map(([la, lo]) => lo + ',' + la).join(';')}?overview=full&geometries=geojson&steps=false`,
      { headers: { 'User-Agent': UA }, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (+r.headers.get('content-length') > 5e6) throw httpError(502, 'Routenberechnung nicht erreichbar.');
    const text = await r.text();
    if (!r.ok || text.length > 5e6) throw httpError(502, 'Routenberechnung nicht erreichbar.');
    const j = JSON.parse(text), rt = j?.routes?.[0];
    const coords = rt?.geometry?.coordinates, legs = rt?.legs;
    if (j?.code !== 'Ok' || !Array.isArray(coords) || !Array.isArray(legs) || legs.length !== p.length - 1) throw httpError(502, 'Keine Route gefunden.');
    const num = v => typeof v === 'number' && Number.isFinite(v);
    const out = {
      line: coords.slice(0, 50000).filter(c => Array.isArray(c) && num(c[0]) && num(c[1])).map(([lo, la]) => [+la.toFixed(5), +lo.toFixed(5)]),
      legs: legs.map(l => num(l?.duration) && l.duration >= 0 ? Math.round(l.duration) : null),
      // Where the router put each stop on a drivable road (pedestrian lanes: the last metres are on foot).
      snap: Array.isArray(j.waypoints) && j.waypoints.length === p.length ? j.waypoints.map(w => Array.isArray(w?.location) && num(w.location[0]) && num(w.location[1]) ? [+w.location[1].toFixed(5), +w.location[0].toFixed(5)] : null) : null,
    };
    if (out.line.length < 2) throw httpError(502, 'Keine Route gefunden.');
    db.prepare('INSERT OR REPLACE INTO routecache (k, result, at) VALUES (?, ?, ?)').run(key, JSON.stringify(out), Date.now());
    return out;
  });
  routeChain = job.catch(() => {});
  const res = job.catch(e => { throw e.status ? e : httpError(502, 'Routenberechnung nicht erreichbar.'); }).finally(() => { routeQueued--; routeJobs.delete(key); });
  routeJobs.set(key, res);
  return res;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

// Behind a reverse proxy every request comes from the proxy's address. With TRUST_PROXY=1 the address the
// proxy appended last to X-Forwarded-For counts instead, so one guesser cannot lock everybody out.
// Only a proxy on this machine or in the local/Docker network may say who the client is; the port must then
// not be reachable from elsewhere, or anyone could send a made-up X-Forwarded-For (see README, PUBLISH).
const fromLocalNet = a => /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) || a === '::1' || /^f[cd]/i.test(a);
const clientIp = req => {
  if (TRUST_PROXY && fromLocalNet(req.socket.remoteAddress || '')) { const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean); if (xff.length) return xff[xff.length - 1]; }
  return req.socket.remoteAddress || '';
};
// The browser sends the saved password with every request to this site, also when another website triggers it.
// Writing requests therefore must come from this page itself: JSON only (a plain HTML form cannot send it,
// and fetch from elsewhere needs a CORS preflight this server never answers) and not marked cross-site.
function sameOriginWrite(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return false;
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.headers.origin;
  if (origin) {
    // A reverse proxy may rewrite Host; then the name the browser used is in X-Forwarded-Host.
    const hosts = [req.headers.host, TRUST_PROXY && String(req.headers['x-forwarded-host'] || '').split(',')[0].trim()].filter(Boolean);
    try { if (!hosts.includes(new URL(origin).host)) return false; } catch { return false; }
  }
  return true;
}

const handler = async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  if (TLS_CERT) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  if (req.url === '/api/health') { try { db.prepare('SELECT 1').get(); return send(res, 200, { ok: true }); } catch { return send(res, 500, { ok: false }); } }
  const ip = lockKey(clientIp(req));
  if (blocked(ip)) return send(res, 429, 'Zu viele falsche Passwörter. Bitte in 15 Minuten erneut versuchen.', 'text/plain; charset=utf-8');
  if (!authorized(req)) {
    if (req.headers.authorization) noteFailure(ip);
    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Nikolaus-Fahrplan", charset="UTF-8"' }); return res.end('Passwort erforderlich');
  }
  failed.delete(ip);
  if (!sameOriginWrite(req)) return send(res, 403, { error: 'Anfrage von fremder Seite abgelehnt.' });
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, { error: 'Ungültige Adresse.' }); }
  const p = url.pathname;
  try {
    if (p === '/api/tours' && req.method === 'GET')
      return send(res, 200, db.prepare('SELECT * FROM tours ORDER BY updated DESC').all().map(summary));
    if (p === '/api/tours' && req.method === 'POST') {
      const b = await readBody(req); const now = Date.now();
      const r = db.prepare('INSERT INTO tours (name, date, data, created, updated) VALUES (?, ?, ?, ?, ?)')
        .run(String(b.name || 'Neue Tour').slice(0, 120), String(b.date || '').slice(0, 20), tourData(b.data || {}), now, now);
      return send(res, 201, { id: Number(r.lastInsertRowid) });
    }
    const rm = /^\/api\/tours\/(\d+)\/remarks\/([\w-]{1,40})$/.exec(p);
    if (rm && req.method === 'PUT') {
      const tour = +rm[1], fam = rm[2], text = String((await readBody(req)).text || '').trim().slice(0, 500);
      if (!db.prepare('SELECT 1 FROM tours WHERE id = ?').get(tour)) return send(res, 404, { error: 'not found' });
      if (text) db.prepare('INSERT OR REPLACE INTO remarks (tour, fam, text, updated) VALUES (?, ?, ?, ?)').run(tour, fam, text, Date.now());
      else if (db.prepare('DELETE FROM remarks WHERE tour = ? AND fam = ?').run(tour, fam).changes) noteTime('deleted', Date.now());
      return send(res, 200, { ok: true });
    }
    const m = /^\/api\/tours\/(\d+)$/.exec(p);
    if (m) {
      const id = +m[1];
      if (req.method === 'GET') { const r = db.prepare('SELECT * FROM tours WHERE id = ?').get(id); return r ? send(res, 200, { ...summary(r), data: JSON.parse(r.data), remarks: remarksOf(id), history: history(id) }) : send(res, 404, { error: 'not found' }); }
      if (req.method === 'PUT') {
        const b = await readBody(req);
        const row = db.prepare('SELECT rev FROM tours WHERE id = ?').get(id);
        if (!row) return send(res, 404, { error: 'not found' });
        // Data writes must carry the revision they were based on; a stale one means someone else saved in between.
        const data = b.data != null ? tourData(b.data) : null;
        if (data && !Number.isInteger(b.base)) return send(res, 400, { error: 'Revision fehlt.' });
        if (data && b.base !== row.rev) return send(res, 409, { error: 'conflict', rev: row.rev });
        const rev = data ? row.rev + 1 : row.rev;
        db.prepare('UPDATE tours SET name = COALESCE(?, name), date = COALESCE(?, date), data = COALESCE(?, data), rev = ?, updated = ? WHERE id = ?')
          .run(b.name != null ? String(b.name).slice(0, 120) : null, b.date != null ? String(b.date).slice(0, 20) : null, data, rev, Date.now(), id);
        return send(res, 200, { ok: true, rev });
      }
      if (req.method === 'DELETE') {
        db.exec('BEGIN');
        try { db.prepare('DELETE FROM tours WHERE id = ?').run(id); db.prepare('DELETE FROM remarks WHERE tour = ?').run(id); noteTime('deleted', Date.now()); db.exec('COMMIT'); }
        catch (e) { db.exec('ROLLBACK'); throw e; }
        db.exec('DELETE FROM routecache'); pruneGeocache(); return send(res, 200, { ok: true });
      }
    }
    // POST, so only the page itself can fetch it (sameOriginWrite) and it gets encrypted there before saving;
    // opening the address in the browser does not download an unencrypted file.
    if (p === '/api/backup' && req.method === 'POST') {
      return send(res, 200, { app: 'nikolaus-fahrplan', version: 1, exported: new Date().toISOString(),
        tours: db.prepare('SELECT * FROM tours ORDER BY id').all(), remarks: db.prepare('SELECT * FROM remarks').all(), geocache: db.prepare('SELECT * FROM geocache').all() });
    }
    // The page reports a backup only after encrypting it worked; `exported` is the time from the backup itself.
    if (p === '/api/backup' && req.method === 'PUT') {
      const at = backupTime((await readBody(req, 1e3))?.exported);
      if (at == null) return send(res, 400, { error: 'Zeitpunkt fehlt.' });
      noteTime('backup', at);
      return send(res, 200, backupStatus());
    }
    if (p === '/api/backup/status' && req.method === 'GET') return send(res, 200, backupStatus());
    if (p === '/api/restore' && req.method === 'POST') {
      const b = await readBody(req, 100e6);
      if (b.app !== 'nikolaus-fahrplan' || !Array.isArray(b.tours)) return send(res, 400, { error: 'Das ist keine Sicherung des Nikolaus-Fahrplans.' });
      for (const t of b.tours) if (!Number.isInteger(t.id) || typeof t.name !== 'string' || typeof t.data !== 'string') return send(res, 400, { error: 'Die Sicherung ist beschädigt.' });
      db.exec('BEGIN');
      try {
        db.exec('DELETE FROM tours; DELETE FROM geocache; DELETE FROM remarks; DELETE FROM routecache;');
        const ins = db.prepare('INSERT INTO tours (id, name, date, data, created, updated, rev) VALUES (?, ?, ?, ?, ?, ?, ?)');
        for (const t of b.tours) { JSON.parse(t.data); ins.run(t.id, t.name, t.date || '', t.data, +t.created || Date.now(), +t.updated || Date.now(), (+t.rev || 0) + 1); }
        const g = db.prepare('INSERT OR REPLACE INTO geocache (q, result, at) VALUES (?, ?, ?)');
        for (const r of b.geocache || []) if (r && typeof r.q === 'string' && typeof r.result === 'string') { try { JSON.parse(r.result); } catch { continue; } g.run(r.q, r.result, +r.at || Date.now()); }
        const rr = db.prepare('INSERT OR REPLACE INTO remarks (tour, fam, text, updated) VALUES (?, ?, ?, ?)');
        for (const r of b.remarks || []) if (Number.isInteger(r.tour) && typeof r.fam === 'string' && typeof r.text === 'string') rr.run(r.tour, r.fam, r.text, +r.updated || Date.now());
        // From here on the file just restored is the last backup.
        const at = backupTime(b.exported);
        db.exec('DELETE FROM meta');
        if (at != null) noteTime('backup', at);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); return send(res, 400, { error: 'Die Sicherung ist beschädigt.' }); }
      migrateRemarks(); pruneGeocache();
      return send(res, 200, { ok: true, tours: b.tours.length });
    }
    if (p === '/api/geocode') {
      const q = String(url.searchParams.get('q') || '').slice(0, 300);
      if (!q.trim()) return send(res, 400, { error: 'q fehlt' });
      return send(res, 200, { result: await geocode(q) });
    }
    if (p === '/api/reverse') {
      const la = url.searchParams.get('lat'), lo = url.searchParams.get('lon'), lat = +la, lon = +lo;
      if (!la || !lo || !(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return send(res, 400, { error: 'lat/lon fehlt' });
      return send(res, 200, { result: await reverse(lat, lon) });
    }
    // POST: the points are close to the families' addresses and stay out of URLs and logs.
    if (p === '/api/route' && req.method === 'POST') {
      if (!ROUTING_ON) return send(res, 404, { error: 'Straßenrouten sind ausgeschaltet.' });
      const b = await readBody(req, 20e3);
      const pts = b && Array.isArray(b.pts) ? b.pts : null;
      const ok = a => Array.isArray(a) && a.length === 2 && typeof a[0] === 'number' && typeof a[1] === 'number' && Math.abs(a[0]) <= 90 && Math.abs(a[1]) <= 180;
      if (!pts || pts.length < 2 || pts.length > 100 || !pts.every(ok)) return send(res, 400, { error: 'Ungültige Punkte.' });
      return send(res, 200, { result: await roadRoute(pts) });
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method' });
    let rel;
    try { rel = p === '/' ? '/index.html' : decodeURIComponent(p); } catch { return send(res, 400, 'Ungültige Adresse', 'text/plain; charset=utf-8'); }
    const file = path.join(PUBLIC, path.normalize(rel));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
    fs.readFile(file, (err, buf) => {
      if (err) return send(res, 404, 'Nicht gefunden', 'text/plain; charset=utf-8');
      const type = MIME[path.extname(file)] || 'application/octet-stream';
      if (!type.startsWith('text/html')) return send(res, 200, buf, type);
      const html = buf.toString('utf8');
      res.setHeader('Content-Security-Policy', htmlCsp(html));
      // Tells the page it comes from this server, so it never falls back to keeping data only in the browser.
      send(res, 200, html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="nikolaus-server" content="1">' + (ROUTING_ON ? `\n<meta name="nikolaus-routing" content="${ROUTING_FOSSGIS ? 'fossgis' : '1'}">` : '')), type);
    });
  } catch (e) {
    if (e.status) return send(res, e.status, { error: e.message });
    // Log only the kind of error and the route: messages of parse errors may quote family data.
    console.error(`Serverfehler bei ${req.method} ${p}: ${e.name}${e.code ? ' ' + e.code : ''}`);
    send(res, 500, { error: 'Serverfehler' });
  }
};
let server, pq = false;
if (TLS_CERT || TLS_KEY) {
  let tls;
  try { tls = { cert: fs.readFileSync(TLS_CERT), key: fs.readFileSync(TLS_KEY) }; }
  catch (e) { console.error(`Zertifikat (TLS_CERT) oder Schlüssel (TLS_KEY) kann nicht gelesen werden: ${e.message}`); process.exit(1); }
  // TLS 1.3 only. Key exchange prefers the hybrid post-quantum group X25519MLKEM768 (ML-KEM-768 plus X25519),
  // so recorded traffic stays safe against later quantum computers; older clients fall back to X25519 or P-256.
  const opts = { ...tls, minVersion: 'TLSv1.3', ecdhCurve: 'X25519MLKEM768:X25519:P-256:P-384' };
  try { server = https.createServer(opts, handler); pq = true; }
  catch (e) {
    console.warn(`Hinweis: Diese Node.js-Version kann keinen Post-Quanten-Schlüsselaustausch (${e.message}). Bitte Node.js 24 oder neuer verwenden.`);
    server = https.createServer({ ...tls, minVersion: 'TLSv1.3' }, handler);
  }
} else server = http.createServer(handler);
server.listen(PORT, () => {
  console.log(`Nikolaus-Fahrplan läuft auf ${TLS_CERT ? 'https' : 'http'}://localhost:${PORT} (mit Passwort${pq ? ', HTTPS mit Post-Quanten-Schlüsselaustausch' : ''})`);
  if (!TLS_CERT) console.warn('Hinweis: ohne HTTPS. Das ist nur hinter einem Reverse Proxy mit HTTPS in Ordnung (z. B. Caddy oder Traefik), sonst bitte TLS_CERT und TLS_KEY setzen.');
});
const stop = () => server.close(() => { db.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
// Last safety net: one bad request must not take the server down for every phone. Log no details (privacy).
process.on('unhandledRejection', e => console.error(`Unerwarteter Fehler: ${e?.name || e}`));
