// fio: abre sem internet. Guarda o app na primeira visita; quando tem versão nova, troca na próxima abertura.
const VERSAO = 'fio-20261223-1123';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './app/emojis.js',
  './app/inteligencia.js',
  './app/motor.js',
  './app/telas.css',
  './app/web.css',
  './app/telas.js',
  './icones/fio-180.png',
  './icones/fio-192.png',
  './icones/fio-512.png',
  './icones/fio-mascara-512.png',
  './marca/fio-curta-claro.svg',
  './marca/fio-curta.svg',
  './marca/fio-da-meada-claro.svg',
  './marca/fio-da-meada.svg',
  './marca/icone.svg',
  './marca/silhueta.svg',
  './novelo/base.css',
  './novelo/catalogo.js',
  './novelo/componentes.css',
  './novelo/fio.css',
  './novelo/fontes/nunito-latin-ext-wght-normal.woff2',
  './novelo/fontes/nunito-latin-wght-normal.woff2',
  './novelo/novelo.js',
  './novelo/primitivas.css',
  './novelo/tokens.css',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) { e.respondWith(fetch(e.request).catch(() => new Response('', { status: 504 }))); return; } // fonte do Google: se não tiver internet, usa a do sistema
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { // página de erro (site fora do ar) nunca entra no lugar da cópia boa
    if (!r.ok) return caches.match(e.request).then((g) => g || r);
    const c = r.clone(); caches.open(VERSAO).then((cc) => cc.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
