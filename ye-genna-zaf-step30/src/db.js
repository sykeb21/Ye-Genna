import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { hashPasscode, hashToken, verifyPasscode } from './crypto.js';

export const ALLOWED_GLAZES = new Set([
  'ivory',
  'forest',
  'sage',
  'navy',
  'burgundy',
  'plum',
  'blush',
  'gold',
  'emerald',
  'ruby',
  'sapphire',
  'candy',
  'mint',
  'lavender',
  'rose'
]);
export const ALLOWED_TOPPERS = new Set(['star', 'diamond', 'heart', 'moon', 'clover', 'meskel', 'jebena']);
export const ALLOWED_LIGHT_PATTERNS = new Set(['mixed', 'twinkle', 'fade', 'chase', 'steady']);
export const ALLOWED_LIGHTS = new Set(['warm', 'colorful', 'off', 'multicolor', 'tibeb', 'pastel']);
export const ALLOWED_ORNAMENT_SETS = new Set(['glass', 'vintage', 'ceramic', 'none', 'classic', 'gold', 'berry', 'festive', 'festive-light', 'festive-medium', 'festive-heavy', 'candy', 'snow', 'minimal']);

export const ALLOWED_BOX_SHAPES = new Set(['square', 'tall', 'wide', 'round']);
export const ALLOWED_BOX_COLORS = new Set([
  'crimson',
  'forest',
  'midnight',
  'gold',
  'ivory',
  'navy',
  'plum',
  'turquoise',
  'magenta',
  'orange'
]);
export const ALLOWED_PATTERNS = new Set(['solid', 'dots', 'stripes', 'tibeb']);
export const ALLOWED_RIBBON_COLORS = new Set([
  'cream', 'gold', 'crimson', 'emerald', 'blush', 'silver', 'cyan'
]);

function safeCompareHash(token, expectedHash) {
  if (!token || !expectedHash) return false;
  const candidate = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS trees (
    id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, owner_name TEXT NOT NULL,
    greeting TEXT NOT NULL DEFAULT '', glaze TEXT NOT NULL DEFAULT 'ivory',
    topper TEXT NOT NULL DEFAULT 'heart', lights TEXT NOT NULL DEFAULT 'warm',
    ornaments TEXT NOT NULL DEFAULT 'glass', snow INTEGER NOT NULL DEFAULT 1,
    candy INTEGER NOT NULL DEFAULT 1, light_pattern TEXT NOT NULL DEFAULT 'mixed',
    unlock_preset TEXT NOT NULL DEFAULT 'genna', unlock_at TEXT NOT NULL,
    passcode_hash TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS gifts (
    id TEXT PRIMARY KEY, tree_id TEXT NOT NULL, sender_name TEXT NOT NULL,
    message TEXT NOT NULL, box_shape TEXT NOT NULL DEFAULT 'square',
    box_color TEXT NOT NULL DEFAULT 'crimson', pattern TEXT NOT NULL DEFAULT 'solid',
    ribbon_color TEXT NOT NULL DEFAULT 'cream', delete_token_hash TEXT,
    slot_index INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, open_date TEXT)`,
  `CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint TEXT NOT NULL, tree_slug TEXT NOT NULL, subscription_json TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (tree_slug, endpoint))`
];

export function createDatabase(dbPath, { remote = null } = {}) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS trees (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      owner_name TEXT NOT NULL,
      greeting TEXT NOT NULL DEFAULT '',
      glaze TEXT NOT NULL DEFAULT 'ivory',
      topper TEXT NOT NULL DEFAULT 'heart',
      lights TEXT NOT NULL DEFAULT 'warm',
      ornaments TEXT NOT NULL DEFAULT 'glass',
      snow INTEGER NOT NULL DEFAULT 1,
      candy INTEGER NOT NULL DEFAULT 1,
      light_pattern TEXT NOT NULL DEFAULT 'mixed',
      unlock_preset TEXT NOT NULL DEFAULT 'genna',
      unlock_at TEXT NOT NULL,
      passcode_hash TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY,
      tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      box_shape TEXT NOT NULL DEFAULT 'square',
      box_color TEXT NOT NULL DEFAULT 'crimson',
      pattern TEXT NOT NULL DEFAULT 'solid',
      ribbon_color TEXT NOT NULL DEFAULT 'cream',
      delete_token_hash TEXT,
      slot_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_gifts_tree_created ON gifts(tree_id, created_at ASC);
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT NOT NULL, tree_slug TEXT NOT NULL, subscription_json TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (tree_slug, endpoint)
    );
    CREATE INDEX IF NOT EXISTS idx_push_subscriptions_tree ON push_subscriptions(tree_slug);
  `);

  // Per-letter opening date; migration is safe for existing databases.
  const giftColumns = db.prepare(`PRAGMA table_info(gifts)`).all().map((c) => c.name);
  if (!giftColumns.includes('open_date')) db.exec(`ALTER TABLE gifts ADD COLUMN open_date TEXT`);
  const treeColumns = db.prepare(`PRAGMA table_info(trees)`).all().map((c) => c.name);
  if (!treeColumns.includes('snow')) db.exec(`ALTER TABLE trees ADD COLUMN snow INTEGER NOT NULL DEFAULT 1`);
  if (!treeColumns.includes('candy')) db.exec(`ALTER TABLE trees ADD COLUMN candy INTEGER NOT NULL DEFAULT 1`);
  if (!treeColumns.includes('light_pattern')) db.exec(`ALTER TABLE trees ADD COLUMN light_pattern TEXT NOT NULL DEFAULT 'mixed'`);

  const stmtInsertTree = db.prepare(`
    INSERT INTO trees (
      id, slug, owner_name, greeting, glaze, topper, lights, ornaments,
      snow, candy, light_pattern,
      unlock_preset, unlock_at, passcode_hash, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const stmtUpdateTreeStyle = db.prepare(`
    UPDATE trees
    SET glaze = ?, topper = ?, lights = ?, ornaments = ?, snow = ?, candy = ?, light_pattern = ?, greeting = ?
    WHERE slug = ?
  `);

  const stmtGetTreeBySlug = db.prepare(`
    SELECT
      id, slug, owner_name, greeting, glaze, topper, lights, ornaments,
      snow, candy, light_pattern,
      unlock_preset, unlock_at, passcode_hash, created_at
    FROM trees WHERE slug = ?
  `);

  const stmtInsertGift = db.prepare(`
    INSERT INTO gifts (
      id, tree_id, sender_name, message, box_shape, box_color, pattern,
      ribbon_color, delete_token_hash, slot_index, created_at, open_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const stmtListGifts = db.prepare(`
    SELECT
      id, tree_id, sender_name, message, box_shape, box_color, pattern,
      ribbon_color, delete_token_hash, slot_index, created_at, open_date
    FROM gifts WHERE tree_id = ?
    ORDER BY created_at ASC
  `);

  const stmtGetGiftById = db.prepare(`
    SELECT id, tree_id, delete_token_hash FROM gifts WHERE id = ? AND tree_id = ?
  `);

  const stmtCountGifts = db.prepare(`SELECT COUNT(*) AS count FROM gifts WHERE tree_id = ?`);

  const stmtDeleteGift = db.prepare(`DELETE FROM gifts WHERE id = ? AND tree_id = ?`);

  const stmtStats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM trees) AS total_trees,
      (SELECT COUNT(*) FROM gifts) AS total_gifts
  `);

  // ---- Optional durable mirror (Turso). Local SQLite stays the source the app reads/writes. ----
  let remoteChain = Promise.resolve();
  function enqueueRemote(statements) {
    if (!remote) return;
    remoteChain = remoteChain
      .then(() => remote.run(statements))
      .catch(async (err) => {
        console.warn('Turso write failed, retrying once:', err.message);
        try { await new Promise((r) => setTimeout(r, 600)); await remote.run(statements); }
        catch (err2) { console.error('Turso write dropped:', err2.message); }
      });
  }
  function persistRow(table, keyCol, keyVal) {
    if (!remote) return;
    const row = db.prepare(`SELECT * FROM ${table} WHERE ${keyCol} = ?`).get(keyVal);
    if (!row) return;
    const cols = Object.keys(row);
    enqueueRemote([{
      sql: `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      args: cols.map((c) => row[c])
    }]);
  }
  function flush() { return remoteChain; }

  async function restoreFromRemote() {
    if (!remote) { seedDemoTreeIfEmpty(); return; }
    await remote.run(SCHEMA_STATEMENTS.map((sql) => ({ sql })));
    // Add columns introduced later; ignore "duplicate column" errors on up-to-date databases.
    for (const sql of [
      'ALTER TABLE gifts ADD COLUMN open_date TEXT',
      'ALTER TABLE trees ADD COLUMN snow INTEGER NOT NULL DEFAULT 1',
      'ALTER TABLE trees ADD COLUMN candy INTEGER NOT NULL DEFAULT 1',
      "ALTER TABLE trees ADD COLUMN light_pattern TEXT NOT NULL DEFAULT 'mixed'"
    ]) {
      try { await remote.run([{ sql }]); } catch { /* already there */ }
    }
    const [trees, gifts, subscriptions] = await remote.run([{ sql: 'SELECT * FROM trees' }, { sql: 'SELECT * FROM gifts' }, { sql: 'SELECT * FROM push_subscriptions' }]);
    db.exec('DELETE FROM gifts; DELETE FROM trees; DELETE FROM push_subscriptions;');
    const insertRows = (table, rows) => {
      const known = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => known.has(c));
        db.prepare(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
          .run(...cols.map((c) => row[c]));
      }
    };
    insertRows('trees', trees);
    insertRows('gifts', gifts);
    insertRows('push_subscriptions', subscriptions);
    console.log(`Restored ${trees.length} trees, ${gifts.length} gifts, and ${subscriptions.length} notification subscriptions from Turso.`);
    seedDemoTreeIfEmpty();
  }

  function serializeTree(row, gifts, includeMessages) {
    const unlockMs = Date.parse(row.unlock_at);
    const isUnlocked = Number.isFinite(unlockMs) ? Date.now() >= unlockMs : false;
    // Only a verified owner (valid PIN) ever receives message text; the public never does.
    const reveal = Boolean(includeMessages);
    const todayAddis = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

    return {
      slug: row.slug,
      ownerName: row.owner_name,
      greeting: row.greeting,
      glaze: row.glaze,
      topper: row.topper,
      lights: row.lights,
      ornaments: row.ornaments,
      snow: Boolean(row.snow),
      candy: Boolean(row.candy),
      lightPattern: row.light_pattern || 'mixed',
      unlockPreset: row.unlock_preset,
      unlockAt: row.unlock_at,
      isUnlocked,
      ownerRevealed: Boolean(includeMessages),
      hasPasscode: Boolean(row.passcode_hash),
      giftCount: gifts.length,
      createdAt: row.created_at,
      gifts: gifts.map((g) => ({
        id: g.id,
        senderName: g.sender_name,
        boxShape: g.box_shape,
        boxColor: g.box_color,
        pattern: g.pattern,
        ribbonColor: g.ribbon_color,
        slotIndex: g.slot_index,
        locked: !(reveal && (!g.open_date || todayAddis >= g.open_date)),
        message: reveal && (!g.open_date || todayAddis >= g.open_date) ? g.message : null,
        openDate: g.open_date || null,
        createdAt: g.created_at
      }))
    };
  }

  function createTree({
    slug,
    ownerName,
    greeting,
    glaze,
    topper,
    lights,
    ornaments,
    snow = true,
    candy = true,
    lightPattern = 'mixed',
    unlockPreset,
    unlockAt,
    passcode
  }) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const passcodeHash = passcode ? hashPasscode(passcode) : null;

    stmtInsertTree.run(
      id,
      slug,
      ownerName,
      greeting,
      glaze,
      topper,
      lights,
      ornaments,
      snow ? 1 : 0,
      candy ? 1 : 0,
      lightPattern,
      unlockPreset,
      unlockAt,
      passcodeHash,
      createdAt
    );
    persistRow('trees', 'slug', slug);

    return getTree(slug, false);
  }

  function updateTreeStyle(slug, { glaze, topper, lights, ornaments, snow, candy, lightPattern, greeting }) {
    stmtUpdateTreeStyle.run(glaze, topper, lights, ornaments, snow ? 1 : 0, candy ? 1 : 0, lightPattern, greeting, slug);
    persistRow('trees', 'slug', slug);
    return getTree(slug, true);
  }

  function getTree(slug, revealWithPasscode = false) {
    const row = stmtGetTreeBySlug.get(slug);
    if (!row) return null;
    const gifts = stmtListGifts.all(row.id);
    return serializeTree(row, gifts, revealWithPasscode);
  }

  function verifyTreePasscode(slug, passcode) {
    const row = stmtGetTreeBySlug.get(slug);
    if (!row) return { exists: false, valid: false };
    if (!row.passcode_hash) return { exists: true, valid: false, noPasscode: true };
    return { exists: true, valid: verifyPasscode(passcode, row.passcode_hash) };
  }

  function addGift(slug, { senderName, message, boxShape, boxColor, pattern, ribbonColor, openDate }) {
    const row = stmtGetTreeBySlug.get(slug);
    if (!row) return null;

    const { count } = stmtCountGifts.get(row.id);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const slotIndex = Number(count) || 0;
    const deleteToken = crypto.randomBytes(18).toString('hex');
    const deleteTokenHash = hashToken(deleteToken);

    stmtInsertGift.run(
      id,
      row.id,
      senderName,
      message,
      boxShape,
      boxColor,
      pattern,
      ribbonColor,
      deleteTokenHash,
      slotIndex,
      createdAt,
      openDate || null
    );
    persistRow('gifts', 'id', id);

    return {
      tree: getTree(slug, false),
      giftId: id,
      deleteToken
    };
  }

  function removeGift(slug, giftId, { passcode = '', deleteToken = '' } = {}) {
    const row = stmtGetTreeBySlug.get(slug);
    if (!row) return { exists: false, authorized: false, deleted: false };

    const gift = stmtGetGiftById.get(giftId, row.id);
    if (!gift) return { exists: true, authorized: false, deleted: false, notFound: true };

    const ownerValid = Boolean(
      row.passcode_hash && passcode && verifyPasscode(passcode, row.passcode_hash)
    );
    // Owner-only: sender delete tokens no longer authorize deletion.
    if (!ownerValid) {
      return { exists: true, authorized: false, deleted: false };
    }

    const result = stmtDeleteGift.run(giftId, row.id);
    if (result.changes > 0) enqueueRemote([{ sql: 'DELETE FROM gifts WHERE id = ?', args: [giftId] }]);
    return {
      exists: true,
      authorized: true,
      deleted: result.changes > 0,
      ownerReveal: ownerValid
    };
  }

  function savePushSubscription(slug, subscription) {
    const endpoint = String(subscription?.endpoint || '');
    if (!endpoint) throw new Error('A push endpoint is required.');
    const subscriptionJson = JSON.stringify({ endpoint, keys: subscription.keys || {} });
    const createdAt = new Date().toISOString();
    db.prepare(`INSERT OR REPLACE INTO push_subscriptions (endpoint, tree_slug, subscription_json, created_at) VALUES (?, ?, ?, ?)`)
      .run(endpoint, slug, subscriptionJson, createdAt);
    if (remote) enqueueRemote([{ sql: 'INSERT OR REPLACE INTO push_subscriptions (endpoint, tree_slug, subscription_json, created_at) VALUES (?, ?, ?, ?)', args: [endpoint, slug, subscriptionJson, createdAt] }]);
    return { saved: true };
  }

  function listPushSubscriptions(slug) {
    return db.prepare(`SELECT endpoint, subscription_json FROM push_subscriptions WHERE tree_slug = ?`).all(slug)
      .map((row) => ({ endpoint: row.endpoint, subscription: JSON.parse(row.subscription_json) }));
  }

  function hasPushSubscription(slug, endpoint) {
    return Boolean(db.prepare(`SELECT 1 FROM push_subscriptions WHERE tree_slug = ? AND endpoint = ?`).get(slug, endpoint));
  }

  function removePushSubscription(slug, endpoint) {
    const result = db.prepare(`DELETE FROM push_subscriptions WHERE tree_slug = ? AND endpoint = ?`).run(slug, endpoint);
    if (result.changes > 0 && remote) enqueueRemote([{ sql: 'DELETE FROM push_subscriptions WHERE tree_slug = ? AND endpoint = ?', args: [slug, endpoint] }]);
    return result.changes > 0;
  }

  function getStats() {
    const row = stmtStats.get();
    return {
      totalTrees: Number(row?.total_trees || 0),
      totalGifts: Number(row?.total_gifts || 0)
    };
  }

  function seedDemoTreeIfEmpty() {
    const existing = stmtGetTreeBySlug.get('addis-demo');
    if (existing) return;

    createTree({
      slug: 'addis-demo',
      ownerName: 'Selam',
      greeting: 'መልካም የገና በዓል! Spin the 3D tree and tap any gift box underneath.',
      glaze: 'ivory',
      topper: 'heart',
      lights: 'warm',
      ornaments: 'glass',
      unlockPreset: 'instant',
      unlockAt: new Date(Date.now() - 60_000).toISOString(),
      passcode: ''
    });

    const sampleGifts = [
      {
        senderName: 'Dawit',
        boxShape: 'square',
        boxColor: 'crimson',
        pattern: 'solid',
        ribbonColor: 'cream',
        message: 'መልካም ገና! Wishing you peace, strong buna mornings, and big wins in 2019 EC!'
      },
      {
        senderName: 'Hanna (DC)',
        boxShape: 'square',
        boxColor: 'midnight',
        pattern: 'dots',
        ribbonColor: 'cream',
        message: 'Sending love all the way from DC to Bole! Save some doro wat for me.'
      },
      {
        senderName: 'Yonas',
        boxShape: 'wide',
        boxColor: 'crimson',
        pattern: 'solid',
        ribbonColor: 'blush',
        message: 'To another year of building and shipping cool ideas in Addis Ababa!'
      },
      {
        senderName: 'Mekdes',
        boxShape: 'tall',
        boxColor: 'forest',
        pattern: 'dots',
        ribbonColor: 'gold',
        message: 'May your home be filled with warmth, laughter, and joy this Tahsas 29.'
      },
      {
        senderName: 'Biniyam',
        boxShape: 'round',
        boxColor: 'gold',
        pattern: 'tibeb',
        ribbonColor: 'crimson',
        message: 'Gursha & blessings to you and the whole family! Enkuan aderesachu.'
      },
      {
        senderName: 'Tigist',
        boxShape: 'tall',
        boxColor: 'ivory',
        pattern: 'stripes',
        ribbonColor: 'crimson',
        message: 'Buna on me next week around Kazanchis — Melkam Genna!'
      },
      {
        senderName: 'Samuel',
        boxShape: 'square',
        boxColor: 'navy',
        pattern: 'dots',
        ribbonColor: 'gold',
        message: 'Spinning by to drop a quick Genna gift under your tree!'
      }
    ];

    for (const gift of sampleGifts) {
      addGift('addis-demo', gift);
    }
  }

  if (!remote) seedDemoTreeIfEmpty();

  return {
    restoreFromRemote,
    flush,
    createTree,
    updateTreeStyle,
    getTree,
    verifyTreePasscode,
    addGift,
    removeGift,
    savePushSubscription,
    listPushSubscriptions,
    removePushSubscription,
    hasPushSubscription,
    getStats,
    close: () => db.close()
  };
}
