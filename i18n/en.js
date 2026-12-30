/* Investsure insurance line — English strings for the scripts (insurance.js, quotes page, quote engine).
   Loaded before insurance.js on every English page. ru.js and uk.js have the same keys. */
window.I18N = {
  lang: "en",
  locale: "en-CA",

  /* "Which plan fits?" helper on the home page (insurance.js) */
  helper: {
    showThese: "Show these plans",
    showThis: "Show this plan",
    /* deep links into the compare page; keys match insurance.js MAP[...].compare */
    compareVisitors: "Compare visitor prices on one page",
    compareTravel: "Compare travel prices on one page",
    results: {
      "visitors-yes": { title: "Super Visa",
        text: "The application needs medical coverage of at least $100,000, valid for one year from the day they arrive, from a Canadian insurer or a foreign insurer approved by the Minister. Both plans below are sold by Canadian insurers." },
      "visitors-no": { title: "Visitor to Canada",
        text: "Both plans are for a visitor who is not covered by a provincial health plan. Buy before they arrive; the insurer's site quotes the price for the dates of the visit before you pay." },
      "travel-one": { title: "One trip",
        text: "A single-trip plan covers the dates of one trip. Buy it before you leave Canada, because your options shrink once you are abroad." },
      "travel-many": { title: "Several trips a year",
        text: "An annual multi-trip plan covers every trip up to a set number of days each time. For two or three trips a year it usually costs less than buying coverage each time." },
      "student": { title: "International student",
        text: "A student plan covers medical costs while a provincial health plan does not apply to you. Check on the insurer's site whether your school and your permit qualify." },
      "expat": { title: "Living abroad",
        text: "An expat plan is for someone living outside their home country for a longer period, not for a holiday. The insurer's site shows who is eligible before you pay." }
    }
  },

  /* Compare prices page (quotes/index.html inline script) */
  quotes: {
    tripStart: "Trip start",
    policyStart: "Policy start",
    tripEnd: "Trip end",
    firstTripEnds: "First trip ends (optional)",
    loading: "Loading rate tables…",
    loadError: "<b>The rate tables could not be loaded.</b> Open this page from the website (https://insurance.investsure.ca/quotes/) rather than as a file, or get the quote on the insurer's site from the <a href=\"../index.html#travel-outside\">Buy online</a> page.",
    checkForm: "Please check the form.",
    somethingWrong: "Something went wrong working out the price.",
    from: "from",
    noPrice: "No price for this case",
    ratesNotLoaded: "Quote on the insurer's site",
    /* money is already formatted ("$28.90"); days and ages are numbers */
    perDayLine: (perDay, days) => perDay + " per day · " + days + " days",
    perYearLine: (daysPerTrip) => "per year · unlimited trips up to " + daysPerTrip + " days each",
    classNote: (rateClass) => rateClass + " rate; the medical questionnaire may place you in a higher class.",
    fineLine: (age, band, ded, smoker, companion) => "Age " + age + " (" + band + ") · " + ded + " deductible" + (smoker ? " · smoker surcharge" : "") + (companion ? " · companion discount" : ""),
    rateTableLine: (insurer, date) => insurer + " rate table effective " + date + ". The insurer's site confirms the price.",
    summarySingle: (age, start, end, days, ded) => "Age " + age + " on departure · " + start + " to " + end + " · " + days + " days, both dates counted · " + ded + " deductible",
    summaryMulti: (age, perTrip, ded) => "Age " + age + " · annual plan, " + perTrip + " days per trip · " + ded + " deductible",
    /* Visitors to Canada tab */
    fineLineVisitors: (age, band, amount, ded, superVisa) => "Age " + age + " (" + band + ") · " + amount + " coverage · " + ded + " deductible" + (superVisa ? " · Super Visa" : ""),
    summaryVisitors: (age, start, end, days, amount, ded, superVisa) => (superVisa ? "Super Visa · " : "") + "Age " + age + " on the start date · " + start + " to " + end + " · " + days + " days, both dates counted · " + amount + " · " + ded + " deductible",
    coverageEndAuto: (end) => "Ends " + end + " (365 days)",
    contactUs: "Ask us",
    contactHref: "../about.html#contact",
    /* a note from the engine that matches this pattern is replaced by classNote when the price is "from" */
    questionnairePattern: "questionnaire",
    /* age-band labels from the rate table ("Under 18", "80+"); English shows them as they are */
    bandLabels: {},
    /* per-insurer texts from quotes/insurers.json (buyLabel, includes, notes), overridden per language; English uses the JSON as is */
    insurers: {}
  },

  /* Quote engine messages (quotes/engine.js): English lives in the engine itself as MESSAGES */
  engine: null
};
