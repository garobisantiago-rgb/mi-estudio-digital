const CACHE_NAME = 'mi-estudio-digital-demo-v31';
const FILES = ['./','./index.html','./style.css','./client-access.css','./marketing-extras.css','./mev-view.css','./experience-switcher.css','./compact-layout.css','./upload-demo.css','./gsp-brand.css','./app.js','./assistant.js','./connected-demo.css','./motion.css','./motion.js','./polish.css','./icons.js','./data.js','./portal-conectado.js','./gsp-logo.png','./sample-office.webp','./manifest.webmanifest'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('mi-estudio-digital-demo-') && key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if(event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const network=fetch(event.request);
  event.waitUntil(network.then(response => {
    if(!response.ok)return;
    const copy=response.clone();
    return caches.open(CACHE_NAME).then(cache => cache.put(event.request,copy));
  }).catch(() => {}));
  event.respondWith(network.catch(async () => (await caches.match(event.request)) || Response.error()));
});
