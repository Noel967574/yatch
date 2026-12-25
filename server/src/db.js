import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'site.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS content (
    key  TEXT PRIMARY KEY,
    body TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    kind       TEXT NOT NULL,
    name       TEXT,
    email      TEXT,
    payload    TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE,
    name          TEXT,
    pass_hash     TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user',
    balance_cents INTEGER NOT NULL DEFAULT 0,
    referral_code TEXT UNIQUE,
    referred_by   TEXT,
    kyc_status    TEXT NOT NULL DEFAULT 'unverified',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    jti        TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used_at    TEXT
  );

  CREATE TABLE IF NOT EXISTS plans (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    min_cents   INTEGER NOT NULL DEFAULT 0,
    max_cents   INTEGER NOT NULL DEFAULT 0,
    roi_pct     REAL NOT NULL DEFAULT 0,
    term_days   INTEGER NOT NULL DEFAULT 30,
    payout      TEXT NOT NULL DEFAULT 'at_maturity',
    description TEXT NOT NULL DEFAULT '',
    active      INTEGER NOT NULL DEFAULT 1,
    sort        INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS investments (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id           INTEGER NOT NULL REFERENCES plans(id),
    principal_cents   INTEGER NOT NULL,
    started_at        TEXT NOT NULL DEFAULT (datetime('now')),
    matures_at        TEXT NOT NULL,
    status            TEXT NOT NULL DEFAULT 'active',
    payout_cents      INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type        TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    status      TEXT NOT NULL DEFAULT 'pending',
    method      TEXT,
    reference   TEXT,
    note        TEXT,
    admin_note  TEXT,
    category    TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS products (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT NOT NULL,
    slug           TEXT NOT NULL UNIQUE,
    description    TEXT NOT NULL DEFAULT '',
    karat          INTEGER NOT NULL,
    category       TEXT NOT NULL,
    weight_grams   REAL NOT NULL DEFAULT 0,
    price_cents    INTEGER NOT NULL,
    image_url      TEXT NOT NULL DEFAULT '',
    stock          INTEGER NOT NULL DEFAULT 0,
    featured       INTEGER NOT NULL DEFAULT 0,
    active         INTEGER NOT NULL DEFAULT 1,
    created_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL REFERENCES users(id),
    status         TEXT NOT NULL DEFAULT 'processing',
    payment_method TEXT NOT NULL,
    payment_address TEXT NOT NULL DEFAULT '',
    subtotal_cents INTEGER NOT NULL,
    shipping_cents INTEGER NOT NULL DEFAULT 0,
    total_cents    INTEGER NOT NULL,
    customer_name  TEXT NOT NULL,
    email          TEXT NOT NULL,
    phone          TEXT NOT NULL,
    address        TEXT NOT NULL,
    city           TEXT NOT NULL,
    postal_code    TEXT NOT NULL,
    country        TEXT NOT NULL,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id   INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name TEXT NOT NULL,
    karat        INTEGER NOT NULL,
    quantity     INTEGER NOT NULL,
    unit_cents   INTEGER NOT NULL,
    weight_grams REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS yachts (
    id                       INTEGER PRIMARY KEY AUTOINCREMENT,
    slug                     TEXT NOT NULL UNIQUE,
    name                     TEXT NOT NULL,
    make                     TEXT NOT NULL,
    model                    TEXT NOT NULL,
    year                     INTEGER NOT NULL,
    length_m                 REAL NOT NULL,
    capacity                 INTEGER NOT NULL,
    location                 TEXT NOT NULL,
    country_code             TEXT NOT NULL DEFAULT '',
    region                   TEXT NOT NULL DEFAULT '',
    city                     TEXT NOT NULL DEFAULT '',
    currency                 TEXT NOT NULL DEFAULT 'USD',
    description              TEXT NOT NULL DEFAULT '',
    amenities                TEXT NOT NULL DEFAULT '[]',
    images                   TEXT NOT NULL DEFAULT '[]',
    sale_price_cents         INTEGER NOT NULL DEFAULT 0,
    rental_daily_cents       INTEGER NOT NULL DEFAULT 0,
    sale_enabled             INTEGER NOT NULL DEFAULT 0,
    rental_enabled           INTEGER NOT NULL DEFAULT 0,
    captain_available        INTEGER NOT NULL DEFAULT 0,
    crew_available           INTEGER NOT NULL DEFAULT 0,
    captain_daily_cents      INTEGER NOT NULL DEFAULT 0,
    crew_daily_cents         INTEGER NOT NULL DEFAULT 0,
    featured                 INTEGER NOT NULL DEFAULT 0,
    published                INTEGER NOT NULL DEFAULT 0,
    deleted                  INTEGER NOT NULL DEFAULT 0,
    created_at               TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at               TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS yacht_deals (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id             INTEGER NOT NULL REFERENCES users(id),
    yacht_id            INTEGER NOT NULL REFERENCES yachts(id),
    kind                TEXT NOT NULL,
    status              TEXT NOT NULL DEFAULT 'awaiting_payment',
    payment_status      TEXT NOT NULL DEFAULT 'pending',
    payment_method      TEXT NOT NULL DEFAULT 'bitcoin',
    payment_address     TEXT NOT NULL DEFAULT '',
    currency            TEXT NOT NULL DEFAULT 'USD',
    total_cents         INTEGER NOT NULL,
    amount_due_cents    INTEGER NOT NULL,
    payment_percent     INTEGER NOT NULL,
    start_date          TEXT,
    end_date            TEXT,
    rental_cancellation_terms TEXT NOT NULL DEFAULT '',
    rental_cancellation_days INTEGER NOT NULL DEFAULT 14,
    guest_count         INTEGER,
    captain             INTEGER NOT NULL DEFAULT 0,
    crew                INTEGER NOT NULL DEFAULT 0,
    customer_name       TEXT NOT NULL,
    email               TEXT NOT NULL,
    phone               TEXT NOT NULL DEFAULT '',
    message             TEXT NOT NULL DEFAULT '',
    created_at          TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS yacht_offers (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    yacht_id        INTEGER NOT NULL REFERENCES yachts(id),
    amount_cents    INTEGER NOT NULL,
    currency        TEXT NOT NULL DEFAULT 'USD',
    message         TEXT NOT NULL DEFAULT '',
    status          TEXT NOT NULL DEFAULT 'pending',
    admin_note      TEXT NOT NULL DEFAULT '',
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS yacht_settings (
    id                          INTEGER PRIMARY KEY CHECK (id = 1),
    purchase_deposit_percent    INTEGER NOT NULL DEFAULT 10,
    rental_deposit_percent      INTEGER NOT NULL DEFAULT 30,
    rental_cancellation_days    INTEGER NOT NULL DEFAULT 14,
    rental_cancellation_terms   TEXT NOT NULL DEFAULT 'Cancellation terms are confirmed with your booking specialist before payment.',
    updated_at                  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_yachts_published ON yachts(published, deleted, featured);
  CREATE INDEX IF NOT EXISTS idx_yacht_deals_user_created ON yacht_deals(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_yacht_deals_dates ON yacht_deals(yacht_id, start_date, end_date, status);
  CREATE INDEX IF NOT EXISTS idx_yacht_offers_user_created ON yacht_offers(user_id, created_at DESC);
`);

db.prepare('INSERT OR IGNORE INTO yacht_settings (id) VALUES (1)').run();

const yachtCols = db.prepare('PRAGMA table_info(yachts)').all().map((c) => c.name);
if (!yachtCols.includes('country_code')) db.exec("ALTER TABLE yachts ADD COLUMN country_code TEXT NOT NULL DEFAULT ''");
if (!yachtCols.includes('region')) db.exec("ALTER TABLE yachts ADD COLUMN region TEXT NOT NULL DEFAULT ''");
if (!yachtCols.includes('city')) db.exec("ALTER TABLE yachts ADD COLUMN city TEXT NOT NULL DEFAULT ''");
if (!yachtCols.includes('currency')) db.exec("ALTER TABLE yachts ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'");
db.exec("UPDATE yachts SET country_code = '' WHERE city = '' AND region = '' AND country_code = 'US'");

const dealCols = db.prepare('PRAGMA table_info(yacht_deals)').all().map((c) => c.name);
if (!dealCols.includes('currency')) db.exec("ALTER TABLE yacht_deals ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'");

const offerCols = db.prepare('PRAGMA table_info(yacht_offers)').all().map((c) => c.name);
if (!offerCols.includes('currency')) db.exec("ALTER TABLE yacht_offers ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'");
db.exec('CREATE INDEX IF NOT EXISTS idx_yachts_market ON yachts(country_code, region, city)');

const orderCols = db.prepare('PRAGMA table_info(orders)').all().map((c) => c.name);
if (!orderCols.includes('payment_status')) {
  db.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'pending'");
}
const orderColsWithPaymentStatus = db.prepare('PRAGMA table_info(orders)').all().map((c) => c.name);
if (!orderColsWithPaymentStatus.includes('payment_address')) {
  db.exec("ALTER TABLE orders ADD COLUMN payment_address TEXT NOT NULL DEFAULT ''");
}
db.exec("UPDATE orders SET payment_status = 'not_required' WHERE payment_method != 'bitcoin' AND payment_status = 'pending'");

// Manual admin adjustments are stored as type 'adjustment'; the category records
// which summary figure (returns, bonus, deposit…) the amount also counts toward.
const txCols = db.prepare('PRAGMA table_info(transactions)').all().map((c) => c.name);
if (!txCols.includes('category')) db.exec('ALTER TABLE transactions ADD COLUMN category TEXT');

// Pre-existing databases won't have the newer user columns.
const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
if (!userCols.includes('balance_cents')) {
  db.exec('ALTER TABLE users ADD COLUMN balance_cents INTEGER NOT NULL DEFAULT 0');
}
if (!userCols.includes('referral_code')) db.exec('ALTER TABLE users ADD COLUMN referral_code TEXT');
if (!userCols.includes('referred_by')) db.exec('ALTER TABLE users ADD COLUMN referred_by TEXT');
if (!userCols.includes('kyc_status')) db.exec("ALTER TABLE users ADD COLUMN kyc_status TEXT DEFAULT 'unverified'");
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral ON users(referral_code)');

export function getContent(key) {
  const row = db.prepare('SELECT body FROM content WHERE key = ?').get(key);
  return row ? JSON.parse(row.body) : null;
}

export function setContent(key, body) {
  db.prepare(
    'INSERT INTO content (key, body) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET body = excluded.body'
  ).run(key, JSON.stringify(body));
}

export function allContent() {
  return Object.fromEntries(
    db.prepare('SELECT key, body FROM content').all().map((r) => [r.key, JSON.parse(r.body)])
  );
}

export const asOfCents = (cents) => (Number(cents) / 100).toFixed(2);
