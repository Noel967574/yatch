import { Router } from 'express';
import { db } from '../db.js';
import { shapeYacht, isDateOnly } from '../yacht-utils.js';

const router = Router();

function queryNumber(value, name, { min = 0, max = 10_000_000 } = {}) {
  if (value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw new Error(`Invalid ${name} filter.`);
  return number;
}

function availabilityConflict(yachtId, startDate, endDate) {
  return db.prepare(`
    SELECT id FROM yacht_deals
    WHERE yacht_id = ? AND kind = 'rental' AND status = 'confirmed'
      AND start_date < ? AND end_date > ?
    LIMIT 1
  `).get(yachtId, endDate, startDate);
}

router.get('/policies', (_req, res) => {
  const policy = db.prepare('SELECT * FROM yacht_settings WHERE id = 1').get();
  res.json({
    purchaseDepositPercent: policy.purchase_deposit_percent,
    rentalDepositPercent: policy.rental_deposit_percent,
    rentalCancellationDays: policy.rental_cancellation_days,
    rentalCancellationTerms: policy.rental_cancellation_terms
  });
});

router.get('/', (req, res) => {
  try {
    const type = String(req.query.type || 'all');
    if (!['all', 'sale', 'rental'].includes(type)) return res.status(400).json({ error: 'Choose sale, rental or all yacht listings.' });
    const minPrice = queryNumber(req.query.minPrice, 'minimum price') === null ? null : Math.round(Number(req.query.minPrice) * 100);
    const maxPrice = queryNumber(req.query.maxPrice, 'maximum price') === null ? null : Math.round(Number(req.query.maxPrice) * 100);
    const minYear = queryNumber(req.query.minYear, 'minimum year', { min: 1900, max: new Date().getFullYear() + 2 });
    const maxYear = queryNumber(req.query.maxYear, 'maximum year', { min: 1900, max: new Date().getFullYear() + 2 });
    const minLength = queryNumber(req.query.minLength, 'minimum length', { min: 0, max: 200 });
    const maxLength = queryNumber(req.query.maxLength, 'maximum length', { min: 0, max: 200 });
    const minCapacity = queryNumber(req.query.minCapacity, 'minimum capacity', { min: 1, max: 300 });
    const countryCode = String(req.query.country || '').trim().toUpperCase();
    const region = String(req.query.region || '').trim().slice(0, 100);
    const city = String(req.query.city || '').trim().slice(0, 100);
    const make = String(req.query.make || '').trim().slice(0, 80);
    const model = String(req.query.model || '').trim().slice(0, 80);
    const location = String(req.query.location || '').trim().slice(0, 120);
    if (countryCode && !/^[A-Z]{2}$/.test(countryCode))
      return res.status(400).json({ error: 'Enter a valid two-letter country code.' });
    if ((req.query.minPrice !== undefined || req.query.maxPrice !== undefined) && !countryCode)
      return res.status(400).json({ error: 'Choose a country before filtering by price because listings use local currency.' });
    const startDate = req.query.availableFrom ? String(req.query.availableFrom) : '';
    const endDate = req.query.availableTo ? String(req.query.availableTo) : '';
    if ((startDate || endDate) && (!isDateOnly(startDate) || !isDateOnly(endDate) || endDate <= startDate))
      return res.status(400).json({ error: 'Choose a valid rental start and end date.' });

    const where = ['published = 1', 'deleted = 0'];
    const values = [];
    if (countryCode) { where.push('country_code = ?'); values.push(countryCode); }
    if (region) { where.push('region LIKE ?'); values.push(`%${region.replace(/[%_]/g, '\\$&')}%`); }
    if (city) { where.push('city LIKE ?'); values.push(`%${city.replace(/[%_]/g, '\\$&')}%`); }
    if (location) {
      where.push("(city || ' ' || region || ' ' || location) LIKE ?");
      values.push(`%${location.replace(/[%_]/g, '\\$&')}%`);
    }
    if (req.query.featured === 'true') where.push('featured = 1');
    if (type === 'sale') where.push('sale_enabled = 1');
    if (type === 'rental' || startDate) where.push('rental_enabled = 1');
    if (make) { where.push('make LIKE ?'); values.push(`%${make.replace(/[%_]/g, '\\$&')}%`); }
    if (model) { where.push('model LIKE ?'); values.push(`%${model.replace(/[%_]/g, '\\$&')}%`); }
    if (minYear !== null) { where.push('year >= ?'); values.push(minYear); }
    if (maxYear !== null) { where.push('year <= ?'); values.push(maxYear); }
    if (minLength !== null) { where.push('length_m >= ?'); values.push(minLength); }
    if (maxLength !== null) { where.push('length_m <= ?'); values.push(maxLength); }
    if (minCapacity !== null) { where.push('capacity >= ?'); values.push(minCapacity); }
    if (minPrice !== null) {
      if (type === 'all') {
        where.push('((sale_enabled = 1 AND sale_price_cents >= ?) OR (rental_enabled = 1 AND rental_daily_cents >= ?))');
        values.push(minPrice, minPrice);
      } else {
        where.push(type === 'rental' ? 'rental_daily_cents >= ?' : 'sale_price_cents >= ?');
        values.push(minPrice);
      }
    }
    if (maxPrice !== null) {
      if (type === 'all') {
        where.push('((sale_enabled = 1 AND sale_price_cents <= ?) OR (rental_enabled = 1 AND rental_daily_cents <= ?))');
        values.push(maxPrice, maxPrice);
      } else {
        where.push(type === 'rental' ? 'rental_daily_cents <= ?' : 'sale_price_cents <= ?');
        values.push(maxPrice);
      }
    }
    if (startDate) {
      where.push(`NOT EXISTS (
        SELECT 1 FROM yacht_deals d WHERE d.yacht_id = yachts.id AND d.kind = 'rental'
          AND d.status = 'confirmed' AND d.start_date < ? AND d.end_date > ?
      )`);
      values.push(endDate, startDate);
    }
    const rows = db.prepare(`SELECT * FROM yachts WHERE ${where.join(' AND ')} ORDER BY featured DESC, id DESC LIMIT 100`).all(...values);
    res.json(rows.map(shapeYacht));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Invalid ')) return res.status(400).json({ error: error.message });
    throw error;
  }
});

router.get('/:slug/availability', (req, res) => {
  const yacht = db.prepare('SELECT id, capacity, rental_enabled FROM yachts WHERE slug = ? AND published = 1 AND deleted = 0').get(req.params.slug);
  if (!yacht) return res.status(404).json({ error: 'Yacht not found.' });
  const { startDate, endDate, guests } = req.query;
  const start = String(startDate || '');
  const end = String(endDate || '');
  if (!isDateOnly(start) || !isDateOnly(end) || end <= start) return res.status(400).json({ error: 'Choose valid rental dates.' });
  const guestCount = Number(guests || 1);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > yacht.capacity)
    return res.status(400).json({ error: `Guest count must be between 1 and ${yacht.capacity}.` });
  if (!yacht.rental_enabled) return res.status(409).json({ available: false, error: 'This yacht is not currently available for rental.' });
  const conflict = availabilityConflict(yacht.id, start, end);
  res.json({ available: !conflict, message: conflict ? 'Those dates overlap a confirmed booking.' : 'Those dates are currently available.' });
});

router.get('/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM yachts WHERE slug = ? AND published = 1 AND deleted = 0').get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'Yacht not found.' });
  res.json(shapeYacht(row));
});

export default router;
