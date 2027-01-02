const CACHE_NAME = 'tpf-cache-v1.14.1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest?v=1.14.1',
  './icon.svg?v=1.14.1',
  './icon-192.png?v=1.14.1',
  './icon-512.png?v=1.14.1',
];

// Firebase Cloud Messaging background push support (v11 compat)
try {
  importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging-compat.js');

  if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length === 0) {
    firebase.initializeApp({
      apiKey: 'AIzaSyAisBofmLraz4JYF-uA720j36WqZMfahgM',
      authDomain: 'tayyib-poultry-farms.firebaseapp.com',
      projectId: 'tayyib-poultry-farms',
      storageBucket: 'tayyib-poultry-farms.firebasestorage.app',
      messagingSenderId: '206727257913',
      appId: '1:206727257913:web:3b91e274b5cd35baeb52e8',
    });

    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const title =
        (payload.notification && payload.notification.title) ||
        (payload.data && payload.data.senderName) ||
        'Tayyib Poultry Farms';
      const body =
        (payload.notification && payload.notification.body) ||
        (payload.data && payload.data.body) ||
        'New team message';
      const link =
        (payload.data && payload.data.link) ||
        new URL('#chat', self.registration.scope).href;

      return self.registration.showNotification(title, {
        body,
        icon: new URL('icon.svg', self.registration.scope).href,
        badge: new URL('icon.svg', self.registration.scope).href,
        tag: 'tpf-team-chat',
        data: { link },
      });
    });
  }
} catch {
  // Offline or blocked CDN: PWA caching continues to work normally.
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.link) ||
    new URL('#chat', self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
