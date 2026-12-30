/* Investsure quote engine, v2. Pure functions, no DOM, no network.
   Works in the browser (type="module") and in Node (node --test).
   Products: quoteTravelOutside (GMS TravelStar) and quoteVisitorsCanada (GMS Immigrants &
   Visitors to Canada, Super Visa mode). compare() picks the engine from insurers.json.

   Conventions
   - Days are counted inclusive of both dates: a trip from 1 March to 10 March is 10 days.
     A trip that starts and ends on the same day is 1 day.
   - Age is the age on the trip start date (for a multi-trip plan: on the policy start date,
     or today when no date is given). Dates are "YYYY-MM-DD" strings, handled in UTC.
   - Money is rounded to cents once, at the end. Multipliers are applied in this order:
     base rate x deductible x smoker x companion.
   - Validation problems throw a QuoteError with a plain-English message; all strings live in
     MESSAGES below and can be replaced per language through options.messages (i18n/*.js).
     "Not available" (e.g. multi-trip at 80+) is not an error: the result has available:false. */

export class QuoteError extends Error {
  constructor(message, field) { super(message); this.name = "QuoteError"; this.field = field || null; }
}

const DAY = 86400000;

/* All user-facing strings, in English. A caller may pass options.messages with the same keys
   (see i18n/ru.js, i18n/uk.js); anything missing falls back to these. */
export const MESSAGES = {
  locale: "en-CA",
  labels: { birthDate: "date of birth", tripStart: "trip start date", tripEnd: "trip end date", coverageStart: "coverage start date", coverageEnd: "coverage end date" },
  enterAsDate: label => `Please enter the ${label} as a date.`,
  notRealDate: label => `The ${label} is not a real calendar date.`,
  ageRange: "Please enter an age between 0 and 120.",
  dobAfterStart: "The date of birth is after the trip start. Please check it.",
  dobAbove120: "Please check the date of birth; the age comes out above 120.",
  enterDob: "Please enter the traveller's date of birth.",
  deductibleOneOf: list => `The deductible must be one of: ${list}.`,
  notTravelTable: "This rate table is not a travel-outside-Canada table.",
  multiTripLengths: lengths => `The multi-trip plan covers ${lengths.join(" or ")} days per trip. Please pick one of those.`,
  endBeforeStart: "The trip end date is before the trip start date.",
  daysWhole: "Please enter the number of days as a whole number of 1 or more.",
  noAgeBand: "No rate band exists for this age.",
  startInPast: "The trip start date is in the past. Travel coverage has to be bought before you leave Canada.",
  unknownClass: c => `Unknown rate class "${c}".`,
  questionnaireNote: (age, classes, rateClass) => `At ${age} the insurer's medical questionnaire decides the rate class (${classes}). The price shown is the ${rateClass} rate; a higher class costs more.`,
  underAgeOnlyDefault: (fromAge, cls) => `Under ${fromAge} only the ${cls} rate applies.`,
  smokerFromAge: minAge => `The smoking surcharge applies from age ${minAge}; it is not applied here.`,
  noMultiTripForBand: label => `No multi-trip annual rate is published for age ${label}.`,
  noMultiRate: "No multi-trip rate for this class and trip length.",
  tripLongerThanMulti: (days, multiTrip) => `Your trip is ${days} days, but the multi-trip plan covers ${multiTrip} days per trip. Choose the longer plan or add a single-trip plan for the extra days.`,
  companionSingleOnly: "The 5% companion discount applies to single-trip plans only.",
  childrenSingleOnly: "Children are free on a single-trip plan only; on a multi-trip plan each child is priced separately.",
  annualPerPerson: "Annual price per person, unlimited trips in the policy year.",
  enterTripDates: "Please enter the trip start and end dates.",
  singleMaxDays: (max, days) => `A single-trip plan covers at most ${max} days. Your trip is ${days} days.`,
  publishedUpTo: (max, days) => `The published table covers trips up to ${max} days. For ${days} days the insurer's site quotes the price.`,
  noSingleRate: "No single-trip rate for this age and class.",
  companionApplied: percent => `Companion discount of ${percent}% applied; each family member over 16 buying together gets it.`,
  childrenFree: (free, underAge) => `${free} ${free === 1 ? "child" : "children"} under ${underAge} travel free on this single-trip plan.`,
  extraChildren: extra => `${extra} more ${extra === 1 ? "child is" : "children are"} charged at the Under 18 rate.`,
  childrenOnlyWithAdult: "Children travel free only with an adult's single-trip plan.",
  unknownProduct: p => `Unknown product "${p}".`,

  /* Visitors to Canada */
  notVisitorsTable: "This rate table is not a visitors-to-Canada table.",
  dobAfterCoverageStart: "The date of birth is after the coverage start date. Please check it.",
  enterCoverageDates: "Please enter the coverage start and end dates.",
  coverageEndBeforeStart: "The coverage end date is before the coverage start date.",
  maxPolicyDays: (max, days) => `A visitor plan covers at most ${max} days. Your dates give ${days} days.`,
  amountOneOf: list => `The amount of insurance must be one of: ${list}.`,
  coverageStartInPast: "The coverage start date is in the past. Coverage starts no earlier than the day you buy it.",
  notQuotableAge: (maxAge, age) => `Rates are published up to age ${maxAge} inclusive; at ${age} there is no online price. Please contact us.`,
  superVisaDays: days => `Super Visa: coverage for ${days} days (one year), as the application requires.`,
  superVisaAmountBumped: min => `Super Visa requires at least ${min} of coverage; the amount was raised to ${min}.`,
  medicalQuestionsFromAge: fromAge => `From age ${fromAge} the insurer asks medical questions on its site; under ${fromAge} there are none.`,
  dailyRateLine: "Daily rate multiplied by the number of days; both the first and the last day count."
};

function messages(options) {
  const o = options && options.messages;
  return o ? Object.assign({}, MESSAGES, o, { labels: Object.assign({}, MESSAGES.labels, o.labels || {}) }) : MESSAGES;
}

export function parseDate(s, label, M, field) {
  M = M || MESSAGES; field = field || label;
  if (s instanceof Date) return Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
  if (!m) throw new QuoteError(M.enterAsDate(label), field);
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
    throw new QuoteError(M.notRealDate(label), field);
  }
  return t;
}

export function todayUTC(now) {
  const d = now ? new Date(now) : new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

/* Inclusive day count between two UTC midnights. */
export function daysInclusive(startT, endT) {
  return Math.round((endT - startT) / DAY) + 1;
}

/* Completed years between birth date and a reference date (both UTC midnights). */
export function ageOn(birthT, refT) {
  const b = new Date(birthT), r = new Date(refT);
  let age = r.getUTCFullYear() - b.getUTCFullYear();
  const beforeBirthday = r.getUTCMonth() < b.getUTCMonth() ||
    (r.getUTCMonth() === b.getUTCMonth() && r.getUTCDate() < b.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/* Round to cents, half up. The 1e-6 nudge keeps 27.455 (= 28.90 x 0.95 in floating point
   27.454999...) from rounding down. */
export function roundMoney(x) { return Math.round(x * 100 + 1e-6) / 100; }

export function findAgeBand(table, age) {
  return table.ageBands.find(b => age >= b.minAge && (b.maxAge === null || age <= b.maxAge)) || null;
}

export function findDurationBand(bands, days) {
  return bands.find(b => days >= b.minDays && days <= b.maxDays) || null;
}

function resolveAge(input, refT, M, dobAfterMessage) {
  if (input.age !== undefined && input.age !== null && input.age !== "") {
    const a = Number(input.age);
    if (!Number.isInteger(a) || a < 0 || a > 120) throw new QuoteError(M.ageRange, "age");
    return a;
  }
  if (input.birthDate) {
    const b = parseDate(input.birthDate, M.labels.birthDate, M, "birthDate");
    if (b > refT) throw new QuoteError(dobAfterMessage || M.dobAfterStart, "birthDate");
    const a = ageOn(b, refT);
    if (a > 120) throw new QuoteError(M.dobAbove120, "birthDate");
    return a;
  }
  throw new QuoteError(M.enterDob, "birthDate");
}

function resolveDeductible(input, allowed, M, fallback) {
  const d = input.deductible === undefined || input.deductible === null || input.deductible === "" ? (fallback === undefined ? 250 : fallback) : Number(input.deductible);
  if (!Object.prototype.hasOwnProperty.call(allowed, String(d))) {
    throw new QuoteError(M.deductibleOneOf(Object.keys(allowed).map(k => "$" + Number(k).toLocaleString(M.locale)).join(", ")), "deductible");
  }
  return d;
}

/* -------------------------------------------------------------------------- */
/*  Travel outside Canada: emergency medical, per-person                      */
/* -------------------------------------------------------------------------- */

export function quoteTravelOutside(table, input, options) {
  const M = messages(options);
  if (!table || table.productKind !== "travel-outside") throw new QuoteError(M.notTravelTable);
  input = input || {};
  const now = todayUTC(options && options.now);
  const notes = [], warnings = [], applied = [];

  const multiTrip = input.multiTrip === true ? 30 : (input.multiTrip ? Number(input.multiTrip) : false);
  if (multiTrip !== false && !table.multiTrip.tripLengths.includes(multiTrip)) {
    throw new QuoteError(M.multiTripLengths(table.multiTrip.tripLengths), "multiTrip");
  }

  // Dates
  let startT = null, endT = null, days = null;
  if (input.tripStart) startT = parseDate(input.tripStart, M.labels.tripStart, M, "tripStart");
  if (input.tripEnd) endT = parseDate(input.tripEnd, M.labels.tripEnd, M, "tripEnd");
  if (startT !== null && endT !== null) {
    if (endT < startT) throw new QuoteError(M.endBeforeStart, "tripEnd");
    days = daysInclusive(startT, endT);
  } else if (input.days !== undefined && input.days !== null && input.days !== "") {
    days = Number(input.days);
    if (!Number.isInteger(days) || days < 1) throw new QuoteError(M.daysWhole, "days");
  }
  const refT = startT !== null ? startT : now;
  const age = resolveAge(input, refT, M);
  const band = findAgeBand(table, age);
  if (!band) throw new QuoteError(M.noAgeBand, "age");

  if (startT !== null && startT < now) {
    warnings.push(M.startInPast);
  }

  // Class (rate class for 60+ is set by the insurer's medical questionnaire)
  const classes = Object.keys(multiTrip === false ? (table.singleTrip.perDayRates[band.id] || {}) : (table.multiTrip.annualRates[band.id] || {}));
  let rateClass = table.defaultClass;
  let priceIsFrom = false;
  if (input.rateClass) {
    if (!table.classes.includes(input.rateClass)) throw new QuoteError(M.unknownClass(input.rateClass), "rateClass");
    rateClass = input.rateClass;
  }
  if (age >= table.questionnaireFromAge) {
    if (!input.rateClass) priceIsFrom = true;
    notes.push(M.questionnaireNote(age, table.classes.join(", "), rateClass));
  } else if (input.rateClass && input.rateClass !== table.defaultClass) {
    rateClass = table.defaultClass;
    notes.push(M.underAgeOnlyDefault(table.questionnaireFromAge, table.defaultClass));
  }

  const smokerApplies = !!input.smoker && age >= table.surcharges.smoker.minAge;
  if (input.smoker && !smokerApplies) notes.push(M.smokerFromAge(table.surcharges.smoker.minAge));

  const base = {
    insurerId: table.id, insurer: table.insurer, product: table.product,
    currency: table.currency, effectiveDate: table.effectiveDate,
    age, ageBand: band.label, class: rateClass, priceIsFrom,
    multiTrip, days, premium: null, perDay: null, available: true,
    appliedMultipliers: applied, notes, warnings,
    agentLink: table.agentLink
  };

  /* ---------- multi-trip annual ---------- */
  if (multiTrip !== false) {
    const deductible = resolveDeductible(input, table.multiTrip.deductibleMultipliers, M);
    const bandRates = table.multiTrip.annualRates[band.id];
    if (!bandRates) {
      warnings.push(M === MESSAGES && table.multiTrip.notAvailableNote || M.noMultiTripForBand(band.label));
      return Object.assign(base, { available: false, deductible });
    }
    const classRates = bandRates[rateClass];
    if (!classRates || classRates[String(multiTrip)] === undefined) throw new QuoteError(M.noMultiRate);
    const annual = classRates[String(multiTrip)];
    applied.push({ name: "annual rate", value: annual, detail: `${band.label}, ${rateClass}, ${multiTrip} days per trip` });
    let premium = annual;
    const dm = table.multiTrip.deductibleMultipliers[String(deductible)];
    premium *= dm; applied.push({ name: "deductible", value: dm, detail: `$${deductible.toLocaleString("en-CA")} deductible` });
    if (smokerApplies) { premium *= table.surcharges.smoker.multiplier; applied.push({ name: "smoker", value: table.surcharges.smoker.multiplier, detail: "tobacco in the last two years" }); }
    if (days !== null && days > multiTrip) {
      warnings.push(M.tripLongerThanMulti(days, multiTrip));
    }
    if (input.companions) notes.push(M.companionSingleOnly);
    if (input.childrenUnder16) notes.push(M.childrenSingleOnly);
    notes.push(M.annualPerPerson);
    return Object.assign(base, { premium: roundMoney(premium), perDay: null, deductible, annualRate: annual, available: true });
  }

  /* ---------- single trip ---------- */
  if (days === null) throw new QuoteError(M.enterTripDates, "tripStart");
  if (days > table.singleTrip.maxDays) throw new QuoteError(M.singleMaxDays(table.singleTrip.maxDays, days), "tripEnd");
  const deductible = resolveDeductible(input, table.singleTrip.deductibleMultipliers, M);
  const dband = findDurationBand(table.singleTrip.durationBands, days);
  if (!dband) {
    warnings.push(M.publishedUpTo(table.singleTrip.durationBands[table.singleTrip.durationBands.length - 1].maxDays, days));
    return Object.assign(base, { available: false, deductible });
  }
  const idx = table.singleTrip.durationBands.indexOf(dband);
  const rates = table.singleTrip.perDayRates[band.id] && table.singleTrip.perDayRates[band.id][rateClass];
  if (!rates) throw new QuoteError(M.noSingleRate);
  const perDayBase = rates[idx];
  applied.push({ name: "per-day rate", value: perDayBase, detail: `${band.label}, ${rateClass}, ${dband.id} days` });
  applied.push({ name: "days", value: days, detail: "both dates counted" });
  let premium = perDayBase * days;
  const dm = table.singleTrip.deductibleMultipliers[String(deductible)];
  premium *= dm; applied.push({ name: "deductible", value: dm, detail: `$${deductible.toLocaleString("en-CA")} deductible` });
  if (smokerApplies) { premium *= table.surcharges.smoker.multiplier; applied.push({ name: "smoker", value: table.surcharges.smoker.multiplier, detail: "tobacco in the last two years" }); }
  const companions = Number(input.companions || 0);
  if (companions > 0 && table.discounts && table.discounts.companion) {
    const cm = 1 - table.discounts.companion.percent / 100;
    premium *= cm; applied.push({ name: "companion discount", value: cm, detail: `${table.discounts.companion.percent}% when bought together with a family member over 16` });
    notes.push(M.companionApplied(table.discounts.companion.percent));
  }

  // Children under 16: free up to the limit on a single-trip plan; extra children at the Under 18 rate.
  let childrenAdded = 0;
  const kids = Number(input.childrenUnder16 || 0);
  if (kids > 0 && table.discounts && table.discounts.childrenFree && age >= 18) {
    const free = Math.min(kids, table.discounts.childrenFree.maxChildren);
    notes.push(M.childrenFree(free, table.discounts.childrenFree.underAge));
    const extra = kids - free;
    if (extra > 0) {
      const kidBand = findAgeBand(table, 0);
      const kidRate = table.singleTrip.perDayRates[kidBand.id][table.defaultClass][idx];
      childrenAdded = kidRate * days * dm * extra;
      applied.push({ name: "extra children", value: extra, detail: `beyond ${table.discounts.childrenFree.maxChildren} free, at the Under 18 rate $${kidRate}/day` });
      notes.push(M.extraChildren(extra));
    }
  } else if (kids > 0) {
    notes.push(M.childrenOnlyWithAdult);
  }
  premium += childrenAdded;
  const total = roundMoney(premium);
  return Object.assign(base, { premium: total, perDay: roundMoney(total / days), deductible, perDayRate: perDayBase, durationBand: dband.id, available: true });
}

/* -------------------------------------------------------------------------- */
/*  Visitors to Canada (and Super Visa): emergency medical, per-person        */
/* -------------------------------------------------------------------------- */

/* input: { age | birthDate, coverageStart, coverageEnd | days, amount, deductible, superVisa }
   premium = daily rate (age band x amount x deductible) x days, days inclusive of both dates.
   superVisa: days forced to table.superVisa.days (365) and amount raised to the minimum
   (100,000) when a smaller one was chosen (note added). Age 80+ is not quotable online:
   available:false with a warning, not an error. */
export function quoteVisitorsCanada(table, input, options) {
  const M = messages(options);
  if (!table || table.productKind !== "visitors-canada") throw new QuoteError(M.notVisitorsTable);
  input = input || {};
  const now = todayUTC(options && options.now);
  const notes = [], warnings = [], applied = [];
  const superVisa = !!input.superVisa;
  const sv = table.superVisa || { days: 365, minAmount: 100000 };
  const locale = M.locale || "en-CA";
  const fmt = n => "$" + Number(n).toLocaleString(locale);

  // Dates and days
  let startT = null, endT = null, days = null;
  if (input.coverageStart) startT = parseDate(input.coverageStart, M.labels.coverageStart, M, "coverageStart");
  if (superVisa) {
    days = sv.days;
    if (startT !== null) endT = startT + (days - 1) * DAY;
  } else {
    if (input.coverageEnd) endT = parseDate(input.coverageEnd, M.labels.coverageEnd, M, "coverageEnd");
    if (startT !== null && endT !== null) {
      if (endT < startT) throw new QuoteError(M.coverageEndBeforeStart, "coverageEnd");
      days = daysInclusive(startT, endT);
    } else if (input.days !== undefined && input.days !== null && input.days !== "") {
      days = Number(input.days);
      if (!Number.isInteger(days) || days < 1) throw new QuoteError(M.daysWhole, "days");
    }
    if (days === null) throw new QuoteError(M.enterCoverageDates, "coverageStart");
  }
  if (days > table.maxDays) throw new QuoteError(M.maxPolicyDays(table.maxDays, days), "coverageEnd");

  // Age on the coverage start date (or today)
  const refT = startT !== null ? startT : now;
  const age = resolveAge(input, refT, M, M.dobAfterCoverageStart);
  if (startT !== null && startT < now) warnings.push(M.coverageStartInPast);

  // Amount and deductible
  let amount = input.amount === undefined || input.amount === null || input.amount === "" ? table.defaultAmount : Number(input.amount);
  if (!table.amounts.includes(amount)) {
    throw new QuoteError(M.amountOneOf(table.amounts.map(fmt).join(", ")), "amount");
  }
  if (superVisa) {
    notes.push(M.superVisaDays(sv.days));
    if (amount < sv.minAmount) { amount = sv.minAmount; notes.push(M.superVisaAmountBumped(fmt(sv.minAmount))); }
  }
  const allowedDed = {};
  table.deductibles.forEach(d => { allowedDed[String(d)] = true; });
  const deductible = resolveDeductible(input, allowedDed, M, table.defaultDeductible);

  const base = {
    insurerId: table.id, insurer: table.insurer, product: table.product,
    currency: table.currency, effectiveDate: table.effectiveDate,
    age, ageBand: null, amount, deductible, superVisa, days,
    coverageStart: startT !== null ? isoUTC(startT) : null,
    coverageEnd: endT !== null ? isoUTC(endT) : null,
    premium: null, perDay: null, dailyRate: null, available: true,
    appliedMultipliers: applied, notes, warnings,
    agentLink: table.agentLink
  };

  const band = findAgeBand(table, age);
  if (!band) {
    warnings.push(M.notQuotableAge(table.maxQuotableAge, age));
    return Object.assign(base, { available: false });
  }
  base.ageBand = band.label;
  if (table.medicalQuestionsFromAge && age >= table.medicalQuestionsFromAge) notes.push(M.medicalQuestionsFromAge(table.medicalQuestionsFromAge));

  const daily = table.dailyRates[band.id] && table.dailyRates[band.id][String(amount)] && table.dailyRates[band.id][String(amount)][String(deductible)];
  if (daily === undefined || daily === null) throw new QuoteError(M.noAgeBand, "age");
  applied.push({ name: "daily rate", value: daily, detail: `${band.label}, ${fmt(amount)}, ${fmt(deductible)} deductible` });
  applied.push({ name: "days", value: days, detail: "both dates counted" });
  const premium = roundMoney(daily * days);
  notes.push(M.dailyRateLine);
  return Object.assign(base, { premium, perDay: daily, dailyRate: daily, available: true });
}

function isoUTC(t) { return new Date(t).toISOString().slice(0, 10); }

/* -------------------------------------------------------------------------- */
/*  Generic compare across the registry                                       */
/* -------------------------------------------------------------------------- */

const ENGINES = { quoteTravelOutside, quoteVisitorsCanada };

/* registry = insurers.json; tables = { [insurerId]: rateTable } already loaded by the caller
   (the engine does no I/O). Returns entries sorted: priced quotes by premium, then
   unavailable, then placeholders ("quote on the insurer's site"). Input validation errors throw. */
export function compare(registry, product, input, tables, options) {
  if (!registry || !registry.products || !registry.products[product]) throw new QuoteError(messages(options).unknownProduct(product));
  const engineName = registry.products[product].engine;
  const engine = engineName && ENGINES[engineName];
  tables = tables || {};
  const entries = [];
  for (const ins of registry.insurers) {
    if (ins.productKind !== product) continue;
    const entry = { id: ins.id, insurer: ins.insurer, name: ins.name, status: ins.status, agentLink: ins.agentLink, buyLabel: ins.buyLabel || "Buy", includes: ins.includes || [], notes: ins.notes || "", quote: null, message: null };
    if (ins.status !== "live") { entry.message = "quote on the insurer's site"; entries.push(entry); continue; }
    const table = tables[ins.id];
    if (!table) { entry.status = "missing"; entry.message = "quote on the insurer's site"; entries.push(entry); continue; }
    if (!engine) { entry.status = "missing"; entry.message = "no engine for this product yet"; entries.push(entry); continue; }
    entry.quote = engine(table, input, options);
    if (!entry.quote.available) entry.message = entry.quote.warnings[entry.quote.warnings.length - 1] || "not available";
    entries.push(entry);
  }
  const rank = e => e.quote && e.quote.available ? 0 : e.quote ? 1 : e.status === "missing" ? 2 : 3;
  entries.sort((a, b) => rank(a) - rank(b) || ((a.quote && a.quote.premium) || 0) - ((b.quote && b.quote.premium) || 0));
  return { product, label: registry.products[product].label, entries };
}
