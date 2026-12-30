#!/usr/bin/env node
/* Headless-browser check of the site in one or more languages.
   Usage: node scripts/browser_check.mjs [en ru uk] [--shots DIR] [--date YYYY-MM-DD]
   Needs: playwright-core (env PW_CORE, default /home/client/tools/pw/node_modules/playwright-core)
          and a Chromium binary (env CHROME, default the Playwright headless shell).
   Serves the repo over http (python3 -m http.server) because the quotes page uses ES modules + fetch.
   For every page: h1, nav, footer present; no console errors, page errors or failed requests.
   Home page: the "Which plan fits?" helper answers in the page language.
   Quotes page: fills date of birth and trip dates, expects a price and labels in the page language;
   then the Visitors to Canada tab: Super Visa for a 1960-01-01 visitor must price 365 x 6.59 = 2,405.35,
   90 days at $50,000/$500 for a 40-year-old 234.00, age 80 no price, and #visitors deep link opens the tab. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const PW_CORE = process.env.PW_CORE || "/home/client/tools/pw/node_modules/playwright-core";
const CHROME = process.env.CHROME || "/home/client/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const { chromium } = require(PW_CORE);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const langs = args.filter(a => /^(en|ru|uk)$/.test(a));
if (!langs.length) langs.push("en", "ru", "uk");
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const date = args.includes("--date") ? args[args.indexOf("--date") + 1] : new Date().toISOString().slice(0, 10);
const PORT = 8765 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}/`;

const PAGES = ["index.html", "about.html", "privacy.html", "advice/index.html", "advice/life.html", "advice/illness.html", "advice/travel.html", "advice/visitors.html", "quotes/index.html"];
const CYR = /[Ѐ-ӿ]/;
const failures = [];
const fail = (m) => { failures.push(m); console.log("  FAIL " + m); };

function startServer() {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", ROOT], { stdio: "ignore" });
  return new Promise((resolve) => setTimeout(() => resolve(srv), 700));
}

async function checkPage(browser, lang, rel) {
  const url = BASE + (lang === "en" ? "" : lang + "/") + rel;
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("requestfailed", r => { if (r.url().startsWith(BASE)) errors.push("requestfailed: " + r.url()); });
  page.on("response", r => { if (r.url().startsWith(BASE) && r.status() >= 400) errors.push("http " + r.status() + ": " + r.url()); });
  const resp = await page.goto(url, { waitUntil: "networkidle" });
  const tag = `${lang}/${rel}`;
  if (!resp || resp.status() !== 200) fail(`${tag}: status ${resp && resp.status()}`);
  const htmlLang = await page.getAttribute("html", "lang");
  if (htmlLang !== lang) fail(`${tag}: <html lang> is ${htmlLang}`);
  for (const sel of ["h1", "nav.main", "nav.lang", "footer.site"]) {
    if (!(await page.$(sel))) fail(`${tag}: missing ${sel}`);
  }
  const cur = await page.$eval("nav.lang a[aria-current]", a => a.textContent.trim()).catch(() => null);
  if (!cur || cur.toLowerCase() !== lang) fail(`${tag}: language switcher marks ${cur}, expected ${lang.toUpperCase()}`);
  const h1 = (await page.textContent("h1")) || "";
  if (lang !== "en" && !CYR.test(h1)) fail(`${tag}: h1 not in ${lang}: ${h1}`);
  if (lang === "en" && CYR.test(h1)) fail(`${tag}: h1 unexpectedly Cyrillic`);

  if (rel === "index.html") {
    await page.check('input[name="who"][value="visitors"]');
    await page.check('input[name="supervisa"][value="yes"]');
    const res = await page.$("#fitResult");
    const hidden = await res.evaluate(el => el.hidden);
    const title = await res.$eval("b", b => b.textContent);
    const btn = await res.$eval("a.btn", a => a.textContent);
    const expected = await page.evaluate(() => window.I18N.helper.results["visitors-yes"].title);
    if (hidden || title !== expected) fail(`${tag}: helper result title "${title}" (expected "${expected}")`);
    if (lang !== "en" && !(CYR.test(btn))) fail(`${tag}: helper button not in ${lang}: ${btn}`);
    const links = await res.$$eval("li a", as => as.length);
    if (links !== 2) fail(`${tag}: helper should list 2 plans, got ${links}`);
    const cmp = await res.$eval("a.btn--line", a => a.getAttribute("href") + "|" + a.textContent).catch(() => "");
    if (!cmp.startsWith("quotes/index.html#visitors|")) fail(`${tag}: helper visitors result should deep-link to quotes/index.html#visitors, got "${cmp}"`);
    if (lang !== "en" && !CYR.test(cmp)) fail(`${tag}: compare link label not in ${lang}: "${cmp}"`);
    await page.check('input[name="who"][value="student"]');
    const t2 = await res.$eval("b", b => b.textContent);
    if (!t2 || (lang !== "en" && !CYR.test(t2))) fail(`${tag}: helper student title "${t2}"`);
  }

  if (rel === "quotes/index.html") {
    await page.waitForSelector(".qcard .amt", { timeout: 8000 }).catch(() => fail(`${tag}: no price card after load`));
    await page.fill("#birthDate", "1986-05-10");
    const t = new Date(); const d = (n) => { const x = new Date(t.getFullYear(), t.getMonth(), t.getDate() + n); return x.toISOString().slice(0, 10); };
    await page.fill("#tripStart", d(20));
    await page.fill("#tripEnd", d(29));
    await page.waitForTimeout(150);
    const amt = await page.$eval(".qcard .amt", el => el.textContent).catch(() => "");
    if (!/^\$\s?\d/.test(amt)) fail(`${tag}: price string missing, got "${amt}"`);
    const per = await page.$eval(".qcard .per", el => el.textContent).catch(() => "");
    const fine = await page.$eval(".qcard .fine", el => el.textContent).catch(() => "");
    const sum = await page.$eval("#qsummary", el => el.textContent).catch(() => "");
    const lbl = await page.$eval('label[for="birthDate"]', el => el.textContent).catch(() => "");
    const buy = await page.$eval(".qcard .go .btn", el => el.textContent).catch(() => "");
    const muted = await page.$eval(".qcard--muted .status", el => el.textContent).catch(() => "");
    for (const [name, txt] of [["per", per], ["fine", fine], ["summary", sum], ["label", lbl], ["buy button", buy], ["muted status", muted]]) {
      if (lang !== "en" && !CYR.test(txt)) fail(`${tag}: ${name} not in ${lang}: "${txt}"`);
      if (lang === "en" && CYR.test(txt)) fail(`${tag}: ${name} unexpectedly Cyrillic: "${txt}"`);
    }
    // validation message in the page language: end before start
    await page.fill("#tripEnd", d(10));
    await page.waitForTimeout(150);
    const err = await page.$eval(".qerr", el => el.textContent).catch(() => "");
    if (!err) fail(`${tag}: no validation message for end-before-start`);
    else if (lang !== "en" && !CYR.test(err)) fail(`${tag}: validation message not in ${lang}: "${err}"`);
    // multi-trip + age 65: "from" + class note in language
    await page.fill("#tripEnd", d(29));
    await page.check('input[name="plan"][value="30"]');
    await page.fill("#birthDate", "1960-01-15");
    await page.waitForTimeout(150);
    const from = await page.$eval(".qcard .from", el => el.textContent).catch(() => "");
    const note = await page.$eval(".qcard .note", el => el.textContent).catch(() => "");
    if (!from) fail(`${tag}: "from" marker missing for age 65+`);
    if (await page.$eval("#together", el => el.offsetParent !== null)) fail(`${tag}: "travelling together" fieldset should not be painted on a multi-trip plan`);
    if (lang !== "en" && !(CYR.test(from) && CYR.test(note))) fail(`${tag}: from/note not in ${lang}: "${from}" / "${note}"`);
    console.log(`  ${tag}: price ${amt.trim()} | ${per.trim()} | ${sum.trim().slice(0, 80)}`);

    // Visitors to Canada tab: DOB 1960-01-01, Super Visa (365 days, $100,000, $0) -> 365 x 6.59 = 2,405.35 (age 67 band 65-69)
    await page.click("#tab-visitors");
    await page.waitForTimeout(100);
    const sel = await page.getAttribute("#tab-visitors", "aria-selected");
    if (sel !== "true") fail(`${tag}: visitors tab not selected after click`);
    if (await page.$eval("#quoteForm", f => !f.hidden)) fail(`${tag}: travel form still visible on the visitors tab`);
    if (await page.$eval("#visitorsForm", f => f.hidden)) fail(`${tag}: visitors form hidden on the visitors tab`);
    if (!/#visitors$/.test(page.url())) fail(`${tag}: hash not updated to #visitors (${page.url()})`);
    await page.fill("#vBirthDate", "1960-01-01");
    await page.check("#superVisa");
    await page.waitForTimeout(150);
    const vAmt = await page.$eval("#q-gms-visitors .amt", el => el.textContent).catch(() => "");
    const digits = vAmt.replace(/\D/g, "");
    if (digits !== "240535") fail(`${tag}: visitors Super Visa price expected 2,405.35, got "${vAmt}"`);
    const vPer = await page.$eval("#q-gms-visitors .per", el => el.textContent).catch(() => "");
    const vFine = await page.$eval("#q-gms-visitors .fine", el => el.textContent).catch(() => "");
    const vSum = await page.$eval("#vsummary", el => el.textContent).catch(() => "");
    const vAuto = await page.$eval("#vEndAuto", el => el.hidden ? "" : el.textContent).catch(() => "");
    const vIncl = await page.$$eval("#q-gms-visitors .incl li", els => els.map(e => e.textContent));
    const vMuted = await page.$eval("#q-dest-visitors .status", el => el.textContent).catch(() => "");
    const vBuy = await page.$eval("#q-gms-visitors .go .btn", el => el.getAttribute("href")).catch(() => "");
    if (!/365/.test(vPer)) fail(`${tag}: visitors per-day line should mention 365 days: "${vPer}"`);
    if (!/Super Visa/.test(vFine) || !/67/.test(vFine)) fail(`${tag}: visitors fine line should show age 67 and Super Visa: "${vFine}"`);
    if (!vAuto) fail(`${tag}: automatic end-date hint missing in Super Visa mode`);
    if (vIncl.length < 3) fail(`${tag}: visitors card should list 3-4 inclusions, got ${vIncl.length}`);
    if (vBuy !== "https://online.gms.ca/cims/web/travel/broker.aspx?p=vtc&agentid=326259") fail(`${tag}: visitors buy link is "${vBuy}"`);
    for (const [name, txt] of [["v per", vPer], ["v fine", vFine], ["v summary", vSum], ["v auto end", vAuto], ["v include", vIncl.join(" ")], ["v muted", vMuted]]) {
      if (lang !== "en" && !CYR.test(txt)) fail(`${tag}: ${name} not in ${lang}: "${txt}"`);
      if (lang === "en" && CYR.test(txt)) fail(`${tag}: ${name} unexpectedly Cyrillic: "${txt}"`);
    }
    if (await page.$eval("#vEndField", el => !el.hidden || el.offsetParent !== null)) fail(`${tag}: end-date field should be hidden (and not painted) in Super Visa mode`);
    // Super Visa off, 90 days, $50,000 / $500, age 40 -> 90 x 2.60 = 234.00
    await page.uncheck("#superVisa");
    await page.fill("#vBirthDate", "1986-05-10");
    await page.fill("#vStart", d(20));
    await page.fill("#vEnd", d(109));
    await page.selectOption("#vAmount", "50000");
    await page.selectOption("#vDeductible", "500");
    await page.waitForTimeout(150);
    const v2 = await page.$eval("#q-gms-visitors .amt", el => el.textContent).catch(() => "");
    if (v2.replace(/\D/g, "") !== "23400") fail(`${tag}: visitors 90 days $50,000/$500 expected 234.00, got "${v2}"`);
    // age 80: no price, warning, "ask us" button
    await page.fill("#vBirthDate", "1940-01-01");
    await page.waitForTimeout(150);
    const v80 = await page.$eval("#q-gms-visitors .warn", el => el.textContent).catch(() => "");
    const v80amt = await page.$("#q-gms-visitors .amt");
    if (v80amt || !v80) fail(`${tag}: age 80 should show a warning and no price`);
    else if (lang !== "en" && !CYR.test(v80)) fail(`${tag}: age-80 warning not in ${lang}: "${v80}"`);
    // deep link: a fresh load with #visitors opens the visitors tab
    const p2 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await p2.goto(url + "#visitors", { waitUntil: "networkidle" });
    const deep = await p2.getAttribute("#tab-visitors", "aria-selected");
    if (deep !== "true") fail(`${tag}: #visitors deep link did not open the visitors tab`);
    await p2.close();
    console.log(`  ${tag}: visitors Super Visa ${vAmt.trim()} | ${vPer.trim()} | ${vSum.trim().slice(0, 80)}`);
  }

  // text overflow in buttons / pills: any .btn or .tag whose scrollWidth exceeds clientWidth
  const overflow = await page.$$eval(".btn, .tag, .eyebrow, nav.main a, nav.lang a", els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className + ": " + e.textContent.trim().slice(0, 50)));
  if (overflow.length) fail(`${tag}: text overflow in ${overflow.join(" | ")}`);

  if (errors.length) fail(`${tag}: ${errors.join("; ")}`);
  await page.close();
  return errors.length === 0;
}

async function shot(browser, urlRel, file, width, height, prep) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE + urlRel, { waitUntil: "networkidle" });
  if (prep) await prep(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: file, fullPage: false });
  await page.close();
  console.log("  screenshot " + file);
}
/* visitors tab in Super Visa mode, scrolled to the calculator */
const visitorsPrep = async (page) => {
  await page.fill("#vBirthDate", "1960-01-01");
  await page.check("#superVisa");
  await page.waitForTimeout(150);
  await page.evaluate(() => document.getElementById("compare").scrollIntoView());
};

const srv = await startServer();
let browser;
try {
  browser = await chromium.launch({ executablePath: CHROME, headless: true });
  for (const lang of langs) {
    console.log(`== ${lang}`);
    for (const rel of PAGES) await checkPage(browser, lang, rel);
  }
  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true });
    const S = (n) => path.join(shotsDir, `ins_${n}_${date}.png`);
    if (langs.includes("ru")) {
      await shot(browser, "ru/index.html", S("ru_index"), 1280, 1400);
      await shot(browser, "ru/quotes/index.html", S("ru_quotes"), 1280, 1400);
      await shot(browser, "ru/index.html", S("ru_index_phone"), 390, 1200);
      await shot(browser, "ru/quotes/index.html#visitors", path.join(shotsDir, `quotes_visitors_ru_${date}.png`), 1280, 1100, visitorsPrep);
    }
    if (langs.includes("en")) {
      await shot(browser, "quotes/index.html#visitors", path.join(shotsDir, `quotes_visitors_en_${date}.png`), 1280, 1100, visitorsPrep);
      await shot(browser, "quotes/index.html#visitors", path.join(shotsDir, `quotes_visitors_en_phone_${date}.png`), 390, 1300, visitorsPrep);
    }
    if (langs.includes("uk")) {
      await shot(browser, "uk/index.html", S("uk_index"), 1280, 1400);
      await shot(browser, "uk/advice/visitors.html", S("uk_visitors"), 1280, 1400);
    }
    if (langs.includes("en") && langs.length === 1) await shot(browser, "index.html", S("en_index"), 1280, 1400);
  }
} finally {
  if (browser) await browser.close();
  srv.kill();
}
console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll browser checks passed");
process.exit(failures.length ? 1 : 0);
