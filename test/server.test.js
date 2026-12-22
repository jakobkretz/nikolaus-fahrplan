// Server tests without dependencies: start server.js with an empty temporary data folder and a stub
// in place of Nominatim and the routing server (OSRM), then talk to it over HTTP. Run with `npm test`. Only made-up data.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const SERVER = path.join(__dirname, '..', 'server.js');
const PASSWORD = 'test-passwort-' + crypto.randomBytes(6).toString('hex');
const AUTH = 'Basic ' + Buffer.from('x:' + PASSWORD).toString('base64');
const JSON_HDR = { 'Content-Type': 'application/json' };

const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });

// Stub for Nominatim (every address is found, every point has a road) and OSRM (straight legs of 60 s each).
let stub, stubUrl, stubHits = 0, routeHits = [];
function startStub() {
  return new Promise(ok => {
    stub = http.createServer((req, res) => {
      stubHits++;
      res.setHeader('Content-Type', 'application/json');
      if (req.url.startsWith('/route/v1/driving/')) {
        routeHits.push({ url: req.url, ua: req.headers['user-agent'] });
        const pts = decodeURIComponent(req.url.slice(18).split('?')[0]).split(';').map(s => s.split(',').map(Number));
        if (pts[0][0] === 0) { res.statusCode = 500; return res.end('{}'); } // a point at lon 0 makes the stub fail
        if (pts[0][0] === 1) return res.end(JSON.stringify({ code: 'NoRoute', routes: [] })); // lon 1: no route
        return res.end(JSON.stringify({ code: 'Ok', waypoints: pts.map(q => ({ location: q })), routes: [{ geometry: { coordinates: pts }, legs: pts.slice(1).map(() => ({ duration: 60.4 })) }] }));
      }
      if (req.url.startsWith('/reverse')) return res.end(JSON.stringify({ address: { road: 'Teststraße', house_number: '1', postcode: '12345', village: 'Testdorf' } }));
      res.end(JSON.stringify([{ lat: '50.1', lon: '8.1', address: { house_number: '1', road: 'Teststraße' } }]));
    }).listen(0, () => { stubUrl = `http://127.0.0.1:${stub.address().port}`; ok(); });
  });
}

// Every started server, so after() can stop them even when a test failed half-way.
const running = new Set();

// Start server.js; returns { base, log(), stop() }. `prepare(dir)` may create a database first.
async function startServer(prepare, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nikolaus-test-'));
  if (prepare) prepare(dir);
  const port = await freePort();
  let out = '';
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', SERVER], {
    env: { PATH: process.env.PATH, APP_PASSWORD: PASSWORD, PORT: String(port), DATA_DIR: dir, NOMINATIM_URL: stubUrl, ROUTING_URL: stubUrl, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', d => { out += d; });
  child.stderr.on('data', d => { out += d; });
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('Server startet nicht:\n' + out)), 10000);
      const check = () => { if (out.includes('läuft auf')) { clearTimeout(t); ok(); } };
      child.stdout.on('data', check);
      child.on('exit', code => { clearTimeout(t); fail(new Error(`Server beendet (${code}):\n${out}`)); });
    });
  } catch (e) { child.kill('SIGKILL'); fs.rmSync(dir, { recursive: true, force: true }); throw e; }
  // Stops the server and deletes its data folder, unless `keep` (to start again on the same data).
  const stop = keep => new Promise(ok => {
    child.removeAllListeners('exit');
    if (child.exitCode !== null || child.signalCode !== null) return ok(); // already gone, e.g. crashed
    child.once('exit', ok); child.kill('SIGTERM');
  })
    .then(() => { running.delete(handle); if (!keep) fs.rmSync(dir, { recursive: true, force: true }); });
  const handle = { base: `http://127.0.0.1:${port}`, port, dir, log: () => out, stop, child };
  running.add(handle);
  return handle;
}

// Plain request with a raw path (fetch would normalise paths like `//` or `/../`).
function raw(port, method, rawPath, headers = {}, body) {
  return new Promise((ok, fail) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: rawPath, headers }, res => {
      let data = ''; res.on('data', c => { data += c; }); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', fail);
    if (body) req.write(body);
    req.end();
  });
}

let srv;
const api = (p, opts = {}) => fetch(srv.base + p, { ...opts, headers: { Authorization: AUTH, ...(opts.body ? JSON_HDR : {}), ...opts.headers } });
const json = async (p, opts) => { const r = await api(p, opts); return { status: r.status, body: await r.json().catch(() => null) }; };
const send = (method, p, body, headers) => json(p, { method, body: JSON.stringify(body), headers });

before(async () => { await startStub(); srv = await startServer(); });
after(async () => { await Promise.all([...running].map(s => s.stop())); stub.close(); });

test('health answers without password and checks the database', async () => {
  const r = await fetch(srv.base + '/api/health');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
});

test('everything else needs the password', async () => {
  assert.equal((await fetch(srv.base + '/')).status, 401);
  assert.equal((await fetch(srv.base + '/api/tours')).status, 401);
  assert.equal((await api('/api/tours')).status, 200);
});

test('security headers on API answers and a CSP with the hash of the inline script on the page', async () => {
  const a = await api('/api/tours');
  assert.equal(a.headers.get('x-frame-options'), 'DENY');
  assert.equal(a.headers.get('x-content-type-options'), 'nosniff');
  assert.match(a.headers.get('content-security-policy'), /default-src 'none'/);

  const r = await api('/');
  const html = await r.text();
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /frame-ancestors 'none'/);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length >= 1, 'inline script expected');
  for (const m of scripts) {
    const hash = crypto.createHash('sha256').update(m[1]).digest('base64');
    assert.ok(csp.includes(`'sha256-${hash}'`), 'CSP must allow the inline script');
  }
  // Marks pages from this server, so the page never falls back to keeping data only in the browser.
  assert.match(html, /<meta name="nikolaus-server" content="1">/);
});

test('writes from other sites are refused (CSRF)', async () => {
  const body = JSON.stringify({ name: 'X' });
  assert.equal((await api('/api/tours', { method: 'POST', body, headers: { 'Content-Type': 'text/plain' } })).status, 403);
  assert.equal((await api('/api/tours', { method: 'POST', body, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await api('/api/tours', { method: 'POST', body, headers: { Origin: 'https://fremd.example' } })).status, 403);
  assert.equal((await api('/api/tours', { method: 'POST', body: JSON.stringify({ name: 'Von hier' }), headers: { Origin: srv.base, 'Sec-Fetch-Site': 'same-origin' } })).status, 201);
  const names = (await json('/api/tours')).body.map(t => t.name);
  assert.ok(!names.includes('X'), 'a refused request created a tour');
});

test('bad requests answer 400 and do not crash the server', async () => {
  assert.equal((await raw(srv.port, 'GET', '//', { Authorization: AUTH })).status, 400);
  assert.equal((await raw(srv.port, 'GET', '/%E0%A4%A', { Authorization: AUTH })).status, 400);
  assert.equal((await api('/api/tours')).status, 200, 'server still running');
});

test('only files from public/ are served', async () => {
  assert.equal((await raw(srv.port, 'GET', '/vendor/leaflet.css', { Authorization: AUTH })).status, 200, 'positive control');
  // URL parsing removes plain dot segments, and path.normalize keeps an absolute path inside "/" even after
  // decoding %2f; every variant ends up as /server.js inside public/ (404). The folder check stays as a backstop.
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/..%2fserver.js', '/..%2f..%2fetc%2fpasswd', '/%2e%2e%5cserver.js']) {
    const r = await raw(srv.port, 'GET', p, { Authorization: AUTH });
    assert.equal(r.status, 404, p);
    assert.ok(!r.body.includes("'use strict'") && !r.body.includes('root:'), `${p} must not return a file outside public/`);
  }
});

test('invalid JSON answers 400 and its content never reaches the log', async () => {
  const s = await startServer();
  // A short body that is not JSON: V8 quotes such text in its error message.
  const secret = 'Familie Geheimname';
  for (const body of [secret, `{"name":"${secret}","data":{"fams":[`]) {
    const r = await raw(s.port, 'POST', '/api/tours', { Authorization: AUTH, ...JSON_HDR }, body);
    assert.equal(r.status, 400);
  }
  const notObject = await raw(s.port, 'POST', '/api/tours', { Authorization: AUTH, ...JSON_HDR }, JSON.stringify({ data: secret }));
  assert.equal(notObject.status, 400);
  await s.stop(); // all output has arrived once the process has ended
  assert.ok(!s.log().includes(secret), 'family data in the server log');
});

test('saving a tour needs the current revision (no silent overwrite)', async () => {
  const { body: { id } } = await send('POST', '/api/tours', { name: 'Revisionen', data: {} });
  assert.equal((await send('PUT', `/api/tours/${id}`, { data: { fams: [] } })).status, 400, 'without base');
  const ok = await send('PUT', `/api/tours/${id}`, { data: { fams: [] }, base: 0 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.rev, 1);
  const stale = await send('PUT', `/api/tours/${id}`, { data: { fams: [] }, base: 0 });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.rev, 1);
});

test('remarks live in their own table and survive saving the tour', async () => {
  const { body: { id } } = await send('POST', '/api/tours', { name: 'Anmerkungen', data: { fams: [{ id: 'f1', name: 'Familie Test', after: 'darf nicht in data landen' }] } });
  assert.equal((await send('PUT', `/api/tours/${id}/remarks/f1`, { text: 'nicht geöffnet' })).status, 200);
  assert.equal((await send('PUT', `/api/tours/${id}`, { data: { fams: [{ id: 'f1', name: 'Familie Test', after: 'alt' }] }, base: 0 })).status, 200);
  const t = await json(`/api/tours/${id}`);
  assert.deepEqual(t.body.remarks, { f1: 'nicht geöffnet' });
  assert.ok(!('after' in t.body.data.fams[0]), 'remark text must not be stored in the tour data');
  assert.equal((await send('PUT', `/api/tours/${id}/remarks/f1`, { text: '' })).status, 200);
  assert.deepEqual((await json(`/api/tours/${id}`)).body.remarks, {});
});

test('backup only by POST from the page, and restore brings everything back', async () => {
  assert.equal((await api('/api/backup')).status, 404, 'GET must not hand out an unencrypted file');
  const { body: { id } } = await send('POST', '/api/tours', { name: 'Sicherung', data: { fams: [{ id: 'b1', name: 'Familie Backup' }] } });
  await send('PUT', `/api/tours/${id}/remarks/b1`, { text: 'Hund im Garten' });
  const backup = (await send('POST', '/api/backup', {})).body;
  assert.equal(backup.app, 'nikolaus-fahrplan');

  await api(`/api/tours/${id}`, { method: 'DELETE', headers: JSON_HDR });
  assert.equal((await json(`/api/tours/${id}`)).status, 404);

  const r = await send('POST', '/api/restore', backup);
  assert.equal(r.status, 200);
  const t = await json(`/api/tours/${id}`);
  assert.equal(t.body.name, 'Sicherung');
  assert.deepEqual(t.body.remarks, { b1: 'Hund im Garten' });
  assert.equal((await send('POST', '/api/restore', { app: 'etwas anderes', tours: [] })).status, 400);
});

test('backup reminder: due only for real families, changed since a backup older than a week', async () => {
  const day = 864e5, now = Date.now();
  const ins = (db, name, data, at) => db.prepare('INSERT INTO tours (name, date, data, created, updated) VALUES (?, ?, ?, ?, ?)').run(name, '', JSON.stringify(data), at, at);
  const old = await startServer(dir => {
    const db = new DatabaseSync(path.join(dir, 'nikolaus.db'));
    db.exec('CREATE TABLE tours (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, date TEXT, data TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)');
    ins(db, 'Beispiel', { sample: true, fams: [{ id: 'a' }] }, now - 30 * day); ins(db, 'Leer', { fams: [] }, now - 30 * day);
    db.close();
  });
  const call = async (method, url, body) => { const r = await fetch(old.base + url, { method, headers: { ...JSON_HDR, Authorization: AUTH }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  const status = async () => (await call('GET', '/api/backup/status')).body;
  assert.deepEqual(await status(), { last: null, changed: false, due: false }, 'sample and empty tours need no backup');

  const { body: { id } } = await call('POST', '/api/tours', { name: 'Echt', data: { fams: [{ id: 'f1' }] } });
  assert.deepEqual(await status(), { last: null, changed: true, due: false }, 'a new tour gets a week');
  // Fetching alone does not count: encrypting or saving may still fail.
  const backup = (await call('POST', '/api/backup', {})).body;
  assert.equal((await status()).last, null);

  const weekOld = new Date(now - 8 * day).toISOString();
  assert.deepEqual((await call('PUT', '/api/backup', { exported: weekOld })).body, { last: now - 8 * day, changed: true, due: true });
  await new Promise(r => setTimeout(r, 5));
  const done = (await call('PUT', '/api/backup', { exported: new Date().toISOString() })).body;
  assert.equal(done.changed, false); assert.equal(done.due, false);
  assert.equal((await call('PUT', '/api/backup', { exported: weekOld })).body.last, done.last, 'an older report never moves it back');
  assert.ok((await call('PUT', '/api/backup', { exported: '2999-01-01T00:00:00Z' })).body.last <= Date.now(), 'never in the future');
  for (const exported of [undefined, 5, 'gestern']) assert.equal((await call('PUT', '/api/backup', { exported })).status, 400);
  await new Promise(r => setTimeout(r, 5));
  await call('PUT', `/api/tours/${id}/remarks/f1`, { text: 'Hund' });
  assert.equal((await status()).changed, true, 'a remark is a change');
  // Whatever the backup still contains but the app no longer does is a change as well.
  const saved = async () => { await new Promise(r => setTimeout(r, 5)); const s = (await call('PUT', '/api/backup', { exported: new Date().toISOString() })).body; await new Promise(r => setTimeout(r, 5)); return s.changed; };
  assert.equal(await saved(), false);
  await call('PUT', `/api/tours/${id}/remarks/f1`, { text: '' });
  assert.equal((await status()).changed, true, 'deleting a remark');
  assert.equal(await saved(), false);
  await call('PUT', `/api/tours/${id}`, { data: { fams: [] }, base: 0 });
  assert.equal((await status()).changed, true, 'removing the last family');
  assert.equal(await saved(), false);
  await call('DELETE', `/api/tours/${id}`);
  assert.equal((await status()).changed, true, 'deleting the last real tour');

  assert.equal((await call('POST', '/api/restore', { ...backup, exported: weekOld })).status, 200);
  assert.equal((await status()).last, now - 8 * day, 'the restored file is now the last backup');
  assert.equal((await fetch(old.base + '/api/backup/status')).status, 401);
});

test('deleting a tour removes its remarks and its address lookups, but keeps those another tour needs', async () => {
  const fam = (id, addr) => ({ id, name: 'Familie ' + id, addr, ort: '12345 Testdorf' });
  const a = (await send('POST', '/api/tours', { name: 'A', data: { fams: [fam('a1', 'Gemeinsame Str. 1')] } })).body.id;
  const b = (await send('POST', '/api/tours', { name: 'B', data: { fams: [fam('b1', 'Gemeinsame Str. 1'), fam('b2', 'Nur-B-Weg 2')] } })).body.id;
  // The page asks with "<address>, <ort>"; the server caches that key in lower case.
  for (const q of ['Gemeinsame Str. 1, 12345 Testdorf', 'Nur-B-Weg 2, 12345 Testdorf']) assert.equal((await json('/api/geocode?q=' + encodeURIComponent(q))).status, 200);
  await send('PUT', `/api/tours/${b}/remarks/b2`, { text: 'nur in B' });

  assert.equal((await api(`/api/tours/${b}`, { method: 'DELETE', headers: JSON_HDR })).status, 200);
  const backup = (await send('POST', '/api/backup', {})).body;
  const keys = backup.geocache.map(g => g.q);
  assert.ok(keys.includes('gemeinsame str. 1, 12345 testdorf'), 'still needed by tour A');
  assert.ok(!keys.includes('nur-b-weg 2, 12345 testdorf'), 'only tour B needed it');
  assert.ok(!backup.remarks.some(r => r.tour === b), 'remarks of the deleted tour are gone');
  await api(`/api/tours/${a}`, { method: 'DELETE', headers: JSON_HDR });
});

test('address lookups are cached: the same address goes to Nominatim only once', async () => {
  const q = encodeURIComponent('Cachegasse 7, 12345 Testdorf');
  const before = stubHits;
  assert.equal((await json('/api/geocode?q=' + q)).status, 200);
  assert.equal((await json('/api/geocode?q=' + q)).status, 200);
  assert.equal(stubHits - before, 1);
  assert.equal((await json('/api/reverse?lat=500&lon=8')).status, 400);
});

test('road routes: only coordinates go to the routing server, answers are cached, bad input is refused', async () => {
  const pts = [[50.10001, 8.10001], [50.10102, 8.10203], [50.10304, 8.10405]];
  const before = routeHits.length;
  const r = await send('POST', '/api/route', { pts, name: 'Familie Test' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.result.legs, [60, 60]);
  assert.deepEqual(r.body.result.line[0], [50.10001, 8.10001], 'line comes back as [lat, lon]');
  assert.deepEqual(r.body.result.snap, pts, 'stops on the road, as [lat, lon]');
  assert.equal(routeHits.length - before, 1);
  const hit = routeHits[routeHits.length - 1];
  assert.match(hit.url, /^\/route\/v1\/driving\/8\.10001,50\.10001;8\.10203,50\.10102;8\.10405,50\.10304\?/, 'lon,lat pairs only');
  assert.ok(!/Familie|Test/.test(hit.url), 'no names leave the server');
  assert.match(hit.ua, /^nikolaus-fahrplan\//);
  assert.equal((await send('POST', '/api/route', { pts })).status, 200);
  assert.equal(routeHits.length - before, 1, 'second request comes from the cache');

  assert.equal((await send('POST', '/api/route', { pts: [[50, 8]] })).status, 400);
  assert.equal((await send('POST', '/api/route', { pts: [[95, 8], [50, 8]] })).status, 400);
  assert.equal((await send('POST', '/api/route', { pts: [['50', 8], [50, 8]] })).status, 400);
  assert.equal((await send('POST', '/api/route', { pts: Array.from({ length: 101 }, () => [50, 8]) })).status, 400);
  assert.equal((await api('/api/route', { method: 'POST', body: JSON.stringify({ pts }), headers: { 'Content-Type': 'text/plain' } })).status, 403);
  assert.equal((await fetch(srv.base + '/api/route', { method: 'POST', body: JSON.stringify({ pts }), headers: JSON_HDR })).status, 401);
  const bad = await send('POST', '/api/route', { pts: [[50, 0], [50.1, 8]] });
  assert.equal(bad.status, 502);
  assert.equal(typeof bad.body.error, 'string');
  assert.equal((await send('POST', '/api/route', { pts: [[50, 1], [50.1, 8]] })).status, 502, 'no route found');
  assert.equal((await send('POST', '/api/route', {})).status, 400);
  assert.equal((await send('POST', '/api/route', { pts: [[50, 8, 1], [50.1, 8]] })).status, 400);

  // Two phones asking for the same new route at once: one request upstream.
  const same = [[50.2, 8.2], [50.21, 8.21]], n0 = routeHits.length;
  const both = await Promise.all([send('POST', '/api/route', { pts: same }), send('POST', '/api/route', { pts: same })]);
  assert.deepEqual(both.map(r => r.status), [200, 200]);
  assert.equal(routeHits.length - n0, 1);

  // Deleting a tour clears all cached routes (they trace the families' houses).
  const id = (await send('POST', '/api/tours', { name: 'Weg', data: {} })).body.id;
  await api(`/api/tours/${id}`, { method: 'DELETE', headers: JSON_HDR });
  const n1 = routeHits.length;
  await send('POST', '/api/route', { pts });
  assert.equal(routeHits.length - n1, 1, 'asked again after the cache was cleared');

  // Restoring a backup clears cached routes as well (they are not part of the backup).
  const backup = (await send('POST', '/api/backup', {})).body;
  assert.ok(!('routecache' in backup));
  assert.equal((await send('POST', '/api/restore', backup)).status, 200);
  await send('POST', '/api/route', { pts });
  assert.equal(routeHits.length - n1, 2, 'asked again after a restore');
});

test('cached road routes older than 30 days are not used', async () => {
  const pts = [[50.3, 8.3], [50.31, 8.31]];
  const key = crypto.createHash('sha256').update(JSON.stringify(pts)).digest('hex');
  const old = await startServer(dir => {
    const d = new DatabaseSync(path.join(dir, 'nikolaus.db'));
    d.exec('CREATE TABLE routecache (k TEXT PRIMARY KEY, result TEXT NOT NULL, at INTEGER NOT NULL)');
    d.prepare('INSERT INTO routecache (k, result, at) VALUES (?, ?, ?)').run(key, JSON.stringify({ line: [[1, 1], [2, 2]], legs: [999] }), Date.now() - 31 * 864e5);
    d.close();
  });
  try {
    const n0 = routeHits.length;
    const r = await fetch(old.base + '/api/route', { method: 'POST', headers: { Authorization: AUTH, ...JSON_HDR }, body: JSON.stringify({ pts }) });
    assert.equal(r.status, 200);
    assert.deepEqual((await r.json()).result.legs, [60], 'fresh answer, not the expired one');
    assert.equal(routeHits.length - n0, 1);
  } finally { await old.stop(); }
});

test('ROUTING_URL=off: no route endpoint and the page offers no road toggle', async () => {
  assert.match(await (await api('/')).text(), /<meta name="nikolaus-routing" content="1">/);
  const off = await startServer(null, { ROUTING_URL: 'off' });
  try {
    const h = { Authorization: AUTH, ...JSON_HDR };
    assert.equal((await fetch(off.base + '/api/route', { method: 'POST', headers: h, body: JSON.stringify({ pts: [[50, 8], [50.1, 8]] }) })).status, 404);
    assert.doesNotMatch(await (await fetch(off.base + '/', { headers: { Authorization: AUTH } })).text(), /<meta name="nikolaus-routing"/);
  } finally { await off.stop(); }
});

test('old tours: remarks move out of the tour data once and a deleted one stays deleted after a restart', async () => {
  let dir;
  const old = await startServer(d => {
    dir = d;
    const db = new DatabaseSync(path.join(d, 'nikolaus.db'));
    db.exec('CREATE TABLE tours (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, date TEXT, data TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)');
    // Includes broken family entries, which must not stop the server from starting.
    db.prepare('INSERT INTO tours (name, date, data, created, updated) VALUES (?, ?, ?, ?, ?)')
      .run('Alt', '', JSON.stringify({ fams: [{ id: 'o1', name: 'Familie Alt', after: 'Tür zu' }, 5, 'x', null] }), 1, 1);
    db.close();
  });
  const get = p => fetch(old.base + p, { headers: { Authorization: AUTH } }).then(r => r.json());
  assert.deepEqual((await get('/api/tours/1')).remarks, { o1: 'Tür zu' });
  await fetch(old.base + '/api/tours/1/remarks/o1', { method: 'PUT', headers: { Authorization: AUTH, ...JSON_HDR }, body: JSON.stringify({ text: '' }) });
  await old.stop(true);

  const again = await startServer(d => { fs.rmSync(d, { recursive: true }); fs.cpSync(dir, d, { recursive: true }); });
  const t = await fetch(again.base + '/api/tours/1', { headers: { Authorization: AUTH } }).then(r => r.json());
  assert.deepEqual(t.remarks, {}, 'deleted remark came back');
  await again.stop();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a damaged backup with broken entries is restored and the server still starts', async () => {
  const s = await startServer();
  const post = (p, body) => fetch(s.base + p, { method: 'POST', headers: { Authorization: AUTH, ...JSON_HDR }, body: JSON.stringify(body) });
  const data = JSON.stringify({ fams: [null, 5, 'x', { id: 'k1', name: 'Familie Kaputt', addr: 'Weg 1', orig: 'x', after: 'alt' }], teams: [null], set: null });
  const backup = { app: 'nikolaus-fahrplan', version: 1, tours: [{ id: 1, name: 'Kaputt', data }], remarks: [], geocache: [{ q: 'weg 1', result: 'kein json' }] };
  assert.equal((await post('/api/restore', backup)).status, 200);
  const list = await fetch(s.base + '/api/tours', { headers: { Authorization: AUTH } }).then(r => r.json());
  assert.equal(list[0].fams, 4);
  assert.equal((await fetch(s.base + '/api/tours/1', { headers: { Authorization: AUTH } })).status, 200);
  await s.stop(true);
  const again = await startServer(d => { fs.rmSync(d, { recursive: true }); fs.cpSync(s.dir, d, { recursive: true }); });
  const t = await fetch(again.base + '/api/tours/1', { headers: { Authorization: AUTH } }).then(r => r.json());
  assert.deepEqual(t.remarks, { k1: 'alt' }, 'remark moved out of the tour data');
  await again.stop();
  fs.rmSync(s.dir, { recursive: true, force: true });
});

test('bodies above the limit are refused', async () => {
  const big = JSON.stringify({ name: 'Gross', data: { pad: 'a'.repeat(5.1e6) } });
  const r = await raw(srv.port, 'POST', '/api/tours', { Authorization: AUTH, ...JSON_HDR, 'Content-Length': Buffer.byteLength(big) }, big)
    .catch(e => ({ status: e.code })); // the server may close the connection before answering
  assert.ok([413, 'ECONNRESET', 'EPIPE'].includes(r.status), String(r.status));
  assert.ok(!(await json('/api/tours')).body.some(t => t.name === 'Gross'));
});

test('X-Forwarded-For counts only with TRUST_PROXY=1', async () => {
  const wrong = 'Basic ' + Buffer.from('x:falsch-falsch').toString('base64');
  const hit = (s, auth, xff) => fetch(s.base + '/api/tours', { headers: { Authorization: auth, 'X-Forwarded-For': xff } }).then(r => r.status);

  const proxied = await startServer(null, { TRUST_PROXY: '1' });
  for (let i = 0; i < 10; i++) assert.equal(await hit(proxied, wrong, '198.51.100.1'), 401);
  assert.equal(await hit(proxied, AUTH, '198.51.100.1'), 429, 'the guessing device is locked');
  assert.equal(await hit(proxied, AUTH, '198.51.100.2'), 200, 'other devices behind the proxy are not');
  // Behind a proxy that rewrites Host, the Origin check uses X-Forwarded-Host.
  const viaProxy = await fetch(proxied.base + '/api/tours', { method: 'POST', body: '{}', headers: { Authorization: AUTH, ...JSON_HDR, 'X-Forwarded-For': '198.51.100.2', 'X-Forwarded-Host': 'fahrplan.example', Origin: 'https://fahrplan.example' } });
  assert.equal(viaProxy.status, 201);
  await proxied.stop();

  const direct = await startServer();
  for (let i = 0; i < 10; i++) assert.equal(await hit(direct, wrong, `198.51.100.${i + 10}`), 401);
  assert.equal(await hit(direct, AUTH, '198.51.100.99'), 429, 'a made-up header must not dodge the lock');
  const spoofHost = await fetch(direct.base + '/api/tours', { method: 'POST', body: '{}', headers: { Authorization: AUTH, ...JSON_HDR, 'X-Forwarded-Host': 'fahrplan.example', Origin: 'https://fahrplan.example' } });
  assert.equal(spoofHost.status, 429);
  await direct.stop();
});

// Last, on its own server: after this the test client's address is locked out.
test('10 wrong passwords lock the address out for a while, even with the right password', async () => {
  const s = await startServer();
  const wrong = 'Basic ' + Buffer.from('x:falsch-falsch').toString('base64');
  for (let i = 0; i < 10; i++) assert.equal((await fetch(s.base + '/api/tours', { headers: { Authorization: wrong } })).status, 401);
  assert.equal((await fetch(s.base + '/api/tours', { headers: { Authorization: AUTH } })).status, 429);
  await s.stop();
});
