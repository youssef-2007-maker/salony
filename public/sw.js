// Salony service worker.
//
// What it caches: only the public app shell (HTML, the hashed JS/CSS/font
// bundles, icons and brand images). These are identical for every visitor.
// What it never caches: anything under /api (bookings, accounts, tokens) and
// the owner admin page. Those always come live from the network, so one
// person's data can never be shown to another, and nothing stale is shown as
// if it were current.
//
// Updates: a new version installs in the background and waits. The page asks
// it to take over only while the app is in the background, so nobody is
// reloaded in the middle of a booking.
const VERSION = 'salony-v6';
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const PRECACHE = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/brand/logo-mark-cream.png',
  '/brand/logo-tile.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => {
      // First install: take control straight away. Updates wait (see message).
      if (!self.registration.active) return self.skipWaiting();
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isPrivate(url) {
  return url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/') || url.pathname.startsWith('/admin');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || isPrivate(url)) return;

  // Pages: always try the network first so the newest app is used; offline,
  // fall back to the cached app shell (it shows its own offline notice), or to
  // the branded offline page if nothing is cached yet.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // App routes all serve the same shell; the install page is separate.
          if (res.ok && !url.pathname.startsWith('/install') && !url.pathname.includes('.')) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put('/', copy));
          }
          return res;
        })
        .catch(async () => {
          const shell = url.pathname.startsWith('/install') ? null : await caches.match('/');
          return shell || (await caches.match('/offline.html'));
        })
    );
    return;
  }

  // Content-hashed bundles and static images: cache first (the file name
  // changes whenever the content does, so these can never be stale).
  if (
    url.pathname.startsWith('/_expo/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/brand/') ||
    url.pathname.startsWith('/splash/') ||
    /\/icon-[\w-]+\.png$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
