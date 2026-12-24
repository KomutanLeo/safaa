// İnternetsiz çalışma + SharedArrayBuffer için gereken başlıklar (birçok barındırma yerinde başlık eklenemiyor).
const VERSION = '3206553546', FILES = ['./', 'app.js', 'dsp.js', 'guide.js', 'img/alexandria_bold.woff2', 'img/alexandria_medium.woff2', 'img/icon-180.png', 'img/icon-192.png', 'img/icon-512.png', 'img/reem_kufi_bold.woff2', 'img/robot_idle.webp', 'img/robot_working.webp', 'manifest.webmanifest', 'models.js', 'style.css', 'voice.js', 'worker.js'], REST = ['vendor/mediabunny-aac-encoder.min.mjs', 'vendor/mediabunny-aac-encoder.worker.js', 'vendor/mediabunny.min.mjs', 'vendor/ort-wasm-simd-threaded.mjs', 'vendor/ort-wasm-simd-threaded.wasm', 'vendor/ort.wasm.min.mjs'], MODELS = ['models/guide.onnx?h=5dadcf1d5b', 'models/light.onnx?h=6d5f7c51a2', 'models/voice0.onnx?h=773ff30252', 'models/voice1.onnx?h=afb940f7ca', 'models/voice2.onnx?h=d185c66d63', 'models/voice3.onnx?h=62a09b8a45', 'models/voice4.onnx?h=48b87b1e55', 'models/voice5.onnx?h=18ea965c9a', 'models/yamnet.onnx?h=cb9f5ee305'], SHELL = 'safaa-' + VERSION, KEEP = 'safaa-modeller';
const sealed = r => { if (!r || r.status === 0) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Büyük kütüphaneler kurulumu bekletmez: sayfa açıldıktan sonra arkadan iner (internetsiz çalışma için).
self.addEventListener('message', e => { if (e.data === 'rest') e.waitUntil((async () => { const c = await caches.open(SHELL); for (const u of REST) if (!await c.match(u)) await c.add(u).catch(() => {}); })()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('safaa-') && k !== SHELL && k !== KEEP) await caches.delete(k);
  const c = await caches.open(KEEP), want = new Set(MODELS.map(u => new URL(u, self.registration.scope).href)); for (const r of await c.keys()) if (!want.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (r.mode === 'navigate' && /\.html$/.test(u.pathname) && !u.pathname.endsWith('/index.html')) return; // gizlilik.html gibi ayrı sayfalar: uygulamanın yerine kendileri açılsın
  e.respondWith((async () => {
    const model = u.pathname.includes('/models/'), c = await caches.open(model ? KEEP : SHELL), hit = await c.match(r, { ignoreSearch: !model }) || (r.mode === 'navigate' && await c.match('./')); if (hit) return sealed(hit);
    const res = await fetch(r); if (res.status === 200) { const copy = res.clone(); e.waitUntil(c.put(r, copy).catch(() => {})); }
    return sealed(res);
  })());
});
