import React, { useState } from 'react';
import { getPasswordStrength } from '../lib/authUtils';

function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function PasswordInput({
  id,
  label,
  labelRight = null,
  value,
  onChange,
  placeholder = '••••••••',
  required = false,
  disabled = false,
  autoComplete = 'current-password',
  showStrength = false,
  hint = null
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <div className="form-group">
      <div className="form-label-row">
        <label htmlFor={id}>{label}</label>
        {labelRight}
      </div>

      <div className="password-field-wrapper">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          className="password-field-input"
        />
        <button
          type="button"
          className="password-toggle-btn"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
          tabIndex={0}
        >
          <EyeIcon visible={visible} />
        </button>
      </div>

      {showStrength && value && strength && (
        <div className="password-strength" aria-live="polite">
          <div className="password-strength-bars">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`password-strength-bar ${
                  strength.score >= step ? `tone-${strength.tone}` : ''
                }`}
              />
            ))}
          </div>
          <div className="password-strength-meta">
            <span className={`strength-label tone-${strength.tone}`}>
              {strength.label}
            </span>
            <span className="strength-checks">
              {strength.checks.minLength ? '✓ 6+ chars' : '• 6+ chars'}
              {' · '}
              {strength.checks.hasNumberOrSymbol ? '✓ number/symbol' : '• add number/symbol'}
            </span>
          </div>
        </div>
      )}

      {hint && <span className="form-hint">{hint}</span>}
    </div>
  );
}
