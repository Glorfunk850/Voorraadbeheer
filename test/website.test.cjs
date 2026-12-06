// Recept van een website ophalen (Recepten → Van website…).
//
//  1. De synchronisatieserver (sync-server/worker.mjs) haalt een pagina op: alleen voor de app, alleen http(s),
//     scripts eruit behalve de receptgegevens, en het antwoord is JSON (geen HTML).
//  2. In de app: een site met receptgegevens (JSON-LD met @graph, secties en html-tekens), een site met microdata
//     en een site zonder receptgegevens (de tekst wordt gelezen). Nakijken en bewaren.
//  3. Een adres in het tekstvak "Recept uit een tekst", "Delen → Voorraad" (?gedeeld-tekst=…) en de Android-app
//     (die de pagina zelf ophaalt via VoorraadApp.haalPagina).
//  4. Een server zonder /pagina (nog niet bijgewerkt): een duidelijke uitleg.
//
// Uitvoeren: node test/website.test.cjs   (vereist Playwright; op GitHub gebeurt dit automatisch)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json' };
const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

// ---- nagemaakte receptsites ----
const SITES = {
  '/lasagne': `<!doctype html><html><head><title>Lasagne | Lekker Koken</title>
    <script>window.tracker = 1;</script>
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":"Lasagne"},
      {"@type":["Recipe"],"name":"Lasagne met spinazie &amp; ricotta","recipeYield":["4","4 porties"],"totalTime":"PT1H15M",
       "recipeCategory":"Main course","recipeIngredient":["250 g lasagnebladen","500 gram gehakt","1 blik tomatenblokjes","2 tenen knoflook","Voor de saus:","3 el bloem"],
       "recipeInstructions":[{"@type":"HowToSection","name":"Saus","itemListElement":[{"@type":"HowToStep","text":"Bak het gehakt rul."},{"@type":"HowToStep","text":"Voeg de &lt;b&gt;tomaten&lt;/b&gt; toe."}]},
         {"@type":"HowToStep","text":"Bouw de lasagne op en bak 45 minuten."}]}]}</script>
    </head><body><h1>Lasagne</h1><p>Reclame</p></body></html>`,
  '/soep': `<!doctype html><html><head><title>Soep</title></head><body>
    <div itemscope itemtype="https://schema.org/Recipe"><h1 itemprop="name">Pompoensoep</h1>
    <span itemprop="recipeYield">6 personen</span><meta itemprop="prepTime" content="PT15M"><meta itemprop="cookTime" content="PT30M">
    <span itemprop="recipeCategory">Soep</span>
    <ul><li itemprop="recipeIngredient">1 pompoen</li><li itemprop="recipeIngredient">1 l groentebouillon</li><li itemprop="recipeIngredient">1 ui</li></ul>
    <div itemprop="recipeInstructions"><p>Snij de pompoen in blokjes.</p><p>Kook 30 minuten en mix.</p></div></div></body></html>`,
  '/blog': `<!doctype html><html><head><title>Oma's pannenkoeken – Mijn Blog</title><meta property="og:title" content="Oma's pannenkoeken"></head><body>
    <nav>Home · Recepten · Contact</nav><article><h1>Oma's pannenkoeken</h1><p>Voor 4 personen</p>
    <h2>Ingrediënten</h2><ul><li>250 g bloem</li><li>500 ml melk</li><li>2 eieren</li></ul>
    <h2>Bereiding</h2><ol><li>Klop alles tot een glad beslag.</li><li>Bak de pannenkoeken in een hete pan.</li></ol></article>
    <footer>© Mijn Blog</footer></body></html>`,
  '/leeg': '<!doctype html><html><head><title>Niets</title></head><body><p>Hallo</p></body></html>',
};
function siteServer() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      const html = SITES[req.url];
      if (!html) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
    });
    s.listen(0, () => ok(s));
  });
}

/** De echte synchronisatieserver (alleen /pagina wordt hier gebruikt). zonderPagina: een oude server nabootsen. */
async function syncServer(worker, zonderPagina) {
  const srv = http.createServer(async (req, res) => {
    if (zonderPagina && req.url.startsWith('/pagina')) { res.writeHead(404, { 'Access-Control-Allow-Origin': '*' }); return res.end('Niet gevonden'); }
    const r = await worker.fetch(new Request(`http://x${req.url}`, { method: req.method, headers: req.headers }), {});
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((ok) => srv.listen(0, ok));
  return { srv, adres: `http://localhost:${srv.address().port}` };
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

const gegevens = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('voorraad-gegevens-v2') || 'null'));
const ingredienten = (page) => page.$$eval('#laag [data-iv="naam"]', (xs) => xs.map((x) => x.value));
async function dialogenSluiten(page) {
  for (let i = 0; i < 3; i++) {
    if (await page.locator('#sluier').isVisible()) await page.click('#dlg-nee'); else break;
    await page.waitForTimeout(150);
  }
}
async function ophalen(page, adres) {
  await page.click('[data-tab="recepten"]'); await page.click('#recept-web'); await page.waitForTimeout(200);
  await page.fill('#laag [data-web]', adres); await page.click('#laag [data-ophalen]');
  await page.waitForSelector('#laag:not([hidden]) .hulp b', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
}

async function main() {
  const { default: worker, htmlInkorten } = await import(pathToFileURL(path.join(ROOT, 'sync-server', 'worker.mjs')).href);
  const sites = await siteServer();
  const site = `http://localhost:${sites.address().port}`;

  // ---------- 1. de server ----------
  const vraag = (adres, origin) => worker.fetch(new Request(`http://x/pagina?adres=${encodeURIComponent(adres)}`, { headers: origin ? { Origin: origin } : {} }), {});
  let a = await vraag(site + '/lasagne', 'https://glorfunk850.github.io');
  const j = await a.json();
  controle(a.status === 200 && /application\/json/.test(a.headers.get('Content-Type')), 'server: pagina opgehaald als JSON');
  controle(j.html.includes('ld+json') && j.html.includes('Lasagne met spinazie') && !j.html.includes('window.tracker'), 'server: receptgegevens behouden, andere scripts weg');
  controle((await vraag(site + '/lasagne', 'https://iemand-anders.example')).status === 403 && (await vraag(site + '/lasagne', '')).status === 403, 'server: alleen voor de app');
  controle((await vraag('file:///etc/passwd', 'http://localhost:1')).status === 400 && (await vraag('nonsens', 'http://localhost:1')).status === 400, 'server: alleen http(s)');
  controle((await vraag(site + '/bestaat-niet', 'http://localhost:1')).status === 502, 'server: fout van de website doorgegeven');
  controle(!/onclick|<style/i.test(htmlInkorten('<p onclick="x()">a</p><style>p{}</style>')), 'server: opmaak en gebeurtenissen weg');

  const sync = await syncServer(worker, false);
  const srv = await appServer(sync.adres);
  const basis = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME_PAD ? { executablePath: process.env.CHROME_PAD } : {});
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 860 } });
  const A = await ctx.newPage();
  const jsFouten = []; A.on('pageerror', (e) => jsFouten.push(e.message));
  await A.goto(basis + '#recepten'); await A.waitForTimeout(1200); await dialogenSluiten(A);

  // ---------- 2a. JSON-LD ----------
  await ophalen(A, site + '/lasagne');
  controle(await A.inputValue('#laag [data-r="titel"]') === 'Lasagne met spinazie & ricotta', `JSON-LD: titel (${await A.inputValue('#laag [data-r="titel"]')})`);
  let ingr = await ingredienten(A);
  controle(ingr.join('|') === 'lasagnebladen|gehakt|tomatenblokjes|knoflook|bloem', `JSON-LD: ingrediënten zonder tussenkopje (${ingr.join(', ')})`);
  const hv = await A.$$eval('#laag [data-iv="hoeveelheid"]', (xs) => xs.map((x) => x.value));
  const eh = await A.$$eval('#laag [data-iv="eenheid"]', (xs) => xs.map((x) => x.value));
  controle(hv.join('|') === '250|500|1|2|3' && eh.join('|') === 'g|g|blik|teen|el', `JSON-LD: hoeveelheden en eenheden (${hv.join(',')} / ${eh.join(',')})`);
  let stappen = await A.inputValue('#laag [data-r="stappen"]');
  controle(/^Saus:\nBak het gehakt rul\.\nVoeg de tomaten toe\.\nBouw de lasagne op en bak 45 minuten\.\nInfo: Bron: http/.test(stappen), `JSON-LD: stappen met sectie, zonder html, met bron (${JSON.stringify(stappen)})`);
  controle(await A.inputValue('#laag [data-r="bereidingstijd"]') === '1 u 15 min' && await A.inputValue('#laag [data-r="personen"]') === '4'
    && await A.inputValue('#laag [data-r="soort"]') === 'Hoofdgerecht', 'JSON-LD: tijd, personen en soort (Main course → Hoofdgerecht)');
  controle(/Ingelezen uit <b>localhost<\/b>/.test(await A.innerHTML('#laag')), 'JSON-LD: bron getoond');
  await A.click('#laag [data-bewaar]'); await A.waitForTimeout(300);
  const g = await gegevens(A);
  controle(g.recepten.length === 1 && g.recepten[0].ingredienten.length === 5, 'recept bewaard');
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200);

  // ---------- 2b. microdata ----------
  await ophalen(A, site + '/soep');
  ingr = await ingredienten(A);
  controle(await A.inputValue('#laag [data-r="titel"]') === 'Pompoensoep' && ingr.join('|') === 'pompoen|groentebouillon|ui', `microdata: titel en ingrediënten (${ingr.join(', ')})`);
  controle(await A.inputValue('#laag [data-r="personen"]') === '6' && await A.inputValue('#laag [data-r="bereidingstijd"]') === '45 min' && await A.inputValue('#laag [data-r="soort"]') === 'Soep',
    'microdata: personen, tijd (voorbereiden + koken) en soort');
  controle((await A.inputValue('#laag [data-r="stappen"]')).startsWith('Snij de pompoen in blokjes.\nKook 30 minuten en mix.'), 'microdata: stappen');
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200); if (await A.locator('#sluier').isVisible()) await A.click('#dlg-ja');
  await A.waitForTimeout(200);

  // ---------- 2c. geen receptgegevens: de tekst lezen ----------
  await ophalen(A, site + '/blog');
  ingr = await ingredienten(A);
  controle(await A.inputValue('#laag [data-r="titel"]') === "Oma's pannenkoeken" && ingr.join('|') === 'bloem|melk|eieren', `tekst van de pagina: titel en ingrediënten (${ingr.join(', ')})`);
  stappen = await A.inputValue('#laag [data-r="stappen"]');
  controle(/Klop alles/.test(stappen) && /Bak de pannenkoeken/.test(stappen) && !/Contact|©/.test(stappen), `tekst van de pagina: stappen zonder menu of voettekst (${JSON.stringify(stappen)})`);
  controle(/geen receptgegevens/.test(await A.textContent('#laag')), 'tekst van de pagina: waarschuwing om na te kijken');
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200); if (await A.locator('#sluier').isVisible()) await A.click('#dlg-ja');
  await A.waitForTimeout(200);

  // ---------- 2d. pagina zonder recept ----------
  await A.click('#recept-web'); await A.waitForTimeout(200);
  await A.fill('#laag [data-web]', site + '/leeg'); await A.press('#laag [data-web]', 'Enter'); await A.waitForTimeout(800);
  controle(await A.locator('#sluier').isVisible() && /geen recept/.test(await A.textContent('#dlg-tekst')), 'pagina zonder recept: uitleg');
  await dialogenSluiten(A);

  // ---------- 3a. adres in het tekstvak ----------
  await A.fill('#laag [data-plak]', site + '/soep'); await A.dispatchEvent('#laag [data-plak]', 'input');
  await A.click('#laag [data-inlezen]'); await A.waitForSelector('#laag .hulp b', { timeout: 10000 }).catch(() => {}); await A.waitForTimeout(300);
  controle(await A.inputValue('#laag [data-r="titel"]') === 'Pompoensoep', 'adres in het tekstvak geplakt: website opgehaald');
  controle(await A.evaluate(() => lagen.length) === 1, 'het lege "Nieuw recept" werd vervangen (één venster)');
  await A.click('#laag [data-terug]'); await A.waitForTimeout(200); if (await A.locator('#sluier').isVisible()) await A.click('#dlg-ja');

  // ---------- 3b. Delen → Voorraad ----------
  await A.goto(basis + '?gedeeld-titel=Lasagne&gedeeld-tekst=' + encodeURIComponent('Kijk eens: ' + site + '/lasagne')); await A.waitForTimeout(2000);
  controle(await A.inputValue('#laag [data-r="titel"]').catch(() => '') === 'Lasagne met spinazie & ricotta' && !(await A.evaluate(() => location.search)), 'gedeeld adres opent het recept (en verdwijnt uit de adresbalk)');
  controle(/al een recept met deze naam/.test(await A.textContent('#laag')), 'waarschuwing: recept met dezelfde naam bestaat al');

  // ---------- 3c. Android-app: zelf ophalen ----------
  const And = await ctx.newPage(); And.on('pageerror', (e) => jsFouten.push(e.message));
  await And.addInitScript((html) => {
    window.__gevraagd = [];
    window.VoorraadApp = { haalPagina: (nr, adres) => { window.__gevraagd.push(adres); setTimeout(() => window.__voorraadPagina(nr, true, adres, html), 50); } };
  }, SITES['/soep']);
  await And.goto(basis + '#recepten'); await And.waitForTimeout(1200); await dialogenSluiten(And);
  await ophalen(And, 'https://voorbeeld.be/soep');
  controle(await And.inputValue('#laag [data-r="titel"]') === 'Pompoensoep' && (await And.evaluate(() => window.__gevraagd)).length === 1, 'Android-app: pagina via de app zelf opgehaald');
  await And.close();

  // ---------- 4. server nog niet bijgewerkt ----------
  const oud = await syncServer(worker, true);
  const srv2 = await appServer(oud.adres);
  const B = await ctx.newPage(); B.on('pageerror', (e) => jsFouten.push(e.message));
  await B.goto(`http://localhost:${srv2.address().port}/#recepten`); await B.waitForTimeout(1200); await dialogenSluiten(B);
  await B.click('#recept-web'); await B.waitForTimeout(200); await B.fill('#laag [data-web]', site + '/soep'); await B.click('#laag [data-ophalen]'); await B.waitForTimeout(800);
  controle(/Synchronisatieserver plaatsen/.test(await B.textContent('#dlg-tekst').catch(() => '')), 'oude server: uitleg om ze bij te werken');

  controle(!jsFouten.length, `geen JavaScript-fouten (${jsFouten.join(' | ')})`);
  await browser.close(); for (const s of [srv, srv2, sync.srv, oud.srv, sites]) s.close();
  if (fouten.length) { console.log(`\n${fouten.length} fout(en)`); process.exit(1); }
  console.log('\nAlles OK');
}
main().catch((f) => { console.error(f); process.exit(1); });
