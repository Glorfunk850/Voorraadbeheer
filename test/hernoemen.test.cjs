// Hernoemen: een product in de voorraad of de catalogus een andere naam geven, zonder dat het een tweede keer
// in de catalogus of de voorraad komt.
//
// Uitvoeren:  node test/hernoemen.test.cjs   (vereist Playwright; op GitHub gebeurt dit automatisch)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

function server() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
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

const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

async function main() {
  const srv = await server();
  const basis = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const jsFouten = [];
  page.on('pageerror', (e) => jsFouten.push(e.message));
  const api = (m, p, b) => page.evaluate(([m, p, b]) => fetch('api/' + p, { method: m, headers: { 'Content-Type': 'application/json' },
    body: b === undefined ? undefined : JSON.stringify(b) }).then((r) => r.json()), [m, p, b]);
  await page.goto(basis + '#voorraad');
  await page.waitForSelector('#inhoud h1');

  // twee voorraadregels van hetzelfde product (bv. twee aankopen), met prijs, favoriete winkel, boodschap en recept
  await api('POST', 'producten', { naam: 'Pindakaas', hoeveelheid: 1, eenheid: 'pot', merk: 'Calvé', vervaldatum: '2027-01-01',
    prijzen: [{ winkel: 'Colruyt', prijs: 3.2, per: 'pot' }] });
  await api('POST', 'producten', { naam: 'Pindakaas', hoeveelheid: 2, eenheid: 'pot', merk: 'Calvé', vervaldatum: '2027-06-01' });
  await api('POST', 'favoriet', { naam: 'Pindakaas', winkel: 'Colruyt' });
  await api('POST', 'boodschappen', { naam: 'Pindakaas', eenheid: 'pot' });
  await api('POST', 'recepten', { titel: 'Saté', personen: 2, ingredienten: [{ naam: 'pindakaas', hoeveelheid: 2, eenheid: 'el', voorraadnaam: 'Pindakaas' }], bereiding: '' });
  let d = await api('GET', 'alles');
  const id = d.producten[0].id;

  // in de voorraad hernoemen via Bewerken
  await page.evaluate(() => location.reload());
  await page.waitForSelector('#inhoud h1');
  await page.click('.voorraad-groep summary:has-text("Zonder categorie")');
  await page.click('.voorraad-groep[open] [data-groep]:has-text("Pindakaas")');
  await page.waitForTimeout(200);
  if (await page.isVisible(`[data-partij="${id}"]`)) await page.click(`[data-partij="${id}"]`);
  await page.click('#bewerk');
  controle(await page.isVisible('#pf p.stil:has-text("overal aangepast")'), 'uitleg bij hernoemen in het formulier');
  await page.fill('#pf-naam', 'Pindapasta');
  await page.click('#pf button[type=submit]');
  await page.waitForTimeout(300);
  d = await api('GET', 'alles');
  controle(d.catalogus.length === 1 && d.catalogus[0].naam === 'Pindapasta', 'catalogus: hernoemd, niet opnieuw toegevoegd (' + d.catalogus.map((c) => c.naam).join(', ') + ')');
  controle(d.producten.length === 2 && d.producten.every((p) => p.naam === 'Pindapasta'), 'voorraad: alle regels hernoemd, niets bijgekomen');
  controle(d.catalogus[0].prijzen.length === 1 && d.catalogus[0].favoriete_winkel === 'Colruyt', 'prijzen en favoriete winkel blijven bij het product');
  controle(d.boodschappen[0].naam === 'Pindapasta', 'boodschap hernoemd');
  controle(d.recepten[0].ingredienten[0].voorraadnaam === 'Pindapasta', 'koppeling in recept volgt de nieuwe naam');

  // alleen hoofdletters anders
  await api('PUT', `producten/${id}`, { naam: 'pindapasta' });
  d = await api('GET', 'alles');
  controle(d.catalogus.length === 1 && d.producten.every((p) => p.naam === 'pindapasta') && d.catalogus[0].naam === 'pindapasta', 'hoofdletters aanpassen: overal, geen tweede product');

  // een naam die al bestaat: deze voorraadregel hoort voortaan bij dat andere product
  await api('POST', 'producten', { naam: 'Choco', hoeveelheid: 1, eenheid: 'pot' });
  await api('PUT', `producten/${id}`, { naam: 'Choco' });
  d = await api('GET', 'alles');
  controle(d.producten.filter((p) => p.naam === 'Choco').length === 2 && d.producten.filter((p) => p.naam === 'pindapasta').length === 1
    && d.catalogus.length === 2, 'bestaande naam: alleen deze regel gaat naar dat product');

  // in de catalogus hernoemen
  await api('PUT', 'catalogus', { naam: 'Hazelnootpasta', oudeNaam: 'Choco', merk: '', oudeVariant: { merk: '' } });
  d = await api('GET', 'alles');
  controle(d.catalogus.length === 2 && d.catalogus.some((c) => c.naam === 'Hazelnootpasta') && d.producten.filter((p) => p.naam === 'Hazelnootpasta').length === 2,
    'catalogus hernoemen: ook in de voorraad, geen tweede product');

  controle(!jsFouten.length, 'geen JavaScript-fouten' + (jsFouten.length ? ': ' + jsFouten.join(' | ') : ''));
  await browser.close();
  srv.close();
  if (fouten.length) { console.log(`\n${fouten.length} fout(en).`); process.exit(1); }
  console.log('\nAlles in orde.');
}
main().catch((e) => { console.error(e); process.exit(1); });
