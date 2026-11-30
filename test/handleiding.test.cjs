// Handleiding (handleiding.html): elke afbeelding bestaat en wordt gebruikt, ze zijn offline beschikbaar (sw.js),
// de inhoud verwijst naar bestaande hoofdstukken en de app linkt naar de handleiding.
//
// Uitvoeren: node test/handleiding.test.cjs   (geen browser nodig)
// Afbeeldingen opnieuw maken na een wijziging aan het uiterlijk: node scripts/handleiding-afbeeldingen.cjs
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const fouten = [];
const controle = (ok, tekst) => { console.log(ok ? 'OK  ' : 'FOUT', tekst); if (!ok) fouten.push(tekst); };

const html = fs.readFileSync(path.join(ROOT, 'handleiding.html'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const app = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const gebruikt = [...new Set([...html.matchAll(/src="handleiding\/([\w-]+\.jpg)"/g)].map((m) => m[1]))];
const bestanden = fs.readdirSync(path.join(ROOT, 'handleiding')).filter((f) => f.endsWith('.jpg'));
const ontbreekt = gebruikt.filter((f) => !bestanden.includes(f));
controle(gebruikt.length >= 25, `de handleiding toont ${gebruikt.length} verschillende afbeeldingen`);
controle(!ontbreekt.length, `elke afbeelding in de handleiding bestaat (${ontbreekt.join(', ') || 'alle'})`);
const ongebruikt = bestanden.filter((f) => !gebruikt.includes(f));
controle(!ongebruikt.length, `elke afbeelding in de map wordt gebruikt (${ongebruikt.join(', ') || 'alle'})`);
const teGroot = bestanden.filter((f) => fs.statSync(path.join(ROOT, 'handleiding', f)).size > 400 * 1024);
controle(!teGroot.length, `geen afbeelding groter dan 400 kB (${teGroot.join(', ') || 'geen'})`);

const zonderAlt = [...html.matchAll(/<img (?![^>]*alt="[^"]+")[^>]*>/g)].length;
controle(zonderAlt === 0, 'elke afbeelding heeft een beschrijving (alt)');

const ids = new Set([...html.matchAll(/id="([\w-]+)"/g)].map((m) => m[1]));
const links = [...html.matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]);
const dood = links.filter((l) => !ids.has(l));
controle(links.length >= 16 && !dood.length, `de inhoud verwijst naar bestaande hoofdstukken (${dood.join(', ') || links.length + ' links'})`);

controle(/'handleiding\.html'/.test(sw), 'sw.js bewaart de handleiding voor offline gebruik');
const inSw = gebruikt.filter((f) => !sw.includes(`'${f.replace(/\.jpg$/, '')}'`));
controle(!inSw.length, `sw.js bewaart elke afbeelding voor offline gebruik (${inSw.join(', ') || 'alle'})`);
controle(/href="handleiding\.html"/.test(app), 'de app (Instellingen) linkt naar de handleiding');
controle(/href="\.\/"/.test(html), 'de handleiding linkt terug naar de app');

const pdf = path.join(ROOT, 'handleiding.pdf');
controle(fs.existsSync(pdf) && fs.statSync(pdf).size > 500 * 1024 && fs.readFileSync(pdf).subarray(0, 5).toString() === '%PDF-', 'handleiding.pdf bestaat (maken: node scripts/handleiding-pdf.cjs)');
const paginas = fs.existsSync(pdf) ? (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length : 0;
controle(paginas >= 16, `de pdf heeft ${paginas} pagina's`);
controle(/href="handleiding\.pdf"/.test(html) && /id="afdrukken"/.test(html), 'de handleiding heeft "Pdf downloaden" en "Afdrukken"');
controle(/'handleiding\.pdf'/.test(sw), 'sw.js bewaart de pdf voor offline gebruik');

if (fouten.length) { console.log(`\n${fouten.length} fout(en)`); process.exit(1); }
console.log('\nAlles OK');
