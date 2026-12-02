import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { supabase, isSupabaseConfigured, initialAuthParams } from './supabaseClient';
import {
  cleanAuthErrorFromUrl,
  formatAuthError,
  getAuthRedirectUrl,
  parseRecoveryInput
} from './authUtils';

const AuthContext = createContext({});
const RECOVERY_STORAGE_KEY = 'growthdesk-recovery-pending';

function readRecoveryFlag() {
  if (initialAuthParams.hasRecoveryToken) {
    try {
      sessionStorage.setItem(RECOVERY_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    return true;
  }
  try {
    return sessionStorage.getItem(RECOVERY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeRecoveryFlag(active) {
  try {
    if (active) {
      sessionStorage.setItem(RECOVERY_STORAGE_KEY, '1');
    } else {
      sessionStorage.removeItem(RECOVERY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function buildInitialNotice() {
  if (
    initialAuthParams.urlError ||
    initialAuthParams.urlErrorCode ||
    initialAuthParams.urlErrorDescription
  ) {
    return {
      type: 'error',
      code: initialAuthParams.urlErrorCode || initialAuthParams.urlError || '',
      message: formatAuthError({
        code: initialAuthParams.urlErrorCode || initialAuthParams.urlError,
        message:
          initialAuthParams.urlErrorDescription ||
          initialAuthParams.urlError ||
          'Authentication link error.'
      })
    };
  }

  if (initialAuthParams.hasVerificationToken) {
    return {
      type: 'success',
      code: 'email_verified',
      message: 'Your email has been verified! Welcome to GrowthDesk.'
    };
  }

  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authNotice, setAuthNotice] = useState(buildInitialNotice);
  const [passwordRecovery, setPasswordRecoveryState] = useState(readRecoveryFlag);
  const fetchingBusinessRef = useRef(false);

  const setPasswordRecovery = (active) => {
    const next = Boolean(active);
    writeRecoveryFlag(next);
    setPasswordRecoveryState(next);
  };

  const fetchBusiness = async (userId, userMetadata = null) => {
    if (!supabase || !userId || fetchingBusinessRef.current) return;
    fetchingBusinessRef.current = true;
    try {
      const { data, error } = await supabase
        .from('businesses')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('Notice: Business profile lookup:', error.message);
      } else if (data) {
        setBusiness(data);
      } else {
        // Fallback: If trigger hasn't fired yet, create business row
        const metaName = userMetadata?.business_name || 'My Business';
        const metaType = userMetadata?.business_type || 'General';
        const metaCountryCode = userMetadata?.default_country_code || '+91';
        const { data: created, error: createErr } = await supabase
          .from('businesses')
          .insert({
            id: userId,
            name: metaName,
            type: metaType,
            default_country_code: metaCountryCode
          })
          .select()
          .maybeSingle();

        if (!createErr && created) {
          setBusiness(created);
        }
      }
    } catch (err) {
      console.warn('Unexpected error in fetchBusiness:', err);
    } finally {
      fetchingBusinessRef.current = false;
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    // Safety timeout to guarantee the app never gets stuck on an infinite loading spinner
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 2500);

    // Initial session retrieval
    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession }, error }) => {
        if (error) {
          console.error('Error fetching session:', error);
          setAuthError(error.message);
        }

        // If no active session exists, clear any stale recovery flag
        if (!initialSession) {
          setPasswordRecovery(false);
          if (initialAuthParams.hasRecoveryToken) {
            setAuthNotice({
              type: 'error',
              code: 'otp_expired',
              message:
                'This password reset link has expired or was already used. Please request a new reset email.'
            });
          }
        }

        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        setLoading(false);
        clearTimeout(safetyTimer);
        cleanAuthErrorFromUrl();

        if (initialSession?.user) {
          fetchBusiness(initialSession.user.id, initialSession.user.user_metadata);
        }
      })
      .catch((err) => {
        console.error('Session error:', err);
        setLoading(false);
        clearTimeout(safetyTimer);
      });

    // Listen for auth state changes (sign-in, token refresh, password recovery, sign-out)
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setPasswordRecovery(false);
      }

      setSession(newSession);
      setUser(newSession?.user ?? null);
      setLoading(false);
      clearTimeout(safetyTimer);

      if (newSession?.user) {
        fetchBusiness(newSession.user.id, newSession.user.user_metadata);
      } else {
        setBusiness(null);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      subscription?.unsubscribe();
    };
  }, []);

  const clearAuthNotice = () => setAuthNotice(null);

  const signUp = async ({
    email,
    password,
    businessName,
    businessType,
    defaultCountryCode = '+91'
  }) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('login'),
        data: {
          business_name: businessName.trim(),
          business_type: businessType || 'General',
          default_country_code: (defaultCountryCode || '+91').trim()
        }
      }
    });
    if (error) throw error;
    if (data?.session?.user) {
      setPasswordRecovery(false);
      setUser(data.session.user);
      setSession(data.session);
      fetchBusiness(data.session.user.id, data.session.user.user_metadata);
    }
    return data;
  };

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error) throw error;
    if (data?.session?.user) {
      setPasswordRecovery(false);
      setSession(data.session);
      setUser(data.session.user);
      fetchBusiness(data.session.user.id, data.session.user.user_metadata);
    }
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setPasswordRecovery(false);
    setSession(null);
    setUser(null);
    setBusiness(null);
  };

  const sendPasswordReset = async (email) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirectUrl('reset-password')
    });
    if (error) throw error;
    return data;
  };

  const resendConfirmation = async (email) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: getAuthRedirectUrl('login')
      }
    });
    if (error) throw error;
    return data;
  };

  const verifyOtpCode = async ({ email, token, type = 'recovery' }) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type
    });
    if (error) throw error;

    if (type === 'recovery') {
      setPasswordRecovery(true);
    }
    if (data?.session?.user) {
      setSession(data.session);
      setUser(data.session.user);
      fetchBusiness(data.session.user.id, data.session.user.user_metadata);
    }
    return data;
  };

  const applyRecoveryInput = async (rawInput, { email = '', expectedType = 'recovery' } = {}) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    const parsed = parseRecoveryInput(rawInput);

    if (parsed.kind === 'error') {
      throw new Error(parsed.message);
    }

    if (parsed.kind === 'otp') {
      if (!email.trim()) {
        throw new Error('Enter your email address above to verify with a 6-digit code.');
      }
      const data = await verifyOtpCode({
        email,
        token: parsed.token,
        type: expectedType
      });
      return { mode: expectedType === 'recovery' ? 'recovery' : 'verified', data };
    }

    if (parsed.kind === 'session') {
      const { data, error } = await supabase.auth.setSession({
        access_token: parsed.accessToken,
        refresh_token: parsed.refreshToken
      });
      if (error) throw error;

      const isRecovery = (parsed.type || expectedType) === 'recovery';
      setPasswordRecovery(isRecovery);
      if (data?.session?.user) {
        setSession(data.session);
        setUser(data.session.user);
        fetchBusiness(data.session.user.id, data.session.user.user_metadata);
      }
      return { mode: isRecovery ? 'recovery' : 'verified', data };
    }

    if (parsed.kind === 'token_hash') {
      const verifyType = parsed.type || expectedType;
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: parsed.tokenHash,
        type: verifyType
      });
      if (error) throw error;

      const isRecovery = verifyType === 'recovery';
      setPasswordRecovery(isRecovery);
      if (data?.session?.user) {
        setSession(data.session);
        setUser(data.session.user);
        fetchBusiness(data.session.user.id, data.session.user.user_metadata);
      }
      return { mode: isRecovery ? 'recovery' : 'verified', data };
    }

    if (parsed.kind === 'pkce_code') {
      const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
      if (error) throw error;

      const isRecovery = expectedType === 'recovery';
      setPasswordRecovery(isRecovery);
      if (data?.session?.user) {
        setSession(data.session);
        setUser(data.session.user);
        fetchBusiness(data.session.user.id, data.session.user.user_metadata);
      }
      return { mode: isRecovery ? 'recovery' : 'verified', data };
    }

    throw new Error('Unsupported recovery format.');
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setPasswordRecovery(false);
    setAuthNotice(null);
    if (data?.user) {
      setUser(data.user);
    }
    return data;
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    if (!supabase) throw new Error('Supabase client is not configured');
    if (!user?.email) throw new Error('No active user session found.');

    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword
    });
    if (verifyErr) {
      throw new Error('Current password is incorrect.');
    }

    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    if (data?.user) {
      setUser(data.user);
    }
    return data;
  };

  const refreshBusiness = async () => {
    if (user?.id) {
      await fetchBusiness(user.id, user.user_metadata);
    }
  };

  const value = {
    session,
    user,
    business,
    loading,
    authError,
    authNotice,
    clearAuthNotice,
    passwordRecovery,
    signUp,
    signIn,
    signOut,
    sendPasswordReset,
    resendConfirmation,
    verifyOtpCode,
    applyRecoveryInput,
    updatePassword,
    changePassword,
    refreshBusiness,
    isConfigured: isSupabaseConfigured
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
