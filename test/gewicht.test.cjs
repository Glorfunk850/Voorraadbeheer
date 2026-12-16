// Producten die je weegt of meet in plaats van telt (uien, kerstomaten, bloem, olie …): gewicht typen of aantikken, de
// balk "Nog over", omrekenen van zak of stuks, en recepten die stuks vragen ("3 uien").
//
// Uitvoeren: node test/gewicht.test.cjs   (vereist Playwright)
const path = require('path');
const { chromium } = require('playwright');

const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pg = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
  pg.on('pageerror', (e) => fouten.push('fout in de pagina: ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForSelector('[data-tab="voorraad"]');
  await pg.waitForTimeout(500);
  const foto = async (n) => { if (process.env.FOTO) { await pg.waitForTimeout(350); await pg.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };
  const bewaard = (naam) => pg.evaluate((n) => { const p = S.producten.find((x) => x.naam === n); return p && { e: p.eenheid, v: p.verpakkingen.map((x) => [x.aantal, x.vol || 0]), per: p.prijsPer, prijzen: p.prijzen, min: p.minimum, stuk: p.stukGewicht }; }, naam);
  const nieuw = (extra) => pg.evaluate((x) => { openEditor({ ...leegProduct(), ...x }, true); }, extra);

  // uien: nieuw product, van stuks naar kg
  await nieuw({ naam: 'Uien' });
  await foto('0-stuks');
  controle(await pg.inputValue('[data-kies="wijze"]') === '' && await pg.textContent('#f-aantal') === '1 stuks' && await pg.locator('.balk, [data-veld="stukGewicht"]').count() === 0, 'nieuw product: standaard tellen, wegen staat uit');
  await pg.selectOption('[data-kies="wijze"]', 'kg');
  controle(await pg.inputValue('[data-gw="vol"]') === '', 'van stuks naar kg: het gewicht is leeg, niet "1 kg"');
  await pg.click('[data-snel="2"]');
  controle(await pg.inputValue('[data-gw="aantal"]') === '2', 'tik op 2 kg: 2 kg nog over');
  controle(!(await pg.isVisible('[data-stuk="-1"]')), 'zonder gewicht per stuk: geen knoppen per stuk');
  await pg.fill('[data-veld="stukGewicht"]', '100');
  await pg.click('[data-stuk="-1"]');
  controle(await pg.inputValue('[data-gw="aantal"]') === '1,9' && await pg.inputValue('[data-gw="vol"]') === '2' && await pg.inputValue('[data-stuks]') === '19', '1 stuk minder: 1,9 kg van de 2 kg, ± 19 stuks');
  await foto('4-stuk');
  for (let k = 0; k < 19; k++) await pg.click('[data-stuk="-1"]');
  controle(await pg.inputValue('[data-gw="aantal"]') === '0' && await pg.inputValue('[data-stuks]') === '0', '20 keer 1 stuk minder: precies op');
  await pg.click('[data-stuk="1"]');
  controle(await pg.inputValue('[data-gw="aantal"]') === '0,1', '1 stuk meer: 0,1 kg');
  await pg.click('[data-balk="4"]');
  controle(/ongeveer 20/.test(await pg.textContent('#stuks-uitleg')), '100 g per ui: ongeveer 20 stuks');
  await foto('1-uien');
  controle(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth && $('#formulier').scrollWidth <= $('#formulier').clientWidth), 'past op een smalle gsm');
  await pg.click('[data-balk="2"]');
  controle(await pg.inputValue('[data-gw="aantal"]') === '1' && await pg.inputValue('[data-gw="vol"]') === '2', 'balk op de helft: 1 kg van de 2 kg');
  await pg.click('[data-balk="0"]');
  controle(await pg.inputValue('[data-gw="aantal"]') === '0', 'Op: niets meer over');
  await pg.click('[data-balk="4"]');
  await pg.click('#bewaar'); await pg.waitForTimeout(300);
  let p = await bewaard('Uien');
  controle(p && p.e === 'kg' && p.v[0][0] === 2 && p.per === 'kg', `bewaard als 2 kg (${JSON.stringify(p)})`);
  controle(/2 kg\s*± 20 stuks/.test(await pg.textContent('#weergave')), 'in de lijst: 2 kg, ± 20 stuks');
  await foto('2-lijst');

  // nageteld: 2 kg, de app denkt 18 stuks, in het echt 15
  await nieuw({ naam: 'Rode uien', eenheid: 'kg', weeg: true, stukGewicht: 111, verpakkingen: [{ id: 'ru', plaats: '', aantal: 2, vol: 2, datum: '', type: 'THT', geopend: false }] });
  controle(await pg.inputValue('[data-stuks]') === '18', '2 kg met 111 g per ui: ± 18 stuks');
  await pg.click('[data-stuks]'); await pg.keyboard.press('Control+A'); await pg.keyboard.type('15', { delay: 40 });
  controle(await pg.inputValue('[data-veld="stukGewicht"]') === '133,3' && await pg.inputValue('[data-gw="aantal"]') === '2', '15 typen: 1 stuk weegt 133,3 g, het gewicht blijft 2 kg');
  await foto('5-nageteld');
  const reeks = [];
  for (let k = 0; k < 15; k++) { await pg.click('[data-stuk="-1"]'); reeks.push(await pg.inputValue('[data-stuks]')); }
  controle(reeks.join() === '14,13,12,11,10,9,8,7,6,5,4,3,2,1,0' && await pg.inputValue('[data-gw="aantal"]') === '0', `15 keer 1 stuk minder: telt netjes af tot op (${reeks})`);
  await pg.evaluate(() => sluitEditor());
  await nieuw({ naam: 'Tomaatjes', eenheid: 'g', weeg: true, verpakkingen: [{ id: 'to', plaats: '', aantal: 500, vol: 500, datum: '', type: 'THT', geopend: false }] });
  await pg.fill('[data-stuks]', '40');
  controle(await pg.inputValue('[data-veld="stukGewicht"]') === '12,5' && await pg.isVisible('[data-stuk="-1"]'), 'zonder gewicht per stuk: 40 tellen op 500 g is 12,5 g');
  await pg.evaluate(() => sluitEditor());

  // recept met stuks
  const rec = await pg.evaluate(() => {
    const p = S.producten.find((x) => x.naam === 'Uien'), ing = { hoeveelheid: 3, eenheid: '', naam: 'uien' };
    const n = nodig(ing, 1, p), st = staat(ing, 1).s, weinig = staat({ ...ing, hoeveelheid: 30 }, 1).s, tekst = planAfboeken(p, n);
    const zonder = nodig(ing, 1, { ...p, stukGewicht: '' });
    afboeken(p, n); return { n, st, weinig, tekst, zonder, v: p.verpakkingen.map((x) => [x.aantal, x.vol]) };
  });
  controle(rec.n === 0.3 && rec.st === 'ok' && rec.weinig === 'weinig', `3 uien = 0,3 kg; 30 uien is te weinig (${JSON.stringify(rec)})`);
  controle(rec.zonder === null, 'zonder gewicht per stuk: niet omrekenen');
  controle(rec.v[0][0] === 1.7 && rec.v[0][1] === 2, 'na het koken: 1,7 kg van de 2 kg over');

  // kerstomaten: zelf typen, met komma, en zelf gewogen rest
  await nieuw({ naam: 'Kerstomaten' });
  await pg.selectOption('[data-kies="wijze"]', 'g');
  await pg.locator('[data-gw="vol"]').pressSequentially('400');
  await pg.fill('[data-gw="aantal"]', '150');
  controle(await pg.inputValue('[data-gw="vol"]') === '400', 'rest zelf gewogen: gekocht blijft 400 g');
  await pg.click('#bewaar'); await pg.waitForTimeout(300);
  p = await bewaard('Kerstomaten'); controle(p.v[0][0] === 150 && p.v[0][1] === 400, `kerstomaten: 150 g van 400 g (${JSON.stringify(p.v)})`);
  await nieuw({ naam: 'Aardappelen', eenheid: 'kg', weeg: true, verpakkingen: [{ id: 'q', plaats: '', aantal: 0, datum: '', type: 'THT', geopend: false }] });
  await pg.fill('[data-gw="vol"]', '1,5'); await pg.click('#bewaar'); await pg.waitForTimeout(300);
  p = await bewaard('Aardappelen'); controle(p.v[0][0] === 1.5, '1,5 kg met een komma');

  // 1500 g: geen punt voor duizendtallen in het veld
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Rijst', eenheid: 'g', weeg: true, verpakkingen: [{ id: 'r', plaats: '', aantal: 1500, datum: '', type: 'THT', geopend: false }] }, false));
  controle(await pg.inputValue('[data-gw="vol"]') === '1500', '1500 g staat als 1500 in het veld');
  await pg.evaluate(() => sluitEditor());

  // bestaand product per zak: omrekenen met de inhoud, en terug
  await nieuw({ naam: 'Bloem', eenheid: 'zak', inhoud: 2, inhoudEenheid: 'kg', prijsPer: 'zak', prijzen: { Aldi: 3 }, minimumAan: true, minimum: 1, verpakkingen: [{ id: 'a', plaats: '', aantal: 3, datum: '', type: 'THT', geopend: false }] });
  await pg.selectOption('[data-kies="wijze"]', 'kg');
  let w = await pg.evaluate(() => ({ a: E.p.verpakkingen[0].aantal, pr: E.p.prijzen.Aldi, per: E.p.prijsPer, m: E.p.minimum }));
  controle(w.a === 6 && w.pr === 1.5 && w.per === 'kg' && w.m === 2, `3 zakken van 2 kg: 6 kg, € 1,50/kg, minimum 2 kg (${JSON.stringify(w)})`);
  await pg.selectOption('[data-kies="wijze"]', 'g');
  controle(await pg.inputValue('[data-gw="aantal"]') === '6000', 'van kg naar g: 6000 g');
  await pg.selectOption('[data-kies="wijze"]', '');
  w = await pg.evaluate(() => ({ a: E.p.verpakkingen[0].aantal, pr: E.p.prijzen.Aldi, per: E.p.prijsPer, m: E.p.minimum }));
  controle(w.a === 3 && w.pr === 3 && w.per === 'zak' && w.m === 1, `terug naar zak: alles zoals het was (${JSON.stringify(w)})`);
  await pg.evaluate(() => sluitEditor());

  // melk in liter, twee verpakkingen; een blik blijft gewoon geteld
  await nieuw({ naam: 'Olie', eenheid: 'l', weeg: true, verpakkingen: [{ id: 'x', plaats: '', aantal: 1, datum: '2027-01-01', type: 'THT', geopend: false }, { id: 'y', plaats: '', aantal: 2, datum: '2027-05-01', type: 'THT', geopend: false }] });
  controle(await pg.locator('.balk').count() === 2, 'twee verpakkingen in liter: elk een eigen balk');
  await pg.locator('.balk').nth(1).locator('[data-balk="1"]').click();
  controle(await pg.textContent('#opvoorraad') === '1,5 l op voorraad', 'samen 1,5 l');
  await foto('3-twee');
  await pg.evaluate(() => sluitEditor());
  await nieuw({ naam: 'Maïs', eenheid: 'blik' });
  controle(await pg.locator('.balk').count() === 0 && await pg.textContent('#f-aantal') === '1 blik', 'een blik: tellen zoals vroeger');
  await pg.evaluate(() => sluitEditor());

  // bestaand product in kg zonder de keuze: alles zoals vroeger; aanzetten houdt het gewicht, uitzetten ook
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Suiker', eenheid: 'kg', verpakkingen: [{ id: 's', plaats: '', aantal: 3, datum: '', type: 'THT', geopend: false }] }, false));
  controle(await pg.textContent('#f-aantal') === '3 kg' && await pg.locator('.balk').count() === 0, 'bestaand product in kg: blijft met − en +');
  await pg.selectOption('[data-kies="wijze"]', 'kg');
  controle(await pg.inputValue('[data-gw="aantal"]') === '3' && await pg.locator('[data-kies="eenheid"]').count() === 0, 'aanzetten: 3 kg blijft 3 kg');
  await pg.selectOption('[data-kies="wijze"]', '');
  controle(await pg.textContent('#f-aantal') === '3 kg', 'uitzetten: weer 3 kg met − en +');
  await pg.evaluate(() => sluitEditor());

  // boodschappen: geen "1 g"
  const l = await pg.evaluate(() => { const k = S.producten.find((x) => x.naam === 'Kerstomaten'); return { n: nieuweBoodschap({ ...k }, false).aantal, s: boodschapStap({ eenheid: 'g', productId: k.id }), u: nieuweBoodschap({ ...k, weeg: false }, false).aantal }; });
  controle(l.n === 500 && l.s === 100 && l.u === 1, 'op de lijst: 500 g, per 100 g meer of minder');

  // sjabloon op gewicht opent zonder fouten
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Bananen', eenheid: 'kg', weeg: true }, false, 'sjabloon'));
  controle(await pg.locator('.balk').count() === 0, 'sjabloon: geen voorraadvelden');
  await b.close();
  console.log(fouten.length ? `\n${fouten.length} fout(en):\n${fouten.join('\n')}` : '\nAlles OK');
  process.exit(fouten.length ? 1 : 0);
})();
