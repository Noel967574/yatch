import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../api.js';
import { useAuth } from '../auth-store.jsx';
import Seo from '../components/Seo.jsx';

function localDateAfter(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function durationDays(start, end) {
  if (!start || !end) return 0;
  return (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000;
}

export default function YachtDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [yacht, setYacht] = useState(null);
  const [policies, setPolicies] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState('');
  const [dates, setDates] = useState({ startDate: localDateAfter(7), endDate: localDateAfter(8) });
  const [guestCount, setGuestCount] = useState('2');
  const [captain, setCaptain] = useState(false);
  const [crew, setCrew] = useState(false);
  const [phone, setPhone] = useState('');
  const [availability, setAvailability] = useState({ status: 'idle', message: '' });
  const [busy, setBusy] = useState(false);
  const [deal, setDeal] = useState(null);
  const [copied, setCopied] = useState(false);
  const [offer, setOffer] = useState({ amount: '', message: '' });
  const [offerStatus, setOfferStatus] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api.yacht(slug), api.yachtPolicies()])
      .then(([listing, terms]) => {
        if (!active) return;
        setYacht(listing);
        setSelectedImage(listing.images[0] || '');
        setPolicies(terms);
      })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!yacht?.rental_enabled || !dates.startDate || !dates.endDate || dates.endDate <= dates.startDate) {
      setAvailability({ status: 'idle', message: '' });
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setAvailability({ status: 'checking', message: 'Checking confirmed bookings…' });
      api.yachtAvailability(yacht.slug, { ...dates, guests: guestCount })
        .then((result) => { if (active) setAvailability({ status: result.available ? 'available' : 'unavailable', message: result.message }); })
        .catch((e) => { if (active) setAvailability({ status: 'error', message: e.message }); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [yacht, dates, guestCount]);

  const days = useMemo(() => durationDays(dates.startDate, dates.endDate), [dates]);
  const rentalTotal = yacht && days > 0
    ? days * (yacht.rental_daily_cents + (captain ? yacht.captain_daily_cents : 0) + (crew ? yacht.crew_daily_cents : 0))
    : 0;
  const loginUrl = `/login?next=${encodeURIComponent(`/yachts/${slug}`)}`;

  function setDate(key, value) {
    setDates((current) => ({ ...current, [key]: value }));
    setDeal(null);
  }

  async function createDeal(kind) {
    if (!user) {
      setError('Sign in or create an account to continue.');
      return;
    }
    setBusy(true);
    setError('');
    setDeal(null);
    try {
      const result = await api.createYachtDeal({
        yachtId: yacht.id,
        kind,
        phone,
        ...(kind === 'rental' ? { ...dates, guestCount: Number(guestCount), captain, crew } : {})
      });
      setDeal({ ...result, paymentStatus: result.paymentStatus });
      if (kind === 'rental') {
        navigate(`/yachts/${slug}/rental-payment/${result.dealId}`, {
          state: { payment: result, yacht }
        });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitOffer(event) {
    event.preventDefault();
    if (!user) {
      setOfferStatus('Sign in or create an account before submitting an offer.');
      return;
    }
    setOfferStatus('');
    setBusy(true);
    try {
      await api.createYachtOffer({ yachtId: yacht.id, amount: offer.amount, message: offer.message });
      setOfferStatus('Your offer was submitted for review. An offer is not a completed sale or reservation.');
      setOffer({ amount: '', message: '' });
    } catch (e) {
      setOfferStatus(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(deal.payment.address);
      setCopied(true);
    } catch {
      setError('Copy is unavailable. Select and copy the Bitcoin address shown.');
    }
  }

  async function reportPayment() {
    setBusy(true);
    setError('');
    try {
      await api.reportYachtPayment(deal.dealId);
      setDeal((current) => ({ ...current, paymentStatus: 'reported' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="fatal loading">Loading yacht details…</div>;
  if (error && !yacht) return <section className="container page"><p className="form-note error" role="alert">{error}</p><Link className="text-link" to="/yachts">Back to yachts</Link></section>;
  if (!yacht) return null;

  return (
    <div className="yacht-detail-page">
      <Seo title={`${yacht.name} | ${yacht.make} ${yacht.model}`} description={yacht.description} />
      <div className="container yacht-detail">
        <p className="yacht-breadcrumb"><Link to="/yachts">Yachts</Link><span> / </span>{yacht.name}</p>
        <div className="yacht-detail-layout">
          <section className="yacht-gallery" aria-label={`${yacht.name} photo gallery`}>
            <div className="yacht-main-photo">
              {selectedImage ? <img src={selectedImage} alt={`${yacht.name} yacht`} /> : <span className="yacht-photo-placeholder">M</span>}
              <span className="yacht-photo-location">{yacht.location}</span>
            </div>
            {yacht.images.length > 1 && <div className="yacht-thumbnails">{yacht.images.map((image, index) => <button type="button" className={selectedImage === image ? 'active' : ''} key={image} onClick={() => setSelectedImage(image)} aria-label={`View yacht photo ${index + 1}`}><img src={image} alt="" /></button>)}</div>}
            <div className="yacht-description">
              <p className="eyebrow">{yacht.make} · {yacht.model}</p>
              <h1>{yacht.name}</h1>
              <p>{yacht.description}</p>
              <h2>At a glance</h2>
              <dl className="yacht-spec-grid">
                <div><dt>Year</dt><dd>{yacht.year}</dd></div>
                <div><dt>Length</dt><dd>{Number(yacht.length_m)} m</dd></div>
                <div><dt>Capacity</dt><dd>{yacht.capacity} guests</dd></div>
                <div><dt>Location</dt><dd>{yacht.location}</dd></div>
                <div><dt>Make</dt><dd>{yacht.make}</dd></div>
                <div><dt>Model</dt><dd>{yacht.model}</dd></div>
              </dl>
              {yacht.amenities.length > 0 && <><h2>Onboard</h2><ul className="yacht-amenities">{yacht.amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul></>}
            </div>
          </section>

          <aside className="yacht-detail-sidebar">
            <div className="yacht-booking-card">
              <p className="eyebrow">Your time at sea</p>
              <h2>Make it <em>happen.</em></h2>
              {yacht.sale_enabled && (
                <div className="yacht-action-block">
                  <p className="yacht-action-price">Asking price <strong>{money(yacht.sale_price_cents, yacht.currency)}</strong></p>
                  <p className="yacht-action-note">Reserve with a {policies?.purchaseDepositPercent ?? 10}% payment. Any remaining balance is arranged with your broker. Reservation is not a completed sale; survey, documentation, and handover follow.</p>
                  {user
                    ? <button className="btn gold-btn full-button" type="button" onClick={() => createDeal('purchase')} disabled={busy || Boolean(deal)}>{busy ? 'Preparing…' : 'Reserve this yacht'}</button>
                    : <Link className="btn gold-btn full-button" to={loginUrl}>Sign in to reserve</Link>}
                  <form className="yacht-offer-form" onSubmit={submitOffer}>
                    <h3>Make an offer</h3>
                    <label>Your offer ({yacht.currency})<input type="number" min="1" step="1000" value={offer.amount} onChange={(e) => setOffer({ ...offer, amount: e.target.value })} required /></label>
                    <label>Message<textarea rows="3" maxLength="1500" value={offer.message} onChange={(e) => setOffer({ ...offer, message: e.target.value })} placeholder="Share any details for the broker" /></label>
                    {!user && <Link className="text-link" to={loginUrl}>Sign in to make an offer</Link>}
                    <button className="btn outline full-button" type="submit" disabled={busy}>Submit offer</button>
                    {offerStatus && <p className={offerStatus.startsWith('Your offer') ? 'form-note success' : 'form-note error'} role="status">{offerStatus}</p>}
                    <p className="form-note">An offer is subject to review and is not a sale or reservation.</p>
                  </form>
                </div>
              )}
              {yacht.rental_enabled && (
                <div className="yacht-action-block">
                  <p className="yacht-action-price">Charter from <strong>{money(yacht.rental_daily_cents, yacht.currency)}<small> / day</small></strong></p>
                  <div className="yacht-rental-fields">
                    <label>Start date<input type="date" min={localDateAfter(0)} value={dates.startDate} onChange={(e) => setDate('startDate', e.target.value)} required /></label>
                    <label>End date<input type="date" min={dates.startDate || localDateAfter(0)} value={dates.endDate} onChange={(e) => setDate('endDate', e.target.value)} required /></label>
                    <label>Guests<select value={guestCount} onChange={(e) => setGuestCount(e.target.value)}>{Array.from({ length: yacht.capacity }, (_, i) => i + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}</select></label>
                  </div>
                  {(yacht.captain_available || yacht.crew_available) && <div className="yacht-addons">
                    {yacht.captain_available && <label className="check"><input type="checkbox" checked={captain} onChange={(e) => setCaptain(e.target.checked)} /> Captain {yacht.captain_daily_cents ? `· ${money(yacht.captain_daily_cents, yacht.currency)}/day` : '· included'}</label>}
                    {yacht.crew_available && <label className="check"><input type="checkbox" checked={crew} onChange={(e) => setCrew(e.target.checked)} /> Additional crew {yacht.crew_daily_cents ? `· ${money(yacht.crew_daily_cents, yacht.currency)}/day` : '· included'}</label>}
                  </div>}
                  <div className={`availability-check ${availability.status}`} aria-live="polite">
                    {availability.status !== 'idle' ? availability.message : 'Select dates to check confirmed booking availability.'}
                  </div>
                  {days > 0 && <div className="rental-estimate"><span>Estimated {days} {days === 1 ? 'day' : 'days'}</span><strong>{money(rentalTotal, yacht.currency)}</strong><small>Pay now {policies?.rentalDepositPercent ?? 30}%: {money(Math.round(rentalTotal * (policies?.rentalDepositPercent ?? 30) / 100), yacht.currency)}</small></div>}
                  <p className="cancellation-terms"><strong>Cancellation · {policies?.rentalCancellationDays ?? 14} days notice</strong><br />{policies?.rentalCancellationTerms || 'Review cancellation terms with your booking specialist before payment.'}</p>
                  {user
                    ? <button className="btn gold-btn full-button" type="button" onClick={() => createDeal('rental')} disabled={busy || availability.status !== 'available' || Boolean(deal)}>{busy ? 'Checking booking…' : 'Request this rental'}</button>
                    : <Link className="btn gold-btn full-button" to={loginUrl}>Sign in to book</Link>}
                  <p className="form-note">Dates are confirmed only after an administrator manually verifies the required payment.</p>
                </div>
              )}
              <label className="yacht-phone-field">Phone (optional)<input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Best number to reach you" /></label>
              {error && <p className="form-note error" role="alert">{error}</p>}
            </div>

            {deal && <section className="yacht-payment-panel" aria-live="polite">
              {deal.paymentStatus === 'reported' ? <>
                <h3>Payment reported</h3>
                <p>Your payment is pending manual verification. The booking is not confirmed until staff verifies receipt.</p>
              </> : <>
                <h3>Bitcoin payment instructions</h3>
                <p>{deal.paymentPercent < 100 ? `${deal.paymentPercent}% deposit due now` : 'Full payment due now'}: <strong>{money(deal.amountDueCents, deal.currency)}</strong></p>
                {deal.kind === 'rental' && <p>Rental total: {money(deal.totalCents, deal.currency)}. Your dates remain unconfirmed until payment is manually verified.</p>}
                {deal.kind === 'purchase' && <p>Asking price: {money(deal.totalCents, deal.currency)}. This reservation is not a completed sale; survey and handover steps remain.</p>}
                {deal.paymentPercent < 100 && <p>The remaining balance is arranged separately with your yacht specialist.</p>}
                <div className="bitcoin-payment-title"><span>₿</span><div><strong>{deal.payment.network}</strong><small>Bitcoin mainnet only</small></div></div>
                <label className="bitcoin-address-label">Receiving address
                  <span className="bitcoin-address-row"><input readOnly value={deal.payment.address} aria-label="Bitcoin receiving address" /><button className="btn gold-btn sm" type="button" onClick={copyAddress}>Copy</button></span>
                </label>
                {copied && <p className="form-note success" role="status">Address copied.</p>}
                <p className="bitcoin-warning">Verify this receiving address with your Marée representative before sending. Bitcoin transfers are irreversible. Payment is not automatically detected or confirmed.</p>
                <button className="btn gold-btn full-button" type="button" onClick={reportPayment} disabled={busy}>{busy ? 'Updating…' : "I've sent the payment"}</button>
              </>}
              <Link className="text-link" to="/dashboard/orders">Track your booking →</Link>
            </section>}
          </aside>
        </div>
      </div>
    </div>
  );
}
