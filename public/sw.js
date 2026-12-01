/* MyDay PWA Service Worker — Offline shell + Background Push Reminders */
const CACHE_NAME = 'myday-pwa-v1';
const APP_SHELL = ['/', '/index.html', '/myday.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for navigation requests, cache-first fallback for offline PWA launch
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

/* Handle Web Push notifications even when the app is closed or backgrounded */
self.addEventListener('push', (event) => {
  let payload = {
    title: '⏰ MyDay Task Reminder',
    body: 'You have a scheduled task due now.',
    url: '/tasks?status=pending',
    taskId: '',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: '/myday.svg',
    badge: '/myday.svg',
    tag: payload.taskId ? `myday-task-${payload.taskId}` : 'myday-reminder',
    renotify: true,
    requireInteraction: true,
    vibrate: [250, 120, 250, 120, 300],
    data: {
      url: payload.url || '/tasks?status=pending',
      taskId: payload.taskId || '',
    },
    actions: [
      { action: 'open', title: 'Open Task' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  event.notification.close();

  if (event.action === 'dismiss') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
        for (const client of clientsList) {
          client.postMessage({ type: 'MYDAY_ALARM_DISMISS', taskId: data.taskId || '' });
        }
      })
    );
    return;
  }

  const targetUrl = data.url || '/tasks?status=pending';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'MYDAY_NOTIFICATION_CLICK',
            url: targetUrl,
            taskId: data.taskId || '',
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
