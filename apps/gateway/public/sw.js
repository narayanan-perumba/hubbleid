// hubbleID Service Worker v1.2
const CACHE_NAME = 'hubbleid-pwa-v2';
const STATIC_ASSETS = [
  '/manifest.json',
  '/logo.png',
  '/favicon.ico'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // If activated on localhost or 127.0.0.1, immediately unregister
  if (
    self.location.hostname === 'localhost' ||
    self.location.hostname === '127.0.0.1'
  ) {
    event.waitUntil(
      self.registration.unregister().then(() => {
        return caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))));
      })
    );
    return;
  }

  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;

  // NEVER intercept localhost, 127.0.0.1, Next.js dev chunks, HMR, APIs, or non-GET requests
  if (
    self.location.hostname === 'localhost' ||
    self.location.hostname === '127.0.0.1' ||
    url.includes('localhost') ||
    url.includes('127.0.0.1') ||
    url.includes('/_next/') ||
    url.includes('__next') ||
    url.includes('webpack') ||
    url.includes('turbopack') ||
    url.includes('/api/') ||
    event.request.method !== 'GET'
  ) {
    return;
  }

  // In production, only serve pre-cached static assets; do not clone or buffer dynamic streaming responses
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request);
    })
  );
});

// W3C Web Push Notification Handling
self.addEventListener('push', (event) => {
  let data = {
    title: 'hubbleID Verification Request',
    body: 'A B2B portal is requesting your identity verification.',
    txId: '',
    tenantName: 'B2B Client'
  };

  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch (err) {
    if (event.data) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/logo.png',
    badge: '/logo.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.txId ? `/auth/qr?txId=${data.txId}` : '/auth/pwa'
    },
    actions: [
      { action: 'approve', title: 'Approve' },
      { action: 'deny', title: 'Deny' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/auth/pwa';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('/auth/') && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
