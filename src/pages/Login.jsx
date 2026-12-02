import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { formatAuthError, validateEmail } from '../lib/authUtils';
import AuthShell from '../components/AuthShell';
import PasswordInput from '../components/PasswordInput';
import RecoveryAssistPanel from '../components/RecoveryAssistPanel';

export default function Login() {
  const {
    signIn,
    resendConfirmation,
    passwordRecovery,
    user,
    session,
    clearAuthNotice,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [showConfirmationNeeded, setShowConfirmationNeeded] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showManualVerify, setShowManualVerify] = useState(false);

  // Redirect on successful auth or when password recovery is requested
  useEffect(() => {
    if (passwordRecovery) {
      navigate('/reset-password', { replace: true });
      return;
    }
    if (user && session) {
      navigate(from, { replace: true });
    }
  }, [user, session, passwordRecovery, from, navigate]);

  // Countdown timer for the “Resend verification email” button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearAuthNotice();

    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    if (!validateEmail(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setShowConfirmationNeeded(false);

    try {
      await signIn({ email: trimmedEmail, password });
      navigate(from, { replace: true });
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        setShowConfirmationNeeded(true);
      }
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const trimmedEmail = email.trim();
    if (!validateEmail(trimmedEmail) || resendCooldown > 0) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      await resendConfirmation(trimmedEmail);
      setResendCooldown(60);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome to GrowthDesk"
      subtitle="Sign in to manage your customers, follow‑ups, and campaigns"
      activeTab="login"
      footer={
        <p>
          Don’t have an account yet?{' '}
          <Link to="/signup">Create an account</Link>
        </p>
      }
    >
      {/* Error / Confirmation needed block */}
      {errorMsg && (
        <div className="alert alert-error" role="alert">
          <p>{errorMsg}</p>
          {showConfirmationNeeded && (
            <div className="inline-alert-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleResendConfirmation}
                disabled={loading || resendCooldown > 0}
              >
                {resendCooldown > 0
                  ? `Resend email (${resendCooldown}s)`
                  : 'Resend verification email'}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowManualVerify((v) => !v)}
              >
                {showManualVerify ? 'Hide manual check' : 'Paste link / code'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual verification panel */}
      {showManualVerify && (
        <RecoveryAssistPanel
          email={email.trim()}
          expectedType="signup"
          title="Verify your email manually"
          description="If your confirmation link went to localhost:3000 or you received a 6‑digit code, paste it below to verify."
          inputLabel="Paste Confirmation Link URL or 6‑Digit Code"
          submitLabel="Verify & Sign In"
          onVerified={() => {
            setShowManualVerify(false);
            navigate(from, { replace: true });
          }}
        />
      )}

      {/* Login form */}
      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <div className="form-group">
          <label htmlFor="login-email">Email Address</label>
          <input
            id="login-email"
            type="email"
            placeholder="you@yourbusiness.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
            autoComplete="email"
          />
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          labelRight={
            <Link
              to="/forgot-password"
              state={{ email: email.trim() }}
              className="form-label-link"
            >
              Forgot password?
            </Link>
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          disabled={loading}
          autoComplete="current-password"
        />

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={loading}
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </AuthShell>
  );
}
