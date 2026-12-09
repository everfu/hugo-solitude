// Keep independent installations on the same origin in separate caches.
const scope = self.registration.scope;
const prefix = 'solitude-pwa:' + scope + ':';
const cacheName = prefix + 'v1';
const fingerprint = /\.[a-f0-9]{64}\.(css|js)$/;

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function immutableAsset(request) {
  let cache;
  try {
    cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch (_) {
    return fetch(request);
  }
  const response = await fetch(request);
  if (response.ok && !response.redirected && !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) {
    try {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - 32)).map(key => cache.delete(key)));
    } catch (_) { /* The network response still works when storage is full. */ }
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => {
      const chinese = /^zh/i.test(self.navigator.language);
      const message = chinese ? '当前处于离线状态' : 'You are offline';
      const retry = chinese ? '重新加载' : 'Try again';
      const html = `<!doctype html>
        <html lang="${chinese ? 'zh' : 'en'}">
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>${message}</title>
        <style>
          :root { color-scheme: light dark }
          body { margin: 0; min-height: 100vh; display: grid; place-items: center;
                 background: #f6f2e8; color: #333653; font: 1rem system-ui, sans-serif }
          main { padding: 1.5rem; text-align: center }
          h1 { margin: 0 0 1.5rem; font-size: clamp(1.5rem, 5vw, 2rem) }
          a { display: inline-block; padding: .7rem 1.5rem; border-radius: .75rem;
              background: #333653; color: #fff; text-decoration: none }
          @media (prefers-color-scheme: dark) {
            body { background: #242638; color: #f6f2e8 }
            a { background: #9bd4c7; color: #242638 }
          }
        </style>
        <main><h1>${message}</h1><a href="">${retry}</a></main>
        </html>`;
      return new Response(html, {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}});
    }));
  } else if (!new URL(request.url).search && fingerprint.test(request.url)) {
    event.respondWith(immutableAsset(request));
  }
});
