# Voorraadbeheer – installeerbare webapp

Alles werkt in de browser: je gegevens staan op het toestel zelf (ook offline).
Er is geen AI-dienst en er wordt niets naar buiten gestuurd. Alleen als je **synchroniseren tussen toestellen**
aanzet, gaan je gegevens naar je eigen server, en dan versleuteld: die server kan ze niet lezen (zie verder).

## Versie 2 (vanaf versie 100)

De app heeft een nieuw uiterlijk met kaarten: `index.html` is de nieuwe versie (alles in één bestand).
Op een gsm staat het menu onderaan; op een breed scherm (laptop) staat het menu links, de lijst in het midden
en opent een product, recept of de instellingen rechts ernaast.

- **Je gegevens gaan mee.** Bij de eerste start leest de nieuwe versie de gegevens van de vorige versie op dat toestel
  (in de browser of de Android-app) en zet ze om. Je krijgt een venster met wat overgenomen is. De gegevens van de
  vorige versie blijven onaangeroerd staan. Vergeten of opnieuw nodig: Instellingen → Gegevens → **Gegevens van de
  oude versie overnemen**.
- **De vorige versie blijft bereikbaar** als `oud.html` (Instellingen → Gegevens → Oude versie openen), met haar eigen
  gegevens en de handleiding. Wat je daar wijzigt, komt niet vanzelf in de nieuwe versie.
- **Back-ups** van de vorige versie kun je gewoon terugzetten in de nieuwe: ze worden omgezet.
- **Synchroniseren opnieuw koppelen.** De nieuwe versie gebruikt dezelfde server (`sync-adres.js`), maar een nieuwe
  code. Zet op het eerste toestel bij Instellingen → Synchroniseren **Nieuwe code maken**, en op het andere toestel
  **Code invoeren** (of een foto van de QR-code). Kies daar **Vervangen**, zodat je niets dubbel krijgt.
- **Meldingen** (Instellingen → Meldingen → Melding op dit toestel) en **Bewaren in een bestand** (laptop, Chrome of
  Edge) zet je in de nieuwe versie opnieuw aan.
- Barcodes scannen en recepten van een foto zijn er niet meer. Een recept toevoegen kan door het te typen, de tekst
  te plakken of een pdf te kiezen (ook met twee kolommen).
- Nog niet in de nieuwe versie: de handleiding, het probleemlogboek en de statistieken. Die staan nog in `oud.html`.
  De rest van deze LEESMIJ beschrijft vooral de vorige versie.

De tests: `test/nieuw.test.cjs` controleert de nieuwe versie (overnemen, gsm en laptop, back-up, pdf, synchroniseren
via de echte servercode); de andere tests controleren de vorige versie op `oud.html`.

## Loopt de app vast?

- Bij Instellingen → **Probleemlogboek** staat wat er misliep (fouten, opdrachten die lang duurden, problemen met de opslag).
  Tik op **Kopiëren** en stuur het door naar wie je helpt. Het logboek blijft op het toestel; er gaat niets vanzelf naar buiten.
- Duurt bewaren langer dan 5 seconden, dan zie je onderaan *Even geduld, de app is nog aan het bewaren…*.

## Boodschappen toevoegen

- Typ bovenaan iets in (bv. `2 l melk`) en tik op **+**, of tik op de knop met het **lijstje** ernaast.
  Daar kies je uit je producten (of typ je zelf iets), stel je het aantal in met **−** en **+** en kies je de eenheid.
  Het menu blijft open, zodat je meteen meer kunt toevoegen; tik op **Klaar** als je klaar bent.
- Op de lijst verander je het aantal met **−** en **+** naast elke boodschap
  (per stuk, of per 100 g / 100 ml / 0,5 kg / 0,5 l). Tik op het getal zelf om een ander aantal te typen.
- Tik op de **naam** van een boodschap om ze te bewerken: naam, aantal en eenheid aanpassen, de prijzen per winkel,
  het product in je voorraad bewerken (of er een product van maken), of ze van de lijst halen.
  Afvinken doe je door op het rondje te tikken.

## Voorraad per categorie en geopende verpakkingen

- Op het tabblad **Voorraad** staan onder *Op te gebruiken* al je producten per **categorie**; tik op een categorie
  om ze open of dicht te klappen. Met het **zoekveld** bovenaan zoek je op naam, merk, plaats, categorie of notitie.
- Tik op een product → **Geopend** (of *1 fles geopend* als je er meer hebt). Een geopende verpakking **telt als opgebruikt**:
  ze gaat van je voorraad af en telt niet mee voor het minimum (zakt het daaronder, dan komt het op je lijst).
  Ze blijft wel zichtbaar met *geopend* erbij, en bovenaan bij **Geopend** staat een overzicht van alles wat open is. Leeg? Tik erop → **Op**. Vergissing? **Toch niet geopend**.

## Melding als een product op moet

- Moet er iets op (de datum komt eraan of is voorbij), dan verschijnt bij het openen van de app een venster
  **Op te gebruiken** (hoogstens één keer per dag). Uitzetten kan bij Instellingen → **Meldingen**.
- Daar zet je ook een **melding op dit toestel** aan. Ook als de app dicht is, kijkt ze dan ongeveer twee keer per dag na
  wat op moet (hoogstens één melding per dag). Dat lukt alleen in Chrome of Edge met de app geïnstalleerd; op iPhone/iPad
  en in Firefox zie je het in het venster bij het openen.

## Grote verpakkingen, thuis verdeeld over potten

- Zet het product in je voorraad als **potten** (eenheid *pot*) en vul bij Bewerken → Meer de **Minimumvoorraad** in.
- Zet het vinkje **Bijkopen in een grote verpakking** aan: kies de verpakking (bv. zak à 5 kg) en hoeveel potten ze vult.
- Zijn er minder potten dan het minimum, dan komt **1 grote verpakking** op je boodschappenlijst. Zelf toevoegen kan ook:
  tik op het product → **Grote verpakking op boodschappenlijst**.
- **Een pot op?** Tik op het product en dan op **−** links van het aantal potten. Zakt het onder het minimum, dan staat de
  grote verpakking vanzelf op je lijst.
- Bij **In voorraad zetten** vul je in over hoeveel potten je ze verdeeld hebt; die worden bij je potten geteld.

## Kleine en grote verpakkingen

- Kies bij **Verpakking** (net onder Merk) **Klein** of **Groot**: bij Toevoegen en Bewerken van je voorraad, in de
  **Catalogus** (elke grootte is een aparte regel) en bij een boodschap. Achter de naam staat dan *klein* of *groot*.
- Op je lijst krijgt een kleine of grote verpakking de **prijs van de inhoud van die grootte** (bv. bokaal à 190 g voor klein,
  à 350 g voor groot). Geen enkele verpakking klein of groot aangeduid in de catalogus? Dan is klein de kleinste inhoud en
  groot de grootste. Een grootte zonder eigen prijs toont **Prijs invullen**, nooit de prijs van de andere grootte.
- Zet je in de **catalogus** de grootte van een merk en inhoud op klein of groot, dan krijgen je voorraadregels van dat
  merk en die inhoud dezelfde grootte: zo tellen ze mee voor het minimum van die grootte.
- Grote verpakkingen worden alleen met grote samengeteld, kleine alleen met kleine (in je voorraad én op de lijst).
- Bij het vinkje **Minimum voor alle merken samen** kies je bij **Wat telt mee**: alle groottes samen, alleen grote of alleen
  kleine. Eén keuze per product (alleen kleine en alleen grote kunnen wel samen); een oud dubbel minimum (alle groottes én
  alleen grote) wordt bij het openen opgeruimd: het minimum per grootte blijft.
- Zakt een grootte onder het minimum, dan komt het tekort op je lijst in **dezelfde grootte**.
- **Niet opgegeven** werkt zoals vroeger. Dit staat los van *Bijkopen in een grote verpakking* (potten, doos met zakjes).

## Doos met losse zakjes (bv. vanillepudding)

- Zet het product in je voorraad **per zakje** (eenheid *zak*, bv. *4 zak*) en vul bij Bewerken → Meer de **Minimumvoorraad** in (bv. 1).
- Zet **Bijkopen in een grote verpakking** aan: kies *doos* en vul bij **Aantal zakjes erin** in hoeveel zakjes er in één doos zitten.
- Een zakje gebruikt? Tik op het product → **−**. Onder het minimum komt **1 doos** op je lijst; bij **In voorraad zetten**
  worden de zakjes van de doos bij je voorraad geteld.
- Zonder lijst een doos gekocht: tik op het product → **Doos erbij** (+ het aantal zakjes van één doos).
- Hetzelfde kan in de **Catalogus** → product → **Bewerken**; het geldt voor het hele product (voorraad en catalogus samen).

## Prijzen en winkels

- Vul bij een product (Bewerken → **Prijs per winkel**) de prijs in bij één of meer winkels.
  Kies bij **Prijs per** zelf de eenheid: per kg, per l, per stuk, per pak … (bv. per kg zoals op het prijskaartje,
  ook als je koffie per pak koopt). Vul dan ook de inhoud per pak in (bv. 500 g), zodat de prijs van je boodschappen
  berekend kan worden. Winkels beheer je bij Instellingen → **Winkels**.
- Op de boodschappenlijst staat elk product op de **algemene lijst** (Alles) én op de lijst van de winkel
  waar het het goedkoopst is. Het is telkens dezelfde boodschap: afvinken op de ene lijst vinkt ze ook af op de andere.
- Een product komt op de lijst van een winkel zodra er bij dat product een prijs ingevuld is. Heeft het merk of de inhoud
  van de boodschap geen eigen prijs, dan kiest de app de goedkoopste winkel van hetzelfde merk, of anders van het product.
  Zonder merk tellen de prijzen van alle merken mee; de app vergelijkt wat de boodschap echt kost.
- Kies bij een product een **favoriete winkel** (venster Prijzen, of Bewerken → Prijs per winkel): het product staat dan
  altijd op de lijst van die winkel (met een ★), ook als het ergens anders goedkoper is. "Geen" = weer de goedkoopste.
- Tik op de prijs (of op "Prijs invullen") onder een boodschap om de prijzen meteen aan te passen.

## Maaltijdplanner

- Tik onderaan op **Planner**. Je ziet de week van maandag tot zondag; met **‹** en **›** ga je naar een andere week.
- Tik bij een dag op **+ Plannen**: kies de maaltijd (ontbijt, lunch, avondeten …) en kies een recept uit je recepten
  (met zoeken en het aantal personen), of typ zelf iets (bv. restjes of uit eten).
  Vanuit een recept kan het ook: **Inplannen…**.
- Tik op een geplande maaltijd om het recept te bekijken, ze als **gekookt** aan te duiden (ingrediënten gaan dan van je voorraad af),
  ze te verplaatsen of uit de planning te halen. Het getal rechts (bv. 3/5) toont hoeveel ingrediënten je in huis hebt.
- **Boodschappen voor … maaltijden** telt de ingrediënten van alle recepten die deze week nog gekookt moeten worden samen
  en toont wat ontbreekt; jij kiest wat op de boodschappenlijst komt.
- De maaltijden (ontbijt, lunch, avondeten) pas je aan bij Instellingen → **Maaltijden in de planner**.

## Eigen eenheden

- Bij Instellingen → **Eenheden** voeg je zelf eenheden toe (bv. *bokaal*, *tube*, *rol*) of verwijder je er.
  Een eigen eenheid telt als verpakking (met eventueel een inhoud per stuk) en wordt herkend als je `2 bokaal augurken` typt.
- De standaardeenheden (g, kg, l …) kun je niet hernoemen, wel verwijderen; *stuks* blijft altijd.
  Producten die een verwijderde eenheid hebben, houden ze.
- Bij Instellingen → **Eenheden voor de inhoud** doe je hetzelfde voor de eenheid van de inhoud (bv. rol à 200 *vel*,
  doos à 40 *wasbeurten*). Zo'n eenheid wordt niet omgerekend, maar een prijs per vel of per wasbeurt kan wel.
- In elke keuzelijst voor een eenheid staat onderaan **Andere eenheid…**: zo voeg je meteen een eenheid toe terwijl je
  een product in je voorraad zet; ze wordt ook bij Instellingen bewaard.

## Scherm aan laten tijdens het koken

- Zolang een **recept** open staat, gaat het scherm niet op stand-by (Screen Wake Lock). Tik in het recept op
  **Scherm blijft aan** om het voor dat recept uit of weer aan te zetten.
- Bij Instellingen → **Scherm aan laten** kies je per toestel: **Bij een recept** (standaard), **Altijd** (zolang de app open is) of **Nooit**.
- Werkt in recente versies van Chrome, Edge, Safari (iPhone/iPad vanaf iOS 16.4) en Firefox. Kan de browser het niet,
  dan staat dat bij Instellingen.

## Android-app (apk)

- Download op je gsm: https://github.com/Glorfunk850/Voorraadbeheer/releases/download/android-app/Voorraad.apk
  en open het bestand. Sta toe dat apps van onbekende bronnen geïnstalleerd worden als Android dat vraagt.
- De webapp zit in de apk: ze werkt zonder internet en zonder GitHub Pages. Synchroniseren gaat via dezelfde server.
- De gegevens van de apk staan los van die in Chrome. Zet ze over met een back-up (Instellingen → back-up maken,
  in de apk terugzetten) of met synchroniseren.
- Downloads (back-up, csv, pdf) komen in de map **Downloads**. De barcodescanner, bestanden kiezen, afdrukken en
  scherm aan laten werken ook.
- **Meldingen:** zet ze aan bij Instellingen → Meldingen → **Aanzetten** en sta meldingen toe. Ook als de app dicht
  is, kijkt Android ongeveer twee keer per dag na wat op moet (hoogstens één melding per dag, zoals in Chrome).
- Bij elke wijziging bouwt de GitHub-actie *Android-app (apk)* een nieuwe apk. Installeer die gewoon over de oude
  heen: je gegevens blijven bewaard.

## Online zetten met GitHub Pages (gratis, eenmalig ±10 minuten)

1. Maak een gratis account op https://github.com (als je er nog geen hebt).
2. Klik rechtsboven op **+** → **New repository**. Naam bv. `voorraad`, kies **Public**, klik **Create repository**.
3. Klik op **uploading an existing file**. Pak de zip uit en sleep **de inhoud** van de map
   (index.html, app.js, de map vendor, …) in het venster. Klik **Commit changes**.
   (Belangrijk: index.html moet bovenaan staan, niet in een submap. Sleep ook de mappen **vendor** en
   **handleiding** (de afbeeldingen in de handleiding) mee: via "choose your files" kun je geen mappen kiezen, via slepen wel.)
4. Ga naar **Settings** → **Pages**. Kies bij *Branch* `main` en map `/ (root)`, klik **Save**.
5. Na een minuut staat er bovenaan: *Your site is live at* `https://<jouwnaam>.github.io/voorraad/`.

## Installeren

- **Android (Chrome):** open het adres → menu ⋮ → **App installeren**.
- **iPhone (Safari):** open het adres → deelknop → **Zet op beginscherm**.
- **Computer (Chrome/Edge):** installeer-icoon in de adresbalk, of Instellingen in de app → **App installeren**.

De volledige handleiding staat in de app zelf: Instellingen → **Handleiding lezen**, ingedeeld per thema
(tik op een thema in de inhoud om het open te klappen). Daar kun je ze ook
als pdf downloaden (**Pdf downloaden**, gemaakt op het toestel zelf) of **afdrukken**.

## Gegevens

- Je gegevens staan op het toestel, in de opslag van de browser.
- **Laptop (Chrome of Edge): ook bewaren in een bestand.** Instellingen → **Bewaren in een bestand** →
  **Nieuw bestand maken**. Kies waar het bestand komt (bv. Documenten, of een map die met Google Drive of OneDrive
  gesynchroniseerd wordt). Daarna schrijft de app elke wijziging vanzelf ook in dat bestand.
  - Wis je de browsergegevens, verwijder je de app of neem je een nieuwe laptop: kies **Bestaand bestand openen**
    en dan dat bestand. Alles staat terug en de app bewaart weer in hetzelfde bestand.
  - Vraagt Chrome na het herstarten opnieuw toestemming, dan gebeurt dat vanzelf bij je eerste wijziging.
    Kies **Toestaan bij elk bezoek**, dan wordt het niet meer gevraagd. Zeg je nee, dan krijg je één melding met
    **Toestemming geven**; tot dan staan wijzigingen wel in de app, maar nog niet in het bestand.
  - Het bestand is een gewone back-up: je kunt het ook met **Back-up terugzetten** inlezen.
  - Gebruik niet tegelijk op twee toestellen hetzelfde gesynchroniseerde bestand: het toestel dat het laatst iets
    wijzigt, overschrijft het bestand.
- **Automatische back-up (laptop en Android).** Elke dag dat je iets wijzigt, zet de app vanzelf een back-up in
  **Downloads** (bij de eerste wijziging van de dag). Oude back-ups mag je verwijderen; de nieuwste is genoeg.
  Terugzetten met **Back-up terugzetten**. Uit- of aanzetten bij Instellingen → **Automatische back-up**.
  Standaard aan, behalve op iPhone/iPad (Safari vraagt daar bij elke download om bevestiging).
- Op Android is er geen koppeling met een bestand: Chrome vergeet daar bij elk herstarten de toestemming.
- Een bestand koppelen kan niet op een iPhone/iPad (Apple laat het niet toe). Staat de automatische back-up uit en
  is je laatste back-up meer dan 14 dagen oud, dan herinnert de app je eraan bij het openen, met een knop om meteen
  een back-up te maken.
- Elk toestel heeft zijn eigen voorraad, tenzij je **synchroniseren tussen toestellen** aanzet (zie hieronder).
  Eenmalig overzetten kan ook: Instellingen → **Back-up downloaden**, en op het andere toestel **Back-up terugzetten**.
- Maak af en toe een back-up. Verwijder je de app of wis je de websitegegevens, dan is de voorraad weg.
- Bij het terugzetten zie je eerst hoeveel producten, recepten en boodschappen in de back-up zitten.
  Op het voorraadscherm staat daarna alleen wat binnenkort op moet; zoek een product om de rest te zien.
- Een back-up uit de vorige versie (de app met voorraad.db) kun je proberen terug te zetten; lukt het niet, laat het weten.
- Welke versie een toestel heeft, zie je onderaan bij Instellingen ("Versie …").

## Synchroniseren tussen toestellen

Houd je voorraad, boodschappen, recepten en planning gelijk op je telefoon, tablet en laptop. Het werkt zoals de
synchronisatie van DuckDuckGo:

- Je koppelt toestellen met een **geheime code** (32 tekens, ook als QR-code). Er is geen account, e-mail of wachtwoord.
- Alles wordt **op het toestel zelf versleuteld** met die code (AES-256). De code zelf gaat nooit naar de server.
- De server bewaart alleen het versleutelde pakket. Wie de server beheert (ook Cloudflare), kan je gegevens niet lezen.
- De server is van jou: een gratis Cloudflare Worker op je eigen account (map `sync-server`).

### Eenmalig: de server plaatsen (±15 minuten)

1. Maak een gratis account op https://dash.cloudflare.com/sign-up en bevestig je e-mailadres.
2. Klik in Cloudflare links op **Workers & Pages** (bij sommige accounts onder **Compute**). Vraagt Cloudflare om een
   *subdomein* voor workers.dev te kiezen, kies er dan een (bv. je naam). Rechts op die pagina staat je **Account ID**:
   kopieer het.
3. Klik rechtsboven op je profiel → **My Profile** → **API Tokens** → **Create Token**. Kies bij de sjabloon
   **Edit Cloudflare Workers** op **Use template**. Kies bij *Account Resources* je account en bij *Zone Resources*
   **All zones**. Klik **Continue to summary** → **Create Token** en kopieer de token (je ziet hem maar één keer).
4. Ga in GitHub naar je repository → **Settings** → **Secrets and variables** → **Actions** →
   **New repository secret**. Maak er twee:
   - naam `CLOUDFLARE_API_TOKEN`, met de token van stap 3;
   - naam `CLOUDFLARE_ACCOUNT_ID`, met het Account ID van stap 2.
5. Ga naar het tabblad **Actions** → links **Synchronisatieserver plaatsen** → **Run workflow** → **Run workflow**.
   Na een minuut staat er een groen vinkje. De actie zet het adres van je server (bv.
   `https://voorraad-sync.jouwnaam.workers.dev`) vanzelf in `sync-adres.js`; de app kent het daarna op elk toestel.
   Open je dat adres in de browser, dan zie je: *deze synchronisatieserver voor Voorraadbeheer werkt*.

Zonder GitHub-actie kan het ook met de opdrachtregel: `cd sync-server` en `npx wrangler deploy`. Vul het adres dan in
`sync-adres.js` in, of typ het in de app (er verschijnt een veld zolang `sync-adres.js` leeg is).

Het gratis abonnement van Cloudflare is ruim genoeg: 100.000 verzoeken per dag, en je gegevens nemen (gecomprimeerd)
meestal minder dan 1 MB in.

### Toestellen koppelen

1. Op je eerste toestel: Instellingen → **Synchroniseren tussen toestellen** → **Synchronisatie aanzetten**.
   Je ziet een QR-code en de code (bv. `D09C-QAQQ-…`).
2. Op elk ander toestel: Instellingen → **QR-code scannen** en richt de camera op de QR-code van je eerste toestel
   (de app vraagt de eerste keer toestemming voor de camera). Of kies **Koppelen met een code** en typ de code
   (hoofdletters, streepjes en spaties maken niet uit).
   Scan met de knop in de app, niet met de gewone camera-app: op een iPhone opent die de code in Safari in plaats van in de app.
3. Staan er op het nieuwe toestel al gegevens, dan kies je: **Samenvoegen** (alles van beide toestellen houden; wat op
   beide stond, kan dubbel staan) of **Vervangen** (het nieuwe toestel krijgt de gegevens van de andere).

Later nog een toestel koppelen: Instellingen → **Toestel koppelen** toont de code opnieuw.

### Hoe het werkt

- Na elke wijziging (na ±1,5 seconde), bij het openen van de app en elke halve minuut zolang de app open staat,
  haalt de app op wat nieuw is, voegt het samen met dit toestel en stuurt het resultaat terug.
- Zonder internet werk je gewoon verder; je wijzigingen gaan mee zodra er weer verbinding is.
- Wijzig je op twee toestellen tegelijk, dan gaat er niets verloren: elke wijziging wordt apart samengevoegd.
  Op de laptop de hoeveelheid melk en op de telefoon de plaats aangepast? Beide blijven. Alleen als je hetzelfde veld van
  hetzelfde product op twee toestellen anders invult voordat ze synchroniseerden, wint het toestel dat als laatste synchroniseert.
  Een product dat op het ene toestel verwijderd en op het andere gewijzigd werd, blijft staan.
- Per toestel (niet gesynchroniseerd): de automatische back-up (aan/uit), de laatste back-up en het bestand bij
  *Bewaren in een bestand*.
- **Houd de code geheim**: wie ze heeft, kan je gegevens lezen. Bewaar ze ook op een veilige plek (bv. in je
  wachtwoordbeheerder): ben je al je toestellen kwijt, dan haal je met de code alles terug op een nieuw toestel.
- **Stoppen**: Instellingen → **Stoppen**. Je gegevens blijven op het toestel. Kies je daarna ook **Ook wissen**, dan
  wordt alles van de server gewist en stoppen ook je andere toestellen (hun gegevens blijven wel staan).

### Moet ik opnieuw koppelen?

Nee. Je koppelt een toestel één keer; de koppeling blijft, ook na het sluiten van de app, het herstarten van het
toestel en een nieuwe versie van de app. Alleen in deze gevallen koppel je opnieuw:

- **De opslag van de app is gewist** (app verwijderd, websitegegevens gewist, nieuw toestel). De koppeling en de gegevens
  op dat toestel zijn dan weg; koppel opnieuw met de code en alles komt terug van de server.
- **Iemand koos Stoppen → Ook wissen**: alle toestellen stoppen. Zet het opnieuw aan; je krijgt een nieuwe code.
- **Je koos zelf Stoppen** op een toestel: alleen dat toestel stopt.

Op een iPhone/iPad: gebruik de app vanaf het beginscherm, niet in Safari. Safari wist de gegevens van een website die
je een week niet geopend hebt; een app op het beginscherm niet.

## Een nieuwe versie zetten

Upload de gewijzigde bestanden opnieuw naar dezelfde repository. Verhoog in `sw.js` het
nummer in `VERSIE` (bv. `voorraad-v33`) en in `app.js` hetzelfde nummer in `APP_VERSIE`. Toestellen met internet krijgen
de nieuwe versie dan meteen bij het volgende openen.

## Afbeeldingen in de handleiding

De handleiding toont schermafbeeldingen van de app (map `handleiding/`). Verandert het uiterlijk van de app, maak ze dan
opnieuw met `node scripts/handleiding-afbeeldingen.cjs` (vereist Playwright). Het script vult de app met voorbeeldgegevens
en fotografeert de schermen uit `scripts/handleiding-stappen.cjs`. Een nieuwe afbeelding zet je ook in de lijst in `sw.js`,
zodat ze zonder internet werkt. `test/handleiding.test.cjs` controleert dat elke afbeelding bestaat, in de app getoond
wordt en in de pdf komt.

## Automatische knoppentest

Bij elke wijziging op GitHub klikt een test (`test/knoppen.test.cjs`) automatisch op álle knoppen van de app,
ook op nieuwe knoppen. Werkt een knop niet (een fout, of er gebeurt niets), dan zie je bij de wijziging een
rood kruisje in plaats van een groen vinkje (tabblad **Actions**). Zet dan geen nieuwe versie online.

## Automatische test: bewaren in een bestand

`test/bestand.test.cjs` controleert dat het gekozen bestand meteen gevuld wordt en bij elke wijziging bijgewerkt,
dat de koppeling blijft na het herstarten, dat alles terugkomt na het wissen van de app-gegevens, het opnieuw
vragen van toestemming, "Stoppen", en de back-upherinnering in browsers zonder bestandskiezer.

## Automatische test: synchroniseren

`test/sync.test.cjs` start de echte servercode lokaal en controleert het samenvoegen, dat op de server alleen onleesbare
gegevens staan, koppelen met de code en via de QR-link, gelijktijdige wijzigingen op twee toestellen, een verkeerde code,
en stoppen en wissen.

## Automatische recepttest

`test/recepten.test.cjs` controleert bij elke wijziging of recepten uit pdf's goed ingelezen worden
(twee kolommen, kolommen die op de volgende pagina doorlopen, afgebroken ingrediëntregels, voedingswaarden, …).
De recepten in die test zijn verzonnen, maar hebben dezelfde opmaak als echte pdf's die eerder misliepen.
Wordt een pdf niet goed ingelezen, dan wordt die opmaak na de oplossing aan de test toegevoegd,
zodat hetzelfde probleem niet terugkomt.
