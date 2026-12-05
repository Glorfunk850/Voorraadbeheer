// Een datum typen op een laptop: dag, maand en jaar intikken in het datumveld zelf.
// De browser meldt al een wijziging na het eerste cijfer van het jaar (jaar 0002). Vroeger tekende de app dan het
// formulier opnieuw, waardoor het veld de focus verloor en het jaartal op 0002 bleef staan.
// Getest: 'Houdbaar tot' en 'Gekocht op' in het productformulier, en 'Dag' in de planner.
//
// Uitvoeren: node test/datum-typen.test.cjs   (vereist Playwright)
const path = require('path');
const { chromium } = require('playwright');

const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

/** Typt 15 december 2027 in de volgorde van het datumveld (dd/mm/jjjj of mm/dd/jjjj, volgens de taal van de browser). */
async function typDatum(pg, sel) {
  const veld = pg.locator(sel).first();
  await veld.focus();
  const dagEerst = await pg.evaluate(() => new Intl.DateTimeFormat(navigator.language).formatToParts(new Date(2027, 11, 15))[0].type === 'day');
  await pg.keyboard.type(dagEerst ? '15122027' : '12152027', { delay: 40 });
  await pg.waitForTimeout(200);
  const w = await pg.locator(sel).first().inputValue(); if (process.env.TOON) console.log('  ', sel, dagEerst, w); return w;
}

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pg = await b.newPage();
  pg.on('pageerror', (e) => fouten.push('fout in de pagina: ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForSelector('[data-tab="voorraad"]');
  await pg.waitForTimeout(500);

  await pg.click('[data-actie="nieuw"], #nieuw, button[aria-label*="Nieuw"], button[aria-label*="toevoegen"]');
  await pg.waitForSelector('[data-vpkies="datum"]');
  await pg.waitForTimeout(600); // het formulier zet eerst zelf de focus op de naam
  controle(await typDatum(pg, '[data-vpkies="datum"]') === '2027-12-15', 'Houdbaar tot: 15-12-2027 getypt en zo bewaard');
  controle(await pg.locator('[data-vpdatum="0"] [data-type="THT"]').count() === 1, 'THT/TGT verschijnt na het typen van de datum');
  await pg.locator('[data-vpdatum="0"] [data-type="TGT"]').click();
  controle(await pg.locator('[data-vpdatum="0"] [data-type="TGT"].aan').count() === 1, 'TGT kiezen werkt daarna nog');
  controle(await pg.locator('[data-vpkies="datum"]').first().inputValue() === '2027-12-15', 'de datum blijft staan na TGT kiezen');

  const gekocht = await pg.locator('[data-veld="aankoopdatum"]').count();
  if (gekocht) {
    await pg.evaluate(() => document.querySelector('[data-veld="aankoopdatum"]').closest('.kaart').classList.remove('dicht'));
    controle(await typDatum(pg, '[data-veld="aankoopdatum"]') === '2027-12-15', 'Gekocht op: 15-12-2027 getypt en zo bewaard');
  }

  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForSelector('[data-tab="planner"]');
  await pg.click('[data-tab="planner"]');
  await pg.locator('[data-plan-dag]').first().click();
  await pg.waitForSelector('[data-p="datum"]');
  await pg.waitForTimeout(600);
  controle(await typDatum(pg, '[data-p="datum"]') === '2027-12-15', 'Planner, Dag: 15-12-2027 getypt en zo bewaard');

  await b.close();
  if (fouten.length) { console.log(`\n${fouten.length} fout(en):\n- ` + fouten.join('\n- ')); process.exit(1); }
  console.log('\nAlles in orde.');
})().catch((e) => { console.error(e); process.exit(1); });
