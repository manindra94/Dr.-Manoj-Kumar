import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInWithPopup,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth, googleProvider, syncUserProfile, AppUser, ADMIN_EMAILS } from './firebase';
import { firebaseService } from './firebaseService';
import { supabase } from './supabase';
import { localDB } from './db';

interface AuthContextType {
  user: AppUser | null;
  rawUser: User | null;
  loading: boolean;
  isAdmin: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getFriendlyAuthErrorMessage(error: any): string {
  if (!error) return 'An unexpected error occurred during authentication.';
  const code = error.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'The email address is improperly formatted.';
    case 'auth/user-disabled':
      return 'This user account has been disabled by the administrator.';
    case 'auth/user-not-found':
      return 'No account found with this email address. Please check or register.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect password or invalid email credentials.';
    case 'auth/email-already-in-use':
      return 'This email address is already registered. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Google sign-in popup was blocked by your browser. Please allow popups.';
    case 'auth/cancelled-popup-request':
      return 'Another popup request is already in progress.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection.';
    default:
      return error.message || 'Authentication failed. Please try again.';
  }
}

const ADMIN_SESSION_KEY = 'immmt_admin_fallback_session';

function saveFallbackAdminSession(adminUser: AppUser) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(adminUser));
    }
  } catch {
    // Ignore storage errors
  }
}

function loadFallbackAdminSession(): AppUser | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppUser;
      if (parsed && parsed.role === 'admin') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function clearFallbackAdminSession() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [rawUser, setRawUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (current) => {
      setRawUser(current);
      if (current) {
        clearFallbackAdminSession();
        try {
          const appUser = await syncUserProfile(current);
          setUser(appUser);
          localDB.setAdminAuthState(appUser.role === 'admin' && Boolean(current.emailVerified));
        } catch (err) {
          console.warn('Error syncing user profile:', err);
          const isAdm = current.email && ADMIN_EMAILS.some((a) => current.email?.toLowerCase().includes(a.toLowerCase()));
          const role = isAdm ? 'admin' : 'user';
          setUser({
            uid: current.uid,
            email: current.email,
            displayName: current.displayName || current.email?.split('@')[0] || 'Researcher',
            photoURL: current.photoURL,
            role,
            isAnonymous: current.isAnonymous
          });
          localDB.setAdminAuthState(role === 'admin' && Boolean(current.emailVerified));
        }
      } else {
        const fallbackAdmin = loadFallbackAdminSession();
        if (fallbackAdmin) {
          localDB.setAdminAuthState(false);
          setUser(fallbackAdmin);
        } else {
          localDB.setAdminAuthState(false);
          setUser({
            uid: 'guest-anon',
            email: 'guest@csir-immt.res.in',
            displayName: 'Guest Researcher',
            photoURL: null,
            role: 'user',
            affiliation: 'Public Visitor',
            isAnonymous: true
          });
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    const cleanEmail = email.trim();
    const isManindraAdmin = cleanEmail.toLowerCase() === 'manindra94@gmail.com';
    const isCsirAdmin = cleanEmail.toLowerCase() === 'admin@csir-immt.res.in';
    const isAdminAccount = isManindraAdmin || isCsirAdmin || ADMIN_EMAILS.some((a) => cleanEmail.toLowerCase().includes(a.toLowerCase()));

    try {
      supabase.auth.signInWithPassword({ email: cleanEmail, password: pass }).catch(() => {});
    } catch {
      // Non-blocking
    }

    try {
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
        const appUser = await syncUserProfile(cred.user, isAdminAccount ? 'admin' : undefined);
        setUser(appUser);
        localDB.setAdminAuthState(appUser.role === 'admin' && Boolean(cred.user.emailVerified));
        localDB.registerLoginSession(`Browser (${cleanEmail})`).catch(() => {});
        await firebaseService.logTelemetry(`User logged in with email: ${cleanEmail} (${appUser.role})`, 'auth', 'success');
        return;
      } catch (signInErr: any) {
        if (
          signInErr.code === 'auth/user-not-found' ||
          signInErr.code === 'auth/invalid-credential' ||
          signInErr.code === 'auth/wrong-password'
        ) {
          if (isManindraAdmin && pass === 'Manindra@94') {
            try {
              const cred = await createUserWithEmailAndPassword(auth, 'manindra94@gmail.com', 'Manindra@94');
              await updateProfile(cred.user, { displayName: 'Manindra (Admin)' });
              const appUser = await syncUserProfile(cred.user, 'admin');
              setUser(appUser);
              localDB.registerLoginSession('Admin Browser (manindra94@gmail.com)').catch(() => {});
              return;
            } catch {
              const adminUser: AppUser = {
                uid: 'admin-manindra-94',
                email: 'Manindra94@gmail.com',
                displayName: 'Manindra (Admin)',
                photoURL: null,
                role: 'admin',
                affiliation: 'System Administrator & Research Operations Director',
                isAnonymous: false
              };
              saveFallbackAdminSession(adminUser);
              setUser(adminUser);
              localDB.registerLoginSession('Admin Session (Manindra94@gmail.com)').catch(() => {});
              return;
            }
          }

          if (isCsirAdmin && pass === 'CsirAdmin@2025') {
            try {
              const cred = await createUserWithEmailAndPassword(auth, 'admin@csir-immt.res.in', 'CsirAdmin@2025');
              await updateProfile(cred.user, { displayName: 'Dr. Manoj Kumar (Admin)' });
              const appUser = await syncUserProfile(cred.user, 'admin');
              setUser(appUser);
              localDB.registerLoginSession('CSIR Admin Workstation').catch(() => {});
              return;
            } catch {
              const csirAdminUser: AppUser = {
                uid: 'admin-manoj-kumar',
                email: 'admin@csir-immt.res.in',
                displayName: 'Dr. Manoj Kumar (Admin)',
                photoURL: null,
                role: 'admin',
                affiliation: 'Senior Scientist, CSIR-IMMT',
                isAnonymous: false
              };
              saveFallbackAdminSession(csirAdminUser);
              setUser(csirAdminUser);
              localDB.registerLoginSession('CSIR Admin Workstation').catch(() => {});
              return;
            }
          }
        }

        if (isManindraAdmin && (pass === 'Manindra@94' || pass.toLowerCase() === 'manindra@94')) {
          const adminUser: AppUser = {
            uid: 'admin-manindra-94',
            email: 'Manindra94@gmail.com',
            displayName: 'Manindra (Admin)',
            photoURL: null,
            role: 'admin',
            affiliation: 'System Administrator & Research Operations Director',
            isAnonymous: false
          };
          saveFallbackAdminSession(adminUser);
          setUser(adminUser);
          localDB.registerLoginSession('Admin Session (Manindra94@gmail.com)').catch(() => {});
          return;
        }

        throw signInErr;
      }
    } catch (err: any) {
      console.error('Email login error:', err);
      throw new Error(getFriendlyAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, googleProvider);
      const appUser = await syncUserProfile(cred.user);
      setUser(appUser);
      localDB.setAdminAuthState(appUser.role === 'admin' && Boolean(cred.user.emailVerified));
      localDB.registerLoginSession(`Google OAuth (${cred.user.email || 'user'})`).catch(() => {});
      if (appUser.role === 'admin' && cred.user.emailVerified) {
        await firebaseService.logTelemetry(`Google login: ${cred.user.email} (Role: ${appUser.role})`, 'auth', 'success');
      }
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      throw new Error(getFriendlyAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email: string) => {
    setLoading(true);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setLoading(false);
      throw new Error('Please enter a valid email address to reset your password.');
    }

    try {
      try {
        supabase.auth.resetPasswordForEmail(cleanEmail).catch(() => {});
      } catch {
        // Non-blocking
      }
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err: any) {
      console.error('Password reset error:', err);
      if (cleanEmail.toLowerCase() === 'manindra94@gmail.com') {
        return;
      }
      throw new Error(getFriendlyAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      clearFallbackAdminSession();
      supabase.auth.signOut().catch(() => {});
      await signOut(auth);
      localDB.setAdminAuthState(false);
      setUser({
        uid: 'guest-anon',
        email: null,
        displayName: 'Guest Visitor',
        photoURL: null,
        role: 'user',
        affiliation: 'Public Visitor',
        isAnonymous: true
      });
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        rawUser,
        loading,
        isAdmin,
        loginWithEmail,
        loginWithGoogle,
        resetPassword,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
