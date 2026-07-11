const CACHE_NAME = 'tfpro-v1';
const ASSETS_TO_CACHE = [
  './Task.html',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Stale-while-revalidate strategy for the HTML and manifest
  if (event.request.mode === 'navigate' || event.request.url.includes('manifest.json')) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, networkResponse.clone());
          });
          return networkResponse;
        }).catch(() => {
          // If network fails, return cached response if available
        });
        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // Network-first for everything else (Firebase API calls, etc.)
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

// Background Sync (placeholder for offline sync)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-tfpro-data') {
    event.waitUntil(syncData());
  }
});

async function syncData() {
  console.log('[SW] Background sync triggered');
  // Logic to read from IndexedDB sync queue and push to Firebase
  // This is handled by Firebase SDK directly in the client, but keeping SW sync tag as requested.
}

// Push Notifications
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 192 192\'%3E%3Crect width=\'192\' height=\'192\' rx=\'42\' fill=\'%236366f1\'/%3E%3Ctext x=\'96\' y=\'132\' text-anchor=\'middle\' fill=\'white\' font-family=\'sans-serif\' font-weight=\'800\' font-size=\'84\'%3ETF%3C/text%3E%3C/svg%3E',
      badge: 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 192 192\'%3E%3Crect width=\'192\' height=\'192\' rx=\'42\' fill=\'%236366f1\'/%3E%3Ctext x=\'96\' y=\'132\' text-anchor=\'middle\' fill=\'white\' font-family=\'sans-serif\' font-weight=\'800\' font-size=\'84\'%3ETF%3C/text%3E%3C/svg%3E',
      data: {
        url: data.url || './Task.html'
      }
    };
    event.waitUntil(
      self.registration.showNotification(data.title || 'TaskFlow Pro', options)
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then(windowClients => {
      for (var i = 0; i < windowClients.length; i++) {
        var client = windowClients[i];
        if (client.url === event.notification.data.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(event.notification.data.url);
      }
    })
  );
});
