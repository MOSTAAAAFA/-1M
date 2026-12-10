import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import Brand1M from './Brand1M';
import API_BASE from '../utils/api';
import { clearAuthToken } from '../utils/authFetch';

const NAV_GROUPS = [
  {
    id: 'overview',
    label: 'Overview',
    items: [{ to: '/admin/dashboard', label: 'Dashboard', icon: 'dashboard' }],
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { to: '/admin/cars', label: 'Cars', icon: 'car' },
      { to: '/admin/orders', label: 'Orders', icon: 'orders' },
      { to: '/admin/users', label: 'Users', icon: 'users' },
      { to: '/admin/reviews', label: 'Reviews', icon: 'reviews' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [{ to: '/admin/settings', label: 'Settings', icon: 'settings' }],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

function readCollapsedPreference() {
  try {
    return localStorage.getItem('adminSidebarCollapsed') === 'true';
  } catch (error) {
    return false;
  }
}

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const adminUser = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch (error) {
      return null;
    }
  })();

  const adminName = adminUser?.name || 'Administrator';
  const adminEmail = adminUser?.email || '';
  const initials =
    adminName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'A';

  const currentItem = NAV_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`)
  );

  // Close the drawer whenever the route changes.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Remember the rail state across reloads.
  useEffect(() => {
    try {
      localStorage.setItem('adminSidebarCollapsed', collapsed ? 'true' : 'false');
    } catch (error) {
      // Storage can be unavailable in private mode — harmless.
    }
  }, [collapsed]);

  // While the drawer is open: lock scroll and allow Escape to close it.
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setSigningOut(true);

    // Clear the httpOnly session cookie on the server before leaving.
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (error) {
      // Offline / expired session: local cleanup below is still correct.
    }

    ['user', 'isAdmin', 'adminToken', 'adminEmail', 'rememberMe'].forEach((key) => {
      localStorage.removeItem(key);
    });
    clearAuthToken();

    navigate('/admin/login', { replace: true });
  };

  const isActive = (path) => pathname === path || pathname.startsWith(`${path}/`);

  return (
    <div
      className={[
        'admin-shell',
        collapsed ? 'is-collapsed' : '',
        mobileOpen ? 'is-mobile-open' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        className="admin-scrim"
        aria-label="Close admin menu"
        onClick={() => setMobileOpen(false)}
        tabIndex={mobileOpen ? 0 : -1}
      />

      <aside className="admin-sidebar">
        <div className="admin-brand">
          <Link to="/admin/dashboard" className="admin-brand-link" aria-label="1M Motors admin console">
            <span className="admin-brand-mark">
              <Brand1M />
            </span>
            <span className="admin-brand-copy">
              <span className="admin-brand-name">MOTORS</span>
              <span className="admin-brand-sub">Admin console</span>
            </span>
          </Link>

          <button
            type="button"
            className="admin-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close admin menu"
          >
            <Icon name="close" size={17} />
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
          {NAV_GROUPS.map((group) => (
            <div className="admin-nav-group" key={group.id}>
              <p className="admin-nav-label">{group.label}</p>
              {group.items.map((item) => {
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`admin-nav-item${active ? ' is-active' : ''}`}
                    data-label={item.label}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="admin-nav-icon">
                      <Icon name={item.icon} />
                    </span>
                    <span className="admin-nav-text">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="admin-side-foot">
          <div className="admin-user" title={adminEmail || adminName}>
            <span className="admin-user-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="admin-user-meta">
              <span className="admin-user-name">{adminName}</span>
              <span className="admin-user-role">Administrator</span>
            </span>
            <button
              type="button"
              className="admin-signout"
              onClick={handleLogout}
              disabled={signingOut}
              aria-label="Sign out of the admin console"
              title="Sign out"
            >
              <Icon name="logout" size={16} />
            </button>
          </div>

          <button
            type="button"
            className="admin-collapse"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={15} />
            <span>Collapse</span>
          </button>
        </div>
      </aside>

      <div className="admin-body">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              aria-expanded={mobileOpen}
            >
              <Icon name="menu" size={18} />
            </button>

            <nav className="admin-crumbs" aria-label="Breadcrumb">
              <span className="admin-crumbs-root">Console</span>
              <Icon name="chevronRight" size={12} className="admin-crumbs-sep" />
              <span className="admin-crumbs-current">{currentItem?.label || 'Admin'}</span>
            </nav>
          </div>

          <div className="admin-topbar-right">
            <Link to="/" className="admin-ghost-btn" aria-label="View storefront" title="View storefront">
              <span className="admin-ghost-label">View storefront</span>
              <Icon name="arrowUpRight" size={14} />
            </Link>
          </div>
        </header>

        <main className="admin-main">{children}</main>

        <footer className="admin-footer">
          <span>© 2026 1M Motors</span>
          <span>Admin console · v1.0</span>
        </footer>
      </div>
    </div>
  );
}

function Icon({ name, size = 18, className }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': 'true',
    focusable: 'false',
  };

  switch (name) {
    case 'dashboard':
      return (
        <svg {...common}>
          <path d="M3 3v18h18" />
          <path d="m7 14 3.2-4.2 3 2.2L18 6" />
        </svg>
      );
    case 'car':
      return (
        <svg {...common}>
          <path d="M4.5 16.5v-3.1c0-.4.1-.8.3-1.1l1.5-2.4c.3-.5.8-.8 1.4-.8h8.6c.6 0 1.1.3 1.4.8l1.5 2.4c.2.3.3.7.3 1.1v3.1" />
          <path d="M3 16.5h18" />
          <path d="M5.5 16.5v1.7c0 .4.3.7.7.7h1.2c.4 0 .7-.3.7-.7v-1.7" />
          <path d="M15.9 16.5v1.7c0 .4.3.7.7.7h1.2c.4 0 .7-.3.7-.7v-1.7" />
          <path d="M7.5 10.5h9" />
        </svg>
      );
    case 'orders':
      return (
        <svg {...common}>
          <path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1Z" />
          <path d="M9 8h6" />
          <path d="M9 12h6" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
          <circle cx="9.5" cy="7" r="3.2" />
          <path d="M17 4.4a3.2 3.2 0 0 1 0 6.1" />
          <path d="M21 20v-1.5a4 4 0 0 0-3-3.8" />
        </svg>
      );
    case 'reviews':
      return (
        <svg {...common}>
          <path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9L12 3.5Z" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <path d="M4 6h6.5" />
          <path d="M17.5 6H20" />
          <path d="M4 12h1.5" />
          <path d="M12.5 12H20" />
          <path d="M4 18h6.5" />
          <path d="M17.5 18H20" />
          <circle cx="14" cy="6" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="14" cy="18" r="2" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="m6 6 12 12" />
          <path d="M18 6 6 18" />
        </svg>
      );
    case 'chevronLeft':
      return (
        <svg {...common}>
          <path d="m14 6-6 6 6 6" />
        </svg>
      );
    case 'chevronRight':
      return (
        <svg {...common}>
          <path d="m10 6 6 6-6 6" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...common}>
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
          <path d="m10 17 5-5-5-5" />
          <path d="M15 12H3" />
        </svg>
      );
    case 'arrowUpRight':
      return (
        <svg {...common}>
          <path d="M7 17 17 7" />
          <path d="M8 7h9v9" />
        </svg>
      );
    default:
      return null;
  }
}
