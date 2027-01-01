import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut as fbSignOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import type { FirebaseWebConfig } from '../types';

const CONFIG_STORAGE_KEY = 'tpf_firebase_config_v1';
export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

export const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'AIzaSyAisBofmLraz4JYF-uA720j36WqZMfahgM',
  authDomain: 'tayyib-poultry-farms.firebaseapp.com',
  projectId: 'tayyib-poultry-farms',
  storageBucket: 'tayyib-poultry-farms.firebasestorage.app',
  messagingSenderId: '206727257913',
  appId: '1:206727257913:web:3b91e274b5cd35baeb52e8',
  measurementId: 'G-F4XR0TS2J1',
};

let cachedServices: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;

function readEnvFirebaseConfig(): FirebaseWebConfig | null {
  const env = import.meta.env;
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: String(env.VITE_FIREBASE_API_KEY),
      authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`),
      projectId: String(env.VITE_FIREBASE_PROJECT_ID),
      storageBucket: String(env.VITE_FIREBASE_STORAGE_BUCKET || `${env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`),
      messagingSenderId: String(env.VITE_FIREBASE_MESSAGING_SENDER_ID || ''),
      appId: String(env.VITE_FIREBASE_APP_ID || ''),
      measurementId: env.VITE_FIREBASE_MEASUREMENT_ID ? String(env.VITE_FIREBASE_MEASUREMENT_ID) : undefined,
    };
  }
  return null;
}

export function getStoredFirebaseConfig(): FirebaseWebConfig | null {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
        if (parsed.apiKey && parsed.projectId) {
          return {
            apiKey: parsed.apiKey,
            authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
            projectId: parsed.projectId,
            storageBucket: parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`,
            messagingSenderId: parsed.messagingSenderId || '',
            appId: parsed.appId || '',
            measurementId: parsed.measurementId,
          };
        }
      }
    } catch {
      // ignore malformed localStorage
    }
  }

  const envCfg = readEnvFirebaseConfig();
  if (envCfg) return envCfg;

  if (import.meta.env.MODE === 'test') return null;

  return DEFAULT_FIREBASE_CONFIG;
}

export function saveFirebaseConfig(config: FirebaseWebConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  cachedServices = null;
}

export function clearFirebaseConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(CONFIG_STORAGE_KEY);
  cachedServices = null;
}

export function isFirebaseConfigured(): boolean {
  return getStoredFirebaseConfig() !== null;
}

export function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (cachedServices) return cachedServices;
  const config = getStoredFirebaseConfig();
  if (!config) return null;

  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(config);
  const auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Best-effort local persistence (may be unsupported in restricted environments)
  });

  let db: Firestore;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  cachedServices = { app, auth, db };
  return cachedServices;
}

export function createGoogleProvider(includeSheetsScope = true): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('profile');
  provider.addScope('email');
  if (includeSheetsScope) {
    provider.addScope(SHEETS_SCOPE);
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export async function signInWithGooglePopup(): Promise<{
  user: FirebaseUser;
  accessToken: string | null;
}> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase is not configured. Configure Firebase Web App settings in Admin or use Demo Mode.');
  }
  const provider = createGoogleProvider(true);
  const result = await signInWithPopup(services.auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  return {
    user: result.user,
    accessToken: credential?.accessToken ?? null,
  };
}

export async function requestGoogleSheetsAccessToken(): Promise<string> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      'Direct Google Sheets export requires Firebase Google Sign-In with Google Sheets API enabled. Use Excel (.xlsx) or CSV export in local mode.'
    );
  }
  const provider = createGoogleProvider(true);
  const result = await signInWithPopup(services.auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google OAuth did not return a Sheets access token.');
  }
  return credential.accessToken;
}

export async function signOutFirebase(): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await fbSignOut(services.auth);
}
