// Versie 2 (index.html): gegevens van de vorige versie overnemen, scherm op gsm en laptop, back-up en synchroniseren.
//
//  1. De vorige versie (oud.html) vullen via haar eigen opslag; daarna index.html openen: alles is overgenomen,
//     de gegevens van de vorige versie blijven onaangeroerd, en na herladen of gewiste localStorage is alles er nog.
//  2. Geen horizontaal scrollen op een smalle gsm; op een breed scherm menu links en het product rechts ernaast.
//  3. Back-up downloaden en terugzetten (ook een back-up van de vorige versie).
//  4. Synchroniseren tussen twee toestellen via de echte server-code (sync-server/worker.mjs, met een nagebootste opslag).
//
// Uitvoeren: node test/nieuw.test.cjs   (vereist Playwright; op GitHub gebeurt dit automatisch)
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json' };
const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

/** De echte synchronisatieserver, met een opslag in het geheugen in plaats van een Durable Object. */
async function syncServer() {
  const { Ruimte, default: worker } = await import(pathToFileURL(path.join(ROOT, 'sync-server', 'worker.mjs')).href);
  const ruimtes = new Map();
  const nepOpslag = () => {
    const m = new Map();
    return {
      async get(k) { if (Array.isArray(k)) return new Map(k.filter((x) => m.has(x)).map((x) => [x, m.get(x)])); return m.get(k); },
      async put(o) { for (const [k, v] of Object.entries(o)) m.set(k, v); },
      async delete(k) { for (const x of [].concat(k)) m.delete(x); },
      async deleteAll() { m.clear(); },
    };
  };
  const env = { RUIMTE: { idFromName: (n) => n, get: (n) => {
    if (!ruimtes.has(n)) { let rij = Promise.resolve(); ruimtes.set(n, new Ruimte({ storage: nepOpslag(), blockConcurrencyWhile: (f) => (rij = rij.then(f, f)) })); }
    return ruimtes.get(n);
  } } };
  const srv = http.createServer(async (req, res) => {
    const delen = []; for await (const d of req) delen.push(d);
    const body = delen.length ? Buffer.concat(delen) : undefined;
    const r = await worker.fetch(new Request(`http://x${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : body }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((ok) => srv.listen(0, ok));
  return { srv, adres: `http://localhost:${srv.address().port}`, ruimtes };
}

function appServer(syncAdres) {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      if (req.url.split('?')[0] === '/sync-adres.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`window.VOORRAAD_SYNC_ADRES = '${syncAdres}';`); }
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/') p = '/index.html';
      const pad = path.join(ROOT, p);
      if (!pad.startsWith(ROOT) || !fs.existsSync(pad) || fs.statSync(pad).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(pad)] || 'application/octet-stream' });
      res.end(fs.readFileSync(pad));
    });
    s.listen(0, () => ok(s));
  });
}

const opslag = (page, sleutel) => page.evaluate((k) => new Promise((ok) => {
  const r = indexedDB.open('voorraadbeheer', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('staat');
  r.onsuccess = () => { const q = r.result.transaction('staat').objectStore('staat').get(k); q.onsuccess = () => { r.result.close(); ok(q.result || null); }; };
}), sleutel);
const gegevens = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('voorraad-gegevens-v2') || 'null'));
async function dialogenSluiten(page) {
  for (let i = 0; i < 3; i++) {
    if (await page.locator('#sluier').isVisible()) await page.click('#dlg-nee');
    else if (await page.locator('#blad').isVisible()) await page.click('#blad-nee');
    else break;
    await page.waitForTimeout(150);
  }
}

/** De melding op de achtergrond (sw.js) leest de gegevens van deze versie ('gegevens2'). */
async function meldingAchtergrond() {
  const dag = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const opslag = {}, getoond = [];
  const later = (f) => setTimeout(f, 0);
  const db = { close() {}, transaction() { const t = {}; t.objectStore = () => ({
    get(k) { const r = {}; later(() => { r.result = opslag[k]; r.onsuccess && r.onsuccess(); }); return r; },
    put(v, k) { opslag[k] = JSON.parse(JSON.stringify(v)); later(() => t.oncomplete && t.oncomplete()); } }); return t; } };
  const luisteraars = {};
  const self = { addEventListener: (n, f) => { luisteraars[n] = f; }, registration: { showNotification: async (titel, o) => { getoond.push({ titel, tekst: o.body }); } },
    clients: { matchAll: async () => [], openWindow: async () => {} }, location: { origin: 'http://x' }, Notification: { permission: 'granted' } };
  const ctx = vm.createContext({ self, indexedDB: { open() { const r = { result: db }; later(() => r.onsuccess()); return r; } }, caches: {}, fetch: () => {}, URL, setTimeout, console, Date, Math, Promise });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), ctx);
  const sync = async () => { let w; luisteraars.periodicsync({ tag: 'op-te-gebruiken', waitUntil: (p) => (w = p) }); await w; };
  opslag.melding = { aan: true };
  opslag.gegevens = { producten: [{ naam: 'Oud product', hoeveelheid: 1, vervaldatum: dag(0), datumtype: 'TGT' }] }; // vorige versie: niet meer gebruiken
  opslag.gegevens2 = { producten: [
    { naam: 'Melk', verpakkingen: [{ aantal: 0, geopend: true, datum: dag(1) }, { aantal: 3, datum: dag(40) }] },
    { naam: 'Kipfilet', verpakkingen: [{ aantal: 400, datum: dag(-1) }] },
    { naam: 'Rijst', verpakkingen: [{ aantal: 0, datum: dag(0) }] },
  ] };
  await sync();
  controle(getoond.length === 1 && getoond[0].titel === '2 producten op te gebruiken' && getoond[0].tekst === 'Kipfilet: verlopen · Melk: morgen',
    `melding op de achtergrond uit de gegevens van deze versie (${getoond[0] && getoond[0].titel}: ${getoond[0] && getoond[0].tekst})`);
  await sync();
  controle(getoond.length === 1, 'hoogstens één melding per dag');
}

async function main() {
  await meldingAchtergrond();
  const sync = await syncServer();
  const srv = await appServer(sync.adres);
  const basis = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  const toestel = async (breedte = 412) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true, viewport: { width: breedte, height: 860 } });
    const page = await ctx.newPage();
    page.jsFouten = [];
    page.on('pageerror', (e) => page.jsFouten.push(e.message));
    return page;
  };

  // ---------- 1. de vorige versie vullen ----------
  const A = await toestel();
  await A.goto(basis + 'oud.html#voorraad'); await A.waitForTimeout(1200);
  const api = (m, u, d) => A.evaluate(async ([m, u, d]) => (await fetch(u, { method: m, body: d ? JSON.stringify(d) : undefined })).json(), [m, u, d]);
  const P = (d) => api('POST', 'api/producten', d);
  await P({ naam: 'Appelmoes', merk: 'Materne', hoeveelheid: 2, eenheid: 'bokaal', locatie: 'Voorraadkast', vervaldatum: '2027-03-01', datumtype: 'THT', minimum: 2, inhoud: 710, inhoud_eenheid: 'g', verpakking: 'groot', categorie: 'Conserven' });
  await P({ naam: 'Appelmoes', merk: 'Materne', hoeveelheid: 1, eenheid: 'bokaal', locatie: 'Kelder', vervaldatum: '2027-06-01', datumtype: 'THT', inhoud: 710, inhoud_eenheid: 'g', verpakking: 'groot', categorie: 'Conserven' });
  await P({ naam: 'Appelmoes', merk: 'Everyday', hoeveelheid: 3, eenheid: 'bokaal', locatie: 'Kelder', inhoud: 350, inhoud_eenheid: 'g', verpakking: 'klein', categorie: 'Conserven' });
  await P({ naam: 'Champignons', hoeveelheid: 1, eenheid: 'pak', locatie: 'Koelkast', vervaldatum: '2030-01-01', datumtype: 'TGT', minimum: 2, categorie: 'Groenten' });
  await api('POST', 'api/prijzen', { naam: 'Appelmoes', eenheid: 'bokaal', prijzen: [{ winkel: 'Colruyt', prijs: 1.89, per: 'bokaal' }] });
  await api('POST', 'api/recepten', { titel: 'Erwtjes met wortelen', personen: 2, ingredienten: [{ hoeveelheid: 300, eenheid: 'g', naam: 'doperwten' }], stappen: 'Kook de erwtjes.' });
  await api('POST', 'api/boodschappen', { naam: 'Melk', hoeveelheid: 2, eenheid: 'l' });
  await A.waitForTimeout(800);
  const oud = await opslag(A, 'gegevens');
  controle(oud && oud.producten.length === 4, `vorige versie heeft ${oud && oud.producten.length} voorraadregels`);
  const oudTekst = JSON.stringify(oud);

  // ---------- 2. nieuwe versie: overnemen ----------
  await A.goto(basis + '#voorraad'); await A.waitForTimeout(1500);
  const welkom = await A.locator('#dlg-tekst').textContent().catch(() => '');
  controle(/overgenomen: 3 producten, 1 recepten en/.test(welkom || ''), `welkomstvenster na het overnemen (${welkom})`);
  await dialogenSluiten(A);
  let S = await gegevens(A);
  const appelmoes = S.producten.filter((p) => p.naam === 'Appelmoes');
  controle(appelmoes.length === 2, `twee keer appelmoes (twee merken): ${appelmoes.map((p) => p.merk + ' ' + p.grootte).join(', ')}`);
  const materne = appelmoes.find((p) => p.merk === 'Materne');
  controle(materne && materne.verpakkingen.length === 2 && materne.grootte === 'groot' && materne.minimum === 2 && materne.prijzen.Colruyt === 1.89,
    'Materne: 2 verpakkingen, groot, minimum 2, prijs bij Colruyt');
  controle(S.recepten.length === 1 && S.boodschappen.some((b) => b.naam === 'Melk' && b.aantal === 2), 'recept en boodschap overgenomen');
  controle((await A.locator('#weergave .product').count()) >= 3, 'producten staan op het scherm');
  controle(JSON.stringify(await opslag(A, 'gegevens')) === oudTekst, 'gegevens van de vorige versie onaangeroerd');
  await A.waitForTimeout(800);
  controle(!!(await opslag(A, 'gegevens2')), 'kopie in IndexedDB (voor meldingen en als reserve)');

  // herladen: niet opnieuw overnemen, alles blijft
  await A.reload(); await A.waitForTimeout(1200); await dialogenSluiten(A);
  controle((await gegevens(A)).producten.length === S.producten.length && !(await A.locator('#sluier').isVisible()), 'na herladen: alles er nog, geen welkomstvenster');
  // localStorage gewist: terug uit de kopie in IndexedDB
  await A.evaluate(() => localStorage.removeItem('voorraad-gegevens-v2'));
  await A.reload(); await A.waitForTimeout(1200); await dialogenSluiten(A);
  controle(((await gegevens(A)) || { producten: [] }).producten.length === S.producten.length, 'gewiste localStorage: hersteld uit IndexedDB');

  // product bewerken en bewaren
  await A.locator('.product', { hasText: 'Champignons' }).first().click(); await A.waitForTimeout(300);
  await A.click('[data-actie="plus"]'); await A.click('#bewaar'); await A.waitForTimeout(400);
  S = await gegevens(A);
  controle(S.producten.find((p) => p.naam === 'Champignons').verpakkingen.reduce((s, v) => s + v.aantal, 0) === 2, 'product aangepast en bewaard');

  // ---------- 3. scherm ----------
  for (const tab of ['voorraad', 'boodschappen', 'catalogus', 'recepten', 'planner']) {
    await A.click(`[data-tab="${tab}"]`); await A.waitForTimeout(150);
    const breed = await A.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    controle(breed <= 0, `gsm (412 px), ${tab}: niets steekt uit (${breed})`);
  }
  await A.click('[data-tab="voorraad"]');
  await A.setViewportSize({ width: 1366, height: 860 }); await A.waitForTimeout(300);
  controle(await A.evaluate(() => document.getElementById('scherm').classList.contains('laptop')), 'breed scherm: laptopindeling');
  await A.locator('.product').first().click(); await A.waitForTimeout(400);
  const vak = await A.evaluate(() => [document.getElementById('editor').getBoundingClientRect().left, document.getElementById('weergave').getBoundingClientRect().right]);
  controle(vak[0] > 600 && vak[1] <= vak[0] + 1, `laptop: product opent rechts naast de lijst (${vak.map(Math.round)})`);
  await A.click('#sluit'); await A.waitForTimeout(300);
  await A.click('#instellingen-knop'); await A.waitForTimeout(900);
  controle(await A.evaluate(() => document.getElementById('scherm').scrollLeft === 0 && document.getElementById('laag').getBoundingClientRect().left > 600),
    'laptop: instellingen rechts, menu en lijst blijven op hun plaats');
  await A.click('#laag [data-terug]'); await A.waitForTimeout(300);
  await A.setViewportSize({ width: 412, height: 860 }); await A.waitForTimeout(300);
  controle(!(await A.evaluate(() => document.getElementById('scherm').classList.contains('laptop'))), 'smal scherm: gsm-indeling');

  // ---------- 4. back-up ----------
  await A.click('[data-tab="voorraad"]');
  await A.click('#instellingen-knop'); await A.waitForTimeout(300);
  const [dl] = await Promise.all([A.waitForEvent('download'), A.click('[data-b="maak"]')]);
  const backupPad = path.join(os.tmpdir(), 'voorraad-nieuw-backup.json'); await dl.saveAs(backupPad);
  const backup = JSON.parse(fs.readFileSync(backupPad, 'utf8'));
  controle(dl.suggestedFilename().startsWith('voorraad-backup-') && backup.gegevens.producten.length === S.producten.length, 'back-up gedownload met alle producten');
  const B = await toestel();
  await B.goto(basis + '#voorraad'); await B.waitForTimeout(1200); await dialogenSluiten(B);
  controle((await gegevens(B)).producten.length === 0, 'nieuw toestel begint leeg (geen voorbeeldgegevens)');
  await B.click('#instellingen-knop'); await B.waitForTimeout(300);
  let [fc] = await Promise.all([B.waitForEvent('filechooser'), B.click('[data-b="terug"]')]);
  await fc.setFiles(backupPad); await B.waitForTimeout(300); await B.click('#dlg-ja'); await B.waitForTimeout(400);
  controle((await gegevens(B)).producten.length === S.producten.length, 'back-up teruggezet op een ander toestel');
  // back-up van de vorige versie
  const oudPad = path.join(os.tmpdir(), 'voorraad-oud-backup.json');
  fs.writeFileSync(oudPad, JSON.stringify({ app: 'Voorraadbeheer', versie: 2, ...oud }));
  [fc] = await Promise.all([B.waitForEvent('filechooser'), B.click('[data-b="terug"]')]);
  await fc.setFiles(oudPad); await B.waitForTimeout(300);
  controle(/vorige versie/.test(await B.textContent('#dlg-tekst')), 'back-up van de vorige versie herkend');
  await B.click('#dlg-ja'); await B.waitForTimeout(400);
  controle((await gegevens(B)).producten.filter((p) => p.naam === 'Appelmoes').length === 2, 'back-up van de vorige versie omgezet');

  // ---------- pdf met twee kolommen inlezen (eigen kopie van pdf.js in de map vendor) ----------
  const pdfPagina = await browser.newPage();
  await pdfPagina.setContent(`<body style="font-family:Arial;padding:40px;font-size:11pt"><h1>Amandel-cashewboter</h1><p>Bereidingstijd: 15 min</p>
    <div style="display:flex;gap:40px"><div style="width:35%"><h3>Ingrediënten</h3><p>150 g ongezouten amandelen<br>150 g ongezouten cashewnoten<br>1 el kokosolie</p></div>
    <div style="width:60%"><h3>Bereiding</h3><p>1. Doe alle noten op een bakplaat en rooster ze 10 minuten in een oven van 160 °C.</p><p>2. Mix in de keukenmachine tot er een smeuïge boter ontstaat.</p></div></div></body>`);
  const pdfPad = path.join(os.tmpdir(), 'voorraad-recept.pdf'); await pdfPagina.pdf({ path: pdfPad }); await pdfPagina.close();
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200); await A.click('[data-tab="recepten"]');
  [fc] = await Promise.all([A.waitForEvent('filechooser'), A.click('#recept-pdf')]);
  await fc.setFiles(pdfPad);
  await A.waitForSelector('#laag:not([hidden]) [data-r="titel"]', { timeout: 20000 }).catch(() => {});
  const ingr = await A.$$eval('[data-iv="naam"]', (xs) => xs.map((x) => x.value));
  controle((await A.inputValue('[data-r="titel"]').catch(() => '')) === 'Amandel-cashewboter' && ingr.join('|') === 'ongezouten amandelen|ongezouten cashewnoten|kokosolie',
    `pdf met twee kolommen ingelezen (${ingr.join(', ')})`);
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200);
  if (await A.locator('#sluier').isVisible()) await A.click('#dlg-ja');
  await A.click('#instellingen-knop'); await A.waitForTimeout(300);

  // ---------- 5. synchroniseren ----------
  await A.click('[data-s="nieuw"]'); await A.waitForTimeout(2500);
  const code = (await A.textContent('#sync-code')).replace(/\s/g, '');
  controle(code.length === 32 && /Aan/.test(await A.textContent('#sync-status')), 'A: synchroniseren staat aan (' + (await A.textContent('#sync-status')) + ')');
  controle((await A.locator('#laag img[alt^="QR-code"]').count()) === 1, 'QR-code met de code getoond');
  controle(await A.evaluate(async () => typeof (await laadEigenScript('vendor/jsQR.js', 'jsQR')) === 'function'), 'QR-lezer (foto van de QR-code) laadt');
  const pakket = [...sync.ruimtes.values()].length;
  controle(pakket === 1, 'één ruimte op de server');
  await B.click('[data-s="invoeren"]'); await B.fill('#code-invoer', code); await B.click('[data-s="koppel"]'); await B.waitForTimeout(400);
  await B.click('#dlg-ja'); await B.waitForTimeout(2500); // vervangen door de gegevens van A
  const SA = await gegevens(A), SB = await gegevens(B);
  controle(SB.producten.length === SA.producten.length && SB.producten.every((p) => SA.producten.some((q) => q.id === p.id)), 'B heeft dezelfde producten als A');
  // wijziging op B komt op A
  await B.click('#laag [data-terug]'); await B.waitForTimeout(200);
  await B.click('#fab'); await B.waitForTimeout(300); await B.fill('#f-naam', 'Koffie'); await B.dispatchEvent('#f-naam', 'input');
  await B.click('#bewaar'); await B.waitForTimeout(2500);
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200);
  await A.evaluate(() => synchroniseer(true)); await A.waitForTimeout(2000);
  controle((await gegevens(A)).producten.some((p) => p.naam === 'Koffie'), 'nieuw product van B staat op A');
  // de server kan de inhoud niet lezen
  const ruimte = [...sync.ruimtes.values()][0];
  const bytes = Buffer.from(await ruimte.opslag.get('deel:0'));
  controle(!bytes.toString('utf8').includes('Koffie') && !bytes.toString('utf8').includes('Appelmoes'), 'op de server staat alleen versleutelde data');

  for (const [n, p] of [['A', A], ['B', B]]) controle(!p.jsFouten.length, `geen JavaScript-fouten op ${n} (${p.jsFouten.join(' | ')})`);
  await browser.close(); srv.close(); sync.srv.close();
  if (fouten.length) { console.log(`\n${fouten.length} fout(en)`); process.exit(1); }
  console.log('\nAlles OK');
}
main().catch((f) => { console.error(f); process.exit(1); });
