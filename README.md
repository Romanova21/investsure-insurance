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
| `quotes/index.html` | Compare prices: one form, a price card per insurer, worked out in the browser |
| `quotes/engine.js` | The quote engine: pure functions, no DOM, no network (`quoteTravelOutside`, `compare`) |
| `quotes/insurers.json` | Registry of insurer products: which are live, which rate file, which agent link |
| `quotes/rates/*.json` | One rate table per insurer product, transcribed from the insurer's published rate sheet |
| `quotes/engine.test.mjs` | Hand-computed test cases; run `node --test quotes/engine.test.mjs` |
| `insurance.css`, `insurance.js` | Shared styles and behaviour (mobile menu, plan helper) |
| `investsure-logo.png` | Logo, also used as the favicon |
| `img/` | Illustrations (WebP) and small icons (PNG); sources and sizes in `img/CREDITS.md` |
| `robots.txt`, `sitemap.xml`, `llms.txt` | For search engines and AI assistants |
| `CNAME` | Tells GitHub Pages the custom domain: `insurance.investsure.ca` |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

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

The page `quotes/index.html` asks for date of birth, trip dates, deductible,
tobacco use and single or multi-trip, then shows one card per insurer with the
price worked out from that insurer's published rate table. Everything runs in
the browser; the only requests are for the site's own JSON files, so the page
must be opened over http (GitHub Pages or a local server), not as a file.

Conventions, stated once in `quotes/engine.js`:

- days are inclusive of both dates (1 March to 10 March = 10 days);
- age is the age on the trip start date;
- multipliers apply as base rate × deductible × smoker × companion, then one
  rounding to cents;
- validation problems throw `QuoteError` with a plain-English message; "not
  available" (multi-trip at 80+, trips longer than the published table) is a
  result with `available: false`, not an error.

Today one insurer is live: GMS TravelStar Emergency Medical, from the brochure
effective 22 August 2024 (`quotes/rates/gms-travelstar.json`). Its
`verifiedBy` field says the table was transcribed from the brochure and the
owner should confirm the current rates with GMS. Destination Travel Leisure and
both Visitors to Canada plans are registered as placeholders without rates.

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
   `status: "placeholder"`; it shows on the page as a muted card "Rates not
   loaded yet".
3. **Agent link.** Use the insurer's link with the agent id, the same one used
   on `index.html`, so purchases are attributed to the licensed agent.
4. **Test.** Add three or four hand-computed cases to `quotes/engine.test.mjs`
   (take a cell from the sheet, multiply by days and multipliers by hand) and
   run `node --test quotes/engine.test.mjs`. Then open `quotes/index.html`
   over http and check that the new card appears with the expected number.

A new product kind (for example `visitors-canada`) also needs an engine
function in `quotes/engine.js` registered in `ENGINES`, and the product's
`engine` name set in `products` in `quotes/insurers.json`. Visitor plans are
usually priced per day by age band and sum insured rather than by trip-length
band, so that engine will take `sumInsured` as an input.
