// fio: abre na hora, com ou sem internet. O app sai sempre da cópia guardada no celular, inteira de uma versão só.
// Versão nova: baixa tudo por trás (ou tudo, ou nada) e troca de uma vez; a página avisa, e ela vale na próxima abertura.
const VERSAO = 'fio-20261226-1549';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './app/abre.js',
  './app/avisos.js',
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
  './marca/simbolo-claro.svg',
  './marca/simbolo.svg',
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
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  const pagina = e.request.mode === 'navigate';
  e.respondWith(caches.open(VERSAO).then((c) => c.match(pagina ? './index.html' : e.request, { ignoreSearch: true })).then((g) => g || fetch(e.request)).catch(() => (pagina ? caches.match('./index.html') : Response.error())));
});
