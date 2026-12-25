import { Router } from 'express';
import { db } from '../db.js';
import { requireUser } from '../auth.js';
import { submitLimit } from '../util.js';
import { getBitcoinPayment } from '../payment.config.js';
import { isDateOnly, rentalDays } from '../yacht-utils.js';

const deals = Router();
const offers = Router();
deals.use(requireUser);
offers.use(requireUser);

function paymentPercent(kind) {
  const settings = db.prepare('SELECT * FROM yacht_settings WHERE id = 1').get();
  return settings;
}

function hasConfirmedConflict(yachtId, startDate, endDate, excludeId = 0) {
  return db.prepare(`
    SELECT id FROM yacht_deals
    WHERE yacht_id = ? AND kind = 'rental' AND status = 'confirmed'
      AND id != ? AND start_date < ? AND end_date > ?
    LIMIT 1
  `).get(yachtId, excludeId, endDate, startDate);
}

deals.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT d.*, y.name AS yacht_name, y.slug AS yacht_slug, y.make, y.model, y.location, y.images
    FROM yacht_deals d JOIN yachts y ON y.id = d.yacht_id
    WHERE d.user_id = ? ORDER BY d.id DESC LIMIT 100
  `).all(req.user.id);
  res.json(rows.map((row) => ({ ...row, images: JSON.parse(row.images), captain: Boolean(row.captain), crew: Boolean(row.crew) })));
});

deals.post('/', submitLimit, (req, res) => {
  const kind = String(req.body.kind || '');
  const yachtId = Number(req.body.yachtId);
  if (!['purchase', 'rental'].includes(kind)) return res.status(400).json({ error: 'Choose a purchase or rental.' });
  if (!Number.isSafeInteger(yachtId) || yachtId < 1) return res.status(400).json({ error: 'Choose a valid yacht.' });
  const yacht = db.prepare('SELECT * FROM yachts WHERE id = ? AND published = 1 AND deleted = 0').get(yachtId);
  if (!yacht) return res.status(404).json({ error: 'This yacht is not available.' });

  let totalCents;
  let startDate = null;
  let endDate = null;
  let guestCount = null;
  let captain = 0;
  let crew = 0;
  if (kind === 'purchase') {
    if (!yacht.sale_enabled || yacht.sale_price_cents <= 0) return res.status(409).json({ error: 'This yacht is not currently listed for purchase.' });
    totalCents = yacht.sale_price_cents;
  } else {
    if (!yacht.rental_enabled || yacht.rental_daily_cents <= 0) return res.status(409).json({ error: 'This yacht is not currently listed for rental.' });
    startDate = String(req.body.startDate || '');
    endDate = String(req.body.endDate || '');
    const days = rentalDays(startDate, endDate);
    if (!days) return res.status(400).json({ error: 'Choose valid rental dates from 1 to 90 days.' });
    guestCount = Number(req.body.guestCount);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > yacht.capacity)
      return res.status(400).json({ error: `Guest count must be between 1 and ${yacht.capacity}.` });
    captain = Number(req.body.captain === true);
    crew = Number(req.body.crew === true);
    if (captain && !yacht.captain_available) return res.status(400).json({ error: 'A captain is not available for this yacht.' });
    if (crew && !yacht.crew_available) return res.status(400).json({ error: 'Additional crew is not available for this yacht.' });
    if (hasConfirmedConflict(yacht.id, startDate, endDate))
      return res.status(409).json({ error: 'Those dates overlap a confirmed booking. Choose different dates.' });
    totalCents = days * yacht.rental_daily_cents
      + days * (captain ? yacht.captain_daily_cents : 0)
      + days * (crew ? yacht.crew_daily_cents : 0);
  }

  const settings = paymentPercent(kind);
  const percent = kind === 'purchase' ? settings.purchase_deposit_percent : settings.rental_deposit_percent;
  const amountDueCents = Math.round(totalCents * percent / 100);
  const payment = getBitcoinPayment();
  const name = String(req.user.name || req.user.email).trim().slice(0, 200);
  const email = String(req.user.email).trim().slice(0, 200);
  const phone = String(req.body.phone || '').trim().slice(0, 80);
  const message = String(req.body.message || '').trim().slice(0, 1500);

  db.exec('BEGIN IMMEDIATE');
  try {
    if (kind === 'rental' && hasConfirmedConflict(yacht.id, startDate, endDate)) {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: 'Those dates have just been confirmed for another booking. Choose different dates.' });
    }
    const result = db.prepare(`
      INSERT INTO yacht_deals
        (user_id, yacht_id, kind, status, payment_status, payment_method, payment_address, currency,
         total_cents, amount_due_cents, payment_percent, start_date, end_date, guest_count,
         rental_cancellation_terms, rental_cancellation_days, captain, crew, customer_name, email, phone, message)
      VALUES (?, ?, ?, 'awaiting_payment', 'pending', 'bitcoin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id, yacht.id, kind, payment.address, yacht.currency, totalCents, amountDueCents, percent,
      startDate, endDate, guestCount, kind === 'rental' ? settings.rental_cancellation_terms : '',
      kind === 'rental' ? settings.rental_cancellation_days : 0, captain, crew, name, email, phone, message
    );
    db.exec('COMMIT');
    res.status(201).json({
      dealId: result.lastInsertRowid,
      kind,
      status: 'awaiting_payment',
      paymentStatus: 'pending',
      totalCents,
      amountDueCents,
      paymentPercent: percent,
      currency: yacht.currency,
      payment: { currency: payment.currency, network: payment.network, address: payment.address }
    });
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});

deals.post('/:id/report-payment', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid booking ID.' });
  const deal = db.prepare('SELECT * FROM yacht_deals WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!deal) return res.status(404).json({ error: 'Booking not found.' });
  if (deal.payment_status === 'reported') return res.json({ ok: true, paymentStatus: 'reported' });
  if (deal.payment_status !== 'pending' || deal.status !== 'awaiting_payment')
    return res.status(409).json({ error: 'This booking is not awaiting a payment report.' });
  const result = db.prepare(`
    UPDATE yacht_deals SET payment_status = 'reported', updated_at = datetime('now')
    WHERE id = ? AND user_id = ? AND payment_status = 'pending' AND status = 'awaiting_payment'
  `).run(id, req.user.id);
  if (!result.changes) return res.status(409).json({ error: 'This booking is no longer awaiting a payment report.' });
  res.json({ ok: true, paymentStatus: 'reported' });
});

offers.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT o.*, y.name AS yacht_name, y.slug AS yacht_slug, y.location, y.sale_price_cents
    FROM yacht_offers o JOIN yachts y ON y.id = o.yacht_id
    WHERE o.user_id = ? ORDER BY o.id DESC LIMIT 100
  `).all(req.user.id);
  res.json(rows);
});

offers.post('/', submitLimit, (req, res) => {
  const yachtId = Number(req.body.yachtId);
  const amount = Number(req.body.amount);
  if (!Number.isSafeInteger(yachtId) || yachtId < 1) return res.status(400).json({ error: 'Choose a valid yacht.' });
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000)
    return res.status(400).json({ error: 'Enter a valid offer amount.' });
  const yacht = db.prepare('SELECT id, currency FROM yachts WHERE id = ? AND published = 1 AND deleted = 0 AND sale_enabled = 1').get(yachtId);
  if (!yacht) return res.status(404).json({ error: 'This yacht is not currently listed for purchase.' });
  const message = String(req.body.message || '').trim().slice(0, 1500);
  const result = db.prepare(`
    INSERT INTO yacht_offers (user_id, yacht_id, amount_cents, currency, message)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, yacht.id, Math.round(amount * 100), yacht.currency, message);
  res.status(201).json({ offerId: result.lastInsertRowid, status: 'pending', currency: yacht.currency });
});

export { deals as yachtDealsRouter, offers as yachtOffersRouter };
