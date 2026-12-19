import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import CurrencySelect from '../components/CurrencySelect.jsx';

export default function PortalLayout() {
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
          <Link to="/" className="brand">
            <span className="brand-name">GOOD AMERICA</span>
            <span className="brand-sub">Secure Client Portal</span>
          </Link>
          <nav className="nav">
            <CurrencySelect />
            <span style={{ color: '#fff', fontSize: '0.88rem' }}>
              {user?.first_name} {user?.last_name}
            </span>
            <Link to="/" className="btn btn-outline-light btn-sm">View site</Link>
            <button className="btn btn-gold btn-sm" onClick={handleLogout}>Log out</button>
          </nav>
        </div>
      </header>
      <div className="portal-shell">
        <aside className="portal-side">
          <div className="side-title">Account</div>
          <NavLink to="/portal" end>Account summary</NavLink>
          <NavLink to="/portal/portfolio">Portfolio</NavLink>
          <NavLink to="/portal/funding">Fund & withdraw</NavLink>
          <NavLink to="/portal/loans">Get a loan</NavLink>
          <NavLink to="/portal/transactions">Transactions</NavLink>
          <NavLink to="/portal/support">Support</NavLink>
          <NavLink to="/portal/account">Profile & security</NavLink>
        </aside>
        <div className="portal-main">
          <Outlet />
        </div>
      </div>
    </>
  );
}
