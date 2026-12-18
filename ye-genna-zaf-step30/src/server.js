import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getConfig } from './config.js';
import { createTursoClient } from './turso.js';
import {
  ALLOWED_BOX_COLORS,
  ALLOWED_BOX_SHAPES,
  ALLOWED_GLAZES,
  ALLOWED_LIGHTS,
  ALLOWED_LIGHT_PATTERNS,
  ALLOWED_ORNAMENT_SETS,
  ALLOWED_PATTERNS,
  ALLOWED_RIBBON_COLORS,
  ALLOWED_TOPPERS,
  createDatabase
} from './db.js';
import {
  escapeHtml,
  generateAccessCode,
  isValidSlug,
  normalizeSlug,
  suggestSlug
} from './crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON body');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function createRateLimiter({ windowMs = 60_000, max = 40 } = {}) {
  const hits = new Map();

  return function checkRateLimit(key) {
    const now = Date.now();
    const record = hits.get(key);
    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      return true;
    }
    if (record.count >= max) return false;
    record.count += 1;
    return true;
  };
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function renderHtmlWithMeta(templateHtml, meta) {
  return templateHtml
    .replaceAll('__OG_TITLE__', escapeHtml(meta.title))
    .replaceAll('__OG_DESCRIPTION__', escapeHtml(meta.description))
    .replaceAll('__OG_URL__', escapeHtml(meta.url));
}

export function createApp(overrides = {}) {
  const baseConfig = getConfig();
  const config = { ...baseConfig, ...overrides };
  const remote =
    config.remote ||
    (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN
      ? createTursoClient({ url: process.env.TURSO_DATABASE_URL, token: process.env.TURSO_AUTH_TOKEN })
      : null);
  const db = createDatabase(config.dbPath, { remote });
  // Resolves once the local DB has been rebuilt from Turso (or immediately when Turso is off).
  const ready = remote ? db.restoreFromRemote() : Promise.resolve();
  const indexTemplate = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const writeRateLimit = createRateLimiter({ windowMs: 60_000, max: 40 });
  let webPushModulePromise = null;
  async function getWebPush() {
    if (!config.webPushPublicKey || !config.webPushPrivateKey || !config.webPushSubject) return null;
    if (!webPushModulePromise) webPushModulePromise = import('web-push').then((m) => m.default || m);
    const webPush = await webPushModulePromise;
    webPush.setVapidDetails(config.webPushSubject, config.webPushPublicKey, config.webPushPrivateKey);
    return webPush;
  }
  async function notifyTreeOwner(slug, ownerName) {
    const webPush = await getWebPush();
    if (!webPush) return;
    const subscriptions = db.listPushSubscriptions(slug);
    const payload = JSON.stringify({
      title: 'A new gift arrived! 🎁',
      body: `Someone left a gift under ${ownerName}'s Ye-Genna tree.`,
      url: `/t/${slug}`
    });
    await Promise.allSettled(subscriptions.map(async ({ endpoint, subscription }) => {
      try { await webPush.sendNotification(subscription, payload, { TTL: 60 * 60 }); }
      catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) db.removePushSubscription(slug, endpoint);
        else console.warn('Push notification delivery failed:', err.message);
      }
    }));
    await db.flush();
  }

  function resolveUnlockAt(preset) {
    if (preset === 'christmas') {
      return { preset: 'christmas', unlockAt: config.unlockPresets.christmas };
    }
    if (preset === 'instant') {
      return { preset: 'instant', unlockAt: new Date(Date.now() - 1000).toISOString() };
    }
    return { preset: 'genna', unlockAt: config.unlockPresets.genna };
  }

  async function handleApi(req, res, urlObj) {
    const pathname = urlObj.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        now: new Date().toISOString(),
        stats: db.getStats()
      });
    }

    if (req.method === 'GET' && pathname === '/api/config') {
      return sendJson(res, 200, {
        unlockPresets: config.unlockPresets,
        creatorSupport: config.creatorSupport,
        pushNotifications: { enabled: Boolean(config.webPushPublicKey && config.webPushPrivateKey && config.webPushSubject), publicKey: config.webPushPublicKey || null },
        stats: db.getStats()
      });
    }

    if (req.method === 'GET' && pathname === '/api/trees/check') {
      const slug = normalizeSlug(urlObj.searchParams.get('slug') || '');
      const valid = isValidSlug(slug);
      const exists = valid ? Boolean(db.getTree(slug, false)) : false;
      return sendJson(res, 200, {
        slug,
        valid,
        available: valid && !exists
      });
    }

    if (req.method === 'POST' && pathname === '/api/trees') {
      if (!writeRateLimit(getClientIp(req))) {
        return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
      }
      const body = await readJsonBody(req);
      const ownerName = String(body.ownerName || '').trim();
      if (!ownerName || ownerName.length > 40) {
        return sendJson(res, 400, {
          error: 'Your name is required (max 40 characters).'
        });
      }

      const greeting = String(body.greeting || '').trim().slice(0, 140);
      const glaze = ALLOWED_GLAZES.has(body.glaze) ? body.glaze : 'ivory';
      const topper = ALLOWED_TOPPERS.has(body.topper) ? body.topper : 'heart';
      const lights = ALLOWED_LIGHTS.has(body.lights) ? body.lights : 'warm';
      const ornaments = ALLOWED_ORNAMENT_SETS.has(body.ornaments) ? body.ornaments : 'glass';
      const snow = body.snow === undefined ? false : Boolean(body.snow);
      const candy = body.candy === undefined ? false : Boolean(body.candy);
      const lightPattern = ALLOWED_LIGHT_PATTERNS.has(body.lightPattern) ? body.lightPattern : 'mixed';

      const customCode = String(body.passcode || '').trim();
      if (customCode && (customCode.length < 4 || customCode.length > 32)) {
        return sendJson(res, 400, {
          error: 'Access code must be 4 to 32 characters if provided.'
        });
      }
      const accessCode = customCode || generateAccessCode(6);

      const requestedSlugRaw = String(body.slug || '').trim();
      let slug = requestedSlugRaw ? normalizeSlug(requestedSlugRaw) : suggestSlug(ownerName);

      if (!isValidSlug(slug)) {
        return sendJson(res, 400, {
          error: 'Tree link must be 2–32 characters using letters, numbers, or hyphens.'
        });
      }

      if (db.getTree(slug, false)) {
        if (requestedSlugRaw) {
          return sendJson(res, 409, {
            error: 'That tree link is already taken. Try another one!'
          });
        }
        const suffix = crypto.randomBytes(2).toString('hex');
        slug = `${slug.slice(0, 27)}-${suffix}`;
      }

      const { preset, unlockAt } = resolveUnlockAt(body.unlockPreset);
      const tree = db.createTree({
        slug,
        ownerName,
        greeting,
        glaze,
        topper,
        lights,
        ornaments,
        snow,
        candy,
        lightPattern,
        unlockPreset: preset,
        unlockAt,
        passcode: accessCode
      });

      await db.flush();
      return sendJson(res, 201, { tree, accessCode });
    }

    const treeMatch = pathname.match(/^\/api\/trees\/([a-z0-9-]+)$/);
    if (req.method === 'GET' && treeMatch) {
      const slug = normalizeSlug(treeMatch[1]);
      const tree = db.getTree(slug, false);
      if (!tree) {
        return sendJson(res, 404, { error: 'Tree not found.' });
      }
      return sendJson(res, 200, { tree });
    }

    if (req.method === 'PATCH' && treeMatch) {
      const slug = normalizeSlug(treeMatch[1]);
      const body = req.method === 'GET' ? {} : await readJsonBody(req);
      const passcode = String(body.passcode || req.headers['x-tree-passcode'] || '').trim();
      const check = db.verifyTreePasscode(slug, passcode);

      if (!check.exists) {
        return sendJson(res, 404, { error: 'Tree not found.' });
      }
      if (check.noPasscode || !check.valid) {
        return sendJson(res, 403, { error: 'Valid owner access code required to edit tree style.' });
      }

      const current = db.getTree(slug, true);
      const glaze = ALLOWED_GLAZES.has(body.glaze) ? body.glaze : current.glaze;
      const topper = ALLOWED_TOPPERS.has(body.topper) ? body.topper : current.topper;
      const lights = ALLOWED_LIGHTS.has(body.lights) ? body.lights : current.lights;
      const ornaments = ALLOWED_ORNAMENT_SETS.has(body.ornaments)
        ? body.ornaments
        : current.ornaments;
      const snow = body.snow === undefined ? current.snow : Boolean(body.snow);
      const candy = body.candy === undefined ? current.candy : Boolean(body.candy);
      const lightPattern = ALLOWED_LIGHT_PATTERNS.has(body.lightPattern) ? body.lightPattern : current.lightPattern;
      const greeting =
        body.greeting !== undefined
          ? String(body.greeting || '').trim().slice(0, 140)
          : current.greeting;

      const updated = db.updateTreeStyle(slug, { glaze, topper, lights, ornaments, snow, candy, lightPattern, greeting });
      await db.flush();
      return sendJson(res, 200, { tree: updated });
    }

    const unlockMatch = pathname.match(/^\/api\/trees\/([a-z0-9-]+)\/unlock-preview$/);
    if (req.method === 'POST' && unlockMatch) {
      const slug = normalizeSlug(unlockMatch[1]);
      const body = await readJsonBody(req);
      const passcode = String(body.passcode || '').trim();
      const check = db.verifyTreePasscode(slug, passcode);

      if (!check.exists) {
        return sendJson(res, 404, { error: 'Tree not found.' });
      }
      if (check.noPasscode) {
        return sendJson(res, 400, { error: 'This tree does not have an access code set.' });
      }
      if (!check.valid) {
        return sendJson(res, 403, { error: 'Incorrect access code.' });
      }

      return sendJson(res, 200, { tree: db.getTree(slug, true) });
    }

    const pushSubsMatch = pathname.match(/^\/api\/trees\/([a-z0-9-]+)\/push-subscriptions$/);
    if (pushSubsMatch && ['GET', 'POST', 'DELETE'].includes(req.method)) {
      const slug = normalizeSlug(pushSubsMatch[1]);
      const body = req.method === 'GET' ? {} : await readJsonBody(req);
      const passcode = String(body.passcode || req.headers['x-tree-passcode'] || '').trim();
      const check = db.verifyTreePasscode(slug, passcode);
      if (!check.exists) return sendJson(res, 404, { error: 'Tree not found.' });
      if (!check.valid) return sendJson(res, 403, { error: 'Enter the correct tree PIN to manage notifications.' });
      if (req.method === 'GET') {
        const endpoint = String(urlObj.searchParams.get('endpoint') || '');
        return sendJson(res, 200, { subscribed: Boolean(endpoint && db.hasPushSubscription(slug, endpoint)) });
      }
      if (req.method === 'POST') {
        if (!config.webPushPublicKey || !config.webPushPrivateKey || !config.webPushSubject) return sendJson(res, 503, { error: 'Phone notifications are not configured yet.' });
        const subscription = body.subscription;
        const endpoint = String(subscription?.endpoint || '');
        if (!endpoint.startsWith('https://') || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
          return sendJson(res, 400, { error: 'Invalid notification subscription.' });
        }
        db.savePushSubscription(slug, subscription);
        await db.flush();
        return sendJson(res, 201, { ok: true });
      }
      const endpoint = String(body.endpoint || '');
      if (!endpoint.startsWith('https://')) return sendJson(res, 400, { error: 'Invalid notification endpoint.' });
      db.removePushSubscription(slug, endpoint);
      await db.flush();
      return sendJson(res, 200, { ok: true });
    }

    const giftsMatch = pathname.match(/^\/api\/trees\/([a-z0-9-]+)\/gifts$/);
    if (req.method === 'POST' && giftsMatch) {
      if (!writeRateLimit(getClientIp(req))) {
        return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
      }
      const slug = normalizeSlug(giftsMatch[1]);
      const existing = db.getTree(slug, false);
      if (!existing) {
        return sendJson(res, 404, { error: 'Tree not found.' });
      }

      const body = await readJsonBody(req);
      const senderName = String(body.senderName || '').trim().slice(0, 40) || 'Secret Friend';
      const message = String(body.message || '').trim();
      if (!message || message.length > 400) {
        return sendJson(res, 400, {
          error: 'Please write a gift message (1 to 400 characters).'
        });
      }

      const boxShape = ALLOWED_BOX_SHAPES.has(body.boxShape) ? body.boxShape : 'square';
      const boxColor = ALLOWED_BOX_COLORS.has(body.boxColor) ? body.boxColor : 'crimson';
      const pattern = ALLOWED_PATTERNS.has(body.pattern) ? body.pattern : 'solid';
      const ribbonColor = ALLOWED_RIBBON_COLORS.has(body.ribbonColor) ? body.ribbonColor : 'cream';
      const openDate = body.openDate == null || body.openDate === '' ? null : String(body.openDate);
      if (openDate && !/^\d{4}-\d{2}-\d{2}$/.test(openDate)) {
        return sendJson(res, 400, { error: 'Choose a valid letter opening date.' });
      }
      if (openDate) {
        const [yy, mm, dd] = openDate.split('-').map(Number);
        const checkDate = new Date(Date.UTC(yy, mm - 1, dd));
        if (checkDate.getUTCFullYear() !== yy || checkDate.getUTCMonth() !== mm - 1 || checkDate.getUTCDate() !== dd) {
          return sendJson(res, 400, { error: 'Choose a valid letter opening date.' });
        }
      }

      const result = db.addGift(slug, {
        senderName,
        message,
        boxShape,
        boxColor,
        pattern,
        ribbonColor,
        openDate
      });
      await db.flush();
      // Notifications contain no gift text; private messages remain PIN-protected.
      void notifyTreeOwner(slug, existing.ownerName).catch((err) => console.warn('Push notification error:', err.message));
      return sendJson(res, 201, result);
    }

    const deleteGiftMatch = pathname.match(/^\/api\/trees\/([a-z0-9-]+)\/gifts\/([a-zA-Z0-9-]+)$/);
    if (req.method === 'DELETE' && deleteGiftMatch) {
      const slug = normalizeSlug(deleteGiftMatch[1]);
      const giftId = deleteGiftMatch[2];
      const body = await readJsonBody(req);
      const passcode = String(body.passcode || req.headers['x-tree-passcode'] || '').trim();
      const deleteToken = String(body.deleteToken || '').trim();

      const outcome = db.removeGift(slug, giftId, { passcode, deleteToken });
      if (!outcome.exists) {
        return sendJson(res, 404, { error: 'Tree not found.' });
      }
      if (outcome.notFound) {
        return sendJson(res, 404, { error: 'Gift not found.' });
      }
      if (!outcome.authorized) {
        return sendJson(res, 403, { error: 'Not authorized to remove this gift.' });
      }

      await db.flush();
      return sendJson(res, 200, { tree: db.getTree(slug, Boolean(outcome.ownerReveal)) });
    }

    return sendJson(res, 404, { error: 'API endpoint not found.' });
  }

  function handleStatic(req, res, urlObj) {
    const pathname = urlObj.pathname;

    if (pathname === '/sw.js') {
      const swPath = path.join(PUBLIC_DIR, 'sw.js');
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Service-Worker-Allowed': '/', 'Cache-Control': 'no-cache' });
      fs.createReadStream(swPath).pipe(res);
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      const html = renderHtmlWithMeta(indexTemplate, {
        title: 'Ye-Genna (የገና ዛፍ) — Let your friends fill your 3D tree',
        description:
          'Design a 3D ceramic Genna tree, share the link, and let friends leave customized 3D gift boxes underneath that open on Tahsas 29 (Jan 7).',
        url: config.appUrl
      });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    const treePageMatch = pathname.match(/^\/t\/([a-zA-Z0-9-]+)\/?$/);
    if (treePageMatch) {
      const slug = normalizeSlug(treePageMatch[1]);
      const tree = db.getTree(slug, false);
      const title = tree
        ? `${tree.ownerName}'s tree (${tree.giftCount} gifts under the tree)`
        : 'Ye-Genna — 3D Genna Tree';
      const description = tree
        ? tree.greeting ||
          `Customize a 3D gift box and drop a Genna wish under ${tree.ownerName}'s tree!`
        : 'Design a 3D Habesha Genna tree and share wishes with friends.';

      const html = renderHtmlWithMeta(indexTemplate, {
        title,
        description,
        url: `${config.appUrl}/t/${slug}`
      });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    let decodedPath = pathname;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }

    const cleanRel = path.normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.resolve(PUBLIC_DIR, '.' + cleanRel);
    if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || `localhost:${config.port}`;
      const urlObj = new URL(req.url || '/', `http://${host}`);

      if (urlObj.pathname.startsWith('/api/')) {
        await handleApi(req, res, urlObj);
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        res.end('Method not allowed');
        return;
      }

      handleStatic(req, res, urlObj);
    } catch (err) {
      const status = err?.statusCode || 500;
      if (!res.headersSent) {
        sendJson(res, status, {
          error: status >= 500 ? 'Internal server error' : err.message
        });
      }
    }
  });

  return {
    ready,
    server,
    db,
    config,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      })
  };
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const { server, config, ready } = createApp();
  await ready; // rebuild from Turso first so the first visitor never sees an empty database
  server.listen(config.port, config.host, () => {
    console.log(
      `Ye-Genna 3D running at ${config.appUrl} (listening on ${config.host}:${config.port})`
    );
  });
}
