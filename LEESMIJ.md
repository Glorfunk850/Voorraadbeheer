# Voorraad – installeerbare webapp

Houd je voorraad, boodschappen, catalogus, recepten en maaltijdplanning bij. Alles werkt in de browser en je gegevens
staan op het toestel zelf (ook offline). Er is geen AI-dienst en er wordt niets naar buiten gestuurd. Alleen als je
**synchroniseren tussen toestellen** aanzet, gaan je gegevens naar je eigen server, en dan versleuteld: die server kan
ze niet lezen.

De hele app zit in **`index.html`**. Daarnaast: `sw.js` (offline werken en meldingen), `manifest.webmanifest` en de
iconen (installeren), `sync-adres.js` (adres van je synchronisatieserver), de map `vendor` (pdf-lezer en QR-code),
`sync-server` (de synchronisatieserver) en `android` (de Android-app).

## Wat de app doet

- **Voorraad** per categorie, met bovenaan wat binnenkort op moet en wat geopend is. Zoeken op naam, merk, plaats of tag.
- **Product** in kaarten: naam, merk, verpakking **klein**, **middelgroot** of **groot**, eenheid en inhoud, categorie, barcode;
  per verpakking de plaats, *geopend* (telt als opgebruikt) en de houdbaarheid (THT of TGT).
  Bij een nieuw product verschijnen tijdens het typen de passende producten uit de catalogus.
  Voeg je een product toe dat al in je voorraad staat (zelfde naam, merk, grootte en eenheid), dan komt het er als
  extra verpakking bij, ook met een andere houdbaarheid: één product met het juiste aantal. Bestaande dubbels worden bij
  het opstarten samengevoegd. Een nieuw product dat nog niet in de catalogus staat, komt er vanzelf in.
- **Op zicht, zonder tellen of wegen** (standaard uit, per product aan te zetten met het keuzemenu *Bijhouden*): voor uien,
  kerstomaten, bloem, olie … kies je bij aankoop wat op de verpakking staat, en daarna alleen een plaatje: vol, nog veel,
  de helft, bijna op of op.
- **Minimum**: zakt de voorraad eronder, dan komt het product vanzelf op de boodschappenlijst. Per merk, of
  **voor alle merken samen** (alle groottes, alleen klein, alleen middelgroot of alleen groot). *Bijkopen in bulk*: een zak of doos die
  je thuis over potten verdeelt.
- **Prijs per winkel**, de goedkoopste winkel en een favoriete winkel (★); bij een prijs per stuk/pak/fles rekent de app
  zelf de prijs per kg of l uit (met de inhoud). Bij "elk merk" kiest de app het merk dat per kg of l het goedkoopst
  is; voedingswaarden, tags en notities.
- **Prijzen op de boodschappenlijst**: per boodschap het totaal en de prijs per stuk/kg/l, ook bij zelf getypte
  boodschappen (op naam gezocht in voorraad en catalogus).
- **Boodschappen** per winkel, afvinken haalt een boodschap meteen van de lijst (de voorraad verandert niet). Per boodschap kies je zelf het aantal (− / +), maar nooit
  minder dan nodig om terug aan het minimum te komen. Een product onder het minimum komt op de lijst met
  wat ontbreekt tot het minimum. Dat aantal past zich vanzelf aan als de voorraad of het minimum verandert;
  wat je zelf meer of minder koos, blijft behouden. Producten op zicht komen erop in **hele verpakkingen**: zakt een zak uien van
  2 kg onder het minimum, dan komt er 2 kg op de lijst, ook als de zak helemaal op is.
  Bij producten die je per stuk of gewicht telt, vul je daarvoor zelf in wat er *per verpakking* in zit (bv. 10 eieren).
- **Catalogus**: sjablonen per merk, grootte en inhoud. Een sjabloon heeft **hetzelfde minimum** als het product in je voorraad: pas je het
  aan in de catalogus of in de voorraad, dan verandert de andere kant mee. Een sjabloon bewerken (ook de naam) of met **+ Voorraad** in
  je voorraad zetten. Een naam wijzigen in de voorraad of de catalogus past de andere kant mee aan, zonder dubbels.
- **Recepten**: typen, de tekst plakken, een **pdf** inlezen (ook met twee kolommen) of **van een website** halen
  (adres plakken, of op de gsm *Delen → Voorraad*). Per ingrediënt zie je of het
  in huis is; **Gekookt** haalt de ingrediënten van je voorraad; wat ontbreekt zet je op de lijst.
- **Planner**: per week, per maaltijd een recept of zelf iets typen; **Boodschappen voor … maaltijden**.
- **Instellingen** (tandwiel): synchroniseren, back-up, meldingen, bewaren in een bestand, scherm aan laten,
  licht/donker, en je eigen winkels, plaatsen, categorieën, eenheden, maaltijden, soorten recepten en tags.

Op een **gsm** staat het menu onderaan. Op een **breed scherm** (laptop) staat het menu links, de lijst in het midden,
en opent een product, recept of de instellingen rechts ernaast.

## Handleiding

In de app: tandwiel → **Handleiding lezen** (`handleiding.html`), met schermafbeeldingen bij elke stap; ze werkt ook
zonder internet. De afbeeldingen staan in de map `handleiding/` en zijn gemaakt met verzonnen voorbeeldgegevens
(`scripts/voorbeeldgegevens.json`). Verandert het uiterlijk van de app, maak ze dan opnieuw met
`node scripts/handleiding-afbeeldingen.cjs` (vereist Playwright). Een nieuwe afbeelding zet je ook in de lijst in `sw.js`.

Bovenaan de handleiding staan **Pdf downloaden** (`handleiding.pdf`, A4 met paginanummers) en **Afdrukken**.
Maak de pdf opnieuw na een wijziging aan de handleiding of de afbeeldingen: `node scripts/handleiding-pdf.cjs`.

## Gegevens van de vorige versie

De vorige versie van de app (tot versie 96) bewaarde haar gegevens in een andere vorm. Bij de **eerste start** van
deze versie worden ze op dat toestel vanzelf omgezet en overgenomen; je krijgt een venster met wat overgenomen is.
De oude gegevens zelf blijven onaangeroerd staan. Opnieuw nodig: Instellingen → Gegevens → **Gegevens van de vorige
versie overnemen**. Een **back-up van de vorige versie** kun je gewoon terugzetten: ze wordt omgezet.

Synchroniseerde je met de vorige versie, koppel je toestellen dan opnieuw (zie *Toestellen koppelen*) en kies op het
tweede toestel **Vervangen**.

## Android-app (apk)

- Download op je gsm: https://github.com/Glorfunk850/Voorraadbeheer/releases/download/android-app/Voorraad.apk
  en open het bestand. Sta toe dat apps van onbekende bronnen geïnstalleerd worden als Android dat vraagt.
- De webapp zit in de apk: ze werkt zonder internet en zonder GitHub Pages. Synchroniseren gaat via dezelfde server.
- De gegevens van de apk staan los van die in Chrome. Zet ze over met een back-up of met synchroniseren.
- Back-ups komen in de map **Downloads**. Bestanden kiezen en scherm aan laten werken ook.
- **Meldingen:** Instellingen → Meldingen → **Melding op dit toestel** en sta meldingen toe. Ook als de app dicht is,
  kijkt Android ongeveer twee keer per dag na wat op moet (hoogstens één melding per dag).
- Bij elke wijziging bouwt de GitHub-actie *Android-app (apk)* een nieuwe apk. Installeer die gewoon over de oude
  heen: je gegevens blijven bewaard.

## Online zetten met GitHub Pages

Ga in de repository naar **Settings** → **Pages**, kies bij *Branch* `main` en map `/ (root)`, klik **Save**.
Na een minuut staat er: *Your site is live at* `https://<jouwnaam>.github.io/<repository>/`.

## Installeren

- **Android (Chrome):** open het adres → menu ⋮ → **App installeren**.
- **iPhone (Safari):** open het adres → deelknop → **Zet op beginscherm**. Gebruik de app vanaf het beginscherm:
  Safari wist de gegevens van een website die je een week niet geopend hebt, een app op het beginscherm niet.
- **Computer (Chrome/Edge):** installeer-icoon in de adresbalk, of Instellingen → Dit toestel → **App installeren**.

## Gegevens en back-ups

- Je gegevens staan op het toestel, in de opslag van de browser (met een reservekopie in IndexedDB).
- **Back-up**: Instellingen → Back-up → **Back-up downloaden** (een .json-bestand) en **Back-up terugzetten**.
  Bij het terugzetten zie je eerst hoeveel producten, recepten en boodschappen erin zitten.
- **Elke dag**: bij je eerste wijziging van de dag zet de app vanzelf een back-up in Downloads (uit te zetten;
  standaard uit op iPhone/iPad). De browser bewaart ook de laatste 7 dagen als **herstelpunten**.
- **Bewaren in een bestand** (laptop, Chrome of Edge): elke wijziging wordt ook in een bestand naar keuze bewaard,
  bv. in een map die met OneDrive of Google Drive gesynchroniseerd wordt. Vraagt Chrome na het herstarten opnieuw
  toestemming, dan gebeurt dat bij je eerste wijziging, of via **Toestemming geven**.
- Verwijder je de app of wis je de websitegegevens, dan zijn je gegevens op dat toestel weg. Maak dus back-ups of
  zet synchroniseren aan.

## Recepten van een website

Recepten → **Van website…**: plak het adres van een receptpagina. De app leest de receptgegevens die de meeste
receptsites meegeven (schema.org), en anders de tekst van de pagina. Zonder AI; foto's worden niet overgenomen.

- Een browser mag een andere website niet zelf lezen. Daarom haalt je **eigen synchronisatieserver** de pagina op
  (`GET /pagina?adres=…`, alleen voor de app, niets wordt bewaard). Synchroniseren hoeft daarvoor niet aan te staan.
- **Eenmalig na deze versie**: werk je server bij via **Actions** → **Synchronisatieserver plaatsen** → **Run workflow**.
  Zolang dat niet gebeurd is, legt de app dit uit wanneer je een recept probeert op te halen.
- De **Android-app** haalt de pagina zelf op en heeft de server hiervoor niet nodig.
- **Delen → Voorraad** op de gsm: in de Android-app, en in de geïnstalleerde webapp op Android (Chrome).

## Synchroniseren tussen toestellen

Houd je voorraad, boodschappen, recepten en planning gelijk op je telefoon, tablet en laptop.

- Je koppelt toestellen met een **geheime code** van 32 tekens (ook als QR-code). Er is geen account of wachtwoord.
- Alles wordt **op het toestel zelf versleuteld** met die code (AES-256). De code gaat nooit naar de server.
- De server bewaart alleen het versleutelde pakket. Wie de server beheert (ook Cloudflare), kan je gegevens niet lezen.
- De server is van jou: een gratis Cloudflare Worker op je eigen account (map `sync-server`).

### Eenmalig: de server plaatsen (±15 minuten)

1. Maak een gratis account op https://dash.cloudflare.com/sign-up en bevestig je e-mailadres.
2. Klik in Cloudflare links op **Workers & Pages** (bij sommige accounts onder **Compute**). Vraagt Cloudflare om een
   *subdomein* voor workers.dev te kiezen, kies er dan een. Rechts op die pagina staat je **Account ID**: kopieer het.
3. Klik rechtsboven op je profiel → **My Profile** → **API Tokens** → **Create Token**. Kies bij de sjabloon
   **Edit Cloudflare Workers** op **Use template**. Kies bij *Account Resources* je account en bij *Zone Resources*
   **All zones**. Klik **Continue to summary** → **Create Token** en kopieer de token (je ziet hem maar één keer).
4. Ga in GitHub naar je repository → **Settings** → **Secrets and variables** → **Actions** →
   **New repository secret**. Maak er twee: `CLOUDFLARE_API_TOKEN` (de token van stap 3) en `CLOUDFLARE_ACCOUNT_ID`
   (het Account ID van stap 2).
5. Ga naar het tabblad **Actions** → links **Synchronisatieserver plaatsen** → **Run workflow**. De actie zet het adres
   van je server vanzelf in `sync-adres.js`; de app kent het daarna op elk toestel.

Zonder GitHub-actie kan het ook met `cd sync-server` en `npx wrangler deploy`. Vul het adres dan in `sync-adres.js` in,
of typ het in de app (er verschijnt een veld zolang `sync-adres.js` leeg is).

### Toestellen koppelen

1. Op je eerste toestel: Instellingen → Synchroniseren → **Nieuwe code maken**. Met **Code tonen** zie je de code en
   de QR-code.
2. Op elk ander toestel: Instellingen → Synchroniseren → **Code invoeren**: typ de code, of tik op
   **Foto van QR-code…** en neem een foto van de QR-code op je eerste toestel.
3. Staan er op het nieuwe toestel al gegevens, dan kies je **Vervangen** (de gegevens van je andere toestellen nemen)
   of **Samenvoegen** (alles van beide kanten houden).

### Hoe het werkt

- Na elke wijziging, bij het openen van de app en elke 45 seconden zolang de app open staat, haalt de app op wat nieuw
  is, voegt het samen met dit toestel en stuurt het resultaat terug. Zonder internet werk je gewoon verder.
- Wijzigingen worden per product, recept, boodschap … samengevoegd. Werd hetzelfde product op twee toestellen
  gewijzigd voor ze synchroniseerden, dan wint het toestel dat als laatste synchroniseert.
- **Houd de code geheim** en bewaar ze op een veilige plek: met de code haal je alles terug op een nieuw toestel.
- **Stoppen**: Instellingen → Synchroniseren → **Stoppen**. Je gegevens blijven op het toestel; desgewenst wis je ook
  de versleutelde gegevens op de server.

## Een nieuwe versie zetten

Verhoog in `sw.js` het nummer in `VERSIE` (bv. `voorraad-v101`) en in `index.html` hetzelfde nummer in `APP_VERSIE`.
Toestellen met internet krijgen de nieuwe versie dan bij het volgende openen.

## Automatische tests

Bij elke wijziging op GitHub draaien de tests (tabblad **Actions**). Zie je een rood kruisje in plaats van een groen
vinkje, zet dan geen nieuwe versie online.

- `test/versie.test.cjs`: het versienummer is gelijk in `sw.js` en `index.html`.
- `test/handleiding.test.cjs`: elke afbeelding van de handleiding bestaat, wordt gebruikt en is offline beschikbaar;
  de inhoud verwijst naar bestaande hoofdstukken.
- `test/nieuw.test.cjs`: gegevens van de vorige versie overnemen (met `test/vorige-versie.json`, gemaakt met die
  versie), gsm- en laptopindeling, back-up downloaden en terugzetten, een pdf met twee kolommen inlezen, de melding op
  de achtergrond, en synchroniseren tussen twee toestellen via de echte servercode.
- `test/website.test.cjs`: een recept van een website ophalen (receptgegevens, microdata en gewone tekst), via de
  server, de Android-app en *Delen*.
