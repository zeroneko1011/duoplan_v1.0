/* DuoPlan Web Push Service Worker Extension */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'DuoPlan',
    body: '新しい通知があります',
    url: '/',
    tag: 'duoplan-notification',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title
              : payload.title,
          body: typeof parsed.body === 'string' ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' && parsed.url ? parsed.url : '/',
          tag:
            typeof parsed.tag === 'string' && parsed.tag
              ? parsed.tag
              : payload.tag,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag,
      renotify: true,
      data: {
        url: payload.url,
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl =
    (event.notification.data && event.notification.data.url) || '/';
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin)) {
            if ('navigate' in client && client.url !== targetUrl) {
              return client
                .navigate(targetUrl)
                .then((navigated) =>
                  navigated && 'focus' in navigated ? navigated.focus() : undefined
                )
                .catch(() => ('focus' in client ? client.focus() : undefined));
            }
            if ('focus' in client) {
              return client.focus();
            }
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
