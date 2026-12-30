# Investsure Financial Inc. — insurance site (insurance.investsure.ca)

The insurance line of Investsure Financial Inc., Winnipeg, Manitoba, as a
separate static site on its own subdomain. Plain HTML, one CSS file, one small
JavaScript file. No server code, no database, no build step. Whatever is in this
folder is the whole site.

The mortgage site (www.investsure.ca) lives in its own repository and keeps its
own look. This site uses the Investsure navy and lime green of the illustration
pack on a warm sand background, and different fonts (Outfit, Inter), so the two
lines read as two products of the same company.

## Files

| File | What it is |
|---|---|
| `index.html` | Buy online: hero, "Which plan fits?" helper, the seven plans, before you buy, why through us, compliance line |
| `advice/index.html` | List of the four advice pages |
| `advice/life.html`, `advice/illness.html`, `advice/travel.html`, `advice/visitors.html` | Advice pages, one topic each |
| `about.html` | Who we are, how it works, licence and complaints, contact (`#contact`) |
| `privacy.html` | Privacy notice: the site collects no personal data itself, quotes are computed in the browser, purchases happen on the insurer's site, PIPEDA; linked from every footer (draft for owner review) |
| `404.html` | Not-found page in site style with links to the three home pages; root-relative links, the GitHub Pages path prefix is added by a script |
| `quotes/index.html` | Compare prices: two product tabs (travel outside Canada; visitors to Canada and Super Visa), a price card per insurer, worked out in the browser |
| `quotes/engine.js` | The quote engine: pure functions, no DOM, no network (`quoteTravelOutside`, `quoteVisitorsCanada`, `compare`) |
| `quotes/insurers.json` | Registry of insurer products: which are live, which rate file, which agent link |
| `quotes/rates/*.json` | One rate table per insurer product, transcribed from the insurer's published rate sheet |
| `quotes/engine.test.mjs` | Hand-computed test cases; run `node --test quotes/engine.test.mjs` |
| `insurance.css`, `insurance.js` | Shared styles and behaviour (mobile menu, plan helper); `insurance.js` reads its texts from `window.I18N` |
| `ru/`, `uk/` | Russian and Ukrainian versions of every page, same folder layout as the root (see "Languages") |
| `i18n/en.js`, `i18n/ru.js`, `i18n/uk.js` | The strings the scripts show (helper results, quote page labels, engine messages), one file per language |
| `i18n/GLOSSARY.md` | en / ru / uk terminology; the reference for any new text |
| `scripts/check_i18n.mjs` | Quality gate: the three versions of every page have the same ids, anchors, links and images, correct hreflang, no untranslated English |
| `scripts/browser_check.mjs` | Headless Chromium: every page in every language renders, the helper and the calculator work, no console errors |
| `investsure-logo.png`, `investsure-logo-300.png` | Logo: the original (811 px) for og:image, JSON-LD and the favicon; the 300 px version (5 KB) in the header and footer of every page |
| `img/` | Illustrations (WebP) and small icons (PNG); sources and sizes in `img/CREDITS.md` |
| `robots.txt`, `sitemap.xml`, `llms.txt` | For search engines and AI assistants |
| `CNAME` | Tells GitHub Pages the custom domain: `insurance.investsure.ca` |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

## Languages

English is the default and lives at the root. Russian lives under `ru/` and Ukrainian
under `uk/`, and each folder mirrors the root file for file: `ru/index.html`,
`ru/about.html`, `ru/advice/life.html`, `ru/quotes/index.html`, and the same under `uk/`.
Only HTML is duplicated. Styles, scripts, images, the quote engine, the insurer registry
and the rate tables are shared from the root and referenced with relative paths
(`../insurance.css` from `ru/index.html`, `../../insurance.css` from `ru/advice/life.html`).

Every page carries `<html lang>`, a canonical URL, four `hreflang` links (en, ru, uk and
`x-default` = en), `og:locale`, JSON-LD with `inLanguage`, and a small switcher in the
header (`nav.lang`, "EN · RU · UK") that links to the same page in the other languages.
`sitemap.xml` lists all 24 URLs with `xhtml:link` alternates; `llms.txt` lists the Russian
and Ukrainian pages.

Where the texts live:

- Page text: in the HTML of each language version.
- Texts produced by scripts: `i18n/<lang>.js`, which defines `window.I18N` and is included
  on every page immediately before `insurance.js`. It holds the helper results
  (`I18N.helper`), the quotes page labels and formatting functions (`I18N.quotes`, including
  per-insurer `buyLabel` / `includes` / `notes` that override `quotes/insurers.json`), and the
  quote engine messages (`I18N.engine`, passed to `compare()` as `options.messages`; English
  is `null` because the engine's own `MESSAGES` are English). Money and dates are formatted
  with `toLocaleString(I18N.locale)`: `en-CA`, `ru-RU`, `uk-UA`.
- On the quotes page the form carries `data-base="../../quotes/"` so the script finds
  `insurers.json` and the rate tables, and the module import points at `../../quotes/engine.js`.
- Terminology: `i18n/GLOSSARY.md`. Fixed items (company name, product names, "Super Visa",
  the licence line, address, phone, URLs) are listed there and are never translated.

How to add a page in all three languages:

1. Write the English page at the root (or in `advice/`), with canonical, hreflang (en, ru,
   uk, x-default), `og:locale`, the switcher and the `i18n/en.js` include, copied from a
   neighbouring page.
2. Copy it to `ru/` and `uk/` at the same relative path. Set `<html lang>`, canonical,
   `og:url`, `og:locale`, the switcher links and the script paths (`../i18n/ru.js` or
   `../../i18n/ru.js`), then translate every visible string, `<title>`, meta descriptions,
   alt texts and the JSON-LD `name` / `description` / `headline` fields. Keep ids, anchors,
   links and images identical to the English page.
3. Add the three URLs to `sitemap.xml` (with `xhtml:link` alternates) and the Russian and
   Ukrainian URLs to `llms.txt`; add the page to `PAGES` in both scripts.
4. Run `node scripts/check_i18n.mjs` (must pass) and `node scripts/browser_check.mjs`
   (needs `playwright-core` and a Chromium binary; paths via `PW_CORE` and `CHROME`).

## Deploy

Hosting is GitHub Pages from the `main` branch, root folder. Every push to
`main` is live within a minute or two. Until DNS exists the site is also
reachable at https://romanova21.github.io/investsure-insurance/

DNS (at the registrar of investsure.ca): one record,
`CNAME insurance → romanova21.github.io`. After that, in this repository
Settings → Pages, confirm the custom domain `insurance.investsure.ca` and tick
"Enforce HTTPS" once GitHub has issued the certificate.

## Before launch

Three placeholders are marked `<mark class="todo">` on `index.html` and
`about.html`: the licence holder's name as on the licence, the ICM licence
number, and the links to the insurers' complaint processes. Replace them and
remove the `<mark>` tags.

## Compare prices (`quotes/`)

The page `quotes/index.html` has two products, switched with two large tabs at
the top of the form (deep links `#travel` and `#visitors`; the home-page helper
links to `quotes/index.html#visitors` for visitor answers):

- **Travel outside Canada**: date of birth, trip dates, deductible, tobacco use
  and single or multi-trip.
- **Visitors to Canada and Super Visa**: the visitor's date of birth, coverage
  start and end (or the "Super Visa (1 year)" checkbox, which sets 365 days and
  at least $100,000), amount of insurance ($25,000 / $50,000 / $100,000 /
  $150,000, default $100,000) and deductible per claim ($0 / $100 / $500 /
  $1,000, default $0).

Each shows one card per insurer with the price worked out from that insurer's
published rate table. Everything runs in the browser; the only requests are for
the site's own JSON files, so the page must be opened over http (GitHub Pages
or a local server), not as a file.

Conventions, stated once in `quotes/engine.js`:

- days are inclusive of both dates (1 March to 10 March = 10 days);
- age is the age on the trip (or coverage) start date;
- travel: multipliers apply as base rate × deductible × smoker × companion,
  then one rounding to cents; visitors: price = daily rate × days, no other
  multipliers;
- validation problems throw `QuoteError` with a plain-English message; "not
  available" (multi-trip at 80+, trips longer than the published table,
  visitors aged 80+) is a result with `available: false` and a warning, not an
  error.

Live today:

- GMS TravelStar Emergency Medical, brochure effective 22 August 2024
  (`quotes/rates/gms-travelstar.json`).
- GMS Immigrants & Visitors to Canada, brochure "Rates Effective April 15,
  2025" (`quotes/rates/gms-visitors-canada.json`): daily rate per person by
  age band (Under 18 … 75-79) × amount × deductible, 128 cells, plus the
  brochure's "Daily Rate × 365" column as `annualPrinted`. The test suite
  checks every cell: daily × 365 equals the printed annual figure to the cent
  (all 128 match). Two cells are non-monotonic as printed and kept as printed
  (see `notes` in the file). Ages 80+ are not in the table: the card shows
  "Ask us". The premium may be subject to tax; the page shows pre-tax figures.

Each rate file's `verifiedBy` field says the table was transcribed from the
brochure and the owner should confirm the current rates with the insurer.
Destination Travel Leisure and Destination Visitor to Canada are registered as
placeholders (engine message "quote on the insurer's site"; the card shows
"Quote on the insurer's site" with the insurer's quote link). Rates are not
loaded for them; the client-facing texts carry no internal status wording.

### How the Destination API will plug in

Destination has no published rate sheet; its prices will come from its API.
The plan keeps the page's contract unchanged:

1. **Same result shape.** A Destination adapter returns exactly what
   `quoteTravelOutside` / `quoteVisitorsCanada` return (`premium`, `perDay`,
   `days`, `age`, `ageBand`, `amount`, `deductible`, `available`, `notes`,
   `warnings`, `effectiveDate`, `agentLink`), so `compare()` and the cards need
   no changes. In `quotes/insurers.json` the entry gets `"engine": "api"` and a
   `quoteUrl` instead of a `rateFile`.
2. **No credentials in the repo or the browser.** The API key never appears in
   this repository, in `insurers.json` or in page scripts. The browser calls a
   small server gateway (for example a Cloudflare Worker or a function on the
   mortgage site's host) with the same input object the engine takes; the
   gateway holds the key, calls Destination, maps the response to the result
   shape above and returns it. The gateway logs no personal data beyond what
   the quote needs and accepts requests only from the site's origin.
3. **Graceful fallback.** If the gateway is unreachable or returns an error,
   the card falls back to the muted "Quote on the insurer's site" state with the insurer's
   quote link, exactly as today; the GMS price still shows. Tests for the
   adapter use recorded responses, never live calls.

### How to add an insurer

1. **Rate JSON.** Copy `quotes/rates/gms-travelstar.json` to
   `quotes/rates/<insurer>-<product>.json` and replace every number with the
   insurer's rate sheet. Keep the schema: `ageBands` (min/max age), `classes`
   and `questionnaireFromAge` (if the insurer has no rate classes, use one
   class, e.g. `"classes": ["Standard"]`, `"defaultClass": "Standard"` and a
   `questionnaireFromAge` above any age, e.g. 200), `singleTrip.durationBands`
   with `perDayRates[ageBandId][class]` as one array per class with one number
   per duration band, `singleTrip.deductibleMultipliers`, `multiTrip`
   (`annualRates[ageBandId]` set to `null` where the insurer does not offer
   it), `surcharges.smoker`, `discounts`. Fill the metadata: `insurer`,
   `product`, `productKind`, `sourceDocument`, `effectiveDate`, `agentLink`,
   `verifiedBy`. Put transcription doubts in `notes`.
2. **Registry entry.** Add an object to `insurers` in `quotes/insurers.json`:
   `id` (same as in the rate file), `insurer`, `name`, `productKind`
   (`travel-outside`, `visitors-canada`, `student`, `expat`, `health`),
   `rateFile` (relative to `quotes/`), `agentLink`, `buyLabel`, `includes`
   (three or four short lines for the card), `notes`, and
   `status: "live"`. A placeholder is the same entry with `rateFile: null` and
   `status: "placeholder"`; it shows on the page as a muted card "Quote on
   the insurer's site".
3. **Agent link.** Use the insurer's link with the agent id, the same one used
   on `index.html`, so purchases are attributed to the licensed agent.
4. **Test.** Add three or four hand-computed cases to `quotes/engine.test.mjs`
   (take a cell from the sheet, multiply by days and multipliers by hand) and
   run `node --test quotes/engine.test.mjs`. Then open `quotes/index.html`
   over http and check that the new card appears with the expected number.

A new product kind (for example `student`) also needs an engine function in
`quotes/engine.js` registered in `ENGINES`, the product's `engine` name set in
`products` in `quotes/insurers.json`, a form and a tab on the three quotes
pages, and its strings in `i18n/*.js`. For a visitor-style table (per day by
age band × amount × deductible) copy `quotes/rates/gms-visitors-canada.json`
and reuse `quoteVisitorsCanada`; it reads `ageBands`, `amounts`,
`deductibles`, `dailyRates`, `maxDays`, `superVisa` and
`medicalQuestionsFromAge` from the file.
