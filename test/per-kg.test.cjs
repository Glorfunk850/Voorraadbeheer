// Prijzen vergelijken per kg of l: de berekende prijs per kg in het product, en bij "elk merk" het merk dat per kg
// het goedkoopst is (niet het goedkoopste pak). Merken zonder inhoud tellen dan niet mee.
//
// Uitvoeren: node test/per-kg.test.cjs   (vereist Playwright)
const path = require('path');
const { chromium } = require('playwright');

const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pg = await b.newPage();
  pg.on('pageerror', (e) => fouten.push('fout in de pagina: ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForSelector('[data-tab="voorraad"]');
  await pg.waitForTimeout(500);

  const r = await pg.evaluate(() => {
    const mk = (merk, inhoud, eenheid, prijzen, extra = {}) => ({ ...leegProduct(), naam: 'Fusilli', merk, eenheid: 'pak', inhoud, inhoudEenheid: eenheid, prijsPer: 'pak', prijzen, ...extra });
    const A = mk('A', 500, 'g', { Aldi: 1.5, Delhaize: 1.7 }, { minimumAan: true, minimum: 2, minimumAlleMerken: true, minimumTelt: 'alle' });
    const B = mk('B', 1, 'kg', { Colruyt: 2.5, Delhaize: 2.8 });
    const C = mk('C', '', 'g', { Lidl: 1.2 });
    const uit = {};
    uit.perKgA = prijsPerKgL(A, 'Aldi');
    uit.perKgC = prijsPerKgL(C, 'Lidl');
    uit.perKgVast = prijsPerKgL({ ...B, prijsPer: 'kg' }, 'Colruyt');
    const beste = besteMerk([A, B, C]); uit.beste = beste && { merk: beste.p.merk, w: beste.w };
    const zonderInhoud = besteMerk([{ ...A, inhoud: '' }, C]); uit.zonderInhoud = zonderInhoud && zonderInhoud.p.merk;
    S.producten.push(A, B, C);
    const g = groepBoodschap(A); S.boodschappen.push(g);
    uit.winkel = g.winkel; uit.eenheidsprijs = eenheidsPrijs(g);
    return uit;
  });
  controle(r.perKgA && Math.abs(r.perKgA.prijs - 3) < 1e-9 && r.perKgA.per === 'kg', '500 g voor € 1,50 is € 3,00/kg');
  controle(r.perKgC === null, 'zonder inhoud: geen prijs per kg');
  controle(r.perKgVast && r.perKgVast.prijs === 2.5, 'prijs al per kg: blijft dezelfde');
  controle(r.beste && r.beste.merk === 'B' && r.beste.w === 'Colruyt', `elk merk: B bij Colruyt (goedkoopst per kg), niet het goedkoopste pak (${JSON.stringify(r.beste)})`);
  controle(r.zonderInhoud === 'C', 'geen enkel merk met inhoud: per verpakking vergelijken zoals vroeger');
  controle(r.winkel === 'Colruyt', `boodschap "elk merk" komt bij Colruyt (${r.winkel})`);
  controle(r.eenheidsprijs === '€ 2,50/kg', `prijs per kg op de lijst (${r.eenheidsprijs})`);

  // berekend veld en lijstje met merken in het product
  const f = await pg.evaluate(() => {
    openEditor(S.producten.find((x) => x.merk === 'A'));
    E.dicht.prijs = false; tekenFormulier();
    const veld = document.querySelector('[data-perkg="Aldi"]');
    const lijst = document.querySelector('#merken-perkg')?.textContent || '';
    return { veld: veld && veld.value, alleen: veld && veld.readOnly, lijst };
  });
  controle(f.veld === '3' && f.alleen, `berekend veld in het product: 3 /kg, niet zelf in te vullen (${f.veld})`);
  controle(/B · 1 kg\s*goedkoopst/.test(f.lijst) && /inhoud\?/.test(f.lijst), `lijstje met alle merken per kg (${f.lijst.replace(/\s+/g, ' ').trim()})`);
  await pg.fill('[data-prijs="Aldi"]', '1');
  await pg.dispatchEvent('[data-prijs="Aldi"]', 'input');
  const na = await pg.evaluate(() => ({ veld: document.querySelector('[data-perkg="Aldi"]').value, lijst: document.querySelector('#merken-perkg').textContent }));
  controle(na.veld === '2' && /A · 500 g\s*\(dit\)\s*goedkoopst/.test(na.lijst), `bijwerken tijdens typen: € 1 voor 500 g = € 2/kg, nu A goedkoopst (${na.veld})`);
  await b.close();
  console.log(fouten.length ? `\n${fouten.length} fout(en)` : '\nAlles OK');
  process.exit(fouten.length ? 1 : 0);
})();
