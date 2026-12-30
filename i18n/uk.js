/* Investsure insurance line — українські рядки для скриптів (insurance.js, сторінка порівняння цін, рушій розрахунку).
   Підключається перед insurance.js на кожній українській сторінці. Ключі ті самі, що в en.js і ru.js. */
(function(){
  /* форми множини: pl(n, "день", "дні", "днів") */
  function pl(n, one, few, many){
    var m10 = n % 10, m100 = n % 100;
    if(m10 === 1 && m100 !== 11) return one;
    if(m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  var days = function(n){ return n + " " + pl(n, "день", "дні", "днів"); };
  var years = function(n){ return n + " " + pl(n, "рік", "роки", "років"); };
  var children = function(n){ return n + " " + pl(n, "дитина", "дитини", "дітей"); };
  var band = function(label){ return label === "Under 18" ? "до 18" : label; };

  window.I18N = {
    lang: "uk",
    locale: "uk-UA",

    /* помічник «Який план підходить?» на головній (insurance.js) */
    helper: {
      showThese: "Показати ці плани",
      showThis: "Показати цей план",
      /* посилання на сторінку порівняння; ключі збігаються з insurance.js MAP[...].compare */
      compareVisitors: "Порівняти ціни для гостей на одній сторінці",
      compareTravel: "Порівняти ціни для поїздок на одній сторінці",
      results: {
        "visitors-yes": { title: "Super Visa",
          text: "Для заяви потрібне медичне страхування на суму не менше $100 000, чинне протягом одного року з дня в'їзду, від канадської страхової компанії або від іноземної, схваленої міністром. Обидва плани нижче продають канадські страхові компанії." },
        "visitors-no": { title: "Гість Канади",
          text: "Обидва плани — для гостя, якого не покриває провінційне медичне страхування. Купіть до його приїзду: сайт страхової компанії розрахує ціну на дати візиту ще до оплати." },
        "travel-one": { title: "Одна поїздка",
          text: "План на одну поїздку покриває дати однієї поїздки. Купіть його до виїзду з Канади: за кордоном вибір буде значно вужчим." },
        "travel-many": { title: "Кілька поїздок на рік",
          text: "Річний план покриває кожну поїздку до визначеної кількості днів. За двох-трьох поїздок на рік він зазвичай коштує дешевше, ніж купувати поліс щоразу." },
        "student": { title: "Іноземний студент",
          text: "Студентський план покриває медичні витрати, поки на вас не поширюється провінційне медичне страхування. Перевірте на сайті страхової компанії, чи підходять ваш навчальний заклад і дозвіл на навчання." },
        "expat": { title: "Життя за кордоном",
          text: "План для експатів — для тих, хто надовго живе за межами своєї країни, а не їде у відпустку. Сайт страхової компанії покаже, хто може його купити, ще до оплати." }
      }
    },

    /* сторінка «Порівняти ціни» (quotes/index.html) */
    quotes: {
      tripStart: "Початок поїздки",
      policyStart: "Початок полісу",
      tripEnd: "Кінець поїздки",
      firstTripEnds: "Кінець першої поїздки (необов'язково)",
      loading: "Завантажуємо таблиці тарифів…",
      loadError: "<b>Не вдалося завантажити таблиці тарифів.</b> Відкрийте цю сторінку з сайту (https://insurance.investsure.ca/uk/quotes/), а не як файл, або розрахуйте ціну на сайті страхової компанії зі сторінки <a href=\"../index.html#travel-outside\">«Купити онлайн»</a>.",
      checkForm: "Перевірте форму.",
      somethingWrong: "Під час розрахунку ціни щось пішло не так.",
      from: "від",
      noPrice: "Для цього випадку ціни немає",
      ratesNotLoaded: "Тарифи ще не завантажено",
      perDayLine: function(perDay, n){ return perDay + " на день · " + days(n); },
      perYearLine: function(daysPerTrip){ return "на рік · кількість поїздок не обмежена, до " + daysPerTrip + " днів кожна"; },
      classNote: function(rateClass){ return "Тариф " + rateClass + "; за медичною анкетою вам можуть призначити вищий клас."; },
      fineLine: function(age, b, ded, smoker, companion){ return "Вік " + age + " (" + b + ") · франшиза " + ded + (smoker ? " · надбавка за куріння" : "") + (companion ? " · знижка за спільну покупку" : ""); },
      rateTableLine: function(insurer, date){ return "Таблиця тарифів " + insurer + " чинна з " + (/\.$/.test(date) ? date : date + ".") + " Остаточну ціну підтверджує сайт страхової компанії."; },
      summarySingle: function(age, start, end, n, ded){ return "Вік " + age + " на день виїзду · з " + start + " до " + end + " · " + days(n) + ", рахуючи обидві дати · франшиза " + ded; },
      summaryMulti: function(age, perTrip, ded){ return "Вік " + age + " · річний план, до " + perTrip + " днів на поїздку · франшиза " + ded; },
      /* вкладка «Гості Канади» */
      fineLineVisitors: function(age, b, amount, ded, superVisa){ return "Вік " + age + " (" + b + ") · покриття " + amount + " · франшиза " + ded + (superVisa ? " · Super Visa" : ""); },
      summaryVisitors: function(age, start, end, n, amount, ded, superVisa){ return (superVisa ? "Super Visa · " : "") + "Вік " + age + " на дату початку · з " + start + " до " + end + " · " + days(n) + ", рахуючи обидві дати · " + amount + " · франшиза " + ded; },
      coverageEndAuto: function(end){ return "Закінчується " + end + " (365 днів)"; },
      contactUs: "Запитайте нас",
      contactHref: "../about.html#contact",
      questionnairePattern: "анкет",
      bandLabels: { "Under 18": "до 18" },
      insurers: {
        "gms-travelstar": {
          buyLabel: "Купити на сайті GMS",
          includes: [
            "Невідкладна медична допомога до $5 млн",
            "Лікарня, швидка, невідкладна стоматологія, 24 основні види покриття",
            "Цілодобова допомога в поїздці та онлайн-лікар",
            "До шести дітей віком до 16 років безкоштовно за планом на одну поїздку"
          ],
          notes: "Тарифи з брошури GMS TravelStar, чинної з 22 серпня 2024 р. Не продається у Квебеку, Нью-Брансвіку та Нунавуті."
        },
        "dest-leisure": {
          buyLabel: "Розрахувати ціну на сайті Destination",
          notes: "Тарифи не завантажено — доступ до API запитано 29.12.2026. Поки що ціну розраховує сайт страхової компанії."
        },
        "gms-visitors": {
          buyLabel: "Купити на сайті GMS",
          includes: [
            "Невідкладні медичні витрати до обраної суми: від $25 000 до $150 000",
            "До 55 років без медичних запитань; наявні захворювання покриваються, якщо стабільні 180 днів",
            "Поїздки за межі Канади до 30 днів; автоматичне продовження на 48 годин у разі затримки",
            "Super Visa: $100 000 або $150 000 на один рік"
          ],
          notes: "Тарифи з брошури GMS Visitors to Canada, чинної з 15 квітня 2025 р. Франшиза — на кожен страховий випадок. До ціни може додаватися податок. Не продається у Квебеку, Нью-Брансвіку та Нунавуті."
        },
        "dest-visitors": { buyLabel: "Розрахувати ціну на сайті Destination", notes: "Тарифи не завантажено — доступ до API запитано 29.12.2026. Поки що ціну розраховує сайт страхової компанії." }
      }
    },

    /* повідомлення рушія розрахунку (quotes/engine.js, options.messages) */
    engine: {
      locale: "uk-UA",
      labels: { birthDate: "дату народження", tripStart: "дату початку поїздки", tripEnd: "дату завершення поїздки", coverageStart: "дату початку покриття", coverageEnd: "дату завершення покриття" },
      enterAsDate: function(label){ return "Вкажіть " + label + " у форматі дати."; },
      notRealDate: function(label){ return "Перевірте " + label + ": такої календарної дати не існує."; },
      ageRange: "Вкажіть вік від 0 до 120 років.",
      dobAfterStart: "Дата народження пізніша за дату початку поїздки. Перевірте її.",
      dobAbove120: "Перевірте дату народження: виходить вік понад 120 років.",
      enterDob: "Вкажіть дату народження мандрівника.",
      deductibleOneOf: function(list){ return "Франшиза може бути лише однією з: " + list + "."; },
      notTravelTable: "Ця таблиця тарифів не для поїздок за межі Канади.",
      multiTripLengths: function(lengths){ return "Річний план покриває " + lengths.join(" або ") + " днів на поїздку. Виберіть один із цих варіантів."; },
      endBeforeStart: "Дата завершення поїздки раніша за дату початку.",
      daysWhole: "Вкажіть кількість днів цілим числом від 1.",
      noAgeBand: "Для цього віку немає тарифу.",
      startInPast: "Дата початку поїздки вже минула. Страхування для поїздки потрібно оформити до виїзду з Канади.",
      unknownClass: function(c){ return "Невідомий тарифний клас «" + c + "»."; },
      questionnaireNote: function(age, classes, rateClass){ return "У " + years(age) + " тарифний клас (" + classes + ") визначає медична анкета страхової компанії. Показано ціну за тарифом " + rateClass + "; вищий клас коштує дорожче."; },
      underAgeOnlyDefault: function(fromAge, cls){ return "До " + fromAge + " років діє лише тариф " + cls + "."; },
      smokerFromAge: function(minAge){ return "Надбавка за куріння застосовується з " + minAge + " років; тут її не застосовано."; },
      noMultiTripForBand: function(label){ return "Для віку " + band(label) + " річний тариф не публікується."; },
      noMultiRate: "Для цього класу й тривалості поїздки немає річного тарифу.",
      tripLongerThanMulti: function(n, perTrip){ return "Ваша поїздка — " + days(n) + ", а річний план покриває " + perTrip + " днів на поїздку. Виберіть довший план або додайте план на одну поїздку на зайві дні."; },
      companionSingleOnly: "Знижка 5 % за спільну покупку діє лише для планів на одну поїздку.",
      childrenSingleOnly: "Діти безкоштовно лише за планом на одну поїздку; у річному плані кожна дитина оплачується окремо.",
      annualPerPerson: "Річна ціна на одну особу, кількість поїздок за рік не обмежена.",
      enterTripDates: "Вкажіть дати початку й завершення поїздки.",
      singleMaxDays: function(max, n){ return "План на одну поїздку покриває не більше " + max + " днів. Ваша поїздка — " + days(n) + "."; },
      publishedUpTo: function(max, n){ return "Опублікована таблиця покриває поїздки до " + max + " днів. Для " + n + " днів ціну розрахує сайт страхової компанії."; },
      noSingleRate: "Для цього віку й класу немає тарифу на одну поїздку.",
      companionApplied: function(percent){ return "Застосовано знижку " + percent + " % за спільну покупку; її отримує кожен член сім'ї, старший за 16 років, який купує разом із вами."; },
      childrenFree: function(free, underAge){ return children(free) + " до " + underAge + " років " + (free === 1 ? "їде" : "їдуть") + " безкоштовно за цим планом на одну поїздку."; },
      extraChildren: function(extra){ return "Ще " + children(extra) + " " + (extra === 1 ? "оплачується" : "оплачуються") + " за тарифом «до 18 років»."; },
      childrenOnlyWithAdult: "Діти їдуть безкоштовно лише за планом дорослого на одну поїздку.",
      unknownProduct: function(p){ return "Невідомий продукт «" + p + "»."; },
      /* гості Канади */
      notVisitorsTable: "Ця таблиця тарифів не для гостей Канади.",
      dobAfterCoverageStart: "Дата народження пізніша за дату початку покриття. Перевірте її.",
      enterCoverageDates: "Вкажіть дати початку й завершення покриття.",
      coverageEndBeforeStart: "Дата завершення покриття раніша за дату початку.",
      maxPolicyDays: function(max, n){ return "План для гостей покриває не більше " + max + " днів. За вашими датами виходить " + days(n) + "."; },
      amountOneOf: function(list){ return "Сума покриття може бути лише однією з: " + list + "."; },
      coverageStartInPast: "Дата початку покриття вже минула. Покриття починається не раніше дня покупки.",
      notQuotableAge: function(maxAge, age){ return "Опублікована таблиця містить тарифи для гостей віком до " + maxAge + " років включно; для віку " + age + " ціни онлайн немає. Запитайте нас."; },
      superVisaDays: function(n){ return "Super Visa: покриття на " + n + " днів (один рік), як вимагає заява."; },
      superVisaAmountBumped: function(min){ return "Для Super Visa потрібне покриття не менше " + min + "; суму збільшено до " + min + "."; },
      medicalQuestionsFromAge: function(fromAge){ return "З " + fromAge + " років страхова компанія ставить медичні запитання на своєму сайті; до " + fromAge + " років їх немає."; },
      dailyRateLine: "Денний тариф, помножений на кількість днів; рахуються і перший, і останній день."
    }
  };
})();
