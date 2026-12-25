import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createProductCatalogStore, ProductCatalogStorageError } from '../src/product-catalog-store.js';

function createDb(products = []) {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      karat INTEGER NOT NULL,
      category TEXT NOT NULL,
      weight_grams REAL NOT NULL DEFAULT 0,
      price_cents INTEGER NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      stock INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    )
  `);
  const insert = db.prepare(`
    INSERT INTO products
      (name, slug, description, karat, category, weight_grams, price_cents, image_url, stock, featured, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const product of products) {
    insert.run(
      product.name, product.slug, product.description, product.karat, product.category,
      product.weight_grams, product.price_cents, product.image_url, product.stock,
      product.featured, product.active
    );
  }
  return db;
}

function response(body, status = 200) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function configuredStore(fetchImpl) {
  return createProductCatalogStore({
    url: 'https://project.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    fetchImpl
  });
}

test('initializes an empty Supabase catalog from bundled products', async () => {
  const db = createDb([{
    name: 'Bundled bar',
    slug: 'bundled-bar',
    description: '',
    karat: 24,
    category: 'Other',
    weight_grams: 1000,
    price_cents: 500000,
    image_url: '/api/product-images/bundled.jpg',
    stock: 1,
    featured: 0,
    active: 1
  }]);
  const calls = [];
  const store = configuredStore(async (url, options = {}) => {
    calls.push({ url, options });
    if (url.endsWith('/storage/v1/bucket/product-images')) return response({ public: true });
    if (url.includes('/rest/v1/product_catalog?select=')) return response([]);
    if (url.includes('/rest/v1/product_catalog?on_conflict=slug')) return response(null, 204);
    throw new Error(`Unexpected request: ${url}`);
  });

  try {
    await store.initialize(db);
    const seedRequest = calls.find((call) => call.url.includes('/rest/v1/product_catalog?on_conflict=slug'));
    assert.ok(seedRequest);
    assert.equal(JSON.parse(seedRequest.options.body)[0].image_url, '/api/product-images/bundled.jpg');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM products').get().count, 1);
  } finally {
    db.close();
  }
});

test('restores persisted catalog edits over seeded local values on startup', async () => {
  const db = createDb([{
    name: 'Bundled bar',
    slug: 'bundled-bar',
    description: '',
    karat: 24,
    category: 'Other',
    weight_grams: 1000,
    price_cents: 500000,
    image_url: '/api/product-images/bundled.jpg',
    stock: 1,
    featured: 0,
    active: 1
  }]);
  const store = configuredStore(async (url) => {
    if (url.endsWith('/storage/v1/bucket/product-images')) return response({ public: true });
    if (url.includes('/rest/v1/product_catalog?select=')) {
      return response([{
        slug: 'bundled-bar',
        name: 'Updated bar',
        description: '',
        karat: 24,
        category: 'Other',
        weight_grams: 1000,
        price_cents: 500000,
        image_url: 'https://project.supabase.co/storage/v1/object/public/product-images/products/updated.jpg',
        stock: 1,
        featured: false,
        active: true,
        deleted: false
      }]);
    }
    throw new Error(`Unexpected request: ${url}`);
  });

  try {
    await store.initialize(db);
    const product = db.prepare('SELECT * FROM products WHERE slug = ?').get('bundled-bar');
    assert.equal(product.name, 'Updated bar');
    assert.equal(product.image_url, 'https://project.supabase.co/storage/v1/object/public/product-images/products/updated.jpg');
  } finally {
    db.close();
  }
});

test('uploads product images to the public Supabase bucket', async () => {
  let uploaded;
  const store = configuredStore(async (url, options) => {
    uploaded = { url, options };
    return response({ Key: 'products/upload.jpg' });
  });
  const image = Buffer.from([0xff, 0xd8, 0xff]);

  const imageUrl = await store.uploadImage(image, 'image/jpeg', 'jpg');

  assert.match(uploaded.url, /^https:\/\/project\.supabase\.co\/storage\/v1\/object\/product-images\/products\/.+\.jpg$/);
  assert.deepEqual(uploaded.options.body, image);
  assert.equal(imageUrl, uploaded.url.replace('/object/product-images/', '/object/public/product-images/'));
});

test('reports missing persistent storage instead of silently accepting a write', async () => {
  const store = createProductCatalogStore({ url: 'https://project.supabase.co' });

  await assert.rejects(
    store.saveProduct({ slug: 'bar' }),
    (error) => error instanceof ProductCatalogStorageError && error.statusCode === 503
  );
});
