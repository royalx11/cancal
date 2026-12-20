import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported, Analytics } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyC_P6DoShrs0ln8GuUTnXw5fGad-XI4Pns',
  authDomain: 'royalx11-ff.firebaseapp.com',
  databaseURL: 'https://royalx11-ff-default-rtdb.firebaseio.com',
  projectId: 'royalx11-ff',
  storageBucket: 'royalx11-ff.firebasestorage.app',
  messagingSenderId: '201470922222',
  appId: '1:201470922222:web:3386df43259a9e3cc7d2ff',
  measurementId: 'G-Q0350XMXKP',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics is optional and may be blocked in restricted contexts
    });
}

export const IMGBB_API_KEY = '5b85c151693d335b3c27d8155fffcf69';

export async function uploadImageToImgBB(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(`Upload failed (${response.status})`);
  }

  const json = await response.json();
  if (!json?.success || !json?.data?.url) {
    throw new Error(json?.error?.message || 'Image upload failed');
  }

  return String(json.data.url);
}

export function formatFirebaseError(err: unknown, fallback = 'Action failed'): string {
  if (!err || typeof err !== 'object') {
    return fallback;
  }

  const record = err as { code?: string; message?: string };
  const code = String(record.code || '').toLowerCase();
  const message = String(record.message || '');

  if (code.includes('permission-denied') || code.includes('permission_denied') || message.toLowerCase().includes('permission_denied')) {
    return 'Permission denied — you do not have access to perform this action.';
  }
  if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password') || code.includes('auth/user-not-found')) {
    return 'Invalid email or password.';
  }
  if (code.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code.includes('auth/too-many-requests')) {
    return 'Too many login attempts. Please wait a moment and try again.';
  }
  if (code.includes('network')) {
    return 'Network error — check your connection and try again.';
  }

  return message || code || fallback;
}

export function isPermissionDenied(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: string; message?: string };
  const combined = `${record.code || ''} ${record.message || ''}`.toLowerCase();
  return combined.includes('permission-denied') || combined.includes('permission_denied');
}
