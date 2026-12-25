import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../../api.js';
import Seo from '../../components/Seo.jsx';

function YachtActivity() {
  const [deals, setDeals] = useState(null);
  const [offers, setOffers] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(null);
  const [reporting, setReporting] = useState(null);

  async function load() {
    const [dealRows, offerRows] = await Promise.all([api.yachtDeals(), api.yachtOffers()]);
    setDeals(dealRows);
    setOffers(offerRows);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function reportPayment(deal) {
    setReporting(deal.id);
    setError('');
    try {
      await api.reportYachtPayment(deal.id);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setReporting(null);
    }
  }

  async function copyAddress(deal) {
    try {
      await navigator.clipboard.writeText(deal.payment_address);
      setCopied(deal.id);
    } catch {
      setError('Copy unavailable. Select and copy the Bitcoin address shown on your booking.');
    }
  }

  return (
    <section className="yacht-account-activity">
      <div className="block-head"><div><p className="eyebrow">Marée Yachts</p><h2>Purchases & rentals</h2></div><button className="btn ghost sm" type="button" onClick={() => load().catch((e) => setError(e.message))}>Refresh status</button></div>
      {error && <p className="form-note error" role="alert">{error}</p>}
      {!deals || !offers ? <p className="muted">Loading your yacht activity…</p> : !deals.length && !offers.length ? (
        <div className="empty-orders"><h2>Your next time at sea is waiting.</h2><p>Purchase reservations, rental bookings, and offers will appear here.</p><Link className="btn gold-btn" to="/yachts">Explore yachts</Link></div>
      ) : <>
        {deals.map((deal) => (
          <article className="order-card yacht-deal-card" key={`deal-${deal.id}`}>
            <header className="order-card-head">
              <div><span className="muted">{deal.kind === 'rental' ? 'Rental booking' : 'Purchase reservation'} #{deal.id}</span><strong>{deal.yacht_name}</strong></div>
              <span className={`order-status ${deal.status}`}>{deal.status.replaceAll('_', ' ')}</span>
              <span className={`payment-status ${deal.payment_status}`}>Payment {deal.payment_status}</span>
              <strong className="order-total">{money(deal.total_cents, deal.currency)}</strong>
            </header>
            <div className="yacht-deal-summary">
              <span>{deal.make} {deal.model} · {deal.location}</span>
              {deal.kind === 'rental'
                ? <span>{deal.start_date} → {deal.end_date} · {deal.guest_count} guests{deal.captain ? ' · Captain' : ''}{deal.crew ? ' · Additional crew' : ''}</span>
                : <span>Purchase reservation · Survey, documentation, and handover are next</span>}
              {deal.kind === 'rental' && deal.rental_cancellation_terms && <p><strong>Cancellation ({deal.rental_cancellation_days} days notice):</strong> {deal.rental_cancellation_terms}</p>}
            </div>
            {deal.payment_status === 'pending' && deal.payment_address && <div className="order-bitcoin-instructions">
              <strong>Bitcoin {deal.payment_percent < 100 ? `deposit (${deal.payment_percent}%)` : 'payment'} due · {money(deal.amount_due_cents, deal.currency)}</strong>
              <p>Bitcoin network only. Your payment is pending until staff manually verifies receipt.</p>
              <div className="bitcoin-address-row"><input readOnly aria-label={`Bitcoin address for booking ${deal.id}`} value={deal.payment_address} /><button className="btn gold-btn sm" type="button" onClick={() => copyAddress(deal)}>Copy address</button></div>
              {copied === deal.id && <small className="form-note success">Address copied.</small>}
              <p className="bitcoin-warning">Verify this address with your Marée representative before sending. Transfers are irreversible.</p>
              <button className="btn gold-btn sm order-report-payment" type="button" onClick={() => reportPayment(deal)} disabled={reporting === deal.id}>{reporting === deal.id ? 'Updating…' : "I've sent the payment"}</button>
            </div>}
            {deal.payment_status === 'reported' && <div className="order-bitcoin-instructions"><strong>Payment reported · pending confirmation</strong><p>Staff will manually verify receipt. Your {deal.kind === 'rental' ? 'rental dates are not confirmed' : 'reservation is not confirmed'} until then.</p></div>}
            {deal.payment_status === 'confirmed' && <div className="order-bitcoin-instructions"><strong>Payment manually confirmed</strong><p>{deal.kind === 'rental' ? 'Your rental booking is confirmed.' : 'Your yacht is reserved; the purchase is not complete until survey, documentation, and handover are complete.'}</p></div>}
            <footer className="order-card-foot"><span>Next step: {deal.kind === 'rental' ? (deal.status === 'confirmed' ? 'coordinate departure details with your booking specialist' : 'payment verification') : deal.status.replaceAll('_', ' ')}</span><Link to={`/yachts/${deal.yacht_slug}`}>View yacht</Link></footer>
          </article>
        ))}
        {offers.length > 0 && <div className="yacht-offer-history"><h3>My offers</h3>{offers.map((offer) => <article key={`offer-${offer.id}`}><div><strong>{offer.yacht_name}</strong><span>{offer.location} · Submitted {new Date(`${offer.created_at}Z`).toLocaleDateString()}</span></div><strong>{money(offer.amount_cents, offer.currency)}</strong><span className={`pill ${offer.status}`}>{offer.status}</span><p>{offer.status === 'accepted' ? 'Your offer was accepted for discussion; it is not a completed sale.' : offer.status === 'rejected' ? 'This offer was not accepted.' : 'Awaiting broker review. An offer is not a completed sale or reservation.'}</p></article>)}</div>}
      </>}
    </section>
  );
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(null);
  const [reportingOrderId, setReportingOrderId] = useState(null);

  async function load() {
    const orderRows = await api.orders();
    setOrders(orderRows);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!orders?.some((order) => order.payment_status === 'reported')) return undefined;
    let active = true;
    let timeout;
    async function refreshReportedPayments() {
      try {
        const orderRows = await api.orders();
        if (active) setOrders(orderRows);
      } catch (e) {
        if (active) setError(e.message);
      }
      if (active) timeout = window.setTimeout(refreshReportedPayments, 10000);
    }
    timeout = window.setTimeout(refreshReportedPayments, 10000);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [orders]);

  async function copyAddress(order) {
    try {
      await navigator.clipboard.writeText(order.payment_address);
      setCopied(order.id);
    } catch {
      setError('Copy unavailable. Select and copy the Bitcoin address shown on your order.');
    }
  }

  async function reportPayment(orderId) {
    setReportingOrderId(orderId);
    setError('');
    try {
      await api.reportOrderPayment(orderId);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setReportingOrderId(null);
    }
  }

  function paymentLabel(status) {
    if (status === 'confirmed') return 'Payment completed';
    if (status === 'reported') return 'Payment pending confirmation';
    if (status === 'cancelled') return 'Payment cancelled';
    return status === 'pending' ? 'Payment pending' : 'Payment not required';
  }

  return (
    <>
      <Seo title="My yacht activity" noindex />
      <div className="account-heading"><div><p className="eyebrow">Your Marée account</p><h1>My yacht activity</h1></div><Link className="btn gold-btn" to="/yachts">Explore yachts</Link></div>
      <YachtActivity />
      {error && <p className="form-note error">{error}</p>}
      {orders?.length > 0 && <>
        <div className="block-head"><div><p className="eyebrow">Order history</p><h2>Previous orders</h2></div></div>
        <div className="orders-list">
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <header className="order-card-head">
                <div><span className="muted">Order #{order.id}</span><strong>Placed {new Date(`${order.created_at}Z`).toLocaleDateString()}</strong></div>
                <span className={`order-status ${order.status}`}>{order.status}</span>
                <span className={`payment-status ${order.payment_status}`}>{paymentLabel(order.payment_status)}</span>
                <strong className="order-total">{money(order.total_cents)}</strong>
              </header>
              <div className="order-items">
                {order.items.map((item) => (
                  <div className="order-line" key={item.id}>
                    <span>{item.product_name} <small>{item.karat}k solid gold · {Number(item.weight_grams).toFixed(1)}g</small></span>
                    <span>× {item.quantity}</span><strong>{money(item.unit_cents * item.quantity)}</strong>
                  </div>
                ))}
              </div>
              {order.payment_method === 'bitcoin' && order.payment_status === 'pending' && order.payment_address && (
                <div className="order-bitcoin-instructions">
                  <strong>Bitcoin payment required · {money(order.total_cents)}</strong>
                  <p>Send the BTC equivalent using your wallet’s current rate. Bitcoin network only; payments are manually verified. After sending, let us know below.</p>
                  <div className="bitcoin-address-row"><input readOnly aria-label={`Bitcoin address for order ${order.id}`} value={order.payment_address} /><button className="btn gold-btn sm" onClick={() => copyAddress(order)}>Copy address</button></div>
                  {copied === order.id && <small className="form-note success">Address copied.</small>}
                  <button className="btn gold-btn sm order-report-payment" type="button" onClick={() => reportPayment(order.id)} disabled={reportingOrderId === order.id}>
                    {reportingOrderId === order.id ? 'Updating…' : "I've sent the payment"}
                  </button>
                </div>
              )}
              {order.payment_method === 'bitcoin' && order.payment_status === 'reported' && (
                <div className="order-bitcoin-instructions">
                  <strong>Payment reported · pending confirmation</strong>
                  <p>Thank you. We’ll manually verify the Bitcoin payment and update this order once it’s confirmed.</p>
                </div>
              )}
              <footer className="order-card-foot"><span>{order.payment_method === 'bitcoin' ? 'Bitcoin (BTC) · Bitcoin network' : order.payment_method}</span><span>Delivering to {order.city}, {order.country}</span></footer>
            </article>
          ))}
        </div>
      </>}
    </>
  );
}
