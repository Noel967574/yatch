const MAX_PRICE_CENTS = 10_000_000_000;

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

export function formatYachtLocation(city, region, countryCode) {
  let country = countryCode;
  try {
    country = countryNames.of(countryCode) || countryCode;
  } catch {
    country = countryCode;
  }
  return [city, region, country].filter(Boolean).join(', ');
}

export function shapeYacht(row) {
  return {
    ...row,
    location: row.city || row.region
      ? formatYachtLocation(row.city, row.region, row.country_code)
      : row.location,
    amenities: JSON.parse(row.amenities),
    images: JSON.parse(row.images),
    sale_price_cents: Number(row.sale_price_cents),
    rental_daily_cents: Number(row.rental_daily_cents),
    captain_daily_cents: Number(row.captain_daily_cents),
    crew_daily_cents: Number(row.crew_daily_cents),
    sale_enabled: Boolean(row.sale_enabled),
    rental_enabled: Boolean(row.rental_enabled),
    captain_available: Boolean(row.captain_available),
    crew_available: Boolean(row.crew_available),
    featured: Boolean(row.featured),
    published: Boolean(row.published),
    deleted: Boolean(row.deleted)
  };
}

function priceToCents(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const text = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return Number.isSafeInteger(cents) && cents <= MAX_PRICE_CENTS ? cents : null;
}

export function validateYacht(body) {
  const name = String(body.name ?? '').trim().slice(0, 100);
  const make = String(body.make ?? '').trim().slice(0, 80);
  const model = String(body.model ?? '').trim().slice(0, 80);
  const year = Number(body.year);
  const lengthM = Number(body.lengthM);
  const capacity = Number(body.capacity);
  const countryCode = String(body.countryCode ?? '').trim().toUpperCase();
  const currency = String(body.currency ?? (countryCode === 'GB' ? 'GBP' : 'USD')).trim().toUpperCase();
  const region = String(body.region ?? '').trim().slice(0, 100);
  const city = String(body.city ?? '').trim().slice(0, 100);
  const location = formatYachtLocation(city, region, countryCode);
  const description = String(body.description ?? '').trim().slice(0, 5000);
  const amenities = Array.isArray(body.amenities)
    ? [...new Set(body.amenities.map((item) => String(item).trim().slice(0, 80)).filter(Boolean))].slice(0, 30)
    : null;
  const images = Array.isArray(body.images)
    ? [...new Set(body.images.map((item) => String(item).trim()).filter(Boolean))].slice(0, 10)
    : null;
  const salePriceCents = priceToCents(body.salePrice);
  const rentalDailyCents = priceToCents(body.rentalDaily);
  const captainDailyCents = priceToCents(body.captainDaily);
  const crewDailyCents = priceToCents(body.crewDaily);
  const flag = (value) => value === true || value === 1;
  const saleEnabled = flag(body.saleEnabled);
  const rentalEnabled = flag(body.rentalEnabled);
  const published = flag(body.published);

  if (!name || !make || !model || !/^[A-Z]{2}$/.test(countryCode) || !region || !city)
    return { error: 'Enter the yacht name, make, model, valid two-letter country code, region, and city.' };
  try {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError();
    new Intl.NumberFormat('en', { style: 'currency', currency }).format(0);
  } catch {
    return { error: 'Enter a valid three-letter currency code, such as USD, GBP, or EUR.' };
  }
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 2)
    return { error: 'Enter a valid yacht year.' };
  if (!Number.isFinite(lengthM) || lengthM < 3 || lengthM > 200)
    return { error: 'Length must be between 3 and 200 metres.' };
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 300)
    return { error: 'Capacity must be a whole number from 1 to 300.' };
  if (!amenities || !images) return { error: 'Amenities and photos must be lists.' };
  if (images.some((url) => !/^https:\/\//i.test(url) && !/^\/api\/yacht-images\/[A-Za-z0-9._-]+$/.test(url)))
    return { error: 'Yacht photos must use secure HTTPS URLs or uploaded images.' };
  if ([salePriceCents, rentalDailyCents, captainDailyCents, crewDailyCents].some((price) => price === null))
    return { error: 'Prices must be valid amounts with no more than two decimal places.' };
  if (saleEnabled && salePriceCents <= 0) return { error: 'Set a sale price before enabling yacht sales.' };
  if (rentalEnabled && rentalDailyCents <= 0) return { error: 'Set a daily rental price before enabling bookings.' };
  if (published && !saleEnabled && !rentalEnabled) return { error: 'Enable sales or rentals before publishing this yacht.' };

  return {
    value: {
      name, make, model, year, lengthM, capacity, location, countryCode, region, city, currency, description, amenities, images,
      salePriceCents, rentalDailyCents, saleEnabled: Number(saleEnabled), rentalEnabled: Number(rentalEnabled),
      captainAvailable: Number(flag(body.captainAvailable)), crewAvailable: Number(flag(body.crewAvailable)),
      captainDailyCents, crewDailyCents, featured: Number(flag(body.featured)), published: Number(published)
    }
  };
}

export function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function rentalDays(startDate, endDate) {
  if (!isDateOnly(startDate) || !isDateOnly(endDate)) return null;
  const days = (Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${startDate}T00:00:00.000Z`)) / 86_400_000;
  return Number.isInteger(days) && days >= 1 && days <= 90 ? days : null;
}
