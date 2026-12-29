// Run from anywhere:  node --test quotes/engine.test.mjs
// Hand-computed cases from the GMS TravelStar brochure table (effective 22 Aug 2024).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { quoteTravelOutside, compare, QuoteError, daysInclusive, parseDate, ageOn, roundMoney } from "./engine.js";

const here = dirname(fileURLToPath(import.meta.url));
const table = JSON.parse(readFileSync(join(here, "rates", "gms-travelstar.json"), "utf8"));
const registry = JSON.parse(readFileSync(join(here, "insurers.json"), "utf8"));
const NOW = "2026-12-29";

test("rate table structure: 8 duration cells per row, 5 classes from 60, multi-trip 30/15", () => {
  const bands = table.singleTrip.durationBands.length;
  assert.equal(bands, 8);
  for (const band of table.ageBands) {
    const rows = table.singleTrip.perDayRates[band.id];
    assert.ok(rows, `single-trip rows for ${band.id}`);
    const expectedClasses = band.minAge >= 60 ? 5 : 1;
    assert.equal(Object.keys(rows).length, expectedClasses, `classes for ${band.id}`);
    for (const [cls, row] of Object.entries(rows)) {
      assert.equal(row.length, bands, `${band.id} ${cls} has ${bands} cells`);
      row.forEach(v => assert.ok(v > 0 && v < 100, `${band.id} ${cls} cell ${v}`));
    }
    const mt = table.multiTrip.annualRates[band.id];
    if (band.id === "80+") { assert.equal(mt, null); continue; }
    assert.equal(Object.keys(mt).length, expectedClasses, `multi-trip classes for ${band.id}`);
    for (const r of Object.values(mt)) { assert.ok(r["30"] > 0); assert.ok(r["15"] > 0); assert.ok(r["30"] > r["15"]); }
  }
});

test("age 40, 10 days, $250 deductible: 10 x 2.89 = 28.90", () => {
  const q = quoteTravelOutside(table, { age: 40, days: 10, deductible: 250 }, { now: NOW });
  assert.equal(q.premium, 28.90);
  assert.equal(q.perDay, 2.89);
  assert.equal(q.ageBand, "35-54");
  assert.equal(q.durationBand, "0-30");
  assert.equal(q.class, "Star");
  assert.equal(q.priceIsFrom, false);
  assert.equal(q.available, true);
});

test("age 40, 45 days, $0 deductible: 45 x 3.22 x 1.1 = 159.39", () => {
  const q = quoteTravelOutside(table, { age: 40, days: 45, deductible: 0 }, { now: NOW });
  assert.equal(q.premium, 159.39);
  assert.equal(q.durationBand, "31-60");
  assert.deepEqual(q.appliedMultipliers.map(m => m.name), ["per-day rate", "days", "deductible"]);
});

test("age 66, 20 days, Star: 20 x 5.87 = 117.40, shown as 'from' because of the questionnaire", () => {
  const q = quoteTravelOutside(table, { age: 66, days: 20, deductible: 250 }, { now: NOW });
  assert.equal(q.premium, 117.40);
  assert.equal(q.class, "Star");
  assert.equal(q.priceIsFrom, true);
  assert.ok(q.notes.some(n => /questionnaire/.test(n)));
});

test("age 66, 20 days, Standard class chosen explicitly: 20 x 18.10 = 362.00", () => {
  const q = quoteTravelOutside(table, { age: 66, days: 20, deductible: 250, rateClass: "Standard" }, { now: NOW });
  assert.equal(q.premium, 362.00);
  assert.equal(q.priceIsFrom, false);
});

test("age 62, 110 days (101-120 band), $250: 110 x 4.48 = 492.80", () => {
  const q = quoteTravelOutside(table, { age: 62, days: 110 }, { now: NOW });
  assert.equal(q.premium, 492.80);
  assert.equal(q.durationBand, "101-120");
});

test("age 72, 100 days, Standard+, $1,000 deductible: 100 x 24.75 x 0.9 = 2227.50", () => {
  const q = quoteTravelOutside(table, { age: 72, days: 100, deductible: 1000, rateClass: "Standard+" }, { now: NOW });
  assert.equal(q.premium, 2227.50);
  assert.equal(q.durationBand, "81-100");
});

test("multi-trip 30 days, age 50, $250 deductible: 131 x 0.9 = 117.90", () => {
  const q = quoteTravelOutside(table, { age: 50, multiTrip: 30, deductible: 250 }, { now: NOW });
  assert.equal(q.premium, 117.90);
  assert.equal(q.perDay, null);
  assert.equal(q.annualRate, 131);
});

test("multi-trip 15 days, age 20, $5,000 deductible: 76 x 0.7 = 53.20", () => {
  const q = quoteTravelOutside(table, { age: 20, multiTrip: 15, deductible: 5000 }, { now: NOW });
  assert.equal(q.premium, 53.20);
});

test("multi-trip 30 days, age 67, $0 deductible: 455 as shown in the chart", () => {
  const q = quoteTravelOutside(table, { age: 67, multiTrip: 30, deductible: 0 }, { now: NOW });
  assert.equal(q.premium, 455);
  assert.equal(q.priceIsFrom, true);
});

test("smoker surcharge: age 30, 20 days, $250: 20 x 2.61 x 1.15 = 60.03", () => {
  const q = quoteTravelOutside(table, { age: 30, days: 20, deductible: 250, smoker: true }, { now: NOW });
  assert.equal(q.premium, 60.03);
  assert.ok(q.appliedMultipliers.some(m => m.name === "smoker" && m.value === 1.15));
});

test("smoker surcharge is not applied under 18: age 10, 10 days: 10 x 2.34 = 23.40", () => {
  const q = quoteTravelOutside(table, { age: 10, days: 10, smoker: true }, { now: NOW });
  assert.equal(q.premium, 23.40);
  assert.ok(!q.appliedMultipliers.some(m => m.name === "smoker"));
});

test("smoker surcharge on multi-trip: age 40, 30 days, $0: 131 x 1.15 = 150.65", () => {
  const q = quoteTravelOutside(table, { age: 40, multiTrip: 30, deductible: 0, smoker: true }, { now: NOW });
  assert.equal(q.premium, 150.65);
});

test("children under 16 are free with an adult single-trip plan (up to six)", () => {
  const q = quoteTravelOutside(table, { age: 40, days: 10, childrenUnder16: 2 }, { now: NOW });
  assert.equal(q.premium, 28.90);
  assert.ok(q.notes.some(n => /2 children under 16 travel free/.test(n)));
});

test("the seventh and eighth child are charged at the Under 18 rate: 28.90 + 2 x 2.34 x 10 = 75.70", () => {
  const q = quoteTravelOutside(table, { age: 40, days: 10, childrenUnder16: 8 }, { now: NOW });
  assert.equal(q.premium, 75.70);
});

test("companion discount 5%: 28.90 x 0.95 = 27.455 -> 27.46", () => {
  const q = quoteTravelOutside(table, { age: 40, days: 10, companions: 1 }, { now: NOW });
  assert.equal(q.premium, 27.46);
});

test("days > 365 is an error with a plain message", () => {
  assert.throws(() => quoteTravelOutside(table, { age: 40, days: 366 }, { now: NOW }), e => e instanceof QuoteError && /at most 365 days/.test(e.message));
  assert.throws(() => quoteTravelOutside(table, { age: 40, tripStart: "2027-01-01", tripEnd: "2028-01-01" }, { now: NOW }), QuoteError);
});

test("184-365 days: allowed by the plan but not in the published table -> no price, warning", () => {
  const q = quoteTravelOutside(table, { age: 40, days: 200 }, { now: NOW });
  assert.equal(q.available, false);
  assert.equal(q.premium, null);
  assert.ok(q.warnings.some(w => /183 days/.test(w)));
});

test("multi-trip at 80+ is not available (no error)", () => {
  const q = quoteTravelOutside(table, { age: 81, multiTrip: 30 }, { now: NOW });
  assert.equal(q.available, false);
  assert.equal(q.premium, null);
  assert.ok(q.warnings.some(w => /80/.test(w)));
});

test("single trip at 80+, 30 days, Star: 30 x 22.42 = 672.60", () => {
  const q = quoteTravelOutside(table, { age: 85, days: 30 }, { now: NOW });
  assert.equal(q.premium, 672.60);
  assert.equal(q.ageBand, "80+");
});

test("days are inclusive of both dates; 1 March to 10 March is 10 days, same day is 1", () => {
  assert.equal(daysInclusive(parseDate("2027-03-01"), parseDate("2027-03-10")), 10);
  assert.equal(daysInclusive(parseDate("2027-03-01"), parseDate("2027-03-01")), 1);
  const q = quoteTravelOutside(table, { age: 40, tripStart: "2027-03-01", tripEnd: "2027-03-10" }, { now: NOW });
  assert.equal(q.days, 10);
  assert.equal(q.premium, 28.90);
});

test("age is taken on the trip start date", () => {
  assert.equal(ageOn(parseDate("1986-12-30"), parseDate("2026-12-29")), 39);
  assert.equal(ageOn(parseDate("1986-12-30"), parseDate("2026-12-30")), 40);
  const a = quoteTravelOutside(table, { birthDate: "1972-01-10", tripStart: "2027-01-05", tripEnd: "2027-01-14" }, { now: NOW });
  assert.equal(a.age, 54); assert.equal(a.ageBand, "35-54"); assert.equal(a.premium, 28.90);
  const b = quoteTravelOutside(table, { birthDate: "1972-01-10", tripStart: "2027-01-10", tripEnd: "2027-01-19" }, { now: NOW });
  assert.equal(b.age, 55); assert.equal(b.ageBand, "55-59"); assert.equal(b.premium, 35.70);
});

test("validation: end before start, bad deductible, missing birth date, future birth date", () => {
  assert.throws(() => quoteTravelOutside(table, { age: 40, tripStart: "2027-03-10", tripEnd: "2027-03-01" }, { now: NOW }), /before the trip start/);
  assert.throws(() => quoteTravelOutside(table, { age: 40, days: 10, deductible: 500 }, { now: NOW }), /deductible must be one of/);
  assert.throws(() => quoteTravelOutside(table, { days: 10 }, { now: NOW }), /date of birth/);
  assert.throws(() => quoteTravelOutside(table, { birthDate: "2030-01-01", tripStart: "2027-03-01", tripEnd: "2027-03-02" }, { now: NOW }), /date of birth is after/);
  assert.throws(() => quoteTravelOutside(table, { age: 40, multiTrip: 20 }, { now: NOW }), /15 or 30|30 or 15/);
});

test("trip start in the past gives a warning, not an error", () => {
  const q = quoteTravelOutside(table, { age: 40, tripStart: "2026-01-01", tripEnd: "2026-01-10" }, { now: NOW });
  assert.equal(q.premium, 28.90);
  assert.ok(q.warnings.some(w => /in the past/.test(w)));
});

test("roundMoney rounds half up to cents", () => {
  assert.equal(roundMoney(27.455), 27.46);
  assert.equal(roundMoney(28.9 * 0.95), 27.46);
  assert.equal(roundMoney(159.39000000000001), 159.39);
});

test("compare: live insurer priced first, placeholder listed as 'rates not loaded'", () => {
  const r = compare(registry, "travel-outside", { age: 40, days: 10 }, { "gms-travelstar": table }, { now: NOW });
  assert.equal(r.entries[0].id, "gms-travelstar");
  assert.equal(r.entries[0].quote.premium, 28.90);
  const ph = r.entries.find(e => e.id === "dest-leisure");
  assert.equal(ph.status, "placeholder");
  assert.equal(ph.message, "rates not loaded");
  assert.equal(ph.quote, null);
});

test("compare: visitors-canada has only placeholders and does not throw", () => {
  const r = compare(registry, "visitors-canada", { age: 70, days: 365 }, {}, { now: NOW });
  assert.equal(r.entries.length, 2);
  assert.ok(r.entries.every(e => e.message === "rates not loaded"));
});

test("compare: a live insurer whose table was not loaded is reported, not crashed", () => {
  const r = compare(registry, "travel-outside", { age: 40, days: 10 }, {}, { now: NOW });
  const g = r.entries.find(e => e.id === "gms-travelstar");
  assert.equal(g.status, "missing");
  assert.equal(g.message, "rate table not loaded");
});
