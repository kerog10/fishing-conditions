import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShareUrl, readSharedPlace, sharePlace } from '../js/share.js';
import { nameForPoint } from '../js/marks.js';

const BASE = 'https://example.github.io/fishing-conditions/?old=1#x';

test('a share link carries the place and drops whatever else was in the address', () => {
  const url = new URL(buildShareUrl(BASE, { lat: -30.084523, lon: 30.868341, name: 'Warner Beach' }));
  assert.equal(url.pathname, '/fishing-conditions/');
  assert.equal(url.hash, '');
  assert.equal(url.searchParams.get('lat'), '-30.08452');
  assert.equal(url.searchParams.get('lon'), '30.86834');
  assert.equal(url.searchParams.get('name'), 'Warner Beach');
  assert.equal(url.searchParams.has('old'), false);
});

test('a link round-trips back to the same place', () => {
  const url = new URL(buildShareUrl(BASE, { lat: -29.9225, lon: 31.0205, name: "Anstey's Beach" }));
  assert.deepEqual(readSharedPlace(url.search), { lat: -29.9225, lon: 31.0205, name: "Anstey's Beach" });
});

test('a link with no place, a bad number or a point outside South Africa is ignored', () => {
  assert.equal(readSharedPlace(''), null);
  assert.equal(readSharedPlace('?lat=-30'), null);
  assert.equal(readSharedPlace('?lat=abc&lon=30'), null);
  assert.equal(readSharedPlace('?lat=51.5&lon=-0.12'), null);
});

test('a long name is cut short and a missing one is empty', () => {
  const long = 'x'.repeat(200);
  assert.equal(readSharedPlace(`?lat=-30&lon=30.8&name=${long}`).name.length, 80);
  assert.equal(readSharedPlace('?lat=-30&lon=30.8').name, '');
});

test('sharing uses the phone share sheet when there is one', async () => {
  const sent = [];
  const nav = { share: async (d) => sent.push(d) };
  assert.equal(await sharePlace('https://x/', 'T', nav), 'shared');
  assert.deepEqual(sent, [{ title: 'T', url: 'https://x/' }]);
});

test('sharing falls back to the clipboard, and a cancel is not an error', async () => {
  const copied = [];
  assert.equal(await sharePlace('https://x/', 'T', { clipboard: { writeText: async (u) => copied.push(u) } }), 'copied');
  assert.deepEqual(copied, ['https://x/']);

  const abort = Object.assign(new Error('no'), { name: 'AbortError' });
  assert.equal(await sharePlace('https://x/', 'T', { share: async () => { throw abort; } }), 'cancelled');
  assert.equal(await sharePlace('https://x/', 'T', {}), 'failed');
});

const GZ = {
  marks: [
    { name: 'Warner Beach', lat: -30.08452, lon: 30.86834 },
    { name: 'Scottburgh', lat: -30.28716, lon: 30.75978 },
    { name: 'No point', lat: null, lon: null },
  ],
};

test('a tap on a beach takes its name, a nearby tap says Near', () => {
  assert.equal(nameForPoint(GZ, -30.0846, 30.8684), 'Warner Beach');
  assert.equal(nameForPoint(GZ, -30.1, 30.86), 'Near Warner Beach');
});

test('a tap far from every beach gets no name', () => {
  assert.equal(nameForPoint(GZ, -29.0, 31.5), null);
  assert.equal(nameForPoint(null, -30.08, 30.86), null);
});
