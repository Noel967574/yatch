import { randomUUID } from 'node:crypto';

const TABLE = 'product_catalog';
const COLUMNS = 'slug,name,description,karat,category,weight_grams,price_cents,image_url,stock,featured,active,deleted';

export class ProductCatalogStorageError extends Error {
  constructor(message, statusCode = 502, cause) {
    super(message, cause ? { cause } : undefined);
    this.name = 'ProductCatalogStorageError';
    this.statusCode = statusCode;
  }
}

function toRecord(product, deleted = false) {
  return {
    slug: product.slug,
    name: product.name,
    description: product.description || '',
    karat: Number(product.karat),
    category: product.category,
    weight_grams: Number(product.weight_grams ?? product.weightGrams),
    price_cents: Number(product.price_cents ?? product.priceCents),
    image_url: String(product.image_url ?? product.imageUrl ?? ''),
    stock: Number(product.stock),
    featured: Boolean(product.featured),
    active: Boolean(product.active),
    deleted
  };
}

function toLocalRecord(record) {
  const product = toRecord(record, Boolean(record.deleted));
  if (!product.slug || !product.name || !product.category ||
      ![product.karat, product.weight_grams, product.price_cents, product.stock].every(Number.isFinite)) {
    throw new ProductCatalogStorageError('Supabase returned an invalid product record.', 502);
  }
  return product;
}

export function createProductCatalogStore({
  url,
  serviceRoleKey,
  bucket = 'product-images',
  fetchImpl = globalThis.fetch
} = {}) {
  const baseUrl = String(url || '').replace(/\/+$/, '');
  const configured = Boolean(baseUrl && serviceRoleKey);

  async function fetchSupabase(path, options = {}) {
    const headers = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      ...options.headers
    };
    let body = options.body;
    if (body !== undefined && !Buffer.isBuffer(body) && typeof body !== 'string') {
      body = JSON.stringify(body);
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    }

    try {
      return await fetchImpl(`${baseUrl}${path}`, { ...options, headers, body });
    } catch (error) {
      throw new ProductCatalogStorageError('Could not reach Supabase product storage.', 502, error);
    }
  }

  function requireConfigured() {
    if (!configured) {
      throw new ProductCatalogStorageError('Persistent product storage is not configured.', 503);
    }
  }

  async function requestJson(path, options) {
    const response = await fetchSupabase(path, options);
    if (!response.ok) {
      throw new ProductCatalogStorageError(`Supabase request failed (${response.status}).`, 502);
    }
    return response.status === 204 ? null : response.json();
  }

  async function ensureBucket() {
    const bucketPath = `/storage/v1/bucket/${encodeURIComponent(bucket)}`;
    let response = await fetchSupabase(bucketPath);

    if (response.status === 404) {
      response = await fetchSupabase('/storage/v1/bucket', {
        method: 'POST',
        body: { id: bucket, name: bucket, public: true }
      });
      if (response.status === 409) response = await fetchSupabase(bucketPath);
    }

    if (!response.ok) {
      throw new ProductCatalogStorageError(`Could not prepare the Supabase image bucket (${response.status}).`, 502);
    }
    const bucketInfo = await response.json();
    if (bucketInfo.public !== true) {
      throw new ProductCatalogStorageError('The Supabase product image bucket must be public.', 503);
    }
  }

  async function upsertRecords(records) {
    if (!records.length) return;
    await requestJson(`/rest/v1/${TABLE}?on_conflict=slug`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: records
    });
  }

  async function initialize(db) {
    requireConfigured();
    await ensureBucket();
    const remoteResponse = await requestJson(`/rest/v1/${TABLE}?select=${COLUMNS}&order=slug.asc`);
    if (!Array.isArray(remoteResponse)) {
      throw new ProductCatalogStorageError('Supabase returned an invalid product catalog.', 502);
    }

    const localRows = db.prepare('SELECT * FROM products ORDER BY id').all();
    const recordsBySlug = new Map(remoteResponse.map((row) => {
      const record = toLocalRecord(row);
      return [record.slug, record];
    }));
    const missingRecords = localRows
      .filter((row) => !recordsBySlug.has(row.slug))
      .map((row) => toRecord(row));

    await upsertRecords(missingRecords);
    for (const record of missingRecords) recordsBySlug.set(record.slug, record);

    const deleteProduct = db.prepare('DELETE FROM products WHERE slug = ?');
    const upsertProduct = db.prepare(`
      INSERT INTO products
        (name, slug, description, karat, category, weight_grams, price_cents, image_url, stock, featured, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        karat = excluded.karat,
        category = excluded.category,
        weight_grams = excluded.weight_grams,
        price_cents = excluded.price_cents,
        image_url = excluded.image_url,
        stock = excluded.stock,
        featured = excluded.featured,
        active = excluded.active
    `);

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const record of recordsBySlug.values()) {
        if (record.deleted) {
          deleteProduct.run(record.slug);
        } else {
          upsertProduct.run(
            record.name, record.slug, record.description, record.karat, record.category,
            record.weight_grams, record.price_cents, record.image_url, record.stock,
            Number(record.featured), Number(record.active)
          );
        }
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function saveProduct(product) {
    requireConfigured();
    await upsertRecords([toRecord(product)]);
  }

  async function deleteProduct(product) {
    requireConfigured();
    await upsertRecords([toRecord(product, true)]);
  }

  async function uploadImage(image, mimeType, extension) {
    requireConfigured();
    const objectPath = `products/${randomUUID()}.${extension}`;
    const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
    await requestJson(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`, {
      method: 'POST',
      headers: { 'Content-Type': mimeType, 'x-upsert': 'true' },
      body: image
    });
    return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
  }

  return {
    configured,
    initialize,
    saveProduct,
    deleteProduct,
    uploadImage
  };
}

export const productCatalogStore = createProductCatalogStore({
  url: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  bucket: process.env.SUPABASE_PRODUCT_IMAGE_BUCKET || 'product-images'
});
