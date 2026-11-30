// handleiding.pdf maken uit handleiding.html (A4, met paginanummers), voor "Pdf downloaden" in de handleiding.
// Opnieuw maken na een wijziging aan de handleiding of de afbeeldingen: node scripts/handleiding-pdf.cjs   (vereist Playwright)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.png': 'image/png' };

async function main() {
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = path.join(ROOT, p === '/' ? 'handleiding.html' : p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, ok));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://localhost:${srv.address().port}/handleiding.html`);
  // alle afbeeldingen laden (in de pagina staan ze op "lazy")
  await page.evaluate(async () => {
    for (const i of document.images) i.loading = 'eager';
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  });
  const kapot = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
  if (kapot.length) throw new Error('Afbeeldingen niet geladen: ' + kapot.join(', '));
  const uit = path.join(ROOT, 'handleiding.pdf');
  await page.pdf({
    path: uit, format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;font:8pt system-ui,sans-serif;color:#777;padding:0 13mm;display:flex;justify-content:space-between"><span>Voorraad · handleiding</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  });
  await browser.close(); srv.close();
  console.log(`handleiding.pdf gemaakt (${Math.round(fs.statSync(uit).size / 1024)} kB)`);
}
main().catch((f) => { console.error(f); process.exit(1); });
