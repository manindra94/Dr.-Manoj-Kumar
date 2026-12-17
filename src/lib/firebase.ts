import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  updateProfile,
  User
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  Firestore
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: firebaseConfigJson.apiKey,
  authDomain: firebaseConfigJson.authDomain,
  projectId: firebaseConfigJson.projectId,
  storageBucket: firebaseConfigJson.storageBucket,
  messagingSenderId: firebaseConfigJson.messagingSenderId,
  appId: firebaseConfigJson.appId
};

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const databaseId = (firebaseConfigJson as { firestoreDatabaseId?: string }).firestoreDatabaseId;
const resolvedDatabaseId = databaseId && databaseId !== '(default)' ? databaseId : undefined;

function createFirestoreInstance(): Firestore {
  const settings =
    typeof window !== 'undefined'
      ? { experimentalForceLongPolling: true, ignoreUndefinedProperties: true }
      : { ignoreUndefinedProperties: true };
  try {
    return initializeFirestore(app, settings, resolvedDatabaseId);
  } catch {
    return resolvedDatabaseId ? getFirestore(app, resolvedDatabaseId) : getFirestore(app);
  }
}

export const firestore: Firestore = createFirestoreInstance();

export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export let isFirestoreOnline = true;

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    isFirestoreOnline = false;
    return;
  }
  try {
    await getDocFromServer(doc(firestore, 'test', 'connection'));
    isFirestoreOnline = true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      msg.includes('the client is offline') ||
      msg.includes('Could not reach Cloud Firestore backend')
    ) {
      isFirestoreOnline = false;
      console.warn('Firestore operating in local/SQLite fallback mode (cloud offline or unreachable).');
    } else {
      console.warn('Firestore connectivity check notice:', error);
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role: 'admin' | 'user' | 'guest';
  affiliation?: string;
  isAnonymous?: boolean;
}

export const ADMIN_EMAILS = [
  'admin@csir-immt.res.in',
  'manoj.kumar@csir-immt.res.in',
  'manindra94@gmail.com'
];

export function isVerifiedBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return (
    ADMIN_EMAILS.some((adm) => lower === adm.toLowerCase()) ||
    lower.endsWith('@csir-immt.res.in')
  );
}

/**
 * Determine user role from user object and Firestore document
 */
export async function fetchUserRole(user: User): Promise<'admin' | 'user'> {
  if (!user.email) return 'user';
  if (isVerifiedBootstrappedAdminEmail(user.email)) {
    return 'admin';
  }
  if (user.emailVerified) {
    try {
      const adminDoc = await getDoc(doc(firestore, 'admins', user.uid));
      if (adminDoc.exists()) {
        return 'admin';
      }
      const userDoc = await getDoc(doc(firestore, 'users', user.uid));
      if (userDoc.exists() && userDoc.data().role === 'admin') {
        return 'admin';
      }
    } catch (e) {
      console.warn('Could not fetch user/admin document for role:', e);
    }
  }
  return 'user';
}

/**
 * Sync user profile to Firestore (respects verified user & privilege-escalation rules)
 */
export async function syncUserProfile(user: User, roleOverride?: 'admin' | 'user'): Promise<AppUser> {
  const role = roleOverride || (await fetchUserRole(user));
  const appUser: AppUser = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || user.email?.split('@')[0] || 'Researcher',
    photoURL: user.photoURL,
    role,
    isAnonymous: user.isAnonymous,
    affiliation: role === 'admin' ? 'CSIR-IMMT Senior Scientist' : 'Research Scholar / Visitor'
  };

  if (user.emailVerified) {
    const userRef = doc(firestore, 'users', user.uid);
    const firestoreRole: 'admin' | 'user' = isVerifiedBootstrappedAdminEmail(user.email) ? 'admin' : 'user';
    try {
      await setDoc(
        userRef,
        {
          uid: appUser.uid,
          email: appUser.email,
          displayName: appUser.displayName,
          photoURL: appUser.photoURL,
          role: firestoreRole,
          affiliation: appUser.affiliation,
          isAnonymous: Boolean(appUser.isAnonymous),
          lastLoginAt: new Date().toISOString()
        },
        { merge: true }
      );
      if (firestoreRole === 'admin' && appUser.email) {
        await setDoc(
          doc(firestore, 'admins', user.uid),
          {
            uid: appUser.uid,
            email: appUser.email.toLowerCase(),
            grantedAt: new Date().toISOString()
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('User profile sync notice:', err);
    }
  }

  return appUser;
}
