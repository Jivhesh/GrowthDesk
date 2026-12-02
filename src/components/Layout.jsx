import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

export default function Layout() {
  const { business, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (err) {
      console.error('Failed to log out:', err);
    }
  };

  const navItems = [
    { to: '/customers', label: 'Customers', icon: '👥' },
    { to: '/templates', label: 'Templates', icon: '💬' },
    { to: '/sent-today', label: 'Sent Today', icon: '✅' }
  ];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <span className="brand-logo" aria-hidden="true">💬</span>
          <span className="brand-name">GrowthDesk</span>
          {business?.name && (
            <span className="business-badge" title={business.name}>
              {business.name}
            </span>
          )}
        </div>

        {/* Desktop Top Navigation */}
        <nav className="desktop-top-nav" aria-label="Main Navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `top-nav-link ${isActive ? 'active' : ''}`}
            >
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <button
            onClick={handleLogout}
            className="btn btn-outline btn-sm"
            aria-label="Log out"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="app-content">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="bottom-nav-icon" aria-hidden="true">{item.icon}</span>
            <span className="bottom-nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
