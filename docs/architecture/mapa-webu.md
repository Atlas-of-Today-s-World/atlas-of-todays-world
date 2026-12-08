# Mapa webu: objekty, vztahy a navigace

> Část architektonické dokumentace Atlas of Today's World — přehled a mapa kapitol
> v [`ARCHITEKTURA.md`](../../ARCHITEKTURA.md). Tahle stránka je určená pro prezentaci
> projektu a pro editory, kteří plní obsah: co na webu existuje, jak spolu věci
> souvisejí, kde se vyplňují (admin) a kde se zobrazují. Vztahy jsou odvozené
> z kódu a databáze (stav říjen 2026); u každého objektu je tabulka v DB.

## 1. Navigace návštěvníka

Web stojí na glóbu. Mapové stránky (země, region, novinka) se otevírají
jako panel nad glóbem; stránky „na celou šířku" (seznam témat, téma, globální téma
a jejich seznam, Atlas Patrons…)
zmenší glóbus do okénka vlevo dole, kterým se dá vrátit zpět.

```mermaid
flowchart TD
  Home["Glóbus (domovská stránka /)"]
  Home --> M1["Režim Countries"]
  Home --> M2["Režim Regions"]
  Home --> M3["Režim Global issues<br/>(nabídka témat pod přepínačem)"]
  Home --> Metrics["World metrics<br/>/view/[indicator]"]
  Home --> Featured["Nejnovější hesla<br/>(pod vyhledáváním, jen desktop)"]
  Home --> Search["Vyhledávání /search"]

  M1 --> Country["Panel země /country/[slug]<br/>údaje země + profil<br/>+ regionální profil pod zemí"]
  M2 --> Region["Portrét regionu /region/[slug]"]
  M3 --> Issue["Globální téma /global-issue/[slug]<br/>stránka na celou šířku jako téma<br/>(v okénku glóbu svítí jeho země)"]
  Country -->|"View the whole region"| Region
  Region -->|"země regionu"| Country
  Issue -->|"zapojené země"| Country

  Country --> Topic
  Region --> Topic
  Issue -->|"Subtopics = jeho témata"| Topic
  Featured --> Subtopic

  Topics["Seznam témat /topics<br/>filtry: země · region · globální téma + fulltext"] --> Topic
  Issues["Seznam globálních témat /global-issues<br/>filtry: země · region · vlastní region + hledání"] --> Issue
  M3 -.->|"All global issues"| Issues
  Country -.->|"See all topics"| Topics
  Region -.-> Topics

  Topic["Téma /topics/[slug]<br/>kategorie: Living Conditions · Society ·<br/>Politics & International Relations · Historical Roots"]
  Topic --> Subtopic["Podtémata (kapitoly)<br/>/topics/[slug]#topic-N"]
  Topic --> LearnMore["Learn more: dlaždice se zdroji<br/>/topics/[slug]#learn-…"]
  Topic --> TopicFaq["FAQ tématu"]
  Topic --> Author["Autor /authors/[slug]"]

  Region --> Portrait["Sekce profilu: Timeline · témata po kategoriích<br/>(karusely) · Maps & charts (Datawrapper, Flourish, OWID, World Bank) ·<br/>News · Learn more · FAQ · výzva Atlas Patrons"]
  Issue --> Portrait
  Country --> Portrait
  Issue -.->|"jen globální téma"| KeyInd["Key indicators (data)"]

  News["Novinky /news"] --> NewsItem["Novinka /news/[slug]"]

  Country -.->|"málo / žádná témata"| Invite{{"Pozvánka: Write a topic · Support the Atlas"}}
  Region -.-> Invite
  Topics -.-> Invite
  Invite --> Volunteer
  Invite --> Patrons

  Patrons["Atlas Patrons /membership<br/>dar → checkout → thank-you · manage"]
  Volunteer["Dobrovolní editoři /membership#volunteer<br/>(formulář, ?topic= předvyplní místo)"]
  Newsletter["Newsletter /newsletter (Mailchimp)"]
  Newsletter --> Patrons
  Newsletter --> Volunteer
  About["O projektu /about · Privacy · Terms · Accessibility"]
  Careers["Kariéra /careers → pozice /careers/[slug]<br/>(přihláška: jméno, e-mail, CV, zpráva)"]
  Explainers["Explainery /explainers → otázka /explainers/[slug]<br/>(krátká odpověď, mapa, klíčová fakta → profil země a regionu)"]
```

Hlavní menu: Topics, News (jen když je zapnutý přepínač `news` ve feature flags), About,
Support the Atlas, Atlas Patrons. Patička: Newsletter a právní stránky.

## 2. Obsahový model (databáze)

Zjednodušeno na vztahy, které editor potřebuje znát; technické tabulky (účty, role,
audit, rate limity) jsou v kapitole [Databáze](05-databaze.md).

```mermaid
erDiagram
  regions ||--o{ countries : "region_slug"
  special_regions ||--o{ special_region_countries : "special_slug"
  countries ||--o{ special_region_countries : "country_iso3"

  entries ||--o{ entry_chapters : "podtémata"
  entries ||--o{ learn_more_tiles : "dlaždice Learn more"
  learn_more_tiles ||--o{ resources : "tile_id"
  learn_more_tiles ||--o{ entry_tile_notes : "vlastní text dlaždice"
  entries ||--o{ entry_faq : "FAQ tématu"
  entries }o--o{ countries : "entry_countries"
  regions ||--o{ entries : "region_slug"
  special_regions ||--o{ entries : "special_slug"
  authors ||--o{ entries : "author_id"
  topic_templates ||--o{ topic_template_tiles : "vzor dlaždic"
  topic_templates ||--o{ entries : "template_id"

  regions ||--o{ timeline_events : "Timeline"
  special_regions ||--o{ timeline_events : "Timeline"
  countries ||--o{ timeline_events : "Timeline"
  entries ||--o{ timeline_events : "Timeline (téma)"
  regions ||--o{ visuals : "Maps & charts"
  special_regions ||--o{ visuals : "Maps & charts"
  entries ||--o{ visuals : "Maps & charts (téma)"
  entry_chapters ||--o{ visuals : "Maps & charts (podtéma)"
  regions ||--o{ faq_items : "FAQ"
  special_regions ||--o{ faq_items : "FAQ"
  regions ||--o{ resources : "Learn more portrétu"
  special_regions ||--o{ resources : "Learn more portrétu"
  regions ||--o{ portrait_metrics : "Key indicators"
  special_regions ||--o{ portrait_metrics : "Key indicators"

  indicators ||--o{ indicator_values : "hodnoty"
  countries ||--o{ indicator_values : "country_iso3"
```

### 2.1 Místa: země, regiony, globální témata

| Objekt | Tabulka | Kde se plní | Poznámka |
|---|---|---|---|
| Region | `regions` | Admin → Regions & countries | Úvod, hero foto, timeline nadpis, `portrait_status` (`populated` = napsaný, `skeleton` = šedý „v přípravě" s výzvou k podpoře). |
| Země | `countries` | Admin → Regions & countries → země | Patří do jednoho regionu (`region_slug`); profil `profile_html`, tagline, doporučené ukazatele. |
| Globální téma (Global issue) | `special_regions` (`kind = 'issue'`) | Admin → Global issues (`/admin/global-issues`) | Skupina zemí přes `special_region_countries` (např. Migration, War in Ukraine). `kind = 'region'` je vlastní skupina zemí. Přehled všech globálních témat je `/global-issues` (v hlavním menu hned za Topics); téma se k celému regionu či vlastnímu regionu přiřadí v adminu tlačítkem „Add its countries" (uloží se pořád jen členské země). |
| Vlastní mapová oblast | `map_areas` | Admin → Custom map areas | Polygon na mapě, téma se k ní může vázat (`entries.area_id`). |
| Ukazatel (World metrics) | `indicators` + `indicator_values` | Admin → Map data layers | Hodnoty po zemích a letech; barvení glóbu `/view/[indicator]`, karty v panelu země. |

### 2.2 Témata a podtémata

**Téma** je řádek `entries` s `kind = 'entry'` (stejná tabulka drží i novinky, `kind = 'news'`).
Plní se v Admin → Topics & news, schvaluje v Admin → Approvals.

| Část tématu | Tabulka | Co to je |
|---|---|---|
| Téma | `entries` (`kind = 'entry'`) | Titulek, shrnutí a body shrnutí, obálka, autor, kategorie, SEO. Stav `draft` → `pending` (ke schválení) → `published`; `planned` = ohlášené, zatím nenapsané (v portrétu šedé). |
| Kategorie | `entries.category` | V DB pět kategorií novinek; portrét je skládá do čtyř skupin: Living Conditions, Society, **Politics & International Relations** (= Political System + International Relations), Historical Roots. |
| Podtémata (kapitoly) | `entry_chapters` | Dlaždice s fotkou v levé části tématu, každá s textem, shrnutím a volitelně audiem. Max. 12 na téma. Odkaz `#topic-N`. |
| Learn more | `learn_more_tiles` → `resources`, `entry_tile_notes` | Dlaždice se zdroji (videa, přednášky, články, vzdělávací zdroje, statistiky…); každé téma má vlastní sadu zkopírovanou ze **šablony** (`topic_templates`, Admin → Topic templates). Dlaždice nese odkazy (`resources.tile_id`) a/nebo vlastní text. |
| FAQ tématu | `entry_faq` | Otázky a odpovědi na konci tématu (i pro vyhledávače). |
| Autor | `authors` | Profil s fotkou, bio a positionality; stránka `/authors/[slug]`. Admin → Author profiles. |
| Nejnovější hesla | `home_settings` | Dlaždice nejnovějších publikovaných hesel na glóbu pod vyhledáváním, jen na počítači a tabletu; počet 1–6 nastavuje Admin → Home page. |

**Kde se téma ukáže** (stejné pravidlo počítá i čísla na glóbu, `features/topics/map-counts.ts`):

- u **země**, když je země v `entry_countries`, nebo je téma přiřazené jejímu regionu
  (`region_slug`) či globálnímu tématu, do kterého země patří (`special_slug`);
- u **regionu**, když má téma jeho `region_slug` nebo je u některé jeho země;
- u **globálního tématu**, když má téma jeho `special_slug`;
- `entries.map_layers` (countries / regions / issues) určuje, ve kterých režimech glóbu
  se téma počítá — např. regionální téma jen v režimu Regions.

Obsah se píše **po regionech** (dnes Middle East, brzy Eastern Europe) a připíná se na
jejich země; místa bez témat ukazují pozvánku „Write a topic" (formulář dobrovolného
editora s předvyplněným místem) a „Support the Atlas".

### 2.3 Portrét regionu a globálního tématu

Jedna komponenta `Portrait` pro region i globální téma; nenapsané sekce jsou šedé
s výzvou k podpoře (ne skryté).

| Sekce | Tabulka | Vazba |
|---|---|---|
| Key indicators | `portrait_metrics` (karty se zdrojem; u regionu jen ony, žádné dopočtené průměry) | `region_slug` / `special_slug` |
| Timeline | `timeline_events` (rich text + zdroje; nadpis `timeline_title` / `timeline_subtitle` u vlastníka) | právě jeden z `region_slug` / `special_slug` / `country_iso3` / `entry_id` |
| Témata po kategoriích | `entries` | viz 2.2 (včetně `planned`) |
| Maps & charts | `visuals` (embed z povolených poskytovatelů, obrázek, vlastní mapa) | právě jeden z `region_slug` / `special_slug` / `entry_id` / `chapter_id` (`owner_kind`) |
| News | `entries` (`kind = 'news'`) | země / region |
| Learn more | `resources` (`kind`) | `region_slug` / `special_slug` |
| FAQ | `faq_items` | `region_slug` / `special_slug` |
| Země | `countries` / `special_region_countries` | — |

Infografiky patří **k portrétu** (regionu / globálnímu tématu). Timeline má vlastní
editor (`features/timelines`, uložení `replace_timeline()`) a jednu veřejnou komponentu
`components/portrait/Timeline` — u regionu (i v regionálním profilu pod zemí), globálního
tématu, země (nad regionálním profilem) a tématu (po úvodu); země a téma bez událostí
timeline nezobrazují. Obsah ze starého webu: `scripts/webflow/import-portraits.mjs`
(workflow *Import portraits*).

### 2.4 Podpora a komunita

| Objekt | Tabulka | Kde se plní / čte |
|---|---|---|
| Atlas Patrons (členství, dary) | `memberships` | Veřejně `/membership` → checkout → thank-you, `/membership/manage`; Admin → Patron memberships. |
| Dobrovolní editoři | `volunteer_applications`, `volunteer_settings` | Formulář na `/membership#volunteer`; Admin → Volunteer editors. |
| Newsletter | — (Mailchimp) | `/newsletter`, double opt-in mimo naši DB. |
| Explainery (otázky ze zpráv) | `explainers` (mapa = HTML vizuál z `visuals`) | Veřejně `/explainers` (publikované + plánované otázky „Seeking authors“, filtry region · druh) a `/explainers/[slug]` (krátká odpověď, infografika, klíčová fakta, zdroje, „Want the full picture?“); Admin → Explainers (sekce `news`). |
| Kariéra (pozice a přihlášky) | `job_positions`, `job_applications`, bucket `job-applications` (soukromý, CV) | Veřejně `/careers` (otevřené pozice) a `/careers/[slug]` (profil + formulář s CV); Admin → Careers (pozice: sekce `site` nebo `users`) a Careers → Applications (jen `users`, CV přes krátký podepsaný odkaz). |

## 3. Admin

| Oblast | Cesta | Co spravuje |
|---|---|---|
| Overview | `/admin` | přehled |
| Topics & news | `/admin/content` | témata i novinky (`entries`), podtémata, Learn more, FAQ, SEO, jazykové verze, náhled |
| Approvals | `/admin/approvals` | schvalování `pending` → `published` |
| Author profiles | `/admin/authors` | `authors` |
| Topic templates | `/admin/topic-templates` | `topic_templates`, `topic_template_tiles` |
| Home page | `/admin/home` | `home_settings` |
| URL redirects | `/admin/redirects` | `redirects` |
| Regions & countries | `/admin/regions` | `regions`, `countries`, portrét regionu (timeline, infografiky, FAQ, zdroje, metriky) |
| Global issues | `/admin/global-issues` | `special_regions` (global issues i vlastní regiony — skupiny zemí) a jejich portrét |
| Map data layers | `/admin/data` | `indicators`, `indicator_values` |
| Custom map areas | `/admin/areas` | `map_areas` |
| Map appearance | `/admin/appearance` | `site_theme` |
| Accounts & invitations, Roles & permissions | `/admin/accounts`, `/admin/roles` | účty, pozvánky, role (viz [Autentizace a role](06-autentizace-role.md)) |
| Volunteer editors | `/admin/volunteers` | přihlášky dobrovolníků |
| Explainers | `/admin/explainers` | `explainers` (otázky na `/explainers`) |
| Careers | `/admin/careers`, `/admin/careers/applications` | `job_positions` (pozice na `/careers`), `job_applications` + CV |
| Patron memberships | `/admin/members` | `memberships` |

## Stav k 7. 10. 2026 (po schůzce s týmem Atlasu)

- **Regionální profil pod zemí:** obsah se píše za region a zobrazí se pod každou jeho
  zemí (tmavá hlavička s fotkou regionu, pak stejné sekce jako na stránce regionu —
  `ProfileSections`); zapisuje se jednou, zobrazuje se na obou místech.
- **Bez regionálních dat:** stránka regionu nemá Key indicators (národní data jsou u
  zemí); globální témata data mají.
- **Global issues** místo „Special regions" ve veřejném webu i v administraci (popisky; tabulky,
  URL a klíč sekce `specials` zůstaly); výběr tématu rozsvítí jeho
  země, ostatní zešednou.
- **Stav zpracování**: region je *planned for the future* nebo *completed*
  (`regions.content_progress`, přepínač jedním kliknutím v seznamu regionů v adminu, 2026-10-17).
  Na glóbu ho nesou pilulky regionu i všech jeho zemí — zelená s fajfkou, nebo jantarová
  s kalendářem — s počtem topics regionu; plánované regiony šedé, v portrétu štítek s výzvou
  k podpoře. Globální témata mají dál `content_status` (none / preparing / ready): fajfka nebo
  přesýpací hodiny v bílé pilulce.
- **Maps & charts** u regionů, globálních témat, témat i podtémat (ADR-027): v adminu se vloží
  embed kód nebo odkaz (Datawrapper, Flourish, Our World in Data, World Bank), uloží se jen
  ověřená adresa grafu; na webu karusel po jednom se šipkami a tečkami. Vlastní infografika
  jako HTML kód (do 512 kB, vložit nebo načíst ze souboru) běží izolovaně v sandboxovaném
  rámu z `/api/visual-html/<id>` (ADR-032).
- **Write a topic** vede na formulář dobrovolných editorů s předvyplněným místem.
- **Globální téma na celou šířku (16. 10. 2026, ADR-028):** stránka jako téma — fotka s drobečky
  Atlas › Global issues, titulek, shrnutí, Share, země, Key indicators, „Subtopics" (témata přiřazená
  v adminu v bloku *Articles in this group*), pak timeline, Maps & charts, zdroje, FAQ; glóbus v okénku.
