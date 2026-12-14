import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITS, PROTECTED, GENERAL, LIMITS_CHECKED, isClosed, seasonText, matchesFish,
} from '../js/limits-content.js';

const rule = (name) => LIMITS.find((r) => r.name === name);
const day = (iso) => new Date(`${iso}T12:00:00`);

test('every limit has a name, a bag and a sane size', () => {
  for (const r of LIMITS) {
    assert.ok(r.name, 'missing name');
    assert.ok(Number.isInteger(r.bag) && r.bag > 0, `${r.name} bag`);
    assert.ok(r.size === null || (r.size > 0 && r.size < 200), `${r.name} size`);
  }
});

test('names are unique and none is also on the protected list', () => {
  const names = LIMITS.map((r) => r.name.toLowerCase());
  assert.equal(new Set(names).size, names.length);
  for (const p of PROTECTED) assert.equal(names.includes(p.toLowerCase()), false, p);
});

test('the headline KZN limits match the regulations', () => {
  assert.deepEqual([rule('Shad').size, rule('Shad').bag], [30, 4]);
  assert.deepEqual([rule('Garrick').size, rule('Garrick').bag], [70, 2]);
  assert.deepEqual([rule('Kob, shore and estuary').size, rule('Kob, shore and estuary').bag], [60, 1]);
  assert.deepEqual([rule('Galjoen').size, rule('Galjoen').bag], [35, 2]);
});

test('shad is closed in October and November only', () => {
  const shad = rule('Shad');
  assert.equal(isClosed(shad, day('2026-09-30')), false);
  assert.equal(isClosed(shad, day('2026-10-01')), true);
  assert.equal(isClosed(shad, day('2026-11-30')), true);
  assert.equal(isClosed(shad, day('2026-12-01')), false);
});

test('the galjoen season wraps over New Year to the end of February', () => {
  const galjoen = rule('Galjoen');
  assert.equal(isClosed(galjoen, day('2026-10-14')), false);
  assert.equal(isClosed(galjoen, day('2026-10-15')), true);
  assert.equal(isClosed(galjoen, day('2026-12-14')), true);
  assert.equal(isClosed(galjoen, day('2027-02-28')), true);
  assert.equal(isClosed(galjoen, day('2027-03-01')), false);
  assert.equal(isClosed(galjoen, day('2028-02-29')), true);
});

test('a fish with no season is never closed', () => {
  assert.equal(isClosed(rule('Garrick'), day('2026-10-20')), false);
  assert.equal(seasonText(rule('Garrick')), '');
});

test('seasons read in plain words', () => {
  assert.equal(seasonText(rule('Shad')), 'Closed 1 Oct to 30 Nov');
  assert.equal(seasonText(rule('Galjoen')), 'Closed 15 Oct to end Feb');
});

test('the filter matches a name or another name, ignoring case', () => {
  assert.equal(matchesFish(rule('Shad'), 'elf'), true);
  assert.equal(matchesFish(rule('Black musselcracker'), 'POENSKOP'), true);
  assert.equal(matchesFish(rule('Shad'), 'garrick'), false);
  assert.equal(matchesFish(rule('Shad'), '  '), true);
  assert.equal(matchesFish(rule('Baardman'), 'elf'), false, 'must not match inside Tasselfish');
  assert.equal(matchesFish(rule('White musselcracker'), 'cracker'), false);
  assert.equal(matchesFish(rule('White musselcracker'), 'muss'), true);
});

test('the page carries a check date and the permit rule', () => {
  assert.match(LIMITS_CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(GENERAL.some((g) => /permit/i.test(g)));
});
