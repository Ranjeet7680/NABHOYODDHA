import {
  applyActionCode,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  verifyPasswordResetCode,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from './firebase';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function mapAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/account-exists-with-different-credential':
    case 'auth/credential-already-in-use':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/user-disabled':
      return 'This pilot account has been disabled. Contact support for assistance.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network connection error. Check your internet connection or fly in Guest Mode.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked. Please allow popups or use email & password.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled before completion.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Auth settings.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled in Firebase Authentication yet.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Google popup sign-in is unsupported in this embedded view. Please sign in with Email & Password or Guest Mode.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before changing your password.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This verification or reset link has expired or was already used.';
    case 'permission-denied':
      return 'Cloud profile access was denied by Firestore security rules. Continuing with local cache.';
    case 'unavailable':
    case 'deadline-exceeded':
      return 'Firebase Cloud is temporarily unreachable. Your local cached hangar data remains available.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function resolveRedirectSignIn(onError?: (message: string) => void): Promise<User | null> {
  if (!auth) return null;
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch (err) {
    onError?.(mapAuthError(err));
    return null;
  }
}

export async function loginWithEmail(email: string, password: string, rememberMe: boolean): Promise<User> {
  if (!auth || !isFirebaseConfigured) {
    throw new Error('Firebase is not configured. Continue as Guest or configure .env.local.');
  }
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(email: string, password: string): Promise<User> {
  if (!auth || !isFirebaseConfigured) {
    throw new Error('Firebase is not configured.');
  }
  await setPersistence(auth, browserLocalPersistence);
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Allow flow to continue to VerifyEmail page where user can resend
  }
  return cred.user;
}

export async function loginWithGoogle(rememberMe = true): Promise<User | null> {
  if (!auth || !isFirebaseConfigured) {
    throw new Error('Firebase is not configured.');
  }
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const native = isNativeCapacitor();
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      (isMobile || native) &&
      (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth?.currentUser) throw new Error('No signed-in user.');
  await sendEmailVerification(auth.currentUser);
}

export async function refreshEmailVerified(): Promise<boolean> {
  if (!auth?.currentUser) return false;
  await reload(auth.currentUser);
  return auth.currentUser.emailVerified;
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!auth) throw new Error('Firebase is not configured.');
  await sendPasswordResetEmail(auth, email.trim());
}

export async function checkResetCode(oobCode: string): Promise<string> {
  if (!auth) throw new Error('Firebase is not configured.');
  return verifyPasswordResetCode(auth, oobCode);
}

export async function completePasswordReset(oobCode: string, newPassword: string): Promise<void> {
  if (!auth) throw new Error('Firebase is not configured.');
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function completeEmailVerificationCode(oobCode: string): Promise<void> {
  if (!auth) throw new Error('Firebase is not configured.');
  await applyActionCode(auth, oobCode);
  if (auth.currentUser) await reload(auth.currentUser);
}

export async function changeUserPassword(newPassword: string): Promise<void> {
  if (!auth?.currentUser) throw new Error('No signed-in user.');
  await updatePassword(auth.currentUser, newPassword);
}

export async function logoutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}
