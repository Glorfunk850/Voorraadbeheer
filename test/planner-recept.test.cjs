// Een gepland recept in de planner opent meteen het recept (met het geplande aantal personen).
// Van daaruit: gekookt aanduiden zet de geplande maaltijd op gekookt, en "Planning wijzigen…" opent de planning.
// Een zelf getypte maaltijd opent nog altijd de planning zelf.
//
// Uitvoeren: node test/planner-recept.test.cjs   (gebruikt Playwright, zoals test/nieuw.test.cjs)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fouten = 0;
const ok = (goed, tekst) => { console.log(`${goed ? 'OK  ' : 'FOUT'} ${tekst}`); if (!goed) fouten++; };

function isoVandaag() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

function gegevens() {
  const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'voorbeeldgegevens.json'), 'utf8'));
  const r = S.recepten[0];
  const vandaag = isoVandaag();
  S.planning = [
    { id: 'plan-recept', datum: vandaag, maaltijd: 'Avondeten', recept_id: r.id, personen: (r.personen || 4) + 2, tekst: '', klaar: false },
    { id: 'plan-tekst', datum: vandaag, maaltijd: 'Lunch', recept_id: null, personen: null, tekst: 'Restjes', klaar: false },
  ];
  return { S, r };
}

(async () => {
  const srv = http.createServer((q, res) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise((k) => srv.listen(0, k));
  const basis = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  const jsFouten = [];
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, locale: 'nl-BE' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => jsFouten.push(e.message));
    const { S, r } = gegevens();
    await page.goto(basis + 'manifest.webmanifest');
    await page.evaluate(([S, vandaag]) => {
      localStorage.setItem('voorraad-gegevens-v2', JSON.stringify(S));
      localStorage.setItem('voorraad-overgezet', 'ja');
      localStorage.setItem('voorraad-toestel-v2', JSON.stringify({ laatsteVenster: vandaag, autoBackup: false }));
    }, [S, isoVandaag()]);
    await page.goto(basis + '#planner');
    await page.waitForTimeout(800);
    await page.click('[data-tab="planner"]');
    await page.waitForTimeout(300);

    // 1. gepland recept → recept
    await page.click('[data-plan="plan-recept"]');
    await page.waitForTimeout(300);
    const titel = await page.locator('#laag .receptkop h2').last().textContent().catch(() => '');
    ok(titel === r.titel, `tik op gepland recept opent het recept (${titel})`);
    const pers = await page.locator('#laag .teller output').last().textContent();
    ok(Number(pers) === (r.personen || 4) + 2, `met het geplande aantal personen (${pers})`);
    ok(await page.locator('#laag .receptkop').last().getByText('Gepland: vandaag').count() > 0 || await page.locator('#laag .receptkop').last().getByText(/Gepland:/).count() > 0, 'toont wanneer het gepland is');
    ok(await page.locator('#laag [data-ractie="planning"]').count() === 1, 'knop "Planning wijzigen…" staat er');

    // 2. Planning wijzigen → planformulier
    await page.click('#laag [data-ractie="planning"]');
    await page.waitForTimeout(300);
    ok(await page.locator('#laag [data-pactie="weg"]').count() === 1, '"Planning wijzigen…" opent de geplande maaltijd');
    await page.click('#laag [data-terug]'); await page.waitForTimeout(200);

    // 3. Gekookt vanuit het recept zet de geplande maaltijd op gekookt
    await page.click('#laag [data-ractie="gekookt"]');
    await page.waitForTimeout(300);
    await page.click('#blad-ja');
    await page.waitForTimeout(300);
    const klaar = await page.evaluate(() => JSON.parse(localStorage.getItem('voorraad-gegevens-v2')).planning.find((m) => m.id === 'plan-recept').klaar);
    ok(klaar === true, 'gekookt vanuit het recept zet de geplande maaltijd op gekookt');

    // 4. zelf getypte maaltijd → planning
    await page.click('#laag [data-terug]'); await page.waitForTimeout(300);
    ok(await page.locator('#laag').isHidden(), 'sluiten brengt je terug naar de planner');
    await page.click('[data-plan="plan-tekst"]'); await page.waitForTimeout(300);
    ok(await page.locator('#laag [data-pactie="weg"]').count() === 1 && await page.locator('#laag .receptkop').count() === 0, 'zelf getypte maaltijd opent de planning');

    ok(jsFouten.length === 0, `geen JavaScript-fouten (${jsFouten.join(' | ')})`);
  } finally {
    await browser.close(); srv.close();
  }
  console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles OK');
  process.exit(fouten ? 1 : 0);
})();
