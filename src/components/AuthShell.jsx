import React from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../lib/ThemeContext';
import { useAuth } from '../lib/AuthContext';

export default function AuthShell({
  title,
  subtitle,
  activeTab = null,
  badgeText = null,
  children,
  footer = null
}) {
  const { theme, setTheme, themes } = useTheme();
  const { isConfigured, authNotice, clearAuthNotice } = useAuth();

  return (
    <div className="auth-container">
      <div className="auth-topbar">
        <Link to="/login" className="auth-topbar-brand">
          <span className="brand-logo">📈</span>
          <span className="brand-name">GrowthDesk</span>
        </Link>

        <div className="theme-selector-pill" title="Switch Theme">
          <span className="theme-pill-icon">🎨</span>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            aria-label="Select theme"
            className="theme-select-input"
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon} {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <main className="auth-stage">
        <div className="auth-card">
          {activeTab && (
            <nav className="auth-tabs" aria-label="Authentication mode">
              <Link
                to="/login"
                className={`auth-tab ${activeTab === 'login' ? 'active' : ''}`}
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className={`auth-tab ${activeTab === 'signup' ? 'active' : ''}`}
              >
                Create Account
              </Link>
            </nav>
          )}

          <div className="auth-header">
            {badgeText && <span className="auth-step-badge">{badgeText}</span>}
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>

          {!isConfigured && (
            <div className="alert alert-warning" role="alert">
              ⚠️ Supabase credentials missing. Check your <code>.env</code> file.
            </div>
          )}

          {authNotice && (
            <div
              className={`alert ${
                authNotice.type === 'success' ? 'alert-success' : 'alert-error'
              } auth-notice-banner`}
              role={authNotice.type === 'success' ? 'status' : 'alert'}
            >
              <span>{authNotice.message}</span>
              <button
                type="button"
                className="alert-dismiss-btn"
                onClick={clearAuthNotice}
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </div>
          )}

          {children}

          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
