// Producten op zicht (uien, kerstomaten, bloem, olie …): bij aankoop kies je wat op de verpakking staat, daarna tik je alleen
// aan hoeveel er nog in zit. Niets tellen of wegen. Ook: omrekenen van zak of stuks, en recepten ("3 uien").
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

  const kies = (w) => pg.selectOption('[data-kies="wijze"]', w);
  const vp = () => pg.evaluate(() => E.p.verpakkingen.map((v) => [v.aantal, v.vol || 0]));
  const aan = () => pg.locator('[data-deel].aan').allTextContents();

  // uien: standaard tellen; op zicht: 2 kg kopen, daarna alleen plaatjes
  await nieuw({ naam: 'Uien' });
  controle(await pg.inputValue('[data-kies="wijze"]') === '' && await pg.textContent('#f-aantal') === '1 stuks' && await pg.locator('.zicht').count() === 0, 'nieuw product: standaard tellen');
  await kies('kg');
  controle(await pg.inputValue('[data-gw]') === '' && !(await aan()).length, 'van stuks naar op zicht: nog niets ingevuld, niet "1 kg"');
  await pg.click('[data-deel="2"]');
  controle(/Kies eerst/.test(await pg.textContent('#toast')), 'eerst kiezen hoeveel je kocht');
  await pg.click('[data-snel="2"]');
  controle((await aan()).join() === 'Vol', 'tik op 2 kg: vol');
  const tekst = await pg.textContent('#formulier');
  controle(!/Nog over|Aantal stuks|1 stuk weegt|±/.test(tekst), 'geen resterend gewicht en geen stuks in beeld');
  await pg.click('[data-deel="2"]');
  controle((await aan()).join() === 'De helft' && JSON.stringify(await vp()) === '[[1,2]]' && await pg.textContent('#opvoorraad') === 'De helft', 'De helft aangetikt');
  await foto('1-uien');
  controle(await pg.evaluate(() => $('#formulier').scrollWidth <= $('#formulier').clientWidth), 'past op een smalle gsm');
  await pg.click('[data-deel="0"]');
  controle((await aan()).join() === 'Op', 'Op aangetikt');
  await pg.click('[data-deel="3"]');
  await pg.click('#bewaar'); await pg.waitForTimeout(300);
  let p = await bewaard('Uien');
  controle(p && p.e === 'kg' && JSON.stringify(p.v) === '[[1.5,2]]', `bewaard (${JSON.stringify(p)})`);
  const rij = () => pg.evaluate(() => [...document.querySelectorAll('.product')].find((x) => /Uien/.test(x.textContent)).querySelector('.aantal').textContent);
  controle(await rij() === 'Nog veel', `in de lijst: alleen "Nog veel" (${await rij()})`);
  await foto('2-lijst');

  // waarden van de vorige versie (1,9 kg, gewicht per stuk) blijven werken
  const oud = await pg.evaluate(() => [1.9, 1.7, 1.4, 1, 0.5, 0.1, 0].map((a) => deelTekst({ aantal: a, vol: 2 })));
  controle(oud.join() === 'Vol,Nog veel,Nog veel,De helft,Bijna op,Bijna op,Op', `oude gewichten krijgen het best passende plaatje (${oud})`);

  // recept: "3 uien" is niet te berekenen, "500 g uien" wel
  const rec = await pg.evaluate(() => {
    const p = S.producten.find((x) => x.naam === 'Uien'); p.stukGewicht = 100;
    const st = staat({ hoeveelheid: 3, eenheid: '', naam: 'uien' }, 1), g = staat({ hoeveelheid: 500, eenheid: 'g', naam: 'uien' }, 1), veel = staat({ hoeveelheid: 5, eenheid: 'kg', naam: 'uien' }, 1);
    koken({ titel: 'Soep', ingredienten: [{ hoeveelheid: 3, eenheid: '', naam: 'uien' }] }, 1);
    const uit = { s: st.s, n: st.n, t: st.tekst, g: g.n, veel: veel.tekst, keuzes: document.querySelectorAll('#blad-keuzes .keuze').length, noot: $('#blad-noot').textContent };
    $('#blad-nee').click(); afboeken(p, 0.5); uit.na = p.verpakkingen.map((v) => [v.aantal, v.vol]); return uit;
  });
  controle(rec.s === 'ok' && rec.n === null && /nog in huis \(nog veel\)/.test(rec.t), `3 uien: ${rec.t}`);
  controle(rec.keuzes === 0 && /Kijk zelf.*Uien/.test(rec.noot), `gekookt met 3 uien: niets afgetrokken, wel een herinnering (${rec.noot})`);
  controle(rec.g === 0.5 && JSON.stringify(rec.na) === '[[1,2]]' && /^misschien te weinig/.test(rec.veel), '500 g uien: wel te berekenen');

  // typen met komma; duizendtallen zonder punt
  await nieuw({ naam: 'Aardappelen' }); await kies('kg');
  await pg.locator('[data-gw]').pressSequentially('1,5'); await pg.click('#bewaar'); await pg.waitForTimeout(300);
  p = await bewaard('Aardappelen'); controle(p.v[0][0] === 1.5, '1,5 kg met een komma');
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Rijst', eenheid: 'g', weeg: true, verpakkingen: [{ id: 'r', plaats: '', aantal: 1500, datum: '', type: 'THT', geopend: false }] }, false));
  controle(await pg.inputValue('[data-gw]') === '1500', '1500 g staat als 1500 in het veld');
  await pg.evaluate(() => sluitEditor());

  // bestaand product per zak: omrekenen met de inhoud, en terug
  await nieuw({ naam: 'Bloem', eenheid: 'zak', inhoud: 2, inhoudEenheid: 'kg', prijsPer: 'zak', prijzen: { Aldi: 3 }, minimumAan: true, minimum: 1, verpakkingen: [{ id: 'a', plaats: '', aantal: 3, datum: '', type: 'THT', geopend: false }] });
  await pg.selectOption('[data-kies="wijze"]', 'kg');
  let w = await pg.evaluate(() => ({ a: E.p.verpakkingen[0].aantal, pr: E.p.prijzen.Aldi, per: E.p.prijsPer, m: E.p.minimum }));
  controle(w.a === 6 && w.pr === 1.5 && w.per === 'kg' && w.m === 2, `3 zakken van 2 kg: 6 kg, € 1,50/kg, minimum 2 kg (${JSON.stringify(w)})`);
  await pg.selectOption('[data-kies="wijze"]', 'g');
  controle(await pg.inputValue('[data-gw]') === '6000', 'van kg naar g: 6000 g');
  await pg.selectOption('[data-kies="wijze"]', '');
  w = await pg.evaluate(() => ({ a: E.p.verpakkingen[0].aantal, pr: E.p.prijzen.Aldi, per: E.p.prijsPer, m: E.p.minimum }));
  controle(w.a === 3 && w.pr === 3 && w.per === 'zak' && w.m === 1, `terug naar zak: alles zoals het was (${JSON.stringify(w)})`);
  await pg.evaluate(() => sluitEditor());

  // melk in liter, twee verpakkingen; een blik blijft gewoon geteld
  await nieuw({ naam: 'Olie', eenheid: 'l', weeg: true, verpakkingen: [{ id: 'x', plaats: '', aantal: 1, datum: '2027-01-01', type: 'THT', geopend: false }, { id: 'y', plaats: '', aantal: 2, datum: '2027-05-01', type: 'THT', geopend: false }] });
  controle(await pg.locator('.zicht').count() === 2, 'twee flessen: elk eigen plaatjes');
  await pg.locator('.zicht').nth(1).locator('[data-deel="1"]').click();
  controle(await pg.textContent('#opvoorraad') === '2 verpakkingen' && JSON.stringify(await vp()) === '[[1,0],[0.5,2]]', 'de tweede bijna op, de eerste blijft vol');
  await foto('3-twee');
  await pg.click('#bewaar'); await pg.waitForTimeout(300);
  controle(/2 verpakkingen\s*1 bijna op/.test(await pg.textContent('#weergave')), 'in de lijst: 2 verpakkingen, 1 bijna op');
  await nieuw({ naam: 'Maïs', eenheid: 'blik' });
  controle(await pg.locator('.zicht').count() === 0 && await pg.textContent('#f-aantal') === '1 blik', 'een blik: tellen zoals vroeger');
  await pg.evaluate(() => sluitEditor());

  // bestaand product in kg zonder de keuze: alles zoals vroeger; aanzetten houdt het gewicht, uitzetten ook
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Suiker', eenheid: 'kg', verpakkingen: [{ id: 's', plaats: '', aantal: 3, datum: '', type: 'THT', geopend: false }] }, false));
  controle(await pg.textContent('#f-aantal') === '3 kg' && await pg.locator('.zicht').count() === 0, 'bestaand product in kg: blijft met − en +');
  await pg.selectOption('[data-kies="wijze"]', 'kg');
  controle(await pg.inputValue('[data-gw]') === '3' && await pg.locator('[data-kies="eenheid"]').count() === 0, 'aanzetten: 3 kg blijft 3 kg');
  await pg.selectOption('[data-kies="wijze"]', '');
  controle(await pg.textContent('#f-aantal') === '3 kg', 'uitzetten: weer 3 kg met − en +');
  await pg.evaluate(() => sluitEditor());

  // boodschappen: geen "1 g"
  const l = await pg.evaluate(() => { const k = { ...leegProduct(), naam: 'Kerstomaten', eenheid: 'g', weeg: true }; S.producten.push(k); return { n: nieuweBoodschap({ ...k }, false).aantal, s: boodschapStap({ eenheid: 'g', productId: k.id }), u: nieuweBoodschap({ ...k, weeg: false }, false).aantal }; });
  controle(l.n === 500 && l.s === 100 && l.u === 1, 'op de lijst: 500 g, per 100 g meer of minder');

  // sjabloon op gewicht opent zonder fouten
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Bananen', eenheid: 'kg', weeg: true }, false, 'sjabloon'));
  controle(await pg.locator('.zicht').count() === 0, 'sjabloon: geen voorraadvelden');
  await b.close();
  console.log(fouten.length ? `\n${fouten.length} fout(en):\n${fouten.join('\n')}` : '\nAlles OK');
  process.exit(fouten.length ? 1 : 0);
})();
