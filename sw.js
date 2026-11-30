// Service worker: laat de app installeren en offline werken.
// Verhoog VERSIE bij elke nieuwe uitgave, zodat toestellen de nieuwe bestanden ophalen.
// Verhoog ook APP_VERSIE in index.html naar hetzelfde nummer (test/versie.test.cjs controleert dat).
const VERSIE = 'voorraad-v100';
const BESTANDEN = [
  './', 'index.html', 'manifest.webmanifest', 'sync-adres.js',
  'icoon.svg', 'icoon.png', 'icoon-192.png', 'icoon-512.png', 'icoon-maskable-512.png',
];
// los bewaard, zodat één ontbrekend bestand de installatie niet tegenhoudt
const LOS = [
  'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'vendor/qrcode.js', 'vendor/jsQR.js',
  'vendor/standard_fonts/LiberationSans-Regular.ttf', 'vendor/standard_fonts/LiberationSans-Bold.ttf',
  'vendor/wasm/jbig2.wasm', 'vendor/wasm/openjpeg.wasm', 'vendor/wasm/qcms_bg.wasm',
  'vendor/wasm/jbig2_nowasm_fallback.js', 'vendor/wasm/openjpeg_nowasm_fallback.js',
  // de vorige versie (oud.html) blijft ook offline bereikbaar
  'oud.html', 'style.css', 'app.js', 'lokaal.js', 'samenvoegen.js', 'parser.js', 'layout.js', 'handleiding.js', 'handleiding-pdf.js',
];

self.addEventListener('install', (e) => {
  self.skipWaiting(); // nieuwe versie meteen in gebruik nemen
  e.waitUntil(caches.open(VERSIE).then(async (c) => {
    await c.addAll(BESTANDEN);
    await Promise.all(LOS.map((b) => c.add(b).catch(() => console.warn('Niet gevonden:', b))));
  }));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const naam of await caches.keys()) if (naam !== VERSIE) await caches.delete(naam);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // bv. de synchronisatieserver: gewoon online

  // Eigen bestanden: eerst de nieuwste versie van internet (zodat een toestel nooit een oude app toont),
  // zonder internet of als het te lang duurt: de bewaarde versie.
  e.respondWith((async () => {
    const c = await caches.open(VERSIE);
    // een pagina (index.html of oud.html) bewaren onder haar eigen naam, zonder #… of ?…
    const pad = url.pathname.endsWith('/') ? 'index.html' : url.pathname.split('/').pop();
    const sleutel = req.mode === 'navigate' ? pad : req;
    const vers = fetch(req, { cache: 'no-cache' }).then((a) => {
      if (a.ok) c.put(sleutel, a.clone());
      return a.ok ? a : null;
    }).catch(() => null);
    const traag = new Promise((ok) => setTimeout(() => ok(null), 4000));
    const antwoord = await Promise.race([vers, traag]);
    if (antwoord) return antwoord;
    e.waitUntil(vers);
    return (await c.match(sleutel, { ignoreSearch: true })) || (await vers)
      || (req.mode === 'navigate' ? await c.match('index.html') : null) || Response.error();
  })());
});

// ---------------------------------------------------------------------------
// Melding als een product op moet, ook als de app dicht is (Instellingen → Meldingen → Melding op dit toestel).
// De browser roept 'periodicsync' af en toe op (Chrome en Edge, als de app geïnstalleerd is).
// Hoogstens één melding per dag. Leest de gegevens van deze versie ('gegevens2'); zijn die er nog niet,
// dan die van de vorige versie ('gegevens').
// ---------------------------------------------------------------------------
const MELDING_TAG = 'op-te-gebruiken';
const isoVandaag = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function dagenTot(datum) {
  const [j, m, d] = datum.split('-').map(Number);
  const nu = new Date();
  return Math.round((Date.UTC(j, m - 1, d) - Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate())) / 86400000);
}
const wanneer = (d) => (d === 0 ? 'vandaag' : d === 1 ? 'morgen' : d === -1 ? 'gisteren' : d < 0 ? `${-d} dagen geleden` : `over ${d} dagen`);
/** Deze versie ('gegevens2'): wat binnen 3 dagen op moet, zoals het venster "Op te gebruiken" in de app. */
function lijstNieuw(g) {
  const uit = [];
  for (const p of g.producten || []) for (const v of (p && p.verpakkingen) || []) {
    if (!v || !/^\d{4}-\d{2}-\d{2}/.test(v.datum || '') || !(v.geopend || +v.aantal > 0)) continue;
    const d = dagenTot(v.datum.slice(0, 10));
    if (d <= 3) uit.push({ naam: p.naam, d, kort: d < 0 ? 'verlopen' : wanneer(d) });
  }
  return uit.sort((a, b) => a.d - b.d);
}
/** Vorige versie ('gegevens'): dezelfde regels als houdbaarheid() in app.js van die versie. */
function houdbaarheid(p, inst) {
  if (!p || !p.vervaldatum || !(p.hoeveelheid > 0)) return null;
  const d = dagenTot(p.vervaldatum);
  if (p.datumtype === 'TGT') {
    if (d < 0) return { niveau: 4, kort: 'verlopen' };
    return d <= (inst.tgt_dagen ?? 2) ? { niveau: 3, kort: wanneer(d) } : null;
  }
  if (d < 0) return { niveau: 2, kort: 'datum voorbij' };
  return d <= (inst.tht_dagen ?? 3) ? { niveau: 1, kort: wanneer(d) } : null;
}
function lijstOud(g) {
  const inst = g.instellingen || {};
  return (g.producten || []).map((p) => ({ p, h: houdbaarheid(p, inst) })).filter((x) => x.h)
    .sort((a, b) => (b.h.niveau >= 3) - (a.h.niveau >= 3) || a.p.vervaldatum.localeCompare(b.p.vervaldatum))
    .map(({ p, h }) => ({ naam: p.naam, kort: h.kort }));
}
function dbOpenen() {
  return new Promise((ok, nee) => {
    const r = indexedDB.open('voorraadbeheer', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('staat');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nee(r.error);
  });
}
const dbLezen = (db, sleutel) => new Promise((ok, nee) => {
  const r = db.transaction('staat').objectStore('staat').get(sleutel);
  r.onsuccess = () => ok(r.result); r.onerror = () => nee(r.error);
});
const dbZetten = (db, sleutel, waarde) => new Promise((ok, nee) => {
  const t = db.transaction('staat', 'readwrite');
  t.objectStore('staat').put(waarde, sleutel);
  t.oncomplete = ok; t.onerror = () => nee(t.error);
});
async function opTeGebruikenMelden() {
  if (self.Notification && self.Notification.permission !== 'granted') return;
  const db = await dbOpenen();
  try {
    const melding = (await dbLezen(db, 'melding')) || {};
    const d = isoVandaag();
    if (!melding.aan || melding.laatst === d) return;
    const nieuw = await dbLezen(db, 'gegevens2');
    const lijst = nieuw && Array.isArray(nieuw.producten) ? lijstNieuw(nieuw) : lijstOud((await dbLezen(db, 'gegevens')) || {});
    if (!lijst.length) return;
    const titel = lijst.length === 1 ? `${lijst[0].naam} op te gebruiken` : `${lijst.length} producten op te gebruiken`;
    const tekst = lijst.slice(0, 4).map((x) => `${x.naam}: ${x.kort}`).join(' · ') + (lijst.length > 4 ? ` · en nog ${lijst.length - 4}` : '');
    await self.registration.showNotification(titel, { body: tekst, icon: 'icoon-192.png', badge: 'icoon-192.png', tag: MELDING_TAG, data: { view: 'voorraad' } });
    await dbZetten(db, 'melding', { ...melding, laatst: d });
  } finally { db.close(); }
}
self.addEventListener('periodicsync', (e) => { if (e.tag === MELDING_TAG) e.waitUntil(opTeGebruikenMelden().catch(() => {})); });

// tik op de melding: de app openen (of naar voren halen) op het tabblad Voorraad
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const view = (e.notification.data && e.notification.data.view) || 'voorraad';
    const ramen = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const r of ramen) {
      if (new URL(r.url).origin !== self.location.origin) continue;
      if ('navigate' in r && !/oud\.html/.test(r.url)) { try { await r.navigate('./#' + view); } catch { /* */ } }
      if ('focus' in r) return r.focus();
    }
    return self.clients.openWindow('./#' + view);
  })());
});
