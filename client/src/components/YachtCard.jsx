import { Link } from 'react-router-dom';
import { money } from '../api.js';

export default function YachtCard({ yacht }) {
  const image = yacht.images?.[0];
  return (
    <article className="yacht-card">
      <Link className="yacht-card-photo" to={`/yachts/${yacht.slug}`} aria-label={`View ${yacht.name}`}>
        {image
          ? <img src={image} alt={`${yacht.make} ${yacht.model} yacht`} loading="lazy" />
          : <span className="yacht-photo-placeholder" aria-hidden="true">M</span>}
        {yacht.featured && <span className="yacht-featured">Featured</span>}
      </Link>
      <div className="yacht-card-copy">
        <p className="yacht-card-meta">{yacht.location} <span>·</span> {yacht.year}</p>
        <div className="yacht-card-title-row">
          <div><h3>{yacht.name}</h3><span>{yacht.make} · {yacht.model}</span></div>
          <span className="yacht-card-length">{Number(yacht.length_m)}m</span>
        </div>
        <div className="yacht-card-specs"><span>Up to {yacht.capacity} guests</span><span>{yacht.sale_enabled && yacht.rental_enabled ? 'Sale & charter' : yacht.sale_enabled ? 'For sale' : 'For charter'}</span></div>
        <div className="yacht-card-prices">
          {yacht.sale_enabled && <span><small>ASKING</small><strong>{money(yacht.sale_price_cents, yacht.currency)}</strong></span>}
          {yacht.rental_enabled && <span><small>{yacht.slug?.startsWith('maree-') ? 'CHARTER RANGE' : 'CHARTER FROM'}</small><strong>{yacht.slug?.startsWith('maree-') ? '$7,000 – $20,000' : <>{money(yacht.rental_daily_cents, yacht.currency)}<em> / day</em></>}</strong></span>}
        </div>
        <Link className="yacht-card-link" to={`/yachts/${yacht.slug}`}>Discover this yacht <span aria-hidden="true">→</span></Link>
      </div>
    </article>
  );
}
