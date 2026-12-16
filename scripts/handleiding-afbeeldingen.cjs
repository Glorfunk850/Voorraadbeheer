// Schermafbeeldingen voor de handleiding (map handleiding/) maken met de echte app en voorbeeldgegevens.
// Opnieuw maken na een wijziging aan het uiterlijk: node scripts/handleiding-afbeeldingen.cjs   (vereist Playwright)
//
// De voorbeeldgegevens (scripts/voorbeeldgegevens.json) zijn verzonnen. Hun datums worden verschoven naar vandaag,
// zodat "morgen op", "verlopen" en de planner van deze week kloppen.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const UIT = path.join(ROOT, 'handleiding');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };

function voorbeeld() {
  const ruw = fs.readFileSync(path.join(__dirname, 'voorbeeldgegevens.json'), 'utf8');
  const S = JSON.parse(ruw);
  const dag = (d) => Math.round(Date.UTC(...d.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) / 864e5);
  const nu = new Date(), vandaag = Math.round(Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate()) / 864e5);
  let verschil = vandaag - dag(S.aangemaakt);
  // de planner begint op maandag: een veelvoud van 7 dagen verschuiven, zodat de maaltijden op dezelfde weekdag blijven
  const weken = Math.round(verschil / 7) * 7;
  const iso = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  const schuif = (d, n) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? iso(dag(d) + n) : d);
  for (const p of S.producten) { p.aankoopdatum = schuif(p.aankoopdatum, verschil); for (const v of p.verpakkingen) v.datum = schuif(v.datum, verschil); }
  for (const m of S.planning) m.datum = schuif(m.datum, weken);
  return S;
}

async function main() {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    if (p === '/sync-adres.js') { r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end("window.VOORRAAD_SYNC_ADRES = 'https://voorraad-sync.voorbeeld.workers.dev';"); }
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, ok));
  const basis = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch({ args: ['--lang=nl-BE'] }); // datums zoals op een Belgisch toestel
  fs.mkdirSync(UIT, { recursive: true });
  const gemaakt = [];

  async function toestel(breed = 390, hoog = 780) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: breed, height: hoog }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'nl-BE' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => console.log('JS-fout:', e.message));
    await page.goto(basis + 'manifest.webmanifest');
    await page.evaluate((S) => {
      localStorage.setItem('voorraad-gegevens-v2', JSON.stringify(S));
      localStorage.setItem('voorraad-overgezet', 'ja');
      const d = new Date(); const vandaag = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem('voorraad-toestel-v2', JSON.stringify({ laatsteVenster: vandaag, autoBackup: false })); // venster 'Op te gebruiken' vandaag al gezien
    }, voorbeeld());
    await page.goto(basis + '#voorraad');
    await page.waitForTimeout(900);
    return page;
  }
  const foto = async (page, naam, kader = null) => {
    await page.waitForTimeout(450);
    await page.evaluate(() => { document.getElementById('toast').hidden = true; }); // korte meldingen niet op de foto
    const bestand = path.join(UIT, naam + '.jpg');
    await page.screenshot({ path: bestand, type: 'jpeg', quality: 78, ...(kader ? { clip: kader } : {}) });
    gemaakt.push(naam);
  };
  const scrollNaar = (page, sel) => page.evaluate((sel) => { const el = document.querySelector(sel); el && el.scrollIntoView({ block: 'start' }); const rol = el && el.closest('.rol'); if (rol) rol.scrollTop -= 8; }, sel);
  const tik = async (page, sel) => { await page.click(sel); await page.waitForTimeout(350); };
  const sluitLagen = (page) => page.evaluate(() => { while (lagen.length) lagen.pop(); tekenLaag(true); if (E.p) sluitEditor(); });

  const A = await toestel();
  // ---- voorraad
  await foto(A, 'voorraad');
  await A.fill('#zoekveld', 'tomaten'); await A.dispatchEvent('#zoekveld', 'input');
  await foto(A, 'zoeken');
  await A.fill('#zoekveld', ''); await A.dispatchEvent('#zoekveld', 'input');
  await A.click('[data-tab="voorraad"]');
  await A.evaluate(() => { toonOpgebruiken(true); }); // niet wachten tot het venster dicht is
  await foto(A, 'op-te-gebruiken'); await A.click('#blad-nee');

  // ---- nieuw product, met de catalogus
  await tik(A, '#fab');
  await A.click('#f-naam'); await A.keyboard.type('Haver', { delay: 30 });
  await foto(A, 'product-nieuw');
  await A.locator('.sugg').first().click(); await A.waitForTimeout(300);
  await foto(A, 'product-uit-catalogus');
  await A.click('#sluit'); if (await A.locator('#sluier').isVisible()) await A.click('#dlg-ja');

  // ---- een product op gewicht
  await A.evaluate(() => openEditor({ ...leegProduct(), naam: 'Uien', categorie: S.instellingen.categorieen[0], eenheid: 'kg', weeg: true, stukGewicht: 100, verpakkingen: [{ id: 'ui', plaats: S.instellingen.plaatsen[0], aantal: 1, vol: 2, datum: '', type: 'THT', geopend: false }] }, false));
  await foto(A, 'product-gewicht'); await A.evaluate(() => sluitEditor());

  // ---- een product bekijken en bewerken
  await A.locator('.product', { hasText: 'Melk halfvol' }).first().click(); await A.waitForTimeout(400);
  await foto(A, 'product');
  await scrollNaar(A, '#opvoorraad'); await foto(A, 'product-verpakkingen');
  await scrollNaar(A, '[data-schakel="minimumAan"]'); await foto(A, 'product-minimum');
  await A.click('#sluit');
  await A.locator('.product', { hasText: 'Cirio' }).first().click(); await A.waitForTimeout(400);
  await scrollNaar(A, '[data-schakel="minimumAlleMerken"]'); await foto(A, 'product-alle-merken');
  await A.click('#sluit');
  await A.locator('.product', { hasText: 'Fusilli' }).first().click(); await A.waitForTimeout(400);
  await scrollNaar(A, '[data-klap="prijs"]'); await foto(A, 'product-prijzen');
  await A.click('[data-klap="voeding"]'); await scrollNaar(A, '[data-klap="voeding"]'); await foto(A, 'product-voeding');
  await scrollNaar(A, '[data-actie="lijst"]'); await foto(A, 'product-acties');
  await A.click('#sluit'); if (await A.locator('#sluier').isVisible()) await A.click('#dlg-ja');

  // ---- boodschappen
  await A.click('[data-tab="boodschappen"]'); await A.waitForTimeout(300);
  await foto(A, 'boodschappen');
  await A.locator('[data-vink]').first().click(); await A.locator('[data-vink]').nth(1).click(); await A.waitForTimeout(200);
  await scrollNaar(A, '#invoorraad'); await foto(A, 'boodschappen-afgevinkt');
  await A.locator('[data-vink].aan').first().click(); await A.locator('[data-vink].aan').first().click();

  // ---- catalogus
  await A.click('[data-tab="catalogus"]'); await A.waitForTimeout(300);
  await foto(A, 'catalogus');
  await A.locator('[data-sjabloon]').first().click(); await A.waitForTimeout(400);
  await foto(A, 'catalogus-sjabloon');
  await A.click('#sluit');

  // ---- recepten
  await A.click('[data-tab="recepten"]'); await A.waitForTimeout(300);
  await foto(A, 'recepten');
  await A.locator('[data-recept]', { hasText: 'Kip curry' }).click(); await A.waitForTimeout(400);
  await foto(A, 'recept');
  await scrollNaar(A, '[data-ractie="gekookt"]'); await foto(A, 'recept-acties');
  await A.click('[data-ractie="lijst"]'); await A.waitForTimeout(300); await foto(A, 'recept-ontbrekende'); await A.click('#blad-nee');
  await A.click('[data-ractie="gekookt"]'); await A.waitForTimeout(300); await foto(A, 'recept-gekookt'); await A.click('#blad-nee');
  await sluitLagen(A);
  await tik(A, '#recept-typen'); await foto(A, 'recept-nieuw');
  await sluitLagen(A);

  // ---- planner
  await A.click('[data-tab="planner"]'); await A.waitForTimeout(300);
  await foto(A, 'planner');
  await A.locator('[data-plan-dag]').nth(3).click(); await A.waitForTimeout(400);
  await foto(A, 'planner-plannen');
  await sluitLagen(A);
  await scrollNaar(A, '#week-lijst'); await foto(A, 'planner-boodschappen');

  // ---- instellingen
  await A.click('[data-tab="voorraad"]');
  await tik(A, '#instellingen-knop'); await foto(A, 'instellingen');
  await A.evaluate(() => { T.sync = { code: 'K7QX4M2PVA9TRW3NHE6YBC8DZF5JLS2U', basis: {}, versie: 1, laatste: Date.now(), fout: '' }; });
  await sluitLagen(A); await tik(A, '#instellingen-knop');
  await A.click('[data-s="code"]'); await A.waitForTimeout(500);
  await foto(A, 'synchroniseren');
  await A.evaluate(() => { T.sync = null; }); await sluitLagen(A); await tik(A, '#instellingen-knop');
  await A.click('[data-s="invoeren"]'); await A.waitForTimeout(300); await foto(A, 'synchroniseren-koppelen');
  await A.click('[data-s="annuleer"]');
  await A.evaluate(() => { T.autoBackup = true; T.laatsteAutoBackup = isoDag(vandaag()); tekenLaag(); });
  await scrollNaar(A, '[data-b="maak"]'); await foto(A, 'backup');
  await scrollNaar(A, '[data-tm]'); await foto(A, 'meldingen');
  await A.click('[data-open="winkels"]'); await scrollNaar(A, '[data-open="winkels"]'); await foto(A, 'instellingen-lijsten');
  await sluitLagen(A);

  // ---- laptop
  const L = await toestel(1280, 760);
  await L.locator('.product', { hasText: 'Melk halfvol' }).first().click(); await L.waitForTimeout(500);
  await foto(L, 'laptop');
  await L.click('#sluit'); await L.click('[data-tab="planner"]'); await L.waitForTimeout(300);
  await foto(L, 'laptop-planner');

  await browser.close(); srv.close();
  console.log(`${gemaakt.length} afbeeldingen in handleiding/: ${gemaakt.join(', ')}`);
}
main().catch((f) => { console.error(f); process.exit(1); });
