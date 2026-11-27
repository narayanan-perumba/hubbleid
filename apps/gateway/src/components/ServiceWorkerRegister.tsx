'use client';

import { useEffect } from 'react';

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    // In local development, ensure any previously registered service worker is unregistered
    // to prevent it from intercepting and stalling Next.js / Turbopack development chunks.
    if (isLocalhost) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then(() => {
            console.log('[hubbleID Dev] Unregistered service worker on localhost');
          });
        }
      });
      if ('caches' in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            caches.delete(key);
          }
        });
      }
      return;
    }

    // In production HTTPS, register the PWA service worker after load
    if (window.location.protocol === 'https:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            console.log('[hubbleID PWA] Service Worker registered with scope:', reg.scope);
          })
          .catch((err) => {
            console.warn('[hubbleID PWA] Service Worker registration failed:', err);
          });
      });
    }
  }, []);

  return null;
}
