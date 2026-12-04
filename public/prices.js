// Prijsberekening per nacht. Werkt in de browser (window.CMorePrices) en in Node (tests).
// Een "nacht" is de datum waarop je aankomt voor die nacht: 2026-07-04 = nacht van 4 op 5 juli.
(function (root) {
  const RATES = { hoog: 115, midden: 95, laag: 75 };
  const CLEANING = 75;
  const DEPOSIT = 150;
  const MIN_NIGHTS = 2;

  // Vlaamse schoolvakanties (bron: vlaanderen.be), eerste en laatste vakantiedag.
  // Zomervakantie staat er niet in: juli en augustus zijn altijd hoogseizoen.
  const HOLIDAYS = [
    // 2025-2026
    ['herfst', '2025-10-27', '2025-11-02'], ['kerst', '2025-12-22', '2026-01-04'],
    ['krokus', '2026-02-16', '2026-02-22'], ['pasen', '2026-04-06', '2026-04-19'],
    // 2026-2027
    ['herfst', '2026-11-02', '2026-11-08'], ['kerst', '2026-12-21', '2027-01-03'],
    ['krokus', '2027-02-08', '2027-02-14'], ['pasen', '2027-03-29', '2027-04-11'],
    // 2027-2028
    ['herfst', '2027-11-01', '2027-11-07'], ['kerst', '2027-12-27', '2028-01-09'],
    ['krokus', '2028-02-28', '2028-03-05'], ['pasen', '2028-04-03', '2028-04-17'],
    // 2028-2029
    ['herfst', '2028-10-30', '2028-11-05'], ['kerst', '2028-12-25', '2029-01-07'],
    ['krokus', '2029-02-12', '2029-02-18'], ['pasen', '2029-04-02', '2029-04-15'],
    // 2029-2030
    ['herfst', '2029-10-29', '2029-11-04'], ['kerst', '2029-12-24', '2030-01-06'],
    ['krokus', '2030-03-04', '2030-03-10'], ['pasen', '2030-04-08', '2030-04-22'],
  ];
  const HOLIDAY_RATE = { herfst: 'midden', krokus: 'midden', kerst: 'hoog', pasen: 'hoog' };

  const pad = n => String(n).padStart(2, '0');
  const toIso = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const add = (s, n) => { const d = fromIso(s); d.setUTCDate(d.getUTCDate() + n); return toIso(d); };
  const weekday = s => fromIso(s).getUTCDay(); // 0 = zondag

  // Paaszondag (algoritme van Meeus/Jones/Butcher).
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return y + '-' + pad(month) + '-' + pad(day);
  }

  // Nachten van de verlengde weekends in een jaar.
  function longWeekendNights(y) {
    const nights = new Set();
    const range = (from, n) => { for (let i = 0; i < n; i++) nights.add(add(from, i)); };
    const e = easter(y);
    range(add(e, -2), 3);   // Paasmaandag: vrijdag-, zaterdag- en zondagnacht
    range(add(e, 38), 4);   // Hemelvaart (do) + brugdag (vr): woensdag- t.e.m. zaterdagnacht
    range(add(e, 47), 3);   // Pinkstermaandag: vrijdag- t.e.m. zondagnacht
    // 1 mei en 11 november geven enkel een verlengd weekend op een maandag of vrijdag.
    [y + '-05-01', y + '-11-11'].forEach(day => {
      if (weekday(day) === 1) range(add(day, -3), 3);
      if (weekday(day) === 5) range(add(day, -1), 3);
    });
    return nights;
  }

  const longWeekendCache = {};
  const isLongWeekend = s => {
    const y = Number(s.slice(0, 4));
    return (longWeekendCache[y] = longWeekendCache[y] || longWeekendNights(y)).has(s);
  };

  // Een vakantie (ma t.e.m. zo) telt vanaf de vrijdagnacht ervoor tot de laatste nacht vóór de terugkeer naar school.
  function holidayOf(s) {
    for (const [name, start, end] of HOLIDAYS) {
      if (s >= add(start, -3) && s < end) return name;
    }
    return null;
  }

  // Tarief voor één nacht: het hoogste tarief dat van toepassing is.
  function rateFor(s) {
    const month = Number(s.slice(5, 7));
    let tier = month >= 5 && month <= 9 ? 'midden' : 'laag'; // middenseizoen 1/5 – 30/9
    if (month === 7 || month === 8) tier = 'hoog';
    const holiday = holidayOf(s);
    if (holiday && RATES[HOLIDAY_RATE[holiday]] > RATES[tier]) tier = HOLIDAY_RATE[holiday];
    if (isLongWeekend(s) && RATES.hoog > RATES[tier]) tier = 'hoog';
    return RATES[tier];
  }

  // Volledige prijs voor een verblijf van aankomst t.e.m. de nacht vóór vertrek.
  function quote(checkIn, checkOut) {
    const perRate = {};
    let nights = 0, stay = 0;
    for (let d = checkIn; d < checkOut; d = add(d, 1)) {
      const r = rateFor(d);
      perRate[r] = (perRate[r] || 0) + 1;
      stay += r; nights++;
    }
    const lines = Object.keys(perRate).map(Number).sort((a, b) => b - a).map(rate => ({ rate, nights: perRate[rate] }));
    return { nights, lines, stay, cleaning: CLEANING, total: stay + CLEANING, deposit: DEPOSIT, tooShort: nights < MIN_NIGHTS };
  }

  const api = { RATES, CLEANING, DEPOSIT, MIN_NIGHTS, rateFor, quote, easter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CMorePrices = api;
})(typeof window !== 'undefined' ? window : this);
