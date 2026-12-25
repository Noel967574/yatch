import { useEffect, useState } from 'react';
import { api, money } from '../api.js';
import Seo from '../components/Seo.jsx';
import ContentEditor from '../components/ContentEditor.jsx';
import { useAuth } from '../auth-store.jsx';

const emptyProduct = {
  name: '', description: '', karat: 18, category: 'Rings', weightGrams: '', price: '', imageUrl: '', stock: 0, featured: false, active: false
};
const orderTransitions = {
  awaiting_payment: ['awaiting_payment', 'cancelled'],
  processing: ['processing', 'shipped', 'delivered', 'cancelled'],
  shipped: ['shipped', 'delivered'],
  delivered: ['delivered'],
  cancelled: ['cancelled']
};

function ProductManager() {
  const [products, setProducts] = useState(null);
  const [draft, setDraft] = useState(emptyProduct);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  async function load() {
    setProducts(await api.admin.products());
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  function edit(product) {
    setDraft({ ...product, price: product.priceCents ? (product.priceCents / 100).toFixed(2) : '' });
    setNotice('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function uploadImage(file) {
    setError('');
    setNotice('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Choose a PNG, JPEG or WebP product photo.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Product photos must be smaller than 4 MB.');
      return;
    }

    setUploadingImage(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the selected photo.'));
        reader.onerror = () => reject(new Error('Could not read the selected photo.'));
        reader.readAsDataURL(file);
      });
      const result = await api.admin.uploadProductImage(dataUrl);
      set('imageUrl', result.imageUrl);
      setNotice('Photo uploaded. Save the product to keep this photo attached.');
    } catch (e) {
      setError(e.message);
    } finally {
      setUploadingImage(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      if (draft.id) await api.admin.updateProduct(draft.id, draft);
      else await api.admin.createProduct(draft);
      setDraft(emptyProduct);
      setNotice('Product saved. Your storefront is up to date.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(product) {
    if (!window.confirm(`Delete "${product.name}"? This will remove it from the catalog. Existing order history will be kept.`)) return;
    setError('');
    setNotice('');
    try {
      await api.admin.deleteProduct(product.id);
      if (draft.id === product.id) setDraft(emptyProduct);
      setNotice(`${product.name} was deleted.`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function set(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="admin-products">
      <form className="product-editor" onSubmit={save}>
        <div className="editor-heading"><div><p className="eyebrow">Store inventory</p><h2>{draft.id ? `Edit ${draft.name}` : 'Add a gold piece'}</h2></div>{draft.id && <button className="btn ghost" type="button" onClick={() => setDraft(emptyProduct)}>Cancel edit</button>}</div>
        <div className="admin-form-grid">
          <label>Product name<input value={draft.name} onChange={(e) => set('name', e.target.value)} required maxLength="100" /></label>
          <label>Category<select value={draft.category} onChange={(e) => set('category', e.target.value)}>{['Rings', 'Earrings', 'Necklaces', 'Bracelets', 'Pendants', 'Other'].map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>Gold purity<select value={draft.karat} onChange={(e) => set('karat', Number(e.target.value))}>{[9, 10, 14, 18, 22, 24].map((k) => <option key={k} value={k}>{k}k</option>)}</select></label>
          <label>Weight (grams)<input type="number" step="0.1" min="0" value={draft.weightGrams} onChange={(e) => set('weightGrams', e.target.value)} /></label>
          <label>Price (USD)<input type="number" step="0.01" min="0" value={draft.price} onChange={(e) => set('price', e.target.value)} /></label>
          <label>Stock quantity<input type="number" step="1" min="0" value={draft.stock} onChange={(e) => set('stock', e.target.value)} required /></label>
          <label className="admin-image-field">Upload product photo<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingImage} onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadImage(file); e.target.value = ''; }} />{uploadingImage && <span>Uploading photo…</span>}</label>
          {draft.imageUrl && <button className="btn ghost sm admin-remove-image" type="button" onClick={() => set('imageUrl', '')}>Remove photo</button>}
          {draft.imageUrl && <img className="admin-product-preview" src={draft.imageUrl} alt={`Preview of ${draft.name || 'product photo'}`} />}
          <label className="admin-description-field">Description<textarea rows="3" maxLength="1000" value={draft.description} onChange={(e) => set('description', e.target.value)} /></label>
        </div>
        <div className="admin-product-flags"><label className="check"><input type="checkbox" checked={draft.featured} onChange={(e) => set('featured', e.target.checked)} /> Feature on the homepage</label><label className="check"><input type="checkbox" checked={draft.active} onChange={(e) => set('active', e.target.checked)} /> Available in storefront</label></div>
        {!draft.active && <p className="muted">Hidden drafts can have missing price or weight. Add the required details before making a product available.</p>}
        {error && <p className="form-note error">{error}</p>}{notice && <p className="form-note success">{notice}</p>}
        <button className="btn gold-btn" type="submit" disabled={uploadingImage}>{draft.id ? 'Save product changes' : 'Add product to store'}</button>
      </form>

      <div className="admin-section-heading"><div><p className="eyebrow">Products</p><h2>Manage your collection</h2></div></div>
      {error && !products && <p className="form-note error">{error}</p>}
      {!products ? <p className="muted">Loading products…</p> : (
        <div className="admin-table-wrap"><table className="table admin-table">
          <thead><tr><th>Piece</th><th>Purity</th><th>Price</th><th>Weight</th><th>Stock</th><th>Visibility</th><th /></tr></thead>
          <tbody>{products.map((p) => (
            <tr key={p.id}><td><strong>{p.name}</strong><small>{p.category}</small></td><td>{p.karat}k</td><td>{p.priceCents ? money(p.priceCents) : 'Not set'}</td><td>{Number(p.weightGrams) > 0 ? `${Number(p.weightGrams).toFixed(1)}g` : 'Not set'}</td><td>{p.stock}</td><td><span className={`pill ${p.active ? 'approved' : 'rejected'}`}>{p.active ? 'Live' : 'Hidden'}</span></td><td><div className="admin-product-actions"><button className="btn ghost sm" onClick={() => edit(p)}>Edit</button><button className="btn ghost sm admin-delete-button" onClick={() => remove(p)}>Delete</button></div></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

function OrderManager() {
  const [orders, setOrders] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [walletAddress, setWalletAddress] = useState('');
  const [savingWallet, setSavingWallet] = useState(false);
  const [error, setError] = useState('');
  const [walletNotice, setWalletNotice] = useState('');

  async function load() {
    const [orderRows, payment] = await Promise.all([api.admin.orders(), api.paymentInfo()]);
    setOrders(orderRows);
    setPaymentInfo(payment);
    setWalletAddress(payment.address);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function update(order, status) {
    setError('');
    try {
      await api.admin.updateOrder(order.id, { status });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function confirmPayment(order) {
    setError('');
    try {
      await api.admin.confirmOrderPayment(order.id);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function saveWalletAddress(e) {
    e.preventDefault();
    setError('');
    setWalletNotice('');
    setSavingWallet(true);
    try {
      const payment = await api.admin.updateBitcoinAddress(walletAddress);
      setPaymentInfo(payment);
      setWalletAddress(payment.address);
      setWalletNotice('Bitcoin wallet address saved. New orders will use it.');
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingWallet(false);
    }
  }

  return (
    <div className="admin-orders">
      <div className="admin-section-heading"><div><p className="eyebrow">Fulfillment</p><h2>Customer orders</h2></div><span className="muted">{orders?.length ?? '…'} total</span></div>
      {error && <p className="form-note error">{error}</p>}
      {paymentInfo && (
        <form className="admin-wallet" onSubmit={saveWalletAddress}>
          <div>
            <span>Bitcoin payment wallet · {paymentInfo.network}</span>
            <label className="admin-wallet-address">Address for new orders
              <input value={walletAddress} onChange={(e) => setWalletAddress(e.target.value)} autoComplete="off" maxLength="90" required />
            </label>
            <small>Existing orders keep the address saved when they were placed.</small>
          </div>
          <button className="btn gold-btn sm" type="submit" disabled={savingWallet}>{savingWallet ? 'Saving…' : 'Save address'}</button>
          <a href={`https://mempool.space/address/${paymentInfo.address}`} target="_blank" rel="noreferrer">Check current wallet ↗</a>
        </form>
      )}
      {walletNotice && <p className="form-note success">{walletNotice}</p>}
      {!orders ? <p className="muted">Loading orders…</p> : orders.length === 0 ? <div className="admin-empty">New orders will appear here as soon as a customer checks out.</div> : (
        <div className="admin-order-list">{orders.map((order) => (
          <article className="admin-order-card" key={order.id}>
            <div className="admin-order-top">
              <div><span className="muted">Order #{order.id}</span><strong>{order.customer_name}</strong><small>{order.account_email}</small></div>
              <div><span className="muted">Placed</span><strong>{new Date(`${order.created_at}Z`).toLocaleDateString()}</strong></div>
              <div><span className="muted">Total</span><strong>{money(order.total_cents)}</strong></div>
              <div className="admin-payment-control"><span className="muted">{order.payment_method === 'bitcoin' ? 'Bitcoin payment' : 'Payment method'}</span><strong>{order.payment_method === 'bitcoin' ? 'Bitcoin (BTC)' : order.payment_method}</strong><span className={`payment-status ${order.payment_status}`}>{order.payment_status === 'reported' ? 'Customer reported paid' : order.payment_status}</span>{order.payment_method === 'bitcoin' && ['pending', 'reported'].includes(order.payment_status) && <button className="btn gold-btn sm" onClick={() => confirmPayment(order)}>{order.payment_status === 'reported' ? 'Confirm payment received' : 'Confirm payment'}</button>}</div>
              <label className="order-status-control">Fulfillment<select value={order.status} onChange={(e) => update(order, e.target.value)}>{(orderTransitions[order.status] || [order.status]).filter((status) => !(status === 'cancelled' && order.payment_method === 'bitcoin' && order.payment_status === 'confirmed')).map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            </div>
            <div className="admin-order-content">
              <div>{order.items.map((item) => <p key={item.id}>{item.product_name} <span>{item.karat}k · Qty {item.quantity} · {money(item.unit_cents * item.quantity)}</span></p>)}</div>
              <div className="admin-delivery"><strong>Ship to</strong>{order.address}, {order.city}, {order.postal_code}, {order.country}<br />{order.phone}<br />{order.email}</div>
              {order.payment_method === 'bitcoin' && order.payment_address && <div className="admin-delivery admin-order-payment-address"><strong>Payment address</strong><span>{order.payment_address}</span><a href={`https://mempool.space/address/${order.payment_address}`} target="_blank" rel="noreferrer">Check this order’s wallet ↗</a></div>}
            </div>
          </article>
        ))}</div>
      )}
    </div>
  );
}

const emptyYacht = {
  name: '', make: '', model: '', year: new Date().getFullYear(), lengthM: '', capacity: 8,
  countryCode: '', currency: 'USD', region: '', city: '', description: '', amenitiesText: '', images: [], salePrice: '', rentalDaily: '',
  saleEnabled: false, rentalEnabled: false, captainAvailable: false, crewAvailable: false,
  captainDaily: '0', crewDaily: '0', featured: false, published: false
};

function YachtManager() {
  const [yachts, setYachts] = useState(null);
  const [draft, setDraft] = useState(emptyYacht);
  const [query, setQuery] = useState('');
  const [visibility, setVisibility] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setYachts(await api.admin.yachts());
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  function set(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function edit(yacht) {
    setDraft({
      ...emptyYacht,
      ...yacht,
      countryCode: yacht.country_code || '',
      currency: yacht.currency || 'USD',
      salePrice: yacht.sale_price_cents ? (yacht.sale_price_cents / 100).toFixed(2) : '',
      rentalDaily: yacht.rental_daily_cents ? (yacht.rental_daily_cents / 100).toFixed(2) : '',
      captainDaily: (yacht.captain_daily_cents / 100).toFixed(2),
      crewDaily: (yacht.crew_daily_cents / 100).toFixed(2),
      saleEnabled: yacht.sale_enabled,
      rentalEnabled: yacht.rental_enabled,
      captainAvailable: yacht.captain_available,
      crewAvailable: yacht.crew_available,
      amenitiesText: yacht.amenities.join(', ')
    });
    setError('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function uploadPhotos(files) {
    setError('');
    setNotice('');
    const selected = [...files];
    if (selected.some((file) => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024)) {
      setError('Choose PNG, JPEG or WebP yacht photos smaller than 4 MB each.');
      return;
    }
    setBusy(true);
    try {
      const uploaded = [];
      for (const file of selected) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the selected photo.'));
          reader.onerror = () => reject(new Error('Could not read the selected photo.'));
          reader.readAsDataURL(file);
        });
        uploaded.push((await api.admin.uploadYachtImage(dataUrl)).imageUrl);
      }
      setDraft((current) => ({ ...current, images: [...current.images, ...uploaded].slice(0, 10) }));
      setNotice('Photo upload complete. Save the yacht to keep the photos attached.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const payload = {
      ...draft,
      amenities: draft.amenitiesText.split(',').map((item) => item.trim()).filter(Boolean)
    };
    try {
      if (draft.id) await api.admin.updateYacht(draft.id, payload);
      else await api.admin.createYacht(payload);
      setDraft(emptyYacht);
      setNotice('Yacht saved.');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(yacht) {
    if (!window.confirm(`Remove "${yacht.name}" from public listings? Existing booking and offer history will be retained.`)) return;
    setError('');
    setNotice('');
    try {
      await api.admin.deleteYacht(yacht.id);
      if (draft.id === yacht.id) setDraft(emptyYacht);
      setNotice(`${yacht.name} was removed from public listings.`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  const visible = (yachts || []).filter((yacht) => {
    const matchesText = `${yacht.name} ${yacht.make} ${yacht.model} ${yacht.city} ${yacht.region} ${yacht.location}`.toLowerCase().includes(query.toLowerCase());
    const matchesVisibility = visibility === 'all' || (visibility === 'live' && yacht.published && !yacht.deleted) || (visibility === 'draft' && !yacht.published && !yacht.deleted) || (visibility === 'removed' && yacht.deleted);
    return matchesText && matchesVisibility;
  });

  return (
    <div className="admin-yachts">
      <form className="product-editor" onSubmit={save}>
        <div className="editor-heading"><div><p className="eyebrow">Yacht inventory</p><h2>{draft.id ? `Edit ${draft.name}` : 'Add a yacht'}</h2></div>{draft.id && <button className="btn ghost" type="button" onClick={() => setDraft(emptyYacht)}>Cancel edit</button>}</div>
        <div className="admin-form-grid">
          <label>Name<input value={draft.name} onChange={(e) => set('name', e.target.value)} maxLength="100" required /></label>
          <label>Make<input value={draft.make} onChange={(e) => set('make', e.target.value)} maxLength="80" required /></label>
          <label>Model<input value={draft.model} onChange={(e) => set('model', e.target.value)} maxLength="80" required /></label>
          <label>Year<input type="number" min="1900" max={new Date().getFullYear() + 2} value={draft.year} onChange={(e) => set('year', e.target.value)} required /></label>
          <label>Length (m)<input type="number" min="3" max="200" step="0.1" value={draft.lengthM} onChange={(e) => set('lengthM', e.target.value)} required /></label>
          <label>Guest capacity<input type="number" min="1" max="300" step="1" value={draft.capacity} onChange={(e) => set('capacity', e.target.value)} required /></label>
          <label>Country code (ISO 3166-1 alpha-2)<input value={draft.countryCode} onChange={(e) => set('countryCode', e.target.value.toUpperCase())} maxLength="2" placeholder="e.g. US, GB, FR" required /></label>
          <label>Currency code (ISO 4217)<input value={draft.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} maxLength="3" placeholder="e.g. USD, GBP, EUR" required /></label>
          <label>State / region<input value={draft.region} onChange={(e) => set('region', e.target.value)} maxLength="100" placeholder="State, county, province, or region" required /></label>
          <label>City<input value={draft.city} onChange={(e) => set('city', e.target.value)} maxLength="100" placeholder="City or harbor" required /></label>
          <label>Sale price ({draft.currency})<input type="number" min="0" step="0.01" value={draft.salePrice} onChange={(e) => set('salePrice', e.target.value)} /></label>
          <label>Rental price / day ({draft.currency})<input type="number" min="0" step="0.01" value={draft.rentalDaily} onChange={(e) => set('rentalDaily', e.target.value)} /></label>
          <label>Captain / day ({draft.currency})<input type="number" min="0" step="0.01" value={draft.captainDaily} onChange={(e) => set('captainDaily', e.target.value)} /></label>
          <label>Additional crew / day ({draft.currency})<input type="number" min="0" step="0.01" value={draft.crewDaily} onChange={(e) => set('crewDaily', e.target.value)} /></label>
          <label className="admin-image-field">Upload yacht photos<input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={busy || draft.images.length >= 10} onChange={(e) => { if (e.target.files?.length) uploadPhotos(e.target.files); e.target.value = ''; }} />{busy && <span>Uploading or saving…</span>}</label>
          <div className="admin-yacht-photos">{draft.images.map((image, index) => <div key={image}><img src={image} alt={`Yacht photo ${index + 1}`} /><button className="btn ghost sm" type="button" onClick={() => set('images', draft.images.filter((url) => url !== image))}>Remove</button></div>)}</div>
          <label className="admin-description-field">Description<textarea rows="4" maxLength="5000" value={draft.description} onChange={(e) => set('description', e.target.value)} /></label>
          <label className="admin-description-field">Amenities, separated by commas<input value={draft.amenitiesText} onChange={(e) => set('amenitiesText', e.target.value)} placeholder="Air conditioning, swim platform, Wi-Fi" /></label>
        </div>
        <div className="admin-product-flags">
          <label className="check"><input type="checkbox" checked={draft.saleEnabled} onChange={(e) => set('saleEnabled', e.target.checked)} /> Available for purchase</label>
          <label className="check"><input type="checkbox" checked={draft.rentalEnabled} onChange={(e) => set('rentalEnabled', e.target.checked)} /> Available for rental</label>
          <label className="check"><input type="checkbox" checked={draft.captainAvailable} onChange={(e) => set('captainAvailable', e.target.checked)} /> Captain available</label>
          <label className="check"><input type="checkbox" checked={draft.crewAvailable} onChange={(e) => set('crewAvailable', e.target.checked)} /> Additional crew available</label>
          <label className="check"><input type="checkbox" checked={draft.featured} onChange={(e) => set('featured', e.target.checked)} /> Feature on homepage</label>
          <label className="check"><input type="checkbox" checked={draft.published} onChange={(e) => set('published', e.target.checked)} /> Publish listing</label>
        </div>
        {!draft.published && <p className="muted">Draft listings stay private. Add at least one sale or rental price before publishing.</p>}
        {error && <p className="form-note error" role="alert">{error}</p>}{notice && <p className="form-note success" role="status">{notice}</p>}
        <button className="btn gold-btn" type="submit" disabled={busy}>{busy ? 'Saving…' : draft.id ? 'Save yacht changes' : 'Add yacht'}</button>
      </form>

      <div className="admin-section-heading"><div><p className="eyebrow">Listings</p><h2>Manage yachts</h2></div></div>
      <div className="admin-yacht-filters"><label>Search listings<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, make, model, or location" /></label><label>Visibility<select value={visibility} onChange={(e) => setVisibility(e.target.value)}><option value="all">All listings</option><option value="live">Published</option><option value="draft">Drafts</option><option value="removed">Removed</option></select></label></div>
      {error && !yachts && <p className="form-note error" role="alert">{error}</p>}
      {!yachts ? <p className="muted">Loading yachts…</p> : visible.length ? (
        <div className="admin-table-wrap"><table className="table admin-table"><thead><tr><th>Yacht</th><th>Year / length</th><th>Sale price</th><th>Rental / day</th><th>Visibility</th><th /></tr></thead><tbody>
          {visible.map((yacht) => <tr key={yacht.id}><td><strong>{yacht.name}</strong><small>{yacht.make} {yacht.model} · {yacht.location}</small></td><td>{yacht.year} · {yacht.length_m}m</td><td>{yacht.sale_enabled ? money(yacht.sale_price_cents, yacht.currency) : '—'}</td><td>{yacht.rental_enabled ? money(yacht.rental_daily_cents, yacht.currency) : '—'}</td><td><span className={`pill ${yacht.deleted ? 'rejected' : yacht.published ? 'approved' : 'pending'}`}>{yacht.deleted ? 'Removed' : yacht.published ? 'Live' : 'Draft'}</span></td><td><div className="admin-product-actions"><button className="btn ghost sm" type="button" onClick={() => edit(yacht)}>Edit</button>{!yacht.deleted && <button className="btn ghost sm admin-delete-button" type="button" onClick={() => remove(yacht)}>Remove</button>}</div></td></tr>)}
        </tbody></table></div>
      ) : <div className="admin-empty">No yacht listings match this search.</div>}
    </div>
  );
}

function YachtDealManager() {
  const [deals, setDeals] = useState(null);
  const [offers, setOffers] = useState(null);
  const [settings, setSettings] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [walletAddress, setWalletAddress] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadErrors, setLoadErrors] = useState([]);

  async function load() {
    const requests = [
      ['Bookings', api.admin.yachtDeals()],
      ['Offers', api.admin.yachtOffers()],
      ['Bitcoin wallet settings', api.paymentInfo()],
      ['Rental policies', api.admin.yachtSettings()]
    ];
    const results = await Promise.allSettled(requests.map(([, request]) => request));
    const failures = [];
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        failures.push(requests[index][0]);
        return;
      }
      if (index === 0) setDeals(result.value);
      if (index === 1) setOffers(result.value);
      if (index === 2) {
        setPaymentInfo(result.value);
        setWalletAddress(result.value.address);
      }
      if (index === 3) setSettings(result.value);
    });
    setLoadErrors(failures);
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  async function confirmPayment(deal) {
    if (!window.confirm(`Only continue after you have manually verified receipt of ${money(deal.amount_due_cents, deal.currency)} at the saved address for booking #${deal.id}.`)) return;
    setBusy(true);
    setError('');
    try { await api.admin.confirmYachtPayment(deal.id); setNotice(`Payment for booking #${deal.id} was manually confirmed.`); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function updateDeal(deal, status) {
    let refundArranged = false;
    if (status === 'cancelled' && deal.payment_status === 'confirmed') {
      if (!window.confirm('Confirm that any applicable refund has been arranged manually. This site does not process refunds.')) return;
      refundArranged = true;
    } else if (!window.confirm(`Update booking #${deal.id} to "${status}"?`)) return;
    setBusy(true);
    setError('');
    try { await api.admin.updateYachtDeal(deal.id, { status, refundArranged }); setNotice(`Booking #${deal.id} updated.`); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function reviewOffer(offer, status) {
    if (!window.confirm(`${status === 'accepted' ? 'Accept' : 'Reject'} this offer for discussion? Accepting an offer does not complete a sale.`)) return;
    setBusy(true);
    setError('');
    try { await api.admin.updateYachtOffer(offer.id, { status }); setNotice(`Offer #${offer.id} ${status}.`); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function saveWallet(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payment = await api.admin.updateBitcoinAddress(walletAddress);
      setPaymentInfo(payment);
      setWalletAddress(payment.address);
      setNotice('The configured Bitcoin receiving address was saved for new transactions.');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function saveSettings(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setSettings(await api.admin.updateYachtSettings(settings));
      setNotice('Payment and rental policies saved. Existing bookings keep their original terms and address.');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const filteredDeals = (deals || []).filter((deal) => {
    const matchesText = `${deal.yacht_name} ${deal.account_name} ${deal.account_email} ${deal.kind}`.toLowerCase().includes(query.toLowerCase());
    return matchesText && (statusFilter === 'all' || deal.status === statusFilter || deal.payment_status === statusFilter);
  });
  const pendingOffers = (offers || []).filter((offer) => offer.status === 'pending');

  return (
    <div className="admin-yacht-deals">
      <div className="admin-section-heading"><div><p className="eyebrow">Customer activity</p><h2>Orders & bookings</h2></div><div className="admin-product-actions"><span className="muted">{deals?.length ?? '…'} total</span><button className="btn ghost sm" type="button" onClick={() => load()} disabled={busy}>Refresh</button></div></div>
      {error && <p className="form-note error" role="alert">{error}</p>}
      {notice && <p className="form-note success" role="status">{notice}</p>}
      {loadErrors.length > 0 && <p className="form-note error" role="alert">{loadErrors.join(', ')} couldn’t be loaded. Please refresh or try again shortly.</p>}
      {paymentInfo && <form className="admin-wallet" onSubmit={saveWallet}>
        <div><span>Existing Bitcoin wallet configuration · {paymentInfo.network}</span><label className="admin-wallet-address">Receiving address for new transactions<input value={walletAddress} onChange={(e) => setWalletAddress(e.target.value)} autoComplete="off" maxLength="90" required /></label><small>Existing bookings keep their saved address. Verify this is the intended receiving wallet before enabling live payments.</small></div>
        <button className="btn gold-btn sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
      </form>}
      {settings && <form className="yacht-payment-settings" onSubmit={saveSettings}>
        <h3>Payment & rental policies</h3>
        <div className="yacht-settings-grid">
          <label>Purchase reservation deposit (%)<input type="number" min="1" max="100" step="1" value={settings.purchaseDepositPercent} onChange={(e) => setSettings({ ...settings, purchaseDepositPercent: Number(e.target.value) })} required /></label>
          <label>Rental deposit (%)<input type="number" min="1" max="100" step="1" value={settings.rentalDepositPercent} onChange={(e) => setSettings({ ...settings, rentalDepositPercent: Number(e.target.value) })} required /></label>
          <label>Cancellation notice (days)<input type="number" min="0" max="365" step="1" value={settings.rentalCancellationDays} onChange={(e) => setSettings({ ...settings, rentalCancellationDays: Number(e.target.value) })} required /></label>
          <label className="yacht-settings-terms">Rental cancellation terms<textarea rows="3" maxLength="1000" value={settings.rentalCancellationTerms} onChange={(e) => setSettings({ ...settings, rentalCancellationTerms: e.target.value })} required /></label>
        </div>
        <button className="btn gold-btn sm" type="submit" disabled={busy}>Save policies</button>
        <p className="muted">100% means full payment. Deposit percentages and cancellation terms are saved with new transactions.</p>
      </form>}
      <div className="admin-yacht-filters"><label>Search bookings<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Yacht or customer" /></label><label>Status<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="awaiting_payment">Awaiting payment</option><option value="reported">Payment reported</option><option value="reserved">Reserved</option><option value="confirmed">Confirmed</option><option value="survey">Survey</option><option value="documentation">Documentation</option><option value="handover">Handover</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label></div>
      {!deals ? <p className="muted">{loadErrors.includes('Bookings') ? 'Bookings are temporarily unavailable.' : 'Loading yacht bookings…'}</p> : filteredDeals.length ? <div className="admin-deal-list">
        {filteredDeals.map((deal) => {
          const nextStatuses = deal.status === 'awaiting_payment'
            ? ['cancelled']
            : deal.kind === 'purchase'
              ? ({ reserved: ['survey'], survey: ['documentation'], documentation: ['handover'], handover: ['completed'] }[deal.status] || [])
              : (deal.status === 'confirmed' ? ['completed'] : []);
          if (deal.status !== 'cancelled' && deal.status !== 'completed' && deal.status !== 'awaiting_payment') nextStatuses.push('cancelled');
          return <article className="admin-deal-card" key={deal.id}>
            <header><div><span>{deal.kind === 'rental' ? 'Rental' : 'Purchase reservation'} #{deal.id} · {new Date(`${deal.created_at}Z`).toLocaleDateString()}</span><h3>{deal.yacht_name}</h3><small>{deal.make} {deal.model} · {deal.location}</small></div><span className={`pill ${deal.payment_status === 'confirmed' ? 'approved' : deal.payment_status === 'reported' ? 'pending' : 'rejected'}`}>Payment {deal.payment_status}</span></header>
            <div className="admin-deal-body">
              <div><strong>Customer</strong><span>{deal.customer_name}</span><span>{deal.account_email}</span>{deal.phone && <span>{deal.phone}</span>}</div>
              <div><strong>{deal.kind === 'rental' ? 'Rental dates' : 'Purchase process'}</strong><span>{deal.kind === 'rental' ? `${deal.start_date} → ${deal.end_date} · ${deal.guest_count} guests` : 'Reservation only; sale completes after handover'}</span>{deal.kind === 'rental' && <span>{deal.captain ? 'Captain' : ''}{deal.captain && deal.crew ? ' · ' : ''}{deal.crew ? 'Additional crew' : ''}</span>}</div>
              <div><strong>Payment due / total</strong><span>{money(deal.amount_due_cents, deal.currency)} / {money(deal.total_cents, deal.currency)}</span><span>{deal.payment_percent}% · {deal.payment_method} · {deal.payment_address}</span></div>
            </div>
            <footer>
              <span className={`pill ${deal.status === 'completed' ? 'approved' : deal.status === 'cancelled' ? 'rejected' : 'pending'}`}>{deal.status.replaceAll('_', ' ')}</span>
              {['pending', 'reported'].includes(deal.payment_status) && deal.status === 'awaiting_payment' && <button className="btn gold-btn sm" type="button" onClick={() => confirmPayment(deal)} disabled={busy}>Confirm payment received</button>}
              {nextStatuses.length > 0 && <label>Update milestone<select value="" onChange={(e) => { if (e.target.value) updateDeal(deal, e.target.value); }} disabled={busy}><option value="">Choose next step</option>{nextStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>}
            </footer>
          </article>;
        })}
      </div> : <div className="admin-empty">No yacht bookings match this search.</div>}
      <div className="admin-section-heading"><div><p className="eyebrow">Purchase inquiries</p><h2>Offers {pendingOffers.length > 0 && <span className="muted">· {pendingOffers.length} pending</span>}</h2></div></div>
      {!offers ? <p className="muted">{loadErrors.includes('Offers') ? 'Offers are temporarily unavailable.' : 'Loading offers…'}</p> : offers.length ? <div className="admin-deal-list">{offers.map((offer) => <article className="admin-offer-card" key={offer.id}>
        <div><span>Offer #{offer.id} · {new Date(`${offer.created_at}Z`).toLocaleDateString()}</span><h3>{offer.yacht_name}</h3><p>{offer.account_name} · {offer.account_email}</p>{offer.message && <p>{offer.message}</p>}<small>Asking {money(offer.sale_price_cents, offer.currency)} · Offer {money(offer.amount_cents, offer.currency)}</small></div>
        <span className={`pill ${offer.status === 'accepted' ? 'approved' : offer.status === 'rejected' ? 'rejected' : 'pending'}`}>{offer.status}</span>
        {offer.status === 'pending' && <div className="admin-product-actions"><button className="btn gold-btn sm" type="button" disabled={busy} onClick={() => reviewOffer(offer, 'accepted')}>Accept for discussion</button><button className="btn ghost sm admin-delete-button" type="button" disabled={busy} onClick={() => reviewOffer(offer, 'rejected')}>Reject</button></div>}
      </article>)}</div> : <div className="admin-empty">No purchase offers yet.</div>}
    </div>
  );
}

function CustomerManager() {
  const [customers, setCustomers] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.admin.users().then(setCustomers).catch((e) => setError(e.message));
  }, []);
  if (error) return <p className="form-note error">{error}</p>;
  if (!customers) return <p className="muted">Loading customers…</p>;
  return <div className="admin-table-wrap"><table className="table admin-table"><thead><tr><th>Customer</th><th>Account</th><th>Joined</th><th>Yacht deals</th><th>Offers</th></tr></thead><tbody>
    {customers.map((customer) => <tr key={customer.id}><td><strong>{customer.name || 'Customer'}</strong></td><td>{customer.email}</td><td>{new Date(`${customer.created_at}Z`).toLocaleDateString()}</td><td>{customer.yacht_deal_count}</td><td>{customer.yacht_offer_count}</td></tr>)}
  </tbody></table></div>;
}

function Inbox() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.admin.submissions().then(setRows).catch((e) => setError(e.message));
  }, []);
  if (error) return <p className="form-note error">{error}</p>;
  if (!rows) return <p className="muted">Loading messages…</p>;
  if (!rows.length) return <p className="muted">No messages yet.</p>;
  return <div className="admin-inbox">{rows.map((row) => <article className="inbox-row" key={row.id}><div><strong>{row.name || row.email}</strong><span>{row.email} · {row.kind} · {row.created_at}</span></div><p>{row.payload.message || 'Newsletter signup'}</p></article>)}</div>;
}

export default function AdminConsole() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('orders');
  const tabs = [['orders', 'Orders / Bookings'], ['yachts', 'Yachts'], ['customers', 'Customers'], ['content', 'Storefront'], ['inbox', 'Messages']];

  return (
    <div className="container admin gold-admin">
      <Seo title="Marée yacht studio" noindex />
      <div className="admin-head"><div><p className="eyebrow">Marée Yachts · Store studio</p><h1>Welcome to the helm.</h1></div><div className="row-actions"><span className="muted">{user.email}</span><button className="btn ghost" onClick={logout}>Sign out</button></div></div>
      <div className="tabs">{tabs.map(([key, label]) => <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>)}</div>
      <div className="panel admin-panel">
        {tab === 'orders' && <YachtDealManager />}
        {tab === 'yachts' && <YachtManager />}
        {tab === 'customers' && <CustomerManager />}
        {tab === 'content' && <ContentEditor />}
        {tab === 'inbox' && <Inbox />}
      </div>
    </div>
  );
}
