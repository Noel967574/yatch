import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../content-store.jsx';
import { useAuth } from '../auth-store.jsx';

export default function Nav() {
  const { content } = useContent();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { branding } = content;
  const links = content.nav?.links || [
    { href: '/yachts', label: 'Yachts' },
    { href: '/yachts', label: 'For sale' },
    { href: '/about', label: 'About' },
    { href: '/faq', label: 'FAQ' },
    { href: '/contact', label: 'Contact' }
  ];

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link className="brand" to="/" onClick={() => setOpen(false)}>
          <span className="brand-mark" aria-hidden="true">M</span>
          <span className="brand-name">{branding.siteName || 'Marée Yachts'}<small>CHARTER · PURCHASE</small></span>
        </Link>

        <button className="nav-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span />
          <span />
        </button>

        <div className={`nav-body ${open ? 'is-open' : ''}`}>
          <nav className="nav-links">
            {links.map((l) => (
              <Link key={`${l.href}-${l.label}`} to={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="nav-actions">
            {user ? (
              <>
                <Link className="btn nav-account" to={user.role === 'admin' ? '/admin' : '/dashboard/orders'} onClick={() => setOpen(false)}>
                  {user.role === 'admin' ? 'Studio' : 'My account'}
                </Link>
                <button
                  className="btn solid"
                  onClick={() => {
                    setOpen(false);
                    logout();
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="btn ghost" to="/login" onClick={() => setOpen(false)}>
                  Sign in
                </Link>
                <Link className="btn solid" to="/register" onClick={() => setOpen(false)}>
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
