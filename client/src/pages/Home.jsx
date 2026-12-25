import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useContent } from '../content-store.jsx';
import YachtCard from '../components/YachtCard.jsx';
import Seo from '../components/Seo.jsx';

export default function Home() {
  const { content } = useContent();
  const { hero, security } = content;
  const [yachts, setYachts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.yachts({ featured: true })
      .then(setYachts)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Seo title="Find your time at sea" description={hero.subheading} />
      <section className="yacht-hero yacht-hero--immersive">
        <div className="yacht-hero-copy">
          <p className="eyebrow">{hero.eyebrow}</p>
          <h1>{hero.heading}</h1>
          <p className="yacht-hero-lead">{hero.subheading}</p>
          <div className="hero-cta">
            <Link className="btn gold-btn" to="/yachts">{hero.primaryCta} <span aria-hidden="true">→</span></Link>
            <Link className="hero-text-link" to="/about">{hero.secondaryCta}</Link>
          </div>
          <div className="yacht-hero-assurance">
            <span>Curated yachts</span><span>Clear next steps</span><span>Personal guidance</span>
          </div>
        </div>
        <div className="yacht-hero-image" role="img" aria-label="Luxury yacht cruising across open water">
          <span className="yacht-hero-caption">THE MEDITERRANEAN, YOUR WAY</span>
        </div>
      </section>

      <section className="yacht-trust-strip" aria-label="Marée yacht services">
        <div><strong>01</strong><span>Charter for a day or longer</span></div>
        <div><strong>02</strong><span>Explore yachts for sale</span></div>
        <div><strong>03</strong><span>Guidance at every step</span></div>
      </section>

      <section className="container yacht-featured-section">
        <div className="section-title-row">
          <div><p className="eyebrow">The collection</p><h2>Yachts with a story to tell</h2></div>
          <Link className="btn explore-all-yachts" to="/yachts">Explore all yachts <span aria-hidden="true">→</span></Link>
        </div>
        {error && <p className="form-note error" role="alert">{error}</p>}
        {loading ? <p className="muted">Finding your next time at sea…</p> : yachts.length ? (
          <div className="yacht-grid">{yachts.slice(0, 3).map((yacht) => <YachtCard key={yacht.id} yacht={yacht} />)}</div>
        ) : !error ? <p className="muted">Our yacht collection is being prepared. Please check back soon.</p> : null}
      </section>

      <section className="yacht-experience">
        <div className="yacht-experience-photo" role="img" aria-label="Sailing yacht at sea in the afternoon light" />
        <div className="yacht-experience-copy">
          <p className="eyebrow">More than a yacht</p>
          <h2>{security.heading}</h2>
          <p>{security.intro}</p>
          <ul>{security.items.map((item) => <li key={item.title}><strong>{item.title}</strong><span>{item.body}</span></li>)}</ul>
          <Link className="hero-text-link" to="/about">Get to know Marée <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section className="yacht-contact-strip">
        <div><p className="eyebrow">Your time at sea</p><h2>Have a particular<br /><em>yacht in mind?</em></h2></div>
        <div><p>Tell us what you’re looking for. Our team will help you find the right fit.</p><Link className="btn gold-btn" to="/contact">Talk to our team <span aria-hidden="true">→</span></Link></div>
      </section>
    </>
  );
}
