import { doc, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { getFirebaseServices } from './firebase';

export type PushPermissionResult = 'granted' | 'denied' | 'unsupported' | 'no-vapid';

export function getNotificationPermissionStatus(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for environments without crypto.subtle
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return `tok_${hash.toString(16)}_${input.length}`;
}

/**
 * Enable browser + Firebase Cloud Messaging push notifications.
 * Saves the FCM registration token to `fcmTokens/{tokenHash}` when Firebase is live.
 */
export async function enablePushNotifications(params: {
  uid: string;
  vapidKey?: string;
}): Promise<PushPermissionResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return 'denied';
  }

  const supported = await isSupported().catch(() => false);
  if (!supported || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }

  const vapidKey =
    params.vapidKey?.trim() ||
    (import.meta.env.VITE_FIREBASE_VAPID_KEY ? String(import.meta.env.VITE_FIREBASE_VAPID_KEY).trim() : '');

  if (!vapidKey) {
    return 'no-vapid';
  }

  const services = getFirebaseServices();
  if (!services) {
    return 'granted';
  }

  try {
    const baseUrl = import.meta.env.BASE_URL || '/';
    const swUrl = `${baseUrl}sw.js`;
    const registration =
      (await navigator.serviceWorker.getRegistration(baseUrl)) ??
      (await navigator.serviceWorker.register(swUrl, { scope: baseUrl }));

    const messaging = getMessaging(services.app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (token && services.auth.currentUser) {
      const tokenHash = await sha256Hex(token);
      const now = new Date().toISOString();
      const tokenDoc = {
        uid: params.uid,
        token,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(services.db, 'fcmTokens', tokenHash), tokenDoc, { merge: true });
    }
    return 'granted';
  } catch (err) {
    console.error('[FCM Push Error] enablePushNotifications:', err);
    return 'granted';
  }
}

/**
 * Subscribe to foreground FCM push messages and surface them to the in-app toast.
 */
export async function subscribeForegroundMessages(
  onPayload: (payload: {
    title?: string;
    body?: string;
    data?: Record<string, string>;
  }) => void
): Promise<() => void> {
  const services = getFirebaseServices();
  if (!services) return () => {};
  const supported = await isSupported().catch(() => false);
  if (!supported) return () => {};

  try {
    const messaging = getMessaging(services.app);
    return onMessage(messaging, (payload) => {
      onPayload({
        title: payload.notification?.title,
        body: payload.notification?.body,
        data: payload.data,
      });
    });
  } catch {
    return () => {};
  }
}

/**
 * Local browser Notification fallback when the app is open in a background tab.
 */
export function showLocalBrowserNotification(
  title: string,
  body: string,
  onClick?: () => void
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const notif = new Notification(title, {
      body,
      icon: `${import.meta.env.BASE_URL || './'}icon.svg`,
      tag: 'tpf-team-chat',
    });
    if (onClick) {
      notif.onclick = () => {
        window.focus();
        onClick();
        notif.close();
      };
    }
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
  }
}
