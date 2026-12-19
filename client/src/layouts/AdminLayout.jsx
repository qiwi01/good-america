import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import CurrencySelect from '../components/CurrencySelect.jsx';

export default function AdminLayout() {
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
            <span className="brand-sub">Administration & Compliance</span>
          </Link>
          <nav className="nav">
            <CurrencySelect />
            <span style={{ color: '#fff', fontSize: '0.88rem' }}>{user?.email}</span>
            <Link to="/" className="btn btn-outline-light btn-sm">View site</Link>
            <button className="btn btn-gold btn-sm" onClick={handleLogout}>Log out</button>
          </nav>
        </div>
      </header>
      <div className="portal-shell">
        <aside className="portal-side">
          <div className="side-title">Operations</div>
          <NavLink to="/admin" end>Overview</NavLink>
          <NavLink to="/admin/queues">Deposit & withdrawal queues</NavLink>
          <NavLink to="/admin/loans">Loans</NavLink>
          <NavLink to="/admin/investments">Investments & valuations</NavLink>
          <NavLink to="/admin/offerings">Offerings</NavLink>
          <NavLink to="/admin/users">Users</NavLink>
          <NavLink to="/admin/ledger">Ledger & audit</NavLink>
        </aside>
        <div className="portal-main">
          <Outlet />
        </div>
      </div>
    </>
  );
}
