import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { formatAuthError, validateEmail } from '../lib/authUtils';
import AuthShell from '../components/AuthShell';
import PasswordInput from '../components/PasswordInput';
import RecoveryAssistPanel from '../components/RecoveryAssistPanel';

const BUSINESS_TYPES = [
  'Salon / Spa',
  'Gym / Fitness',
  'Restaurant / Cafe',
  'Coaching Centre / Tutor',
  'Dental / Clinic',
  'Retail Store',
  'Other Local Business'
];

export default function SignUp() {
  const {
    signUp,
    resendConfirmation,
    passwordRecovery,
    user,
    session,
    clearAuthNotice
  } = useAuth();
  const navigate = useNavigate();

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Salon / Spa');
  const [defaultCountryCode, setDefaultCountryCode] = useState('+91');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (passwordRecovery) {
      navigate('/reset-password', { replace: true });
      return;
    }
    if (user && session) {
      navigate('/', { replace: true });
    }
  }, [user, session, passwordRecovery, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const passwordsMismatch =
    Boolean(confirmPassword) && password !== confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearAuthNotice();
    const trimmedName = businessName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMsg('Please enter your business name.');
      return;
    }
    if (!validateEmail(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const data = await signUp({
        email: trimmedEmail,
        password,
        businessName: trimmedName,
        businessType,
        defaultCountryCode
      });

      if (data?.user?.identities && data.user.identities.length === 0) {
        setErrorMsg(
          'An account with this email already exists. Please sign in or reset your password.'
        );
      } else if (data?.session) {
        navigate('/', { replace: true });
      } else {
        setPendingConfirmation(true);
        setResendCooldown(60);
        setInfoMsg(
          `Account created! We sent a verification email to ${trimmedEmail}.`
        );
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await resendConfirmation(email.trim());
      setResendCooldown(60);
      setInfoMsg(`Verification email resent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create Business Account"
      subtitle={
        pendingConfirmation
          ? 'Verify your email to activate your workspace'
          : 'Get started with GrowthDesk to organize customer follow-ups'
      }
      activeTab={pendingConfirmation ? null : 'signup'}
      badgeText={pendingConfirmation ? 'Step 2 of 2 · Verify Email' : null}
      footer={
        <p>
          Already have an account? <Link to="/login">Sign in here</Link>
        </p>
      }
    >
      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div className="alert alert-success" role="status">
          {infoMsg}
        </div>
      )}

      {pendingConfirmation ? (
        <div className="auth-step-panel">
          <p className="auth-helper-copy">
            Open the verification link in your inbox to finish setting up{' '}
            <strong>{businessName.trim() || 'your business'}</strong>.
          </p>

          <div className="auth-inline-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleResend}
              disabled={loading || resendCooldown > 0}
            >
              {resendCooldown > 0
                ? `Resend email (${resendCooldown}s)`
                : 'Resend verification email'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setPendingConfirmation(false);
                setInfoMsg(null);
              }}
              disabled={loading}
            >
              Edit signup details
            </button>
          </div>

          <RecoveryAssistPanel
            email={email.trim()}
            expectedType="signup"
            title="Need to verify manually?"
            description="If the link went to localhost:3000 or your email includes a 6-digit code, paste it here to verify immediately."
            inputLabel="Paste Confirmation Link URL or 6-Digit Code"
            submitLabel="Verify & Launch GrowthDesk"
            onVerified={() => navigate('/', { replace: true })}
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="signup-business-name">Business Name *</label>
            <input
              id="signup-business-name"
              type="text"
              placeholder="e.g. Bella Salon, FitPulse Gym"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="auth-form-row">
            <div className="form-group">
              <label htmlFor="signup-business-type">Business Type</label>
              <select
                id="signup-business-type"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                disabled={loading}
              >
                {BUSINESS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group auth-country-field">
              <label htmlFor="signup-country-code">Country Code</label>
              <input
                id="signup-country-code"
                type="text"
                placeholder="+91"
                value={defaultCountryCode}
                onChange={(e) => setDefaultCountryCode(e.target.value)}
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="signup-email">Account Email *</label>
            <input
              id="signup-email"
              type="email"
              placeholder="owner@yourbusiness.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              autoComplete="email"
            />
          </div>

          <PasswordInput
            id="signup-password"
            label="Password (min 6 chars) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
            autoComplete="new-password"
            showStrength
          />

          <PasswordInput
            id="signup-confirm-password"
            label="Confirm Password *"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={loading}
            autoComplete="new-password"
            hint={
              passwordsMismatch ? (
                <span style={{ color: 'var(--danger)' }}>
                  Passwords do not match yet.
                </span>
              ) : null
            }
          />

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
