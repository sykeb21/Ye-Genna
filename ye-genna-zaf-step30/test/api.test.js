import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/server.js';

async function startTestApp(overrides = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'genna-tree-v2-test-'));
  const dbPath = path.join(tempDir, 'test.db');
  const app = createApp({ dbPath, port: 0, appUrl: 'http://localhost:3080', ...overrides });

  await new Promise((resolve) => {
    app.server.listen(0, '127.0.0.1', resolve);
  });

  const addr = app.server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    cleanup: async () => {
      await app.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  };
}

test('config and seeded 3D demo tree return expected customization fields', async () => {
  const { baseUrl, cleanup } = await startTestApp();
  try {
    const cfgRes = await fetch(`${baseUrl}/api/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.ok(cfg.unlockPresets.genna);
    assert.equal(cfg.creatorSupport.tiers, undefined);
    assert.equal(cfg.creatorSupport.creatorName, 'Ye-Genna የገና ዛፍ');
    assert.equal(cfg.creatorSupport.telebirr.number, '+251 946942807');
    assert.equal(cfg.creatorSupport.telebirr.holder, 'Manyahlishal');
    assert.deepEqual(cfg.creatorSupport.banks, [{
      bank: 'Commercial Bank of Ethiopia (CBE)',
      account: '1000297538946',
      holder: 'Biniyam Sintayehu'
    }]);

    const demoRes = await fetch(`${baseUrl}/api/trees/addis-demo`);
    assert.equal(demoRes.status, 200);
    const demoData = await demoRes.json();
    assert.equal(demoData.tree.glaze, 'ivory');
    assert.equal(demoData.tree.topper, 'heart');
    assert.equal(demoData.tree.isUnlocked, true);
    assert.equal(demoData.tree.giftCount, 7);
    assert.ok(demoData.tree.gifts[0].boxShape);
    assert.ok(demoData.tree.gifts[0].boxColor);
    assert.ok(demoData.tree.gifts[0].pattern);
    assert.ok(demoData.tree.gifts[0].ribbonColor);
  } finally {
    await cleanup();
  }
});

test('3D tree creation, live restyle, 3D gift box creation, privacy, and sender delete token', async () => {
  const { baseUrl, cleanup } = await startTestApp();
  try {
    const createRes = await fetch(`${baseUrl}/api/trees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerName: 'Selam <script>',
        slug: 'selam-3d',
        glaze: 'sapphire',
        topper: 'meskel',
        lights: 'tibeb',
        ornaments: 'festive',
        unlockPreset: 'genna',
        greeting: 'Melkam Genna!'
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.tree.slug, 'selam-3d');
    assert.equal(created.tree.glaze, 'sapphire');
    assert.equal(created.tree.topper, 'meskel');
    assert.equal(created.tree.lights, 'tibeb');
    assert.equal(created.tree.ornaments, 'festive');
    assert.equal(created.tree.isUnlocked, false);
    assert.ok(created.accessCode && created.accessCode.length === 6);

    // Owner can edit tree look with valid access code
    const badPatch = await fetch(`${baseUrl}/api/trees/selam-3d`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'WRONG1', glaze: 'blush' })
    });
    assert.equal(badPatch.status, 403);

    const goodPatch = await fetch(`${baseUrl}/api/trees/selam-3d`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        passcode: created.accessCode,
        glaze: 'emerald',
        topper: 'jebena',
        lights: 'pastel',
        ornaments: 'snow'
      })
    });
    assert.equal(goodPatch.status, 200);
    const patched = await goodPatch.json();
    assert.equal(patched.tree.glaze, 'emerald');
    assert.equal(patched.tree.topper, 'jebena');
    assert.equal(patched.tree.ownerRevealed, true, 'a PIN-authorized style update keeps the owner view unlocked in this page session');

    // Friend drops a customized 3D gift box under the tree
    const giftRes = await fetch(`${baseUrl}/api/trees/selam-3d/gifts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderName: 'Dawit',
        message: 'Secret 3D Genna gift!',
        boxShape: 'round',
        boxColor: 'gold',
        pattern: 'tibeb',
        ribbonColor: 'crimson'
      })
    });
    assert.equal(giftRes.status, 201);
    const afterGift = await giftRes.json();
    assert.equal(afterGift.tree.giftCount, 1);
    assert.ok(afterGift.deleteToken);
    assert.equal(afterGift.tree.gifts[0].boxShape, 'round');
    assert.equal(afterGift.tree.gifts[0].pattern, 'tibeb');
    assert.equal(afterGift.tree.gifts[0].locked, true);
    assert.equal(afterGift.tree.gifts[0].message, null);

    // A letter's own opening date is enforced by the API, even for the tree owner.
    const scheduledRes = await fetch(`${baseUrl}/api/trees/selam-3d/gifts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderName: 'Mimi', message: 'Open me later', openDate: '2099-01-07' })
    });
    assert.equal(scheduledRes.status, 201);
    const scheduled = await scheduledRes.json();
    assert.equal(scheduled.tree.gifts[1].openDate, '2099-01-07');
    assert.equal(scheduled.tree.gifts[1].locked, true);
    assert.equal(scheduled.tree.gifts[1].message, null);

    // Public GET never leaks sealed message
    const publicGet = await fetch(`${baseUrl}/api/trees/selam-3d`);
    const publicJson = await publicGet.json();
    assert.equal(publicJson.tree.gifts[0].message, null);
    assert.equal(publicJson.tree.ownerRevealed, false);

    // Dynamic OG HTML escapes XSS
    const htmlRes = await fetch(`${baseUrl}/t/selam-3d`);
    const html = await htmlRes.text();
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(!html.includes('Selam <script>'));

    // Owner unlocks sealed wish with access code
    const unlockRes = await fetch(`${baseUrl}/api/trees/selam-3d/unlock-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: created.accessCode })
    });
    assert.equal(unlockRes.status, 200);
    const unlocked = await unlockRes.json();
    assert.equal(unlocked.tree.gifts[0].locked, false);
    assert.equal(unlocked.tree.gifts[0].message, 'Secret 3D Genna gift!');
    assert.equal(unlocked.tree.ownerRevealed, true);
    assert.equal(unlocked.tree.gifts[1].locked, true);
    assert.equal(unlocked.tree.gifts[1].message, null);

    // Public cannot customize, delete (even with the old sender token), or read messages
    const patchPublic = await fetch(`${baseUrl}/api/trees/selam-3d`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ glaze: 'ivory' })
    });
    assert.equal(patchPublic.status, 403);
    const delToken = await fetch(`${baseUrl}/api/trees/selam-3d/gifts/${afterGift.giftId}`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deleteToken: afterGift.deleteToken })
    });
    assert.equal(delToken.status, 403);
    const delWrong = await fetch(`${baseUrl}/api/trees/selam-3d/gifts/${afterGift.giftId}`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'wrong-pin' })
    });
    assert.equal(delWrong.status, 403);
    const stillPublic = await (await fetch(`${baseUrl}/api/trees/selam-3d`)).json();
    assert.ok(stillPublic.tree.gifts.every((g) => g.message === null));

    // Owner with PIN can delete
    for (const id of [afterGift.giftId, scheduled.giftId]) {
      const r = await fetch(`${baseUrl}/api/trees/selam-3d/gifts/${id}`, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: created.accessCode })
      });
      assert.equal(r.status, 200);
    }
    const emptied = await (await fetch(`${baseUrl}/api/trees/selam-3d`)).json();
    assert.equal(emptied.tree.giftCount, 0);
  } finally {
    await cleanup();
  }
});


test('gift notification subscriptions require the owner PIN and remain optional until VAPID is configured', async () => {
  const { baseUrl, cleanup } = await startTestApp();
  try {
    const createRes = await fetch(`${baseUrl}/api/trees`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerName: 'Owner', slug: 'notify-owner' })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const cfg = await (await fetch(`${baseUrl}/api/config`)).json();
    assert.equal(cfg.pushNotifications.enabled, false, 'push stays hidden until VAPID keys and contact are configured');

    const unauthorized = await fetch(`${baseUrl}/api/trees/notify-owner/push-subscriptions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'wrong', subscription: { endpoint: 'https://push.example/sub', keys: { p256dh: 'a', auth: 'b' } } })
    });
    assert.equal(unauthorized.status, 403);

    const statusNoPin = await fetch(`${baseUrl}/api/trees/notify-owner/push-subscriptions?endpoint=https%3A%2F%2Fpush.example%2Fsub`);
    assert.equal(statusNoPin.status, 403);

    const statusOwner = await fetch(`${baseUrl}/api/trees/notify-owner/push-subscriptions?endpoint=https%3A%2F%2Fpush.example%2Fsub`, {
      headers: { 'X-Tree-Passcode': created.accessCode }
    });
    assert.equal(statusOwner.status, 200);
    assert.deepEqual(await statusOwner.json(), { subscribed: false });

    const notConfigured = await fetch(`${baseUrl}/api/trees/notify-owner/push-subscriptions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: created.accessCode, subscription: { endpoint: 'https://push.example/sub', keys: { p256dh: 'a', auth: 'b' } } })
    });
    assert.equal(notConfigured.status, 503);
  } finally {
    await cleanup();
  }
});


test('owners can register and remove a push endpoint for a specific tree with a valid PIN', async () => {
  const { baseUrl, cleanup } = await startTestApp({
    webPushPublicKey: 'test-public-key', webPushPrivateKey: 'test-private-key', webPushSubject: 'mailto:owner@example.com'
  });
  try {
    const created = await (await fetch(`${baseUrl}/api/trees`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerName: 'Owner', slug: 'push-owner' })
    })).json();
    const config = await (await fetch(`${baseUrl}/api/config`)).json();
    assert.equal(config.pushNotifications.enabled, true);
    assert.equal(config.pushNotifications.publicKey, 'test-public-key');

    const subscription = { endpoint: 'https://push.example/device-1', keys: { p256dh: 'public-key', auth: 'auth-secret' } };
    const saved = await fetch(`${baseUrl}/api/trees/push-owner/push-subscriptions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: created.accessCode, subscription })
    });
    assert.equal(saved.status, 201);

    const status = await fetch(`${baseUrl}/api/trees/push-owner/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`, {
      headers: { 'X-Tree-Passcode': created.accessCode }
    });
    assert.deepEqual(await status.json(), { subscribed: true });

    const removed = await fetch(`${baseUrl}/api/trees/push-owner/push-subscriptions`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: created.accessCode, endpoint: subscription.endpoint })
    });
    assert.equal(removed.status, 200);
    const after = await fetch(`${baseUrl}/api/trees/push-owner/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`, {
      headers: { 'X-Tree-Passcode': created.accessCode }
    });
    assert.deepEqual(await after.json(), { subscribed: false });
  } finally {
    await cleanup();
  }
});

test('all static frontend and vendored Three.js assets serve 200 and traversal is blocked', async () => {
  const { baseUrl, cleanup } = await startTestApp();
  try {
    const assets = [
      '/',
      '/styles.css',
      '/app.js',
      '/three-scene.js',
      '/audio.js',
      '/i18n.js',
      '/story-card.js',
      '/sw.js',
      '/manifest.webmanifest',
      '/icon-192.png',
      '/icon-512.png',
      '/apple-touch-icon.png',
      '/vendor/three/three.module.js',
      '/vendor/three/three.core.js',
      '/vendor/three/OrbitControls.js'
    ];
    for (const asset of assets) {
      const res = await fetch(`${baseUrl}${asset}`);
      assert.equal(res.status, 200, `Expected 200 for ${asset}`);
    }

    const traversal = await fetch(`${baseUrl}/..%2Fpackage.json`);
    assert.ok(traversal.status === 403 || traversal.status === 404);
  } finally {
    await cleanup();
  }
});


test('shared tree navigation always loads public visitor data without restoring a stored PIN', async () => {
  const appJs = fs.readFileSync(new URL('../src/public/app.js', import.meta.url), 'utf8');
  const loadTreeMatch = appJs.match(/async function loadTree\(slug\) \{([\s\S]*?)\n\}/);
  assert.ok(loadTreeMatch, 'loadTree function should exist');
  assert.match(loadTreeMatch[1], /fetch\(`\/api\/trees\/\$\{encodeURIComponent\(slug\)\}`\)/);
  assert.doesNotMatch(loadTreeMatch[1], /unlock-preview|ownerPasscodes|localStorage/);
  assert.doesNotMatch(appJs, /function loadSavedPasscodes/);
  assert.match(appJs, /localStorage\.removeItem\('genna_owner_codes'\)/);
});
