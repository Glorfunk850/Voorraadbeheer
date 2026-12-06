// Voorraadbeheer — synchronisatieserver (Cloudflare Worker met een Durable Object).
//
// Werkt zoals de synchronisatie van DuckDuckGo: de app versleutelt alles op het toestel zelf, met een sleutel
// die afgeleid is van de koppelcode. Die code komt nooit op de server. De server bewaart per "ruimte" alleen
// één versleuteld pakket (onleesbare bytes) met een versienummer, en kan de inhoud dus niet lezen.
//
//   GET    /r/<ruimte>   het pakket ophalen (304 als de versie in If-None-Match nog de nieuwste is)
//   PUT    /r/<ruimte>   een nieuw pakket bewaren; If-Match "<versie>" (of If-None-Match * voor een nieuwe ruimte)
//                        → 412 als een ander toestel intussen iets bewaarde: dan eerst ophalen en samenvoegen
//   DELETE /r/<ruimte>   alles van de server wissen
//   GET    /pagina?adres=…  een receptpagina van een website ophalen voor de app (zie paginaOphalen verderop)
// Schrijven en wissen vragen "Authorization: Bearer <token>". Ook dat token is afgeleid van de koppelcode;
// de server bewaart er alleen een hash van.
//
// Een Durable Object per ruimte zorgt dat twee toestellen nooit tegelijk schrijven (geen verloren wijzigingen).

const MAX_GROOTTE = 10 * 1024 * 1024; // 10 MB versleuteld (gecomprimeerd) per ruimte: ruim voldoende
const DEEL = 128 * 1024; // opgeslagen in stukken (een waarde in de opslag mag niet onbeperkt groot zijn)
const RUIMTE = /^\/r\/([0-9a-f]{32})$/;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-Match, If-None-Match',
  'Access-Control-Expose-Headers': 'ETag',
  'Access-Control-Max-Age': '86400',
};

const antwoord = (status, tekst = null, extra = {}) =>
  new Response(tekst, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

async function hash(tekst) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tekst));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const tokenUit = (req) => (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();

export class Ruimte {
  constructor(state) {
    this.state = state;
    this.opslag = state.storage;
  }

  // één verzoek tegelijk per ruimte: lezen-vergelijken-schrijven kan zo nooit door elkaar lopen
  fetch(req) {
    return this.state.blockConcurrencyWhile(() => this.verwerken(req));
  }

  async verwerken(req) {
    const meta = (await this.opslag.get('meta')) || null; // { versie, token, delen, grootte, gewijzigd }
    const etag = meta ? `"${meta.versie}"` : null;

    if (req.method === 'GET') {
      if (!meta) return antwoord(404, 'Niet gevonden');
      if (req.headers.get('If-None-Match') === etag) return antwoord(304, null, { ETag: etag });
      const sleutels = Array.from({ length: meta.delen }, (_, i) => 'deel:' + i);
      const delen = sleutels.length ? await this.opslag.get(sleutels) : new Map();
      const uit = new Uint8Array(meta.grootte);
      let plek = 0;
      for (const s of sleutels) {
        const d = new Uint8Array(delen.get(s));
        uit.set(d, plek);
        plek += d.byteLength;
      }
      return new Response(uit, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', ETag: etag } });
    }

    const token = tokenUit(req);
    if (token.length < 20) return antwoord(401, 'Geen toegang');
    const tokenHash = await hash(token);
    if (meta && meta.token !== tokenHash) return antwoord(401, 'Geen toegang');

    if (req.method === 'DELETE') {
      if (!meta) return antwoord(404, 'Niet gevonden');
      await this.opslag.deleteAll();
      return antwoord(204);
    }

    if (req.method === 'PUT') {
      // alleen schrijven als het toestel de nieuwste versie kende
      if (meta ? req.headers.get('If-Match') !== etag : req.headers.get('If-None-Match') !== '*') {
        return antwoord(412, 'Intussen gewijzigd', etag ? { ETag: etag } : {});
      }
      const lengte = +req.headers.get('Content-Length') || 0;
      if (lengte > MAX_GROOTTE) return antwoord(413, 'Te groot');
      const body = new Uint8Array(await req.arrayBuffer());
      if (!body.byteLength) return antwoord(400, 'Leeg');
      if (body.byteLength > MAX_GROOTTE) return antwoord(413, 'Te groot');

      const nieuw = { versie: (meta ? meta.versie : 0) + 1, token: tokenHash, delen: Math.ceil(body.byteLength / DEEL),
        grootte: body.byteLength, gewijzigd: new Date().toISOString() };
      const teSchrijven = {};
      for (let i = 0; i < nieuw.delen; i++) teSchrijven['deel:' + i] = body.slice(i * DEEL, (i + 1) * DEEL).buffer;
      teSchrijven.meta = nieuw;
      // hoogstens 128 sleutels per keer
      const lijst = Object.entries(teSchrijven);
      for (let i = 0; i < lijst.length; i += 100) await this.opslag.put(Object.fromEntries(lijst.slice(i, i + 100)));
      const oud = meta ? meta.delen : 0;
      if (oud > nieuw.delen) await this.opslag.delete(Array.from({ length: oud - nieuw.delen }, (_, i) => 'deel:' + (nieuw.delen + i)));
      return antwoord(200, 'Bewaard', { ETag: `"${nieuw.versie}"` });
    }
    return antwoord(405, 'Niet toegestaan');
  }
}

// ---------------------------------------------------------------------------
// Recept van een website ophalen:  GET /pagina?adres=https://…
// Een browser mag een andere website niet zelf lezen (CORS); deze server haalt de pagina op en geeft ze terug
// als JSON { adres, html }. Het ontleden gebeurt in de app. Er wordt niets bewaard of gelogd.
// Alleen voor de app zelf (github.io, de Android-app en localhost), alleen http(s) en hoogstens 3 MB. Scripts en
// opmaak worden eruit gehaald (behalve de receptgegevens in application/ld+json), en het antwoord is nooit HTML:
// zo kan de server niet gebruikt worden om andermans pagina's te tonen.
// ---------------------------------------------------------------------------
const PAGINA_MAX = 3 * 1024 * 1024;
const APP_HERKOMST = /^(https:\/\/[a-z0-9-]+\.github\.io|https:\/\/appassets\.androidplatform\.net|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;

export function htmlInkorten(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (heel, attr) => (/application\/ld\+json/i.test(attr) ? heel : ''))
    .replace(/<(style|noscript|svg|iframe|template|canvas|video|audio|object)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/\s(style|on[a-z]+|srcset|sizes)\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/[ \t]{2,}/g, ' ');
}

async function paginaOphalen(url, herkomst) {
  if (!APP_HERKOMST.test(herkomst)) return antwoord(403, 'Alleen voor de app Voorraad');
  let doel;
  try { doel = new URL(url.searchParams.get('adres') || ''); } catch { return antwoord(400, 'Geen geldig adres'); }
  if (!/^https?:$/.test(doel.protocol) || doel.username || doel.password) return antwoord(400, 'Alleen http- en https-adressen');
  let r;
  try {
    r = await fetch(doel.href, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'nl-BE,nl;q=0.9,en;q=0.6' },
      signal: AbortSignal.timeout(15000),
    });
  } catch { return antwoord(502, 'De website antwoordt niet'); }
  if (!r.ok) return antwoord(502, `De website gaf fout ${r.status}`);
  const soort = r.headers.get('Content-Type') || '';
  if (soort && !/html|xml|text\/plain/i.test(soort)) return antwoord(415, 'Dit adres is geen webpagina');
  // hoogstens PAGINA_MAX lezen
  const lezer = r.body.getReader(), delen = []; let grootte = 0;
  for (;;) {
    const { done, value } = await lezer.read();
    if (done) break;
    grootte += value.byteLength; delen.push(value);
    if (grootte > PAGINA_MAX) { lezer.cancel(); break; }
  }
  const bytes = new Uint8Array(grootte > PAGINA_MAX ? PAGINA_MAX : grootte); let plek = 0;
  for (const d of delen) { const n = Math.min(d.byteLength, bytes.length - plek); bytes.set(d.subarray(0, n), plek); plek += n; if (plek >= bytes.length) break; }
  const tekenset = /charset=([\w-]+)/i.exec(soort)?.[1] || /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 4096)))?.[1] || 'utf-8';
  let html;
  try { html = new TextDecoder(tekenset).decode(bytes); } catch { html = new TextDecoder('utf-8').decode(bytes); }
  return new Response(JSON.stringify({ adres: r.url || doel.href, html: htmlInkorten(html) }), {
    status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    let a;
    if (url.pathname === '/pagina' && req.method === 'GET') {
      a = await paginaOphalen(url, req.headers.get('Origin') || '');
    } else if (url.pathname === '/' || url.pathname === '') {
      a = antwoord(200, 'voorraad-sync: deze synchronisatieserver voor Voorraadbeheer werkt.');
    } else {
      const m = url.pathname.match(RUIMTE);
      if (!m) a = antwoord(404, 'Niet gevonden');
      else a = await env.RUIMTE.get(env.RUIMTE.idFromName(m[1])).fetch(req);
    }
    const uit = new Response(a.body, a);
    for (const [k, v] of Object.entries(CORS)) uit.headers.set(k, v);
    return uit;
  },
};
