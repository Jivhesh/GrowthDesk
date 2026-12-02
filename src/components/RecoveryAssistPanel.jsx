import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { formatAuthError } from '../lib/authUtils';

/**
 * Reusable fallback verifier for email recovery or signup confirmation.
 * Accepts either a 6-digit email OTP code or a full redirect URL (including http://localhost:3000/#access_token=...).
 */
export default function RecoveryAssistPanel({
  email = '',
  expectedType = 'recovery',
  title = 'Link did not open or went to localhost?',
  description = 'Paste the full URL from your browser address bar (even if it says localhost:3000/#access_token=...) or enter your 6-digit email code.',
  inputLabel = 'Paste Reset Link URL or 6-Digit Code',
  submitLabel = 'Verify & Continue',
  onVerified
}) {
  const { applyRecoveryInput } = useAuth();
  const [rawInput, setRawInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await applyRecoveryInput(rawInput, {
        email,
        expectedType
      });
      setRawInput('');
      if (onVerified) {
        onVerified(result);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="recovery-assist-panel">
      <div className="recovery-assist-header">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleVerify} className="recovery-assist-form" noValidate>
        <div className="form-group" style={{ marginBottom: 10 }}>
          <label htmlFor={`recovery-assist-${expectedType}`}>
            {inputLabel}
          </label>
          <input
            id={`recovery-assist-${expectedType}`}
            type="text"
            placeholder="http://localhost:3000/#access_token=... or 123456"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            disabled={loading}
            autoComplete="off"
          />
        </div>
        <button
          type="submit"
          className="btn btn-outline btn-block"
          disabled={loading || !rawInput.trim()}
        >
          {loading ? 'Verifying...' : submitLabel}
        </button>
      </form>
    </div>
  );
}
