import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FiGrid, FiSend, FiLayout, FiEdit3, FiUser, FiLogOut } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtResets } from '../lib/util.js';

const NAV = [
  { to: '/app/dashboard', label: 'Dashboard', icon: FiGrid },
  { to: '/app/compose', label: 'New campaign', icon: FiSend },
  { to: '/app/templates', label: 'Templates', icon: FiLayout },
  { to: '/app/editor', label: 'Design editor', icon: FiEdit3 },
  { to: '/app/account', label: 'Account & test', icon: FiUser },
];

export function BrandMark({ size = 30 }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="pbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#pbg)" />
      <path d="M7 11l9 7 9-7v10H7z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export default function Layout() {
  const { user, usage, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const compact = pathname.startsWith('/app/editor');
  const pct = usage ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  return (
    <div className={`shell ${compact ? 'shell-compact' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><BrandMark /></span>
          <span className="brand-name">Postbox</span>
        </div>

        <nav className="nav" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title={label}>
              <Icon className="nav-icon" aria-hidden="true" />
              <span className="nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          {usage && (
            <div className="mini-usage" title={`${usage.used} of ${usage.limit} sent in the last 24 hours`}>
              <div className="mini-usage-row">
                <span>Daily limit</span>
                <strong>{usage.used}/{usage.limit}</strong>
              </div>
              <div className="bar"><div className={`bar-fill ${pct >= 90 ? 'bar-hot' : ''}`} style={{ width: `${pct}%` }} /></div>
              <div className="muted tiny">{usage.remaining} left{usage.resetsAt ? ` · frees up ${fmtResets(usage.resetsAt)}` : ''}</div>
            </div>
          )}
          <div className="account">
            <div className="avatar" aria-hidden="true">{user.email[0].toUpperCase()}</div>
            <div className="account-text">
              <div className="account-email" title={user.email}>{user.email}</div>
              <div className="muted tiny">{user.providerLabel}</div>
            </div>
            <button
              className="icon-btn icon-btn-light"
              aria-label="Log out"
              title="Log out"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <FiLogOut />
            </button>
          </div>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
