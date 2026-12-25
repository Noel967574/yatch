import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

async function unusedPort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

function saveCookies(response, cookies) {
  const values = response.headers.getSetCookie?.() || [response.headers.get('set-cookie')].filter(Boolean);
  for (const value of values) {
    const pair = value.split(';', 1)[0];
    const separator = pair.indexOf('=');
    if (separator > 0) cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
  }
}

async function request(baseUrl, route, { cookies = new Map(), csrfToken, method = 'GET', body } = {}) {
  const headers = {};
  if (cookies.size) headers.cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  if (csrfToken) headers['x-csrf-token'] = csrfToken;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  saveCookies(response, cookies);
  return { response, data: await response.json().catch(() => null) };
}

async function register(baseUrl, email) {
  const cookies = new Map();
  const created = await request(baseUrl, '/api/auth/register', {
    method: 'POST',
    cookies,
    body: { email, name: 'Yacht customer', password: 'CustomerPass123' }
  });
  assert.equal(created.response.status, 201);
  const session = await request(baseUrl, '/api/auth/session', { cookies });
  return { cookies, csrfToken: session.data.csrfToken };
}

function dateOffset(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test('manages yacht listings, offers, rental conflicts, and manual Bitcoin confirmation', { timeout: 30000 }, async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'maree-yacht-flow-'));
  const port = await unusedPort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    DATA_DIR: dataDir,
    NODE_ENV: 'test',
    APP_SECRET: 'test-session-secret-with-at-least-32-characters',
    ADMIN_EMAIL: 'admin@example.test',
    ADMIN_PASSWORD: 'AdminPass123'
  };
  delete env.SUPABASE_URL;
  delete env.SUPABASE_SERVICE_ROLE_KEY;

  const serverDirectory = fileURLToPath(new URL('../', import.meta.url));
  const child = spawn(process.execPath, ['src/index.js'], {
    cwd: serverDirectory,
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
  t.after(async () => {
    if (child.exitCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    await rm(dataDir, { recursive: true, force: true });
  });

  let ready = false;
  let connectionError = '';
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) { ready = true; break; }
    } catch (error) {
      connectionError = error.message;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, `Server failed to start. ${connectionError} ${output}`);

  const listings = await request(baseUrl, '/api/yachts?type=rental&country=US&city=Miami');
  assert.equal(listings.response.status, 200);
  assert.ok(listings.data.some((yacht) => yacht.slug === 'solenne-24'));
  const allListings = await request(baseUrl, '/api/yachts');
  assert.equal(allListings.data.length, 23);
  assert.ok(allListings.data.some((yacht) => yacht.slug === 'mistral-27' && yacht.currency === 'EUR'));
  assert.ok(allListings.data.some((yacht) => yacht.slug === 'pearl-lagoon-22' && yacht.location.endsWith('United Arab Emirates')));
  const ukListings = await request(baseUrl, '/api/yachts?country=GB&city=Southampton&type=rental');
  assert.equal(ukListings.response.status, 200);
  assert.equal(ukListings.data[0].currency, 'GBP');
  assert.equal(ukListings.data[0].location, 'Southampton, England, United Kingdom');
  const ambiguousPriceFilter = await request(baseUrl, '/api/yachts?minPrice=5000');
  assert.equal(ambiguousPriceFilter.response.status, 400);
  const gbpPriceFilter = await request(baseUrl, '/api/yachts?country=GB&minPrice=5000');
  assert.ok(gbpPriceFilter.data.every((yacht) => yacht.currency === 'GBP'));
  const listing = await request(baseUrl, '/api/yachts/solenne-24');
  assert.equal(listing.response.status, 200);

  const customer = await register(baseUrl, 'charter@example.test');
  const secondCustomer = await register(baseUrl, 'buyer@example.test');
  const customerAdminAccess = await request(baseUrl, '/api/admin/yachts', { cookies: customer.cookies });
  assert.equal(customerAdminAccess.response.status, 403);

  const adminCookies = new Map();
  const login = await request(baseUrl, '/api/auth/login', {
    method: 'POST',
    cookies: adminCookies,
    body: { email: 'admin@example.test', password: 'AdminPass123' }
  });
  assert.equal(login.response.status, 200);
  const adminSession = await request(baseUrl, '/api/auth/session', { cookies: adminCookies });
  const admin = { cookies: adminCookies, csrfToken: adminSession.data.csrfToken };

  const newListing = {
    name: 'Test Horizon',
    make: 'Test Marine',
    model: 'Horizon 44',
    year: 2024,
    lengthM: 13.4,
    capacity: 8,
    countryCode: 'FR',
    currency: 'EUR',
    region: 'Provence-Alpes-Côte d’Azur',
    city: 'Nice',
    description: 'Test yacht listing.',
    amenities: ['Wi-Fi'],
    images: [],
    salePrice: '450000',
    rentalDaily: '',
    saleEnabled: true,
    rentalEnabled: false,
    captainAvailable: false,
    crewAvailable: false,
    captainDaily: '0',
    crewDaily: '0',
    featured: false,
    published: false
  };
  const createdListing = await request(baseUrl, '/api/admin/yachts', { method: 'POST', ...admin, body: newListing });
  assert.equal(createdListing.response.status, 201);
  assert.equal(createdListing.data.published, false);
  const hiddenListing = await request(baseUrl, `/api/yachts/${createdListing.data.slug}`);
  assert.equal(hiddenListing.response.status, 404);
  const publishedListing = await request(baseUrl, `/api/admin/yachts/${createdListing.data.id}`, {
    method: 'PUT',
    ...admin,
    body: { ...newListing, name: 'Test Horizon Updated', published: true }
  });
  assert.equal(publishedListing.response.status, 200, `Listing update failed: ${JSON.stringify(publishedListing.data)} ${output}`);
  assert.equal(publishedListing.data.published, true);
  assert.equal(publishedListing.data.name, 'Test Horizon Updated');
  const hiddenAgain = await request(baseUrl, `/api/admin/yachts/${createdListing.data.id}`, {
    method: 'PUT',
    ...admin,
    body: { ...newListing, name: 'Test Horizon Updated', published: false }
  });
  assert.equal(hiddenAgain.response.status, 200);
  const hiddenFromPublic = await request(baseUrl, `/api/yachts/${createdListing.data.slug}`);
  assert.equal(hiddenFromPublic.response.status, 404);
  const removedListing = await request(baseUrl, `/api/admin/yachts/${createdListing.data.id}`, { method: 'DELETE', ...admin });
  assert.equal(removedListing.response.status, 200);

  const startDate = dateOffset(45);
  const endDate = dateOffset(47);
  const availability = await request(baseUrl, `/api/yachts/solenne-24/availability?startDate=${startDate}&endDate=${endDate}&guests=4`);
  assert.equal(availability.data.available, true);
  const rental = await request(baseUrl, '/api/yacht-deals', {
    method: 'POST',
    ...customer,
    body: { yachtId: listing.data.id, kind: 'rental', startDate, endDate, guestCount: 4, captain: true, crew: true }
  });
  assert.equal(rental.response.status, 201);
  assert.equal(rental.data.totalCents, 1_830_000);
  assert.equal(rental.data.amountDueCents, 549_000);

  const ownerReport = await request(baseUrl, `/api/yacht-deals/${rental.data.dealId}/report-payment`, {
    method: 'POST',
    ...customer,
    body: {}
  });
  assert.equal(ownerReport.response.status, 200);
  const foreignReport = await request(baseUrl, `/api/yacht-deals/${rental.data.dealId}/report-payment`, {
    method: 'POST',
    ...secondCustomer,
    body: {}
  });
  assert.equal(foreignReport.response.status, 404);
  const confirmedRental = await request(baseUrl, `/api/admin/yacht-deals/${rental.data.dealId}/confirm-payment`, {
    method: 'POST',
    ...admin,
    body: {}
  });
  assert.equal(confirmedRental.response.status, 200);
  assert.equal(confirmedRental.data.status, 'confirmed');
  const blockedAvailability = await request(baseUrl, `/api/yachts/solenne-24/availability?startDate=${startDate}&endDate=${endDate}&guests=4`);
  assert.equal(blockedAvailability.data.available, false);
  const overlappingRental = await request(baseUrl, '/api/yacht-deals', {
    method: 'POST',
    ...secondCustomer,
    body: { yachtId: listing.data.id, kind: 'rental', startDate, endDate, guestCount: 2 }
  });
  assert.equal(overlappingRental.response.status, 409);

  const offer = await request(baseUrl, '/api/yacht-offers', {
    method: 'POST',
    ...secondCustomer,
    body: { yachtId: listing.data.id, amount: 2_500_000, message: 'Interested subject to survey.' }
  });
  assert.equal(offer.response.status, 201);
  const acceptedOffer = await request(baseUrl, `/api/admin/yacht-offers/${offer.data.offerId}`, {
    method: 'PATCH',
    ...admin,
    body: { status: 'accepted' }
  });
  assert.equal(acceptedOffer.response.status, 200);
  const stillForSale = await request(baseUrl, '/api/yachts/solenne-24');
  assert.equal(stillForSale.data.sale_enabled, true);

  const newAddress = '1BoatSLRHtKNngkdXEeobR76b53LETtpyT';
  const wallet = await request(baseUrl, '/api/admin/payment-info', {
    method: 'PUT',
    ...admin,
    body: { address: newAddress }
  });
  assert.equal(wallet.response.status, 200);
  const purchase = await request(baseUrl, '/api/yacht-deals', {
    method: 'POST',
    ...secondCustomer,
    body: { yachtId: listing.data.id, kind: 'purchase' }
  });
  assert.equal(purchase.response.status, 201);
  assert.equal(purchase.data.amountDueCents, 28_500_000);
  assert.equal(purchase.data.payment.address, newAddress);
  const reportedPurchase = await request(baseUrl, `/api/yacht-deals/${purchase.data.dealId}/report-payment`, {
    method: 'POST',
    ...secondCustomer,
    body: {}
  });
  assert.equal(reportedPurchase.response.status, 200);
  const reservedPurchase = await request(baseUrl, `/api/admin/yacht-deals/${purchase.data.dealId}/confirm-payment`, {
    method: 'POST',
    ...admin,
    body: {}
  });
  assert.equal(reservedPurchase.data.status, 'reserved');
  const purchaseActivity = await request(baseUrl, '/api/yacht-deals', { cookies: secondCustomer.cookies });
  const savedPurchase = purchaseActivity.data.find((deal) => deal.id === purchase.data.dealId);
  assert.equal(savedPurchase.payment_address, newAddress);
  assert.equal(savedPurchase.status, 'reserved');
  const prematureSale = await request(baseUrl, `/api/admin/yacht-deals/${purchase.data.dealId}`, {
    method: 'PATCH',
    ...admin,
    body: { status: 'completed' }
  });
  assert.equal(prematureSale.response.status, 409);

  for (const status of ['survey', 'documentation', 'handover', 'completed']) {
    const updated = await request(baseUrl, `/api/admin/yacht-deals/${purchase.data.dealId}`, {
      method: 'PATCH',
      ...admin,
      body: { status }
    });
    assert.equal(updated.response.status, 200);
  }
  const removedFromMarket = await request(baseUrl, '/api/yachts/solenne-24');
  assert.equal(removedFromMarket.response.status, 404);
  const savedRental = (await request(baseUrl, '/api/yacht-deals', { cookies: customer.cookies })).data
    .find((deal) => deal.id === rental.data.dealId);
  assert.equal(savedRental.status, 'confirmed');
  assert.equal(savedRental.payment_address, rental.data.payment.address);
});
