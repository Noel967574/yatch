import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Seo from '../components/Seo.jsx';
import YachtCard from '../components/YachtCard.jsx';

export default function Shop() {
  const [yachts, setYachts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadYachts() {
    setLoading(true);
    setError('');
    try {
      setYachts(await api.yachts());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadYachts(); }, []);

  const title = 'Explore the collection';
  return (
    <div className="yacht-listing-page">
      <Seo title={title} description="Explore yachts for purchase and charter, with details, availability and personal guidance." />
      <section className="yacht-listing-intro">
        <div className="container">
          <p className="eyebrow">The collection</p>
          <h1>Find your time<br /><em>at sea.</em></h1>
          <p>Explore yachts selected for memorable days and longer journeys.</p>
        </div>
      </section>
      <section className="container yacht-catalog">
        <div className="yacht-results-heading"><h2>{title}</h2><span>{yachts.length} {yachts.length === 1 ? 'yacht' : 'yachts'}</span></div>
        {error && <p className="form-note error" role="alert">{error}</p>}
        {loading ? <p className="muted">Finding yachts for you…</p> : yachts.length ? (
          <div className="yacht-grid">{yachts.map((yacht) => <YachtCard key={yacht.id} yacht={yacht} />)}</div>
        ) : !error ? <div className="empty-products"><h3>No yachts are listed here yet</h3><p>Our collection is being updated. Please check back soon.</p></div> : null}
      </section>
    </div>
  );
}
