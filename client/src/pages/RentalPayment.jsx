import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api, money } from '../api.js';
import Seo from '../components/Seo.jsx';

export default function RentalPayment() {
  const { dealId, slug } = useParams();
  const location = useLocation();
  const initial = location.state?.payment;
  const yacht = location.state?.yacht;
  const [deal, setDeal] = useState(initial ? { ...initial, paymentStatus: initial.paymentStatus } : null);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initial) return;
    let active = true;
    api.yachtDeals()
      .then((rows) => {
        if (!active) return;
        const match = rows.find((row) => String(row.id) === String(dealId));
        if (!match) throw new Error('This rental booking could not be found.');
        setBooking(match);
        setDeal({
          dealId: match.id,
          kind: match.kind,
          paymentStatus: match.payment_status,
          totalCents: match.total_cents,
          amountDueCents: match.amount_due_cents,
          paymentPercent: match.payment_percent,
          currency: match.currency,
          payment: { currency: match.currency, network: 'Bitcoin mainnet', address: match.payment_address }
        });
      })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [dealId, initial]);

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
      await api.reportYachtPayment(Number(dealId));
      setDeal((current) => ({ ...current, paymentStatus: 'reported' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="fatal loading">Preparing your rental payment…</div>;
  if (!deal) return <section className="container page"><p className="form-note error" role="alert">{error || 'Payment details unavailable.'}</p><Link className="btn gold-btn" to={`/yachts/${slug}`}>Back to yacht</Link></section>;

  return (
    <div className="rental-payment-page">
      <Seo title="Rental Bitcoin payment" noindex />
      <section className="container rental-payment">
        <p className="yacht-breadcrumb"><Link to={`/yachts/${slug}`}>Yacht</Link><span> / </span>Payment</p>
        <div className="rental-payment-layout">
          <div>
            <p className="eyebrow">Rental booking · #{dealId}</p>
            <h1>{deal.paymentStatus === 'reported' ? 'Payment reported' : 'Complete your rental payment'}</h1>
            {booking && <p className="rental-payment-yacht">{booking.yacht_name} · {booking.start_date} to {booking.end_date} · {booking.guest_count} guests</p>}
            {yacht && <p className="rental-payment-yacht">{yacht.name} · {yacht.location}</p>}

            {deal.paymentStatus === 'reported' ? (
              <div className="rental-payment-status success"><span aria-hidden="true">✓</span><div><strong>Pending manual verification</strong><p>Your dates are not confirmed until the payment is verified by the Marée team.</p></div></div>
            ) : (
              <>
                <div className="rental-payment-summary">
                  <div><span>Rental total</span><strong>{money(deal.totalCents, deal.currency)}</strong></div>
                  <div><span>{deal.paymentPercent}% payment due now</span><strong>{money(deal.amountDueCents, deal.currency)}</strong></div>
                </div>
                <div className="bitcoin-payment-card">
                  <div className="bitcoin-payment-title"><span>₿</span><div><strong>Bitcoin mainnet</strong><small>{deal.payment?.network || 'Bitcoin only'}</small></div></div>
                  <label className="bitcoin-address-label">Receiving address
                    <span className="bitcoin-address-row"><input readOnly value={deal.payment.address} aria-label="Bitcoin receiving address" /><button className="btn gold-btn" type="button" onClick={copyAddress}>Copy address</button></span>
                  </label>
                  {copied && <p className="form-note success" role="status">Address copied.</p>}
                  <p className="bitcoin-warning">Verify this address with your Marée representative before sending. Bitcoin transfers are irreversible and are not detected or confirmed automatically.</p>
                  <button className="btn gold-btn full-button" type="button" onClick={reportPayment} disabled={busy}>{busy ? 'Updating…' : "I've sent the payment"}</button>
                </div>
              </>
            )}
            {error && <p className="form-note error" role="alert">{error}</p>}
          </div>
          <aside className="rental-payment-next">
            <p className="eyebrow">What happens next</p>
            <ol>
              <li><span>1</span><div><strong>Send the payment</strong><p>Use only the Bitcoin address and amount shown above.</p></div></li>
              <li><span>2</span><div><strong>Report the transfer</strong><p>After sending, confirm it using “I've sent the payment.”</p></div></li>
              <li><span>3</span><div><strong>Wait for verification</strong><p>Our team manually verifies receipt and confirms your rental.</p></div></li>
            </ol>
            <Link className="btn outline full-button" to="/dashboard/orders">Track my booking</Link>
          </aside>
        </div>
      </section>
    </div>
  );
}
