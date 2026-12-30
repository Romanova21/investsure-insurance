#!/usr/bin/env node
/* i18n quality gate for insurance.investsure.ca.
   Usage: node scripts/check_i18n.mjs [--verbose]
   For every page triple (en at the root, ru/, uk/):
     - same set of id attributes and of in-page anchor targets;
     - same external links (http/https/mailto/tel), same count, identical URLs, except that WhatsApp links
       carry a prefilled text in the page language and main-site home links open /ru/ or /uk/ (WHATSAPP,
       MAINSITE below: exact URL per language, checked separately);
     - og:image / twitter:image point at the shared 1200x630 preview with width, height and a translated alt;
     - same number of <img> and the same image files (shared from the root, never copied);
     - every relative href/src resolves to an existing file; every #fragment exists in its target page;
     - <html lang>, canonical, the four hreflang links (en, ru, uk, x-default), og:locale, the
       i18n/<lang>.js include before insurance.js, data-base + engine import on the quotes page;
     - JSON-LD parses and carries inLanguage of the page;
     - no untranslated English in ru/uk: a run of 6+ consecutive ASCII words in visible text
       (outside <script>/<style>/comments and href/src/class/style attributes; alt, aria-label,
       title and meta content ARE checked) fails, except known fixed names (ALLOW below);
     - lists the longest remaining Latin-script fragments per language for a human look.
   Exit code 1 on any failure. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://insurance.investsure.ca/";
const VERBOSE = process.argv.includes("--verbose");
const LANGS = ["en", "ru", "uk"];
const PAGES = [
  { file: "index.html", canon: "" },
  { file: "about.html", canon: "about.html" },
  { file: "privacy.html", canon: "privacy.html" },
  { file: "advice/index.html", canon: "advice/index.html" },
  { file: "advice/life.html", canon: "advice/life.html" },
  { file: "advice/illness.html", canon: "advice/illness.html" },
  { file: "advice/travel.html", canon: "advice/travel.html" },
  { file: "advice/visitors.html", canon: "advice/visitors.html" },
  { file: "quotes/index.html", canon: "quotes/" }
];
/* Fixed names that legitimately stay in English on ru/uk pages */
const ALLOW = [
  "Investsure Financial Inc.", "Investsure Financial", "Insurance Council of Manitoba", "Life and Accident & Sickness",
  "Destination Travel Group Inc.", "Destination Travel Group", "Group Medical Services", "GMS TravelStar",
  "TravelStar Emergency Medical and Trip Cancellation", "TravelStar Emergency Medical", "Immigrants & Visitors to Canada",
  "Visitor to Canada", "Travel Leisure Plan", "International Student Plan", "Expat Essential", "Super Visa",
  "Campbell St., Winnipeg, MB", "Outfit", "Inter", "Star, Select+, Select, Standard+, Standard"
];
/* Footer .social links per language (main site: knowledge/SOCIAL_LINKS_2026-12-30.md): exact URLs, this order; English has no Facebook */
const SOCIAL = {
  en: ["https://www.instagram.com/investsure.ca/", "https://www.facebook.com/investsure"],
  ru: ["https://www.instagram.com/mortgage_ca_rus/", "https://www.facebook.com/profile.php?id=61597585591100"],
  uk: ["https://www.instagram.com/mortgage_ca/", "https://www.facebook.com/profile.php?id=61597650268198", "https://facebook.com/groups/883407731067248", "https://t.me/MortgageBrokerCA"]
};
/* Links that differ by language on purpose. Every WhatsApp link carries a prefilled greeting in the page language
   (exact URL per language); every link to the main site's home opens the home in the page language.
   For the English-parity comparison both are reduced to their language-free form (parity()), so a page cannot
   drop or add such a link without failing; the per-language URL itself is checked separately. */
const WHATSAPP = {
  en: "https://wa.me/12042991277?text=Hello%20Investsure%20Financial%20Inc.%2C%20I%20have%20a%20question%20about%20travel%20or%20visitor%20insurance.",
  ru: "https://wa.me/12042991277?text=" + encodeURIComponent("Здравствуйте, Investsure Financial Inc. У меня вопрос по страховке для поездки или для гостей Канады."),
  uk: "https://wa.me/12042991277?text=" + encodeURIComponent("Доброго дня, Investsure Financial Inc. Маю питання щодо страховки для подорожі або для гостей Канади.")
};
const MAINSITE = { en: "https://www.investsure.ca/", ru: "https://www.investsure.ca/ru/", uk: "https://www.investsure.ca/uk/" };
const parity = (u) => u.startsWith("https://wa.me/") ? "https://wa.me/12042991277" : /^https:\/\/www\.investsure\.ca\/(ru|uk)\/$/.test(u) ? MAINSITE.en : u;

const failures = [];
const fail = (m) => failures.push(m);
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const langFile = (lang, file) => (lang === "en" ? file : `${lang}/${file}`);
const langUrl = (lang, canon) => SITE + (lang === "en" ? "" : lang + "/") + canon;

function attrs(tag) {
  const out = {};
  const re = /([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m; while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? "";
  return out;
}
function allTags(html) {
  const re = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g; const out = []; let m;
  while ((m = re.exec(html))) out.push({ name: m[1].toLowerCase(), raw: m[0], attrs: attrs(m[0]) });
  return out;
}
function decode(s) { return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " "); }

function analyse(lang, page) {
  const file = langFile(lang, page.file);
  if (!exists(file)) { fail(`${file}: missing`); return null; }
  const html = read(file);
  const dir = path.posix.dirname(file);
  /* tags are taken from the markup only: HTML built inside <script> (e.g. href="' + esc(link) + '") is JS, not a link.
     The footer .social block differs by language on purpose and is checked against SOCIAL instead of English parity. */
  const socialBlock = (html.match(/<div class="social">[\s\S]*?<\/div>/) || [""])[0];
  const social = [...socialBlock.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
  const tags = allTags(html.replace(socialBlock, "").replace(/<script\b[\s\S]*?<\/script>/gi, ""));
  const ids = new Set(tags.map(t => t.attrs.id).filter(Boolean));
  const anchors = new Set(), external = [], images = [], relLinks = [];
  for (const t of tags) {
    const href = t.attrs.href, src = t.attrs.src;
    for (const [kind, v] of [["href", href], ["src", src]]) {
      if (v === undefined || v === "") continue;
      if (/^(https?:)?\/\//.test(v) || /^(mailto|tel):/.test(v)) { if (kind === "href" && t.name === "a") external.push(v); continue; }
      if (v.startsWith("#")) { anchors.add(v.slice(1)); continue; }
      if (v.startsWith("data:")) continue;
      const [p, frag] = v.split("#");
      const resolved = path.posix.normalize(path.posix.join(dir, p.split("?")[0]));
      relLinks.push({ v, resolved, frag, tag: t.name });
      if (t.name === "img") images.push(resolved);
    }
  }
  // JSON-LD
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
  return { lang, page, file, html, tags, ids, anchors, external, images, relLinks, ld, social };
}

/* ---------- visible text extraction for the English-run heuristic ---------- */
function visibleText(html) {
  let s = html.replace(/<script\b[\s\S]*?<\/script>/gi, "\n").replace(/<style\b[\s\S]*?<\/style>/gi, "\n").replace(/<!--[\s\S]*?-->/g, "\n");
  s = s.replace(/<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (all, name, rest) => {
    const a = attrs(all);
    const bits = [];
    for (const k of ["alt", "aria-label", "title", "placeholder", "label"]) if (a[k]) bits.push(a[k]);
    if (name === "meta" && a.content && /^(description|og:title|og:description|twitter:title|twitter:description)$/.test(a.name || a.property || "")) bits.push(a.content);
    return "\n" + bits.join("\n") + "\n";
  });
  return decode(s);
}
const WORD = /^[A-Za-z][A-Za-z'’\-]*[,.;:!?)]*$|^\([A-Za-z][A-Za-z'’\-]*[,.;:!?)]*$/;
function englishRuns(text, min) {
  let t = text;
  for (const a of ALLOW) t = t.split(a).join(" § ");
  const runs = [];
  for (const line of t.split(/\n+/)) {
    const toks = line.trim().split(/\s+/).filter(Boolean);
    let cur = [];
    const flush = () => { if (cur.length >= min) runs.push(cur.join(" ")); cur = []; };
    for (const tok of toks) { if (WORD.test(tok)) cur.push(tok); else flush(); }
    flush();
  }
  return runs.sort((a, b) => b.split(" ").length - a.split(" ").length);
}

/* ---------- checks ---------- */
const results = [];
for (const page of PAGES) {
  const trio = {};
  for (const lang of LANGS) trio[lang] = analyse(lang, page);
  const en = trio.en;
  if (!en) continue;
  for (const lang of LANGS) {
    const a = trio[lang]; if (!a) continue;
    const tag = a.file;
    // lang + head
    const htmlLang = (a.html.match(/<html\s+lang="([^"]+)"/) || [])[1];
    if (htmlLang !== lang) fail(`${tag}: <html lang="${htmlLang}"> expected "${lang}"`);
    const canon = (a.html.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
    if (canon !== langUrl(lang, page.canon)) fail(`${tag}: canonical ${canon} expected ${langUrl(lang, page.canon)}`);
    const hre = Object.fromEntries([...a.html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => [m[1], m[2]]));
    for (const l of LANGS) if (hre[l] !== langUrl(l, page.canon)) fail(`${tag}: hreflang ${l} is ${hre[l]} expected ${langUrl(l, page.canon)}`);
    if (hre["x-default"] !== langUrl("en", page.canon)) fail(`${tag}: hreflang x-default is ${hre["x-default"]}`);
    const ogl = (a.html.match(/<meta property="og:locale" content="([^"]+)">/) || [])[1];
    const want = { en: "en_CA", ru: "ru_RU", uk: "uk_UA" }[lang];
    if (ogl !== want) fail(`${tag}: og:locale ${ogl} expected ${want}`);
    const ogu = (a.html.match(/<meta property="og:url" content="([^"]+)">/) || [])[1];
    if (ogu !== langUrl(lang, page.canon)) fail(`${tag}: og:url ${ogu}`);
    // social preview: one shared 1200x630 image, absolute URL, alt in the page language, large Twitter card
    const meta = (sel) => (a.html.match(new RegExp(`<meta (?:property|name)="${sel}" content="([^"]*)">`)) || [])[1];
    const OGI = SITE + "img/og-insurance.jpg";
    if (meta("og:image") !== OGI) fail(`${tag}: og:image is ${meta("og:image")}, expected ${OGI}`);
    if (meta("og:image:width") !== "1200" || meta("og:image:height") !== "630") fail(`${tag}: og:image:width/height must be 1200/630`);
    const oga = meta("og:image:alt") || "";
    if (!oga) fail(`${tag}: og:image:alt missing`);
    else if ((lang !== "en") !== /[Ѐ-ӿ]/.test(oga)) fail(`${tag}: og:image:alt not in ${lang}: ${oga}`);
    if (meta("twitter:card") !== "summary_large_image") fail(`${tag}: twitter:card must be summary_large_image`);
    if (meta("twitter:image") !== OGI) fail(`${tag}: twitter:image is ${meta("twitter:image")}`);
    if (!exists("img/og-insurance.jpg")) fail(`img/og-insurance.jpg is missing`);
    // scripts order
    const iI18n = a.html.indexOf(`i18n/${lang}.js"`), iIns = a.html.lastIndexOf(`insurance.js"`);
    if (iI18n < 0) fail(`${tag}: i18n/${lang}.js not included`);
    else if (iI18n > iIns) fail(`${tag}: i18n/${lang}.js must come before insurance.js`);
    for (const l of LANGS) if (l !== lang && a.html.includes(`i18n/${l}.js"`)) fail(`${tag}: includes i18n/${l}.js`);
    if (page.file === "quotes/index.html") {
      const base = lang === "en" ? "" : "../../quotes/";
      if (lang !== "en" && !a.html.includes(`data-base="${base}"`)) fail(`${tag}: form needs data-base="${base}"`);
      if (!a.html.includes(`from "${lang === "en" ? "./engine.js" : "../../quotes/engine.js"}"`)) fail(`${tag}: engine import path wrong`);
    }
    // language switcher
    const sw = a.html.match(/<nav class="lang"[\s\S]*?<\/nav>/);
    if (!sw) fail(`${tag}: no language switcher`);
    else {
      const links = [...sw[0].matchAll(/<a href="([^"]+)" lang="([^"]+)" hreflang="([^"]+)"( aria-current="true")?>/g)];
      if (links.length !== 3) fail(`${tag}: switcher has ${links.length} links`);
      for (const m of links) {
        const [, href, l, hl, cur] = m;
        if (l !== hl) fail(`${tag}: switcher lang/hreflang mismatch ${l}/${hl}`);
        if ((l === lang) !== !!cur) fail(`${tag}: switcher aria-current wrong on ${l}`);
        const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(a.file), href));
        const expect = langFile(l, page.file);
        if (resolved !== expect) fail(`${tag}: switcher ${l} -> ${resolved}, expected ${expect}`);
      }
    }
    // relative links resolve, fragments exist
    for (const r of a.relLinks) {
      if (!exists(r.resolved)) { fail(`${tag}: ${r.tag} ${r.v} -> ${r.resolved} does not exist`); continue; }
      if (r.frag) {
        const target = analyse(lang, { file: r.resolved.replace(/^(ru|uk)\//, ""), canon: "" });
        if (target && !target.ids.has(r.frag)) fail(`${tag}: ${r.v}: no id="${r.frag}" in ${r.resolved}`);
      }
      if (lang !== "en" && /^(ru|uk)\/.*\.(css|js|png|webp|json|jpg|svg)$/.test(r.resolved)) fail(`${tag}: ${r.v} points at a copied asset; use the root one`);
    }
    for (const f of a.anchors) if (!a.ids.has(f)) fail(`${tag}: #${f} has no matching id`);
    // JSON-LD
    if (!a.ld.length) fail(`${tag}: no JSON-LD`);
    for (const block of a.ld) {
      let j; try { j = JSON.parse(block); } catch (e) { fail(`${tag}: JSON-LD does not parse: ${e.message}`); continue; }
      const txt = JSON.stringify(j);
      const langs = [...txt.matchAll(/"inLanguage":"([^"]+)"/g)].map(m => m[1]);
      if (!langs.length) fail(`${tag}: JSON-LD has no inLanguage`);
      else if (langs.some(l => !l.startsWith(lang))) fail(`${tag}: JSON-LD inLanguage ${langs.join(",")} expected ${lang}*`);
      if (!txt.includes(langUrl(lang, page.canon))) fail(`${tag}: JSON-LD does not mention the page URL ${langUrl(lang, page.canon)}`);
      // the agency node (full or compact) carries this language's sameAs, Canada in areaServed and the parent company in the page language
      const agencies = [];
      (function walk(n) { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== "object") return; if (n["@type"] === "InsuranceAgency" && n["@id"] === SITE + "#agency") agencies.push(n); Object.values(n).forEach(walk); })(j);
      if (!agencies.length) fail(`${tag}: JSON-LD has no InsuranceAgency node ${SITE}#agency (a bare @id reference is not enough)`);
      for (const n of agencies) {
        if (JSON.stringify(n.sameAs) !== JSON.stringify(SOCIAL[lang])) fail(`${tag}: JSON-LD sameAs is ${JSON.stringify(n.sameAs)}, expected ${SOCIAL[lang].join(", ")}`);
        const areas = [].concat(n.areaServed || []);
        if (!areas.some(x => x && x["@type"] === "Country" && x.name === "Canada")) fail(`${tag}: JSON-LD areaServed lacks Country Canada`);
        const po = n.parentOrganization || {};
        if (po["@id"] !== "https://www.investsure.ca/#org" || po.url !== MAINSITE[lang]) fail(`${tag}: JSON-LD parentOrganization must be https://www.investsure.ca/#org with url ${MAINSITE[lang]}`);
        if (/geo|openingHours/.test(Object.keys(n).join())) fail(`${tag}: JSON-LD geo/openingHours are not verified; remove them`);
      }
    }
    // footer .social: exactly this language's links, byte-identical, in order; English pages carry no Facebook link at all
    if (a.social.join("\n") !== SOCIAL[lang].join("\n")) fail(`${tag}: .social links are [${a.social.join(", ")}], expected [${SOCIAL[lang].join(", ")}]`);
    const markup = a.html.replace(/<script\b[\s\S]*?<\/script>/gi, "");
    for (const m of markup.matchAll(/<a href="(https:\/\/(?:www\.)?(?:instagram\.com|facebook\.com|t\.me)\/[^"]*)"/g)) if (!SOCIAL[lang].includes(m[1])) fail(`${tag}: social link outside the list for ${lang}: ${m[1]}`);
    // WhatsApp: every link carries this language's prefilled text, byte-identical; at least one per page (footer)
    const wa = a.external.filter(u => /^https:\/\/(api\.)?(wa\.me|whatsapp\.com)\//.test(u));
    if (!wa.length) fail(`${tag}: no WhatsApp link`);
    for (const u of wa) if (u !== WHATSAPP[lang]) fail(`${tag}: WhatsApp link must be ${WHATSAPP[lang]}, got ${u}`);
    // main site: links to its home open the home in the page language; no bare https://investsure.ca
    for (const u of a.external) {
      if (/^https?:\/\/(www\.)?investsure\.ca\/?$/.test(u) && u !== MAINSITE[lang]) fail(`${tag}: main-site home link must be ${MAINSITE[lang]}, got ${u}`);
      if (/^https:\/\/www\.investsure\.ca\/(ru|uk)\/$/.test(u) && u !== MAINSITE[lang]) fail(`${tag}: main-site link in another language: ${u}`);
    }
    // parity with English
    if (lang !== "en") {
      const diff = (A, B) => [...A].filter(x => !B.has(x));
      const mi = diff(en.ids, a.ids), ex = diff(a.ids, en.ids);
      if (mi.length || ex.length) fail(`${tag}: ids differ from English (missing: ${mi.join(",") || "-"}; extra: ${ex.join(",") || "-"})`);
      const ma = diff(en.anchors, a.anchors), ea = diff(a.anchors, en.anchors);
      if (ma.length || ea.length) fail(`${tag}: anchors differ (missing: ${ma.join(",") || "-"}; extra: ${ea.join(",") || "-"})`);
      const se = en.external.map(parity).sort().join("\n"), sa = a.external.map(parity).sort().join("\n");
      if (en.external.length !== a.external.length || se !== sa) fail(`${tag}: external links differ (${a.external.length} vs ${en.external.length} in English)`);
      if (en.images.length !== a.images.length) fail(`${tag}: ${a.images.length} images, English has ${en.images.length}`);
      const imgSet = (x) => [...new Set(x.images.map(p => p.replace(/^(ru|uk)\//, "")))].sort().join("|");
      if (imgSet(en) !== imgSet(a)) fail(`${tag}: image files differ from English`);
      const title = (a.html.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
      if (!/[Ѐ-ӿ]/.test(title)) fail(`${tag}: <title> is not in ${lang}: ${title}`);
      const runs6 = englishRuns(visibleText(a.html), 6);
      for (const r of runs6) fail(`${tag}: untranslated English: "${r}"`);
      a.fragments = englishRuns(visibleText(a.html), 3);
    }
    results.push(a);
  }
}

/* copied assets under ru/ or uk/ */
for (const lang of ["ru", "uk"]) {
  const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
  for (const f of walk(path.join(ROOT, lang))) if (!/\.html$/.test(f)) fail(`${path.relative(ROOT, f)}: only .html belongs under ${lang}/ (assets are shared from the root)`);
}

/* sitemap and llms.txt mention every language page */
const sitemap = exists("sitemap.xml") ? read("sitemap.xml") : "";
const llms = exists("llms.txt") ? read("llms.txt") : "";
for (const page of PAGES) for (const lang of LANGS) {
  const u = langUrl(lang, page.canon);
  if (!sitemap.includes(`<loc>${u}</loc>`)) fail(`sitemap.xml: no <loc> for ${u}`);
  if (!sitemap.includes(`hreflang="${lang}" href="${u}"`)) fail(`sitemap.xml: no xhtml:link hreflang="${lang}" for ${u}`);
  if (lang !== "en" && !llms.includes(u)) fail(`llms.txt: ${u} not listed`);
}

/* ---------- report ---------- */
const byLang = { ru: [], uk: [] };
for (const r of results) if (r.fragments) byLang[r.lang].push(...r.fragments.map(f => `${r.file}: ${f}`));
console.log(`Pages: ${results.filter(r => r.lang === "en").length} en, ${results.filter(r => r.lang === "ru").length} ru, ${results.filter(r => r.lang === "uk").length} uk`);
for (const r of results.filter(r => r.lang === "en")) {
  const ru = results.find(x => x.lang === "ru" && x.page === r.page), uk = results.find(x => x.lang === "uk" && x.page === r.page);
  const n = (x) => x ? `${x.ids.size} ids, ${x.anchors.size} anchors, ${x.external.length} ext links, ${x.images.length} img` : "missing";
  console.log(`  ${r.file.padEnd(22)} en: ${n(r)} | ru: ${n(ru)} | uk: ${n(uk)}`);
}
for (const lang of ["ru", "uk"]) {
  const list = byLang[lang].sort((a, b) => b.split(" ").length - a.split(" ").length).slice(0, VERBOSE ? 40 : 8);
  console.log(`Longest Latin-script fragments left in ${lang} (3+ words, fixed names excluded):`);
  for (const f of list) console.log("   " + f);
  if (!list.length) console.log("   none");
}
if (failures.length) {
  console.log(`\n${failures.length} problem(s):`);
  for (const f of failures) console.log(" - " + f);
  process.exit(1);
}
console.log("\ni18n checks passed");
