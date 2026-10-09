import { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const links = [
  { to: '/', label: 'Home' },
  { to: '/legal-services', label: 'Legal Services' },
  { to: '/attorneys', label: 'Attorneys' },
  { to: '/investments', label: 'Investments' },
  { to: '/insights', label: 'Insights' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' }
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className="site-header">
        <div className="container">
          <Link to="/" className="brand">
            <span className="brand-name">GOOD AMERICA</span>
            <span className="brand-sub">Law Firm · Legal Counsel · Investment Education</span>
          </Link>
          <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">☰</button>
          <nav className={`nav ${open ? 'open' : ''}`}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</NavLink>
            ))}
            {user ? (
              <>
                <Link to={user.role === 'admin' || user.role === 'compliance' ? '/admin' : '/portal'}>Dashboard</Link>
                <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-light btn-sm">Client login</Link>
                <Link to="/register" className="btn btn-gold btn-sm">Create account</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand" style={{ marginBottom: 14 }}>
                <span className="brand-name">GOOD AMERICA</span>
                <span className="brand-sub">Law Firm</span>
              </div>
              <p style={{ fontSize: '0.9rem' }}>
                Legal counsel and investment education. This website is for general information
                only and does not constitute legal or investment advice.
              </p>
            </div>
            <div>
              <h4>Firm</h4>
              <Link to="/about">About the firm</Link>
              <Link to="/legal-services">Legal services</Link>
              <Link to="/attorneys">Attorneys</Link>
              <Link to="/insights">Insights</Link>
            </div>
            <div>
              <h4>Investments</h4>
              <Link to="/investments">Investment resources</Link>
              <Link to="/disclosures">Risk disclosures</Link>
              <Link to="/faqs">FAQs</Link>
              <Link to="/contact">Investor questions</Link>
            </div>
            <div>
              <h4>Accounts</h4>
              <Link to="/login">Client login</Link>
              <Link to="/register">Create account</Link>
              <Link to="/privacy">Privacy policy</Link>
              <Link to="/terms">Terms of use</Link>
            </div>
          </div>
          <div className="footer-legal">
            <strong style={{ color: '#C5A66A' }}>Important disclosures.</strong> Nothing on this
            website is an offer to sell or a solicitation of an offer to buy any security. Investment
            returns are not guaranteed; you may lose some or all of your principal. Any investment
            offering is made only by definitive offering documents issued by the identified operator.
            Attorney advertising. Prior results do not guarantee a similar outcome. Contact the firm
            for information about the firm's legal services, licensing, and jurisdictions.
            <br />© {new Date().getFullYear()} Good America Law Firm. All rights reserved.
          </div>
        </div>
      </footer>
    </>
  );
}
