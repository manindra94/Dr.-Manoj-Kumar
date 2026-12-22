import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  signInWithPopup,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth, googleProvider, syncUserProfile, AppUser, isVerifiedBootstrappedAdminEmail } from './firebase';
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
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    default:
      return error.message || 'Authentication failed. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [rawUser, setRawUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Clean up any legacy fallback session key left from older builds
    try {
      window.sessionStorage?.removeItem('immmt_admin_fallback_session');
    } catch {
      // ignore storage access issues
    }

    const unsubscribe = onAuthStateChanged(auth, async (current) => {
      setRawUser(current);
      if (current) {
        try {
          const appUser = await syncUserProfile(current);
          setUser(appUser);
          localDB.setAdminAuthState(appUser.role === 'admin' && Boolean(current.emailVerified));
        } catch (err) {
          console.warn('Error syncing user profile:', err);
          const role = isVerifiedBootstrappedAdminEmail(current.email) && current.emailVerified ? 'admin' : 'user';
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
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    const cleanEmail = email.trim();
    if (!cleanEmail || !pass) {
      setLoading(false);
      throw new Error('Please enter both your email address and password.');
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
      const appUser = await syncUserProfile(cred.user);
      setUser(appUser);
      const isVerifiedAdmin = appUser.role === 'admin' && Boolean(cred.user.emailVerified);
      localDB.setAdminAuthState(isVerifiedAdmin);
      localDB.registerLoginSession(`Browser (${cleanEmail})`).catch(() => {});
      if (isVerifiedAdmin) {
        await firebaseService
          .logTelemetry(`User logged in with email: ${cleanEmail} (${appUser.role})`, 'auth', 'success')
          .catch(() => {});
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
      const isVerifiedAdmin = appUser.role === 'admin' && Boolean(cred.user.emailVerified);
      localDB.setAdminAuthState(isVerifiedAdmin);
      localDB.registerLoginSession(`Google OAuth (${cred.user.email || 'user'})`).catch(() => {});
      if (isVerifiedAdmin) {
        await firebaseService
          .logTelemetry(`Google login: ${cred.user.email} (Role: ${appUser.role})`, 'auth', 'success')
          .catch(() => {});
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
      supabase.auth.resetPasswordForEmail(cleanEmail).catch(() => {});
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err: any) {
      console.error('Password reset error:', err);
      throw new Error(getFriendlyAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      supabase.auth.signOut().catch(() => {});
      try {
        await signOut(auth);
      } catch (err) {
        console.warn('Firebase sign-out warning:', err);
      }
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
