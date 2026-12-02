import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { formatAuthError, validateEmail } from '../lib/authUtils';
import AuthShell from '../components/AuthShell';
import PasswordInput from '../components/PasswordInput';
import RecoveryAssistPanel from '../components/RecoveryAssistPanel';

export default function ResetPassword() {
  const {
    user,
    session,
    loading: authLoading,
    passwordRecovery,
    updatePassword,
    signOut,
    clearAuthNotice
  } = useAuth();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [completed, setCompleted] = useState(false);

  // If user is already normally signed in (not in recovery), redirect to dashboard
  useEffect(() => {
    if (!authLoading && user && session && !passwordRecovery && !completed) {
      navigate('/', { replace: true });
    }
  }, [authLoading, user, session, passwordRecovery, completed, navigate]);

  const passwordsMismatch =
    Boolean(confirmPassword) && newPassword !== confirmPassword;

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    clearAuthNotice();

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter both fields.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await updatePassword(newPassword);
      setCompleted(true);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRecovery = async () => {
    setSubmitting(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const hasVerifiedRecoverySession = Boolean(user && session && passwordRecovery);

  return (
    <AuthShell
      title={completed ? 'Password Updated' : 'Set New Password'}
      subtitle={
        completed
          ? 'Your GrowthDesk account password has been changed'
          : hasVerifiedRecoverySession
          ? 'Create a strong new password to secure your account'
          : 'Verify your recovery link or code to reset your password'
      }
      badgeText="Security Recovery"
      footer={
        !completed && (
          <p>
            Need a new link? <Link to="/forgot-password">Request password reset</Link>
          </p>
        )
      }
    >
      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {authLoading ? (
        <div className="auth-loading-state">
          <div className="spinner" style={{ margin: '0 auto 12px' }}></div>
          <p className="loading-text">Verifying recovery session...</p>
        </div>
      ) : completed ? (
        <div className="auth-step-panel">
          <div className="alert alert-success" role="status">
            Your password has been updated successfully!
          </div>
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => navigate('/', { replace: true })}
          >
            Continue to Dashboard
          </button>
        </div>
      ) : hasVerifiedRecoverySession ? (
        <>
          <div className="auth-verified-pill">
            <span>Verified account:</span>
            <strong>{user.email}</strong>
          </div>

          <form onSubmit={handleUpdatePassword} className="auth-form" noValidate>
            <PasswordInput
              id="reset-new-password"
              label="New Password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              disabled={submitting}
              autoComplete="new-password"
              showStrength
            />

            <PasswordInput
              id="reset-confirm-password"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={submitting}
              autoComplete="new-password"
              hint={
                passwordsMismatch ? (
                  <span style={{ color: 'var(--danger)' }}>
                    Passwords do not match yet.
                  </span>
                ) : null
              }
            />

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={submitting}
            >
              {submitting ? 'Updating password...' : 'Update Password'}
            </button>
          </form>

          <div className="auth-divider-action">
            <button
              type="button"
              className="auth-text-btn"
              onClick={handleCancelRecovery}
              disabled={submitting}
            >
              Cancel and sign out
            </button>
          </div>
        </>
      ) : (
        <div className="auth-step-panel">
          <p className="auth-helper-copy">
            No active reset token was detected in this page URL. Request a new email or
            verify manually below.
          </p>

          <div className="form-group" style={{ marginBottom: 12 }}>
            <label htmlFor="reset-otp-email">
              Account Email (required only if entering a 6-digit code)
            </label>
            <input
              id="reset-otp-email"
              type="email"
              placeholder="you@yourbusiness.com"
              value={otpEmail}
              onChange={(e) => setOtpEmail(e.target.value)}
              autoComplete="email"
            />
          </div>

          <RecoveryAssistPanel
            email={validateEmail(otpEmail) ? otpEmail.trim() : ''}
            expectedType="recovery"
            title="Paste recovery link or code"
            description="Paste your full reset URL (even http://localhost:3000/#access_token=...) or enter a 6-digit email code."
            inputLabel="Recovery Link URL or 6-Digit Code"
            submitLabel="Verify Recovery Session"
          />

          <div style={{ marginTop: 14 }}>
            <Link to="/forgot-password" className="btn btn-primary btn-block">
              Request New Reset Email
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
