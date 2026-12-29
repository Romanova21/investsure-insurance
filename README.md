# Investsure Financial Inc. — insurance site (insurance.investsure.ca)

The insurance line of Investsure Financial Inc., Winnipeg, Manitoba, as a
separate static site on its own subdomain. Plain HTML, one CSS file, one small
JavaScript file. No server code, no database, no build step. Whatever is in this
folder is the whole site.

The mortgage site (www.investsure.ca) lives in its own repository and keeps its
own look. This site deliberately uses a different palette (teal, sand, coral)
and different fonts (Outfit, Inter) so the two lines read as two products of
the same company.

## Files

| File | What it is |
|---|---|
| `index.html` | Buy online: hero, "Which plan fits?" helper, the seven plans, before you buy, why through us, compliance line |
| `advice/index.html` | List of the four advice pages |
| `advice/life.html`, `advice/illness.html`, `advice/travel.html`, `advice/visitors.html` | Advice pages, one topic each |
| `about.html` | Who we are, how it works, licence and complaints, contact (`#contact`) |
| `insurance.css`, `insurance.js` | Shared styles and behaviour (mobile menu, plan helper) |
| `investsure-logo.png` | Logo, also used as the favicon |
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
