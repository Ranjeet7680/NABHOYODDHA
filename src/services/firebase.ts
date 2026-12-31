import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';
import { getAnalytics, isSupported, setAnalyticsCollectionEnabled, type Analytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let analyticsInstance: Analytics | null = null;
let emulatorsConnected = false;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);

  // Enable offline IndexedDB persistence for seamless APK & flaky-network play
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  // Connect to local Firebase Emulators only when explicitly enabled via env flag
  if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' && !emulatorsConnected) {
    emulatorsConnected = true;
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}

export function getFirebaseStatus(): {
  configured: boolean;
  projectId: string | null;
  authDomain: string | null;
  emulators: boolean;
} {
  return {
    configured: isFirebaseConfigured,
    projectId: isFirebaseConfigured ? (firebaseConfig.projectId ?? null) : null,
    authDomain: isFirebaseConfigured ? (firebaseConfig.authDomain ?? null) : null,
    emulators: emulatorsConnected,
  };
}

export async function initAnalyticsIfConsented(consented: boolean): Promise<Analytics | null> {
  if (!app || !firebaseConfig.measurementId) return null;
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (typeof navigator !== 'undefined' && navigator.webdriver) return null;
  if (isLocalHost && import.meta.env.DEV) return null;

  try {
    const supported = await isSupported();
    if (!supported) return null;
    if (!analyticsInstance) {
      analyticsInstance = getAnalytics(app);
    }
    setAnalyticsCollectionEnabled(analyticsInstance, consented);
    return consented ? analyticsInstance : null;
  } catch {
    return null;
  }
}

export { app, auth, db, analyticsInstance as analytics };
