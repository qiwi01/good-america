import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import CurrencySelect from '../components/CurrencySelect.jsx';

const links = [
  { to: '/', label: 'Home' },
  { to: '/legal-services', label: 'Legal Services' },
  { to: '/attorneys', label: 'Attorneys' },
  { to: '/investments', label: 'Investments' },
  { to: '/portal/loans', label: 'Get a loan' },
  { to: '/insights', label: 'Insights' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' }
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const navRef = useRef(null);
  const toggleRef = useRef(null);

  // Close the mobile dropdown when a click lands outside the nav + toggle.
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (
        navRef.current && !navRef.current.contains(e.target) &&
        toggleRef.current && !toggleRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className="site-header site-header-public">
        <div className="container">
          <Link to="/" className="brand">
            <span className="brand-name">GOOD AMERICA</span>
            <span className="brand-sub">Law Firm · Legal Counsel · Investment</span>
          </Link>
          <button ref={toggleRef} className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">☰</button>
          <nav ref={navRef} className={`nav ${open ? 'open' : ''}`}>
            <CurrencySelect />
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</NavLink>
            ))}
            {user ? (
              <>
                <Link
                  to={user.role === 'mini_admin'
                    ? '/mini-admin'
                    : (user.role === 'admin' || user.role === 'compliance' ? '/admin' : '/portal/account')}
                  onClick={() => setOpen(false)}
                >
                  {user.role === 'mini_admin' ? 'Mini admin' : 'Profile'}
                </Link>
                <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-light btn-sm" onClick={() => setOpen(false)}>Client login</Link>
                <Link to="/register" className="btn btn-gold btn-sm" onClick={() => setOpen(false)}>Create account</Link>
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
              <Link to="/investments">Investment plans</Link>
              <Link to="/faqs">FAQs</Link>
              <Link to="/contact">Questions</Link>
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
            Contact the firm at contact@goodamericalawfirm.com for information about the firm's legal services, licensing, and
            jurisdictions.
            <br />© {new Date().getFullYear()} Good America Law Firm. All rights reserved.
          </div>
        </div>
      </footer>
    </>
  );
}
