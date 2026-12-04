const test = require('node:test');
const assert = require('node:assert');
const { rateFor, quote, easter } = require('../public/prices');

test('paaszondag klopt', () => {
  assert.strictEqual(easter(2026), '2026-04-05');
  assert.strictEqual(easter(2027), '2027-03-28');
  assert.strictEqual(easter(2028), '2028-04-16');
});

test('seizoenen zonder vakantie', () => {
  assert.strictEqual(rateFor('2027-01-20'), 75);  // laagseizoen
  assert.strictEqual(rateFor('2027-10-01'), 75);  // laagseizoen begint 1/10
  assert.strictEqual(rateFor('2027-06-09'), 95);  // middenseizoen (woensdag)
  assert.strictEqual(rateFor('2027-09-30'), 95);  // middenseizoen
  assert.strictEqual(rateFor('2027-07-01'), 115); // zomer
  assert.strictEqual(rateFor('2027-08-31'), 115); // laatste zomernacht
});

test('schoolvakanties, vanaf de vrijdag ervoor', () => {
  assert.strictEqual(rateFor('2026-12-17'), 75);  // donderdag voor kerstvakantie
  assert.strictEqual(rateFor('2026-12-18'), 115); // vrijdagnacht voor kerstvakantie
  assert.strictEqual(rateFor('2027-01-02'), 115); // laatste nacht kerstvakantie
  assert.strictEqual(rateFor('2027-01-03'), 75);  // zondagnacht, maandag weer school
  assert.strictEqual(rateFor('2027-02-10'), 95);  // krokusvakantie
  assert.strictEqual(rateFor('2026-11-04'), 95);  // herfstvakantie
  assert.strictEqual(rateFor('2027-04-01'), 115); // paasvakantie
});

test('verlengde weekends', () => {
  assert.strictEqual(rateFor('2027-05-05'), 115); // woensdagnacht voor Hemelvaart
  assert.strictEqual(rateFor('2027-05-08'), 115); // zaterdagnacht Hemelvaartweekend
  assert.strictEqual(rateFor('2027-05-09'), 95);  // zondagnacht erna: middenseizoen
  assert.strictEqual(rateFor('2027-05-16'), 115); // zondagnacht Pinksteren
  assert.strictEqual(rateFor('2028-04-28'), 115); // 1 mei 2028 is een maandag
  assert.strictEqual(rateFor('2027-11-10'), 75);  // 11 november op woensdag: geen verlengd weekend
});

test('offerte voor een verblijf over twee tarieven', () => {
  const q = quote('2027-06-28', '2027-07-02'); // 28, 29, 30 juni + 1 juli
  assert.deepStrictEqual(q.lines, [{ rate: 115, nights: 1 }, { rate: 95, nights: 3 }]);
  assert.strictEqual(q.stay, 400);
  assert.strictEqual(q.total, 475);
  assert.strictEqual(q.deposit, 150);
  assert.strictEqual(q.tooShort, false);
  assert.strictEqual(quote('2027-06-28', '2027-06-29').tooShort, true);
});
