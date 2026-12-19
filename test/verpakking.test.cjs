// Producten op zicht komen in hele verpakkingen op de boodschappenlijst: koop je uien per zak van 2 kg en zakt de voorraad onder
// het minimum, dan komt er 2 kg op de lijst (niet de 0,5 kg die ontbreekt), ook als de zak helemaal op is.
//
// Uitvoeren: node test/verpakking.test.cjs   (vereist Playwright)
const path = require('path');
const { chromium } = require('playwright');

const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pg = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
  pg.on('pageerror', (e) => fouten.push('fout in de pagina: ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForSelector('[data-tab="voorraad"]'); await pg.waitForTimeout(500);
  const foto = async (n) => { if (process.env.FOTO) { await pg.waitForTimeout(350); await pg.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };
  const lijst = (naam) => pg.evaluate((n) => S.boodschappen.filter((x) => x.naam === n && !x.af).map((x) => x.aantal).join(), naam);
  const open = (naam) => pg.evaluate((n) => openEditor(S.producten.find((x) => x.naam === n), false), naam);
  const bewaar = async () => { await pg.click('#bewaar'); await pg.waitForTimeout(300); };
  const tab = (t) => pg.evaluate((x) => { ui.tab = x; teken(); }, t);

  // uien: zak van 2 kg, minimum 1 kg
  await pg.evaluate(() => openEditor({ ...leegProduct(), naam: 'Uien', merk: 'Jumbo', prijzen: { Jumbo: 1.2 }, prijsPer: 'kg' }, true));
  await pg.selectOption('[data-kies="wijze"]', 'kg'); await pg.click('[data-snel="2"]');
  await pg.click('[data-schakel="minimumAan"]'); await pg.fill('[data-veld="minimum"]', '1');
  await bewaar(); controle(await lijst('Uien') === '', 'volle zak: niets op de lijst');
  await open('Uien'); await pg.click('[data-deel="2"]'); await bewaar();
  controle(await lijst('Uien') === '', 'de helft (1 kg) is nog het minimum: niets op de lijst');
  await open('Uien'); await pg.click('[data-deel="1"]');
  let t = await pg.textContent('#min-hint');
  controle(/komt 2 kg \(1 verpakking van 2 kg\) op je boodschappenlijst/.test(t), `uitleg bij het minimum: ${t}`);
  await pg.locator('#min-hint').scrollIntoViewIfNeeded(); await foto('1-minimum');
  await bewaar(); controle(await lijst('Uien') === '2', `bijna op: 2 kg op de lijst (${await lijst('Uien')})`);
  await open('Uien'); await pg.click('[data-deel="0"]'); await bewaar();
  controle(await lijst('Uien') === '2', `op: nog altijd 2 kg (${await lijst('Uien')})`);
  await pg.reload(); await pg.waitForSelector('[data-tab="voorraad"]'); await pg.waitForTimeout(500);
  controle(await lijst('Uien') === '2', 'na herstarten: nog altijd 2 kg');

  // op de lijst: per verpakking meer of minder, typen mag vrij
  await tab('boodschappen'); await foto('2-lijst');
  t = await pg.textContent('.boodschap'); controle(/1 verpakking van 2 kg/.test(t) && /2,40/.test(t), 'op de lijst: 1 verpakking van 2 kg, € 2,40');
  await pg.click('[data-min]'); controle(await lijst('Uien') === '2', '− gaat niet onder 1 verpakking');
  await pg.click('[data-plus]'); controle(await lijst('Uien') === '4' && /2 verpakkingen van 2 kg/.test(await pg.textContent('.boodschap')), '+ telt een verpakking bij: 4 kg');
  await pg.evaluate(() => { S.producten.forEach(controleerMinimum); }); controle(await lijst('Uien') === '4', 'je eigen keuze blijft behouden');

  // afvinken: van de lijst, de voorraad blijft zoals ze is, en het komt niet vanzelf terug
  const voor = await pg.evaluate(() => JSON.stringify(S.producten.find((x) => x.naam === 'Uien').verpakkingen));
  await pg.click('[data-vink]');
  await pg.evaluate(() => { S.producten.forEach(controleerMinimum); teken(); });
  t = await pg.evaluate(() => JSON.stringify(S.producten.find((x) => x.naam === 'Uien').verpakkingen));
  controle(t === voor && await lijst('Uien') === '' && !(await pg.$('#invoorraad')), 'afgevinkt: weg van de lijst, voorraad onveranderd, geen knop meer');
  // de voorraad verandert, maar blijft onder het minimum: dan komt het terug
  t = await pg.evaluate(() => { const p = S.producten.find((x) => x.naam === 'Uien'), voor = minimumStand(p); p.verpakkingen.push({ id: id(), plaats: p.verpakkingen[0].plaats, aantal: 0.25, vol: 0.25, datum: '', type: 'THT', geopend: false }); controleerMinimum(p); return [voor, minimumStand(p)].join(' → '); });
  controle(await lijst('Uien') !== '', `voorraad veranderd (${t} kg) en nog onder het minimum: terug op de lijst`);

  // groter tekort, andere verpakking, en tellen blijft zoals het was
  const uit = await pg.evaluate(() => {
    const maak = (x) => { const p = { ...leegProduct(), weeg: true, eenheid: 'kg', minimumAan: true, ...x }; p.verpakkingen[0] = { ...p.verpakkingen[0], aantal: x.a, vol: x.vol || 0 }; S.producten.push(p); controleerMinimum(p); return p; };
    const n = (p) => S.boodschappen.find((q) => q.productId === p.id)?.aantal;
    const r = {};
    r.drie = n(maak({ naam: 'A', a: 0, perPak: 2, minimum: 5 }));
    r.klein = n(maak({ naam: 'B', a: 0, perPak: 0.1, minimum: 0.3 }));
    r.gram = n(maak({ naam: 'C', eenheid: 'g', a: 100, vol: 500, minimum: 250 }));
    r.inhoud = n(maak({ naam: 'D', a: 0, inhoud: 750, inhoudEenheid: 'g', minimum: 1 }));
    r.onbekend = n(maak({ naam: 'E', a: 0, minimum: 1.5 }));
    r.tellen = n(maak({ naam: 'F', weeg: false, eenheid: 'pak', a: 3, minimum: 5 }));
    r.kgTellen = n(maak({ naam: 'G', weeg: false, a: 1, minimum: 2.5 }));
    const oud = maak({ naam: 'H', a: 0.5, vol: 2, minimum: 1 }); // lijst van vóór deze versie: zelf 0,5 naar 2 gezet
    Object.assign(S.boodschappen.find((q) => q.productId === oud.id), { aantal: 2, extra: 1.5, pak: undefined }); controleerMinimum(oud); r.oud = n(oud);
    oud.perPak = 5; controleerMinimum(oud); r.groter = n(oud);
    const m1 = maak({ naam: 'M', merk: 'x', a: 0, perPak: 2, minimum: 3, minimumAlleMerken: true, prijsPer: 'kg', prijzen: { Aldi: 3 } });
    maak({ naam: 'M', merk: 'y', a: 0, perPak: 5, minimumAan: false, prijsPer: 'kg', prijzen: { Aldi: 1 } }); controleerMinimum(m1);
    r.groep = S.boodschappen.filter((q) => q.naam === 'M').map((q) => q.aantal).join();
    r.bulk = n(maak({ naam: 'K', a: 0, perPak: 1, minimum: 6, groot: true, grootNaam: 'zak', grootVult: 5 }));
    return r;
  });
  controle(uit.drie === 6, `minimum 5 kg, zakken van 2 kg: 6 kg (${uit.drie})`);
  controle(uit.klein === 0.3, `0,3 kg in pakjes van 0,1 kg: 3 pakjes, geen 4 (${uit.klein})`);
  controle(uit.gram === 500, `pak van 500 g: 500 g (${uit.gram})`);
  controle(uit.inhoud === 1.5, `inhoud 750 g: 2 verpakkingen, 1,5 kg (${uit.inhoud})`);
  controle(uit.onbekend === 1.5, `verpakking niet bekend: wat ontbreekt (${uit.onbekend})`);
  controle(uit.tellen === 2 && uit.kgTellen === 1.5, 'geteld product: gewoon wat ontbreekt');
  controle(uit.oud === 2 && uit.groter === 5, `oude lijst en een grotere zak (${uit.oud}, ${uit.groter})`);
  controle(uit.groep === '5', `alle merken samen: de zak van het voordeligste merk (${uit.groep})`);
  controle(uit.bulk === 2, `bulkverpakking blijft zoals het was (${uit.bulk})`);

  // een andere zak kopen: die telt voortaan; terug naar tellen: vergeten
  await open('Uien'); await pg.locator('[data-snel="5"]').first().click(); controle(await pg.evaluate(() => E.p.perPak) === 5, 'zak van 5 kg gekozen: telt voortaan');
  await pg.selectOption('[data-kies="wijze"]', 'g'); controle(await pg.evaluate(() => lijstPak(E.p)) === 5000, 'van kg naar g: 5000 g');
  await pg.selectOption('[data-kies="wijze"]', ''); controle(await pg.evaluate(() => lijstPak(E.p)) === 0, 'terug naar tellen: geen verpakking');
  await pg.evaluate(() => sluitEditor());

  // geteld: eieren per doos van 10
  await pg.evaluate(() => { S.boodschappen = []; openEditor({ ...leegProduct(), naam: 'Eieren' }, true); });
  await pg.click('[data-schakel="minimumAan"]'); await pg.fill('[data-veld="minimum"]', '6');
  controle(/komt 5 stuks op je/.test(await pg.textContent('#min-hint')), 'eieren zonder verpakking: 5 stuks, zoals vroeger');
  await pg.fill('[data-veld="perPak"]', '10');
  t = await pg.textContent('#min-hint'); controle(/komt 10 stuks \(1 verpakking van 10 stuks\)/.test(t), `eieren per 10: ${t}`);
  await pg.locator('#min-hint').scrollIntoViewIfNeeded(); await foto('3-eieren');
  await bewaar(); controle(await lijst('Eieren') === '10', `10 eieren op de lijst (${await lijst('Eieren')})`);
  controle(await pg.evaluate(() => S.catalogus.find((c) => c.naam === 'Eieren').perPak) === 10, 'ook in de catalogus');
  await tab('boodschappen'); await foto('4-lijst'); await pg.click('[data-plus]'); controle(await lijst('Eieren') === '20', '+ telt een doos bij');
  await pg.click('[data-min]'); await pg.click('[data-min]'); controle(await lijst('Eieren') === '10', '− niet onder 1 doos');
  await pg.click('[data-vink]');
  controle(await pg.evaluate(() => voorraad(S.producten.find((x) => x.naam === 'Eieren'))) === 1 && await lijst('Eieren') === '', 'afgevinkt: van de lijst, nog altijd 1 ei in voorraad');
  await open('Eieren'); await pg.fill('[data-veld="perPak"]', '12'); await bewaar();
  controle(await pg.evaluate(() => S.catalogus.find((c) => c.naam === 'Eieren').perPak) === 12, 'doos van 12: de catalogus gaat mee');
  await open('Eieren'); await pg.selectOption('[data-kies="eenheid"]', 'blik');
  controle(await pg.locator('[data-veld="perPak"]').count() === 0 && await pg.evaluate(() => lijstPak(E.p)) === 0, 'per blik: een blik is zelf de verpakking');
  await pg.evaluate(() => sluitEditor());
  await b.close();
  console.log(fouten.length ? `\n${fouten.length} fout(en):\n${fouten.join('\n')}` : '\nAlles OK');
  process.exit(fouten.length ? 1 : 0);
})();
