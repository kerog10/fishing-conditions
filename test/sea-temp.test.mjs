import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seaTemp, dropWarning, trendWords } from '../js/sea-temp.js';

const START = Date.UTC(2026, 11, 14, 0); // Mon 14 Dec, wall clock as UTC
const H = 3600000;
const hoursFrom = (temps) => temps.map((t, i) => ({ time: new Date(START + i * H), seaSurfaceTemperature: t }));
const at = (h) => new Date(START + h * H);

test('steady water reads as steady with no warning', () => {
  const sea = seaTemp(hoursFrom(Array(96).fill(24)), at(6));
  assert.equal(sea.now, 24);
  assert.equal(sea.trend, 'steady');
  assert.equal(sea.drop, null);
  assert.equal(dropWarning(sea, at(6)), '');
  assert.equal(trendWords(sea), 'Steady');
});

test('a sudden drop ahead is found, with its bottom and when', () => {
  // 24 until Tue 12:00, then down 0.5 an hour to 21, then flat.
  const temps = Array.from({ length: 120 }, (_, i) => (i <= 36 ? 24 : Math.max(21, 24 - (i - 36) * 0.5)));
  const sea = seaTemp(hoursFrom(temps), at(8));
  assert.deepEqual(
    { from: sea.drop.from, to: sea.drop.to, by: sea.drop.by, started: sea.drop.started },
    { from: 24, to: 21, by: 3, started: false },
  );
  assert.equal(sea.drop.at.toISOString(), at(42).toISOString(), 'Tue 18:00, where it bottoms out');
  assert.equal(dropWarning(sea, at(8)),
    'Cold water coming: the sea drops from 24°C to 21°C by Tue 18:00. Fish often go off the bite.');
});

test('a drop already under way says so', () => {
  const temps = Array.from({ length: 96 }, (_, i) => (i < 4 ? 25 : 22));
  const sea = seaTemp(hoursFrom(temps), at(10));
  assert.equal(sea.drop.started, true);
  assert.match(dropWarning(sea, at(10)), /^Cold water: the sea has dropped 3\.0°C to 22°C/);
});

test('an earlier drop the water has recovered from is not flagged', () => {
  const temps = Array.from({ length: 96 }, (_, i) => (i < 2 ? 25 : i < 6 ? 22 : 24.5));
  assert.equal(seaTemp(hoursFrom(temps), at(12)).drop, null);
});

test('a slow seasonal fall is not a cold drop', () => {
  const temps = Array.from({ length: 168 }, (_, i) => 25 - i * 0.03); // 5°C over a week
  const sea = seaTemp(hoursFrom(temps), at(0));
  assert.equal(sea.drop, null);
  assert.equal(trendWords(sea), 'Cooling 0.7°C');
});

test('drops more than three days out are left for later', () => {
  const temps = Array.from({ length: 168 }, (_, i) => (i < 100 ? 24 : 20));
  assert.equal(seaTemp(hoursFrom(temps), at(0)).drop, null);
});

test('no sea readings, as inland, gives nothing', () => {
  assert.equal(seaTemp(hoursFrom(Array(24).fill(null)), at(3)), null);
  assert.equal(seaTemp([], at(3)), null);
  assert.equal(dropWarning(null), '');
});
