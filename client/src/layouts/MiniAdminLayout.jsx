import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import CurrencySelect from '../components/CurrencySelect.jsx';

/**
 * Scoped console for the `mini_admin` role.
 *
 * There is deliberately no sidebar: a mini admin has no queues, no ledger view
 * and no user list. They land on a search box, open one account, and work inside
 * that account only.
 */
export default function MiniAdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <header className="site-header site-header-staff">
        <div className="container">
          <Link to="/mini-admin" className="brand">
            <span className="brand-name">GOOD AMERICA</span>
            <span className="brand-sub">Mini Admin · User support</span>
          </Link>
          <nav className="nav">
            <CurrencySelect />
            <span style={{ color: '#fff', fontSize: '0.88rem' }}>
              {user?.first_name} {user?.last_name}
              <span className="badge badge-amber" style={{ marginLeft: 8 }}>mini admin</span>
            </span>
            <Link to="/" className="btn btn-outline-light btn-sm">View site</Link>
            <button className="btn btn-gold btn-sm" onClick={handleLogout}>Log out</button>
          </nav>
        </div>
      </header>

      <main className="container" style={{ paddingTop: 28, paddingBottom: 64, minHeight: '60vh' }}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-legal">
            Scoped support access. Every action here is written to the immutable audit log.
            <br />© {new Date().getFullYear()} Good America Law Firm. All rights reserved.
          </div>
        </div>
      </footer>
    </>
  );
}
