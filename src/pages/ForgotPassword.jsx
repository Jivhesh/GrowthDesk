import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { formatAuthError, validateEmail } from '../lib/authUtils';
import AuthShell from '../components/AuthShell';
import RecoveryAssistPanel from '../components/RecoveryAssistPanel';

export default function ForgotPassword() {
  const {
    sendPasswordReset,
    passwordRecovery,
    user,
    session,
    clearAuthNotice
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [step, setStep] = useState('request'); // 'request' | 'sent'
  const [showManualAssist, setShowManualAssist] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);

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
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestReset = async (e) => {
    e.preventDefault();
    clearAuthNotice();
    const trimmedEmail = email.trim();

    if (!validateEmail(trimmedEmail)) {
      setErrorMsg('Please enter the valid email address linked to your account.');
      return;
    }
    if (cooldown > 0) return;

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      await sendPasswordReset(trimmedEmail);
      setCooldown(60);
      setStep('sent');
      setShowManualAssist(true);
      setInfoMsg(
        `Reset instructions sent to ${trimmedEmail}. Check your inbox (and spam folder).`
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Forgot Password?"
      subtitle={
        step === 'sent'
          ? 'Follow the link in your email or complete verification below'
          : "Enter your account email and we'll send password reset instructions"
      }
      badgeText="Account Recovery"
      footer={
        <p>
          Remembered your password?{' '}
          <Link to="/login" state={{ email: email.trim() }}>
            Back to Sign In
          </Link>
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

      {step === 'request' ? (
        <>
          <form onSubmit={handleRequestReset} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="forgot-email">Account Email</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="you@yourbusiness.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                autoComplete="email"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={loading || cooldown > 0}
            >
              {loading
                ? 'Sending reset email...'
                : cooldown > 0
                ? `Resend available in ${cooldown}s`
                : 'Send Reset Instructions'}
            </button>
          </form>

          <div className="auth-divider-action">
            <button
              type="button"
              className="auth-text-btn"
              onClick={() => setShowManualAssist((prev) => !prev)}
            >
              {showManualAssist
                ? 'Hide manual reset option'
                : 'Already received a reset link or 6-digit code?'}
            </button>
          </div>
        </>
      ) : (
        <div className="auth-step-panel">
          <div className="auth-inline-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleRequestReset}
              disabled={loading || cooldown > 0}
            >
              {cooldown > 0 ? `Resend email (${cooldown}s)` : 'Resend reset email'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setStep('request');
                setInfoMsg(null);
                setErrorMsg(null);
              }}
              disabled={loading}
            >
              Use different email
            </button>
          </div>
        </div>
      )}

      {showManualAssist && (
        <RecoveryAssistPanel
          email={email.trim()}
          expectedType="recovery"
          title="Have a recovery link or 6-digit code?"
          description="If clicking the email opened a broken localhost:3000 page, copy that entire URL from the browser address bar and paste it here (or enter a 6-digit email code)."
          inputLabel="Paste Recovery Link URL or 6-Digit Code"
          submitLabel="Continue to Set Password"
          onVerified={() => navigate('/reset-password', { replace: true })}
        />
      )}
    </AuthShell>
  );
}
