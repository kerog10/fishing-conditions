import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normaliseName, matchMarks, mergePlaces, loadMarks, searchWithin } from '../js/marks.js';

const never = new Promise(() => {});
const beach = { name: 'Umhlanga', lat: -29.7, lon: 31.1 };

test('known beaches show at once when the map search hangs', async () => {
  assert.deepEqual(await searchWithin([beach], never, 20), [beach]);
});

test('a quick map search is merged after the known beaches', async () => {
  const other = { name: 'Umhlanga Rocks', lat: -29.72, lon: 31.09 };
  assert.deepEqual(await searchWithin([beach], Promise.resolve([beach, other]), 1000), [beach, other]);
});

test('a failed map search still shows known beaches, else reports the failure', async () => {
  assert.deepEqual(await searchWithin([beach], Promise.reject(new Error('offline')), 1000), [beach]);
  await assert.rejects(searchWithin([], Promise.reject(new Error('offline')), 1000), /offline/);
});

const GAZETTEER = JSON.parse(readFileSync(new URL('../data/gazetteer.json', import.meta.url), 'utf8'));

test('names compare equal whatever the apostrophes, case and spacing', () => {
  assert.equal(normaliseName("Anstey's Beach"), 'ansteys beach');
  assert.equal(normaliseName('  ANSTEYS   beach '), 'ansteys beach');
  assert.equal(normaliseName('Anstey’s Beach'), 'ansteys beach');
});

test("Anstey's Beach is found however it is typed", () => {
  for (const term of ['Ansteys Beach', "Anstey's Beach", 'ansteys', 'Anstey']) {
    const [first] = matchMarks(GAZETTEER, term);
    assert.equal(first?.name, "Anstey's Beach", `no match for ${term}`);
  }
});

test('a mark result carries its region and coordinates', () => {
  const [first] = matchMarks(GAZETTEER, 'Ansteys');

  assert.equal(first.admin, 'Central Coast, KwaZulu-Natal');
  assert.ok(Number.isFinite(first.lat) && Number.isFinite(first.lon));
});

test('a mark without coordinates is not offered, since it cannot be forecast', () => {
  const gz = { regions: {}, marks: [{ name: 'Chain Rocks', aliases: [], lat: null, lon: null }] };

  assert.deepEqual(matchMarks(gz, 'Chain'), []);
});

test('a match at the start of a name ranks above one mid-name', () => {
  const gz = {
    regions: {},
    marks: [
      { name: 'North Beach', aliases: [], lat: -29.8, lon: 31.0 },
      { name: 'Beachwood', aliases: [], lat: -29.7, lon: 31.0 },
    ],
  };

  assert.deepEqual(matchMarks(gz, 'beach').map((p) => p.name), ['Beachwood', 'North Beach']);
});

test('an empty term or missing gazetteer matches nothing', () => {
  assert.deepEqual(matchMarks(GAZETTEER, '  '), []);
  assert.deepEqual(matchMarks(null, 'Ansteys'), []);
});

test('merging lists marks first and drops a map result with the same name', () => {
  const local = [{ name: "Anstey's Beach", lat: -29.92, lon: 31.02 }];
  const remote = [{ name: 'Ansteys Beach', lat: -29.9, lon: 31.0 }, { name: 'Brighton Beach', lat: -29.94, lon: 31.0 }];

  assert.deepEqual(mergePlaces(local, remote).map((p) => p.name), ["Anstey's Beach", 'Brighton Beach']);
});

test('a failed gazetteer load resolves to null rather than breaking search', async () => {
  assert.equal(await loadMarks(async () => { throw new Error('offline'); }), null);
  assert.equal(await loadMarks(async () => ({ ok: false })), null);
});
