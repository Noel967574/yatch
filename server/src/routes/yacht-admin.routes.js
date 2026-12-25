import { Router } from 'express';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { dataDir, db } from '../db.js';
import { requireAdmin } from '../auth.js';
import { productCatalogStore } from '../product-catalog-store.js';
import { shapeYacht, validateYacht } from '../yacht-utils.js';

const router = Router();
router.use(requireAdmin);

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function requirePersistentImageStorage(res) {
  if (process.env.NODE_ENV === 'production' && !productCatalogStore.configured) {
    res.status(503).json({ error: 'Persistent yacht photo storage is not configured.' });
    return false;
  }
  return true;
}

const YACHT_COLUMNS = `
  name, make, model, year, length_m, capacity, location, country_code, region, city, currency, description, amenities, images,
  sale_price_cents, rental_daily_cents, sale_enabled, rental_enabled, captain_available,
  crew_available, captain_daily_cents, crew_daily_cents, featured, published
`;

function toValues(value) {
  return [
    value.name, value.make, value.model, value.year, value.lengthM, value.capacity, value.location,
    value.countryCode, value.region, value.city, value.currency,
    value.description, JSON.stringify(value.amenities), JSON.stringify(value.images),
    value.salePriceCents, value.rentalDailyCents, value.saleEnabled, value.rentalEnabled,
    value.captainAvailable, value.crewAvailable, value.captainDailyCents, value.crewDailyCents,
    value.featured, value.published
  ];
}

router.get('/yachts', (_req, res) => {
  const rows = db.prepare('SELECT * FROM yachts ORDER BY deleted ASC, published DESC, id DESC').all();
  res.json(rows.map(shapeYacht));
});

router.post('/yachts', (req, res) => {
  const result = validateYacht(req.body);
  if (result.error) return res.status(400).json({ error: result.error });
  const value = result.value;
  const slugBase = value.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'yacht';
  const slug = `${slugBase}-${Date.now().toString(36)}`;
  const placeholders = Array(YACHT_COLUMNS.split(',').length).fill('?').join(', ');
  const inserted = db.prepare(`INSERT INTO yachts (slug, ${YACHT_COLUMNS}) VALUES (?, ${placeholders})`)
    .run(slug, ...toValues(value));
  res.status(201).json(shapeYacht(db.prepare('SELECT * FROM yachts WHERE id = ?').get(inserted.lastInsertRowid)));
});

router.put('/yachts/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid yacht ID.' });
  const existing = db.prepare('SELECT * FROM yachts WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Yacht not found.' });
  const result = validateYacht(req.body);
  if (result.error) return res.status(400).json({ error: result.error });
  const value = result.value;
  const assignments = YACHT_COLUMNS.split(',').map((column) => `${column.trim()} = ?`).join(', ');
  const update = db.prepare(`
    UPDATE yachts SET ${assignments}, updated_at = datetime('now')
    WHERE id = ?
  `);
  update.run(...toValues(value), id);
  res.json(shapeYacht(db.prepare('SELECT * FROM yachts WHERE id = ?').get(id)));
});

router.delete('/yachts/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid yacht ID.' });
  const result = db.prepare(`
    UPDATE yachts SET deleted = 1, published = 0, updated_at = datetime('now')
    WHERE id = ? AND deleted = 0
  `).run(id);
  if (!result.changes) return res.status(404).json({ error: 'Yacht not found.' });
  res.json({ ok: true });
});

router.post('/yacht-images', asyncRoute(async (req, res) => {
  const dataUrl = String(req.body.dataUrl || '');
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return res.status(400).json({ error: 'Choose a PNG, JPEG or WebP yacht photo.' });
  const [, mimeType, encoded] = match;
  const image = Buffer.from(encoded, 'base64');
  if (!image.length || image.length > 4 * 1024 * 1024 || image.toString('base64') !== encoded)
    return res.status(400).json({ error: 'Yacht photos must be smaller than 4 MB.' });
  const validSignature = mimeType === 'image/png'
    ? image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mimeType === 'image/jpeg'
      ? image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff
      : image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
  if (!validSignature) return res.status(400).json({ error: 'The selected file does not match its image type.' });
  if (!requirePersistentImageStorage(res)) return;
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice('image/'.length);
  if (productCatalogStore.configured) {
    const imageUrl = await productCatalogStore.uploadImage(image, mimeType, extension);
    return res.status(201).json({ imageUrl });
  }
  const filename = `${randomUUID()}.${extension}`;
  const imageDirectory = path.join(dataDir, 'yacht-images');
  mkdirSync(imageDirectory, { recursive: true });
  writeFileSync(path.join(imageDirectory, filename), image, { flag: 'wx' });
  res.status(201).json({ imageUrl: `/api/yacht-images/${filename}` });
}));

router.get('/yacht-deals', (_req, res) => {
  const rows = db.prepare(`
    SELECT d.*, y.name AS yacht_name, y.slug AS yacht_slug, y.make, y.model, y.location, y.images,
      u.name AS account_name, u.email AS account_email
    FROM yacht_deals d JOIN yachts y ON y.id = d.yacht_id JOIN users u ON u.id = d.user_id
    ORDER BY d.id DESC LIMIT 500
  `).all();
  res.json(rows.map((row) => ({ ...row, images: JSON.parse(row.images), captain: Boolean(row.captain), crew: Boolean(row.crew) })));
});

router.post('/yacht-deals/:id/confirm-payment', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid booking ID.' });
  db.exec('BEGIN IMMEDIATE');
  try {
    const deal = db.prepare('SELECT * FROM yacht_deals WHERE id = ?').get(id);
    if (!deal) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (!['pending', 'reported'].includes(deal.payment_status) || deal.status !== 'awaiting_payment') {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: 'This booking is not awaiting Bitcoin payment confirmation.' });
    }
    if (deal.kind === 'rental') {
      const conflict = db.prepare(`
        SELECT id FROM yacht_deals
        WHERE yacht_id = ? AND kind = 'rental' AND status = 'confirmed'
          AND id != ? AND start_date < ? AND end_date > ? LIMIT 1
      `).get(deal.yacht_id, deal.id, deal.end_date, deal.start_date);
      if (conflict) {
        db.exec('ROLLBACK');
        return res.status(409).json({ error: 'The dates now overlap another confirmed booking. Resolve the booking before confirming payment.' });
      }
    }
    const status = deal.kind === 'rental' ? 'confirmed' : 'reserved';
    const changed = db.prepare(`
      UPDATE yacht_deals SET payment_status = 'confirmed', status = ?, updated_at = datetime('now')
      WHERE id = ? AND status = 'awaiting_payment' AND payment_status IN ('pending', 'reported')
    `).run(status, id);
    if (!changed.changes) {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: 'This booking is no longer awaiting payment confirmation.' });
    }
    db.exec('COMMIT');
    res.json({ ok: true, paymentStatus: 'confirmed', status });
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});

router.patch('/yacht-deals/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid booking ID.' });
  const deal = db.prepare('SELECT * FROM yacht_deals WHERE id = ?').get(id);
  if (!deal) return res.status(404).json({ error: 'Booking not found.' });
  const status = String(req.body.status || '');
  const transitions = deal.kind === 'purchase'
    ? { awaiting_payment: ['cancelled'], reserved: ['survey', 'cancelled'], survey: ['documentation', 'cancelled'], documentation: ['handover', 'cancelled'], handover: ['completed', 'cancelled'] }
    : { awaiting_payment: ['cancelled'], confirmed: ['completed', 'cancelled'] };
  if (!transitions[deal.status]?.includes(status))
    return res.status(409).json({ error: `A ${deal.kind} cannot move from ${deal.status} to ${status}.` });
  if (status === 'completed' && deal.payment_status !== 'confirmed')
    return res.status(409).json({ error: 'Confirm payment before completing this transaction.' });
  if (status === 'cancelled' && deal.payment_status === 'confirmed' && req.body.refundArranged !== true)
    return res.status(409).json({ error: 'Arrange any applicable refund manually, then confirm it before cancelling this paid transaction.' });
  db.prepare("UPDATE yacht_deals SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  if (status === 'completed' && deal.kind === 'purchase')
    db.prepare("UPDATE yachts SET sale_enabled = 0, rental_enabled = 0, published = 0, updated_at = datetime('now') WHERE id = ?").run(deal.yacht_id);
  if (status === 'cancelled' && deal.payment_status !== 'confirmed')
    db.prepare("UPDATE yacht_deals SET payment_status = 'cancelled' WHERE id = ?").run(id);
  res.json({ ok: true, status });
});

router.get('/yacht-offers', (_req, res) => {
  const rows = db.prepare(`
    SELECT o.*, y.name AS yacht_name, y.slug AS yacht_slug, y.location, y.sale_price_cents,
      u.email AS account_email, u.name AS account_name
    FROM yacht_offers o JOIN yachts y ON y.id = o.yacht_id JOIN users u ON u.id = o.user_id
    ORDER BY o.id DESC LIMIT 500
  `).all();
  res.json(rows);
});

router.patch('/yacht-offers/:id', (req, res) => {
  const id = Number(req.params.id);
  const offer = db.prepare('SELECT * FROM yacht_offers WHERE id = ?').get(id);
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });
  if (offer.status !== 'pending') return res.status(409).json({ error: 'This offer has already been reviewed.' });
  const status = String(req.body.status || '');
  if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ error: 'Choose to accept or reject this offer.' });
  const note = String(req.body.adminNote || '').trim().slice(0, 1000);
  db.prepare("UPDATE yacht_offers SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(status, note, id);
  res.json({ ok: true, status });
});

router.get('/yacht-settings', (_req, res) => {
  const settings = db.prepare('SELECT * FROM yacht_settings WHERE id = 1').get();
  res.json({
    purchaseDepositPercent: settings.purchase_deposit_percent,
    rentalDepositPercent: settings.rental_deposit_percent,
    rentalCancellationDays: settings.rental_cancellation_days,
    rentalCancellationTerms: settings.rental_cancellation_terms
  });
});

router.put('/yacht-settings', (req, res) => {
  const purchasePercent = Number(req.body.purchaseDepositPercent);
  const rentalPercent = Number(req.body.rentalDepositPercent);
  const cancellationDays = Number(req.body.rentalCancellationDays);
  const cancellationTerms = String(req.body.rentalCancellationTerms || '').trim().slice(0, 1000);
  if (![purchasePercent, rentalPercent].every((value) => Number.isInteger(value) && value >= 1 && value <= 100))
    return res.status(400).json({ error: 'Purchase and rental payment percentages must be whole numbers from 1 to 100.' });
  if (!Number.isInteger(cancellationDays) || cancellationDays < 0 || cancellationDays > 365)
    return res.status(400).json({ error: 'Cancellation notice must be from 0 to 365 days.' });
  if (!cancellationTerms) return res.status(400).json({ error: 'Enter the rental cancellation terms.' });
  db.prepare(`
    UPDATE yacht_settings SET purchase_deposit_percent = ?, rental_deposit_percent = ?,
      rental_cancellation_days = ?, rental_cancellation_terms = ?, updated_at = datetime('now')
    WHERE id = 1
  `).run(purchasePercent, rentalPercent, cancellationDays, cancellationTerms);
  res.json({
    purchaseDepositPercent: purchasePercent,
    rentalDepositPercent: rentalPercent,
    rentalCancellationDays: cancellationDays,
    rentalCancellationTerms: cancellationTerms
  });
});

export default router;
