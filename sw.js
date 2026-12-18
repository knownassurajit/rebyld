/* rebyld. — offline-first service worker */
'use strict';

const CACHE_NAME = 'rebyld-shell-v7';
const SHELL_PATHS = new Set([
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.webmanifest'
]);
const PRECACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

function isCoreShellRequest(req, url) {
  if (req.mode === 'navigate') return true;
  const scopePath = new URL(self.registration.scope).pathname.replace(/\/$/, '');
  const relPath = url.pathname.startsWith(scopePath)
    ? (url.pathname.slice(scopePath.length) || '/')
    : url.pathname;
  return SHELL_PATHS.has(relPath);
}

function isPrivacyPolicyRequest(url) {
  const scopePath = new URL(self.registration.scope).pathname.replace(/\/$/, '');
  const relPath = url.pathname.startsWith(scopePath)
    ? (url.pathname.slice(scopePath.length) || '/')
    : url.pathname;
  return relPath === '/legal/privacy' || relPath.startsWith('/legal/privacy/');
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (isPrivacyPolicyRequest(url)) return;

  // Core shell documents & navigation: network-first with cache fallback
  if (isCoreShellRequest(req, url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type !== 'opaque') {
            const copy = res.clone();
            const cacheKey = req.mode === 'navigate' ? './index.html' : req;
            caches.open(CACHE_NAME).then((c) => c.put(cacheKey, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
    return;
  }

  // Other static assets (icons, media): cache-first
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (!res || res.status !== 200 || res.type === 'opaque') return res;
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        return res;
      }).catch(() => cached);
    })
  );
});
