import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/server.js';
import { createTursoClient } from '../src/turso.js';

// A tiny stand-in for Turso's /v2/pipeline endpoint, backed by an in-memory SQLite.
function startFakeTurso() {
  const store = new DatabaseSync(':memory:');
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (req.headers.authorization !== 'Bearer secret') { res.writeHead(401).end('{}'); return; }
      const { requests } = JSON.parse(body);
      const results = requests.map((r) => {
        if (r.type !== 'execute') return { type: 'ok', response: { type: 'close' } };
        try {
          const args = r.stmt.args.map((a) => (a.type === 'null' ? null : a.type === 'integer' ? Number(a.value) : a.value));
          const stmt = store.prepare(r.stmt.sql);
          if (/^\s*select/i.test(r.stmt.sql)) {
            const rows = stmt.all(...args);
            const cols = rows[0] ? Object.keys(rows[0]).map((name) => ({ name })) : [];
            const enc = (v) => (v === null ? { type: 'null' } : typeof v === 'number' ? { type: 'integer', value: String(v) } : { type: 'text', value: String(v) });
            return { type: 'ok', response: { type: 'execute', result: { cols, rows: rows.map((row) => Object.values(row).map(enc)) } } };
          }
          stmt.run(...args);
          return { type: 'ok', response: { type: 'execute', result: { cols: [], rows: [] } } };
        } catch (err) {
          return { type: 'error', error: { message: err.message } };
        }
      });
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ results }));
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

async function boot(remote) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'genna-turso-'));
  const app = createApp({ dbPath: path.join(dir, 't.db'), port: 0, appUrl: 'http://x', remote });
  await app.ready;
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  return { app, base: `http://127.0.0.1:${app.server.address().port}`, dir };
}

test('data survives a restart with an empty local disk when Turso is configured', async () => {
  const fake = await startFakeTurso();
  const remote = createTursoClient({ url: fake.url, token: 'secret' });
  const a = await boot(remote);
  try {
    const created = await (await fetch(`${a.base}/api/trees`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerName: 'Abel', slug: 'abel', snow: true, candy: false, lightPattern: 'chase', lights: 'tibeb', ornaments: 'glass', passcode: 'abel-pin' })
    })).json();
    assert.equal(created.tree.snow, true);
    assert.equal(created.tree.candy, false);
    assert.equal(created.tree.lightPattern, 'chase');
    const g = await fetch(`${a.base}/api/trees/abel/gifts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderName: 'Sara', message: 'Melkam Genna', boxShape: 'square', boxColor: 'crimson', pattern: 'solid', ribbonColor: 'cream' })
    });
    assert.equal(g.status, 201);
    a.app.db.savePushSubscription('abel', { endpoint: 'https://push.example/abel-device', keys: { p256dh: 'p256dh', auth: 'auth' } });
    await a.app.db.flush();
  } finally {
    await a.app.close();
  }

  // "Redeploy": brand-new empty local database, same Turso.
  const b = await boot(remote);
  try {
    const tree = (await (await fetch(`${b.base}/api/trees/abel`)).json()).tree;
    assert.equal(tree.ownerName, 'Abel');
    assert.equal(tree.giftCount, 1);
    assert.equal(tree.lightPattern, 'chase');
    assert.equal(tree.gifts[0].message, null); // still hidden from the public
    assert.equal(b.app.db.hasPushSubscription('abel', 'https://push.example/abel-device'), true, 'push subscription survives a redeploy through Turso');
    const owner = await (await fetch(`${b.base}/api/trees/abel/unlock-preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'abel-pin' })
    })).json();
    assert.equal(owner.tree.gifts[0].message, 'Melkam Genna'); // PIN hash survived the round trip
    // Owner deletes; the deletion is mirrored too.
    const del = await fetch(`${b.base}/api/trees/abel/gifts/${tree.gifts[0].id}`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'abel-pin' })
    });
    assert.equal(del.status, 200);
    b.app.db.removePushSubscription('abel', 'https://push.example/abel-device');
    await b.app.db.flush();
  } finally {
    await b.app.close();
  }
  const c = await boot(remote);
  try {
    assert.equal((await (await fetch(`${c.base}/api/trees/abel`)).json()).tree.giftCount, 0);
    assert.equal(c.app.db.hasPushSubscription('abel', 'https://push.example/abel-device'), false, 'notification opt-out is mirrored to Turso');
    assert.equal((await fetch(`${c.base}/api/trees/addis-demo`)).status, 200);
  } finally {
    await c.app.close();
    fake.server.close();
  }
});
