import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../../api.js';
import { useAuth } from '../../auth-store.jsx';
import Seo from '../../components/Seo.jsx';

export default function Overview() {
  const { user } = useAuth();
  const [activity, setActivity] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.yachtDeals(), api.yachtOffers()]).then(([deals, offers]) => setActivity({ deals, offers })).catch((e) => setError(e.message));
  }, []);

  const latest = activity?.deals?.[0];
  const latestOffer = activity?.offers?.[0];
  return (
    <>
      <Seo title="My account" noindex />
      <section className="account-welcome">
        <p className="eyebrow">Marée Yachts · Your account</p>
        <h1>Welcome back{user.name ? `, ${user.name.split(' ')[0]}` : ''}.</h1>
        <p>Keep track of your yacht purchase reservations, rental bookings, offers, and next steps.</p>
        <Link className="btn gold-btn" to="/yachts">Explore yachts <span aria-hidden="true">→</span></Link>
      </section>
      {error && <p className="form-note error">{error}</p>}
      {latest && (
        <section className="account-latest">
          <div className="block-head"><div><p className="eyebrow">Most recent</p><h2>{latest.kind === 'rental' ? 'Rental booking' : 'Purchase reservation'} #{latest.id}</h2></div><Link className="text-link" to="/dashboard/orders">View all activity →</Link></div>
          <div className="latest-order-row"><div><span className={`order-status ${latest.status}`}>{latest.status.replaceAll('_', ' ')}</span><p>{latest.yacht_name}{latest.kind === 'rental' ? ` · ${latest.start_date} to ${latest.end_date}` : ' · Survey and handover to follow'}</p></div><strong>{money(latest.total_cents, latest.currency)}</strong></div>
        </section>
      )}
      {latestOffer && <p className="muted">Your latest offer for {latestOffer.yacht_name} is {latestOffer.status}. <Link to="/dashboard/orders">View activity →</Link></p>}
      {!activity && !error && <p className="muted">Loading your account…</p>}
    </>
  );
}
