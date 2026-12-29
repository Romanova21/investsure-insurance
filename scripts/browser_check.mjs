#!/usr/bin/env node
/* Headless-browser check of the site in one or more languages.
   Usage: node scripts/browser_check.mjs [en ru uk] [--shots DIR] [--date YYYY-MM-DD]
   Needs: playwright-core (env PW_CORE, default /home/client/tools/pw/node_modules/playwright-core)
          and a Chromium binary (env CHROME, default the Playwright headless shell).
   Serves the repo over http (python3 -m http.server) because the quotes page uses ES modules + fetch.
   For every page: h1, nav, footer present; no console errors, page errors or failed requests.
   Home page: the "Which plan fits?" helper answers in the page language.
   Quotes page: fills date of birth and trip dates, expects a price and labels in the page language. */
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

const PAGES = ["index.html", "about.html", "advice/index.html", "advice/life.html", "advice/illness.html", "advice/travel.html", "advice/visitors.html", "quotes/index.html"];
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
    if (lang !== "en" && !(CYR.test(from) && CYR.test(note))) fail(`${tag}: from/note not in ${lang}: "${from}" / "${note}"`);
    console.log(`  ${tag}: price ${amt.trim()} | ${per.trim()} | ${sum.trim().slice(0, 80)}`);
  }

  // text overflow in buttons / pills: any .btn or .tag whose scrollWidth exceeds clientWidth
  const overflow = await page.$$eval(".btn, .tag, .eyebrow, nav.main a, nav.lang a", els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className + ": " + e.textContent.trim().slice(0, 50)));
  if (overflow.length) fail(`${tag}: text overflow in ${overflow.join(" | ")}`);

  if (errors.length) fail(`${tag}: ${errors.join("; ")}`);
  await page.close();
  return errors.length === 0;
}

async function shot(browser, urlRel, file, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE + urlRel, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: file, fullPage: false });
  await page.close();
  console.log("  screenshot " + file);
}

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
