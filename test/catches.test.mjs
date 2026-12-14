import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag) {
  return {
    tagName: tag, className: '', textContent: undefined, children: [], attributes: {},
    listeners: {}, hidden: false, value: '', checked: false,
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    fire(type) { for (const fn of this.listeners[type] ?? []) fn({ preventDefault() {} }); },
    querySelectorAll(sel) { return flatten(this).filter((n) => n.tagName === sel); },
    focus() {},
  };
}
const flatten = (node) => [node, ...(node.children ?? []).flatMap(flatten)];
globalThis.document = { createElement: makeElement };

const C = await import('../js/catches.js');
const { renderCatches } = await import('../js/ui-catches.js');

const textsOf = (node) => flatten(node).map((n) => n.textContent).filter(Boolean);
const byClass = (node, cls) => flatten(node).filter((n) => String(n.className).split(' ').includes(cls));
const byId = (node, id) => flatten(node).find((n) => n.id === id);

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    data,
  };
}

// Hours like the app's: local wall clock stamped as UTC, a tide rising to noon.
function hours() {
  const out = [];
  for (let h = 0; h < 24; h++) {
    out.push({
      time: new Date(Date.UTC(2026, 11, 14, h)),
      seaLevel: Math.sin(((h - 6) / 12) * Math.PI),
      windSpeed: 12.4, windDirection: 45, swellHeight: 1.26, seaSurfaceTemperature: 23.84, final: 63.6,
    });
  }
  return out;
}

test('catches save and load under a key that Reset app does not clear', () => {
  const storage = memoryStorage();
  assert.equal(C.CATCHES_KEY.startsWith('fc:'), false);
  const list = C.addCatch([], { id: 'a', species: 'Shad', time: '2026-12-14T06:30' });
  assert.equal(C.saveCatches(list, storage), true);
  assert.deepEqual(C.loadCatches(storage), list);
});

test('a broken saved list loads as empty, and junk rows are dropped', () => {
  const storage = memoryStorage();
  storage.setItem(C.CATCHES_KEY, '{nope');
  assert.deepEqual(C.loadCatches(storage), []);
  storage.setItem(C.CATCHES_KEY, JSON.stringify([{ id: 'a', species: 'Kob', time: '2026-12-01T20:00' }, { id: 'b' }, null]));
  assert.equal(C.loadCatches(storage).length, 1);
});

test('the newest catch comes first, and remove drops only that one', () => {
  let list = C.addCatch([], { id: 'a', species: 'Shad', time: '2026-12-10T06:00' });
  list = C.addCatch(list, { id: 'b', species: 'Kob', time: '2026-12-12T20:00' });
  list = C.addCatch(list, { id: 'c', species: 'Bream', time: '2026-12-11T09:00' });
  assert.deepEqual(list.map((c) => c.id), ['b', 'c', 'a']);
  assert.deepEqual(C.removeCatch(list, 'c').map((c) => c.id), ['b', 'a']);
});

test('conditions come from the forecast hour at the time of the catch', () => {
  const c = C.conditionsAt({ time: new Date('2026-12-14T09:20:00Z'), hours: hours(), lat: -30.08, lon: 30.87 });
  assert.equal(c.tide, 'rising');
  assert.equal(c.windSpeed, 12);
  assert.equal(c.windDir, 'NE');
  assert.equal(c.swell, 1.3);
  assert.equal(c.seaTemp, 23.8);
  assert.equal(c.score, 64);
  assert.equal(c.light, 'day');
  assert.match(c.moon.name, /moon|crescent|quarter|gibbous/i);
});

test('without a forecast near the time, only the moon and light are kept', () => {
  const c = C.conditionsAt({ time: new Date('2026-12-01T21:00:00Z'), hours: hours() });
  assert.equal(c.tide, null);
  assert.equal(c.windSpeed, null);
  assert.equal(c.light, 'night');
  assert.ok(c.moon.lit >= 0);
});

test('dawn and dusk are the hour either side of sunrise and sunset', () => {
  const dawn = C.conditionsAt({ time: new Date('2026-12-14T05:00:00Z') });
  const dusk = C.conditionsAt({ time: new Date('2026-12-14T19:20:00Z') });
  assert.equal(dawn.light, 'dawn');
  assert.equal(dusk.light, 'dusk');
});

const caught = (species, tide, light, spot = 'Warner Beach', strong = false) => ({
  id: Math.random().toString(36), species, time: '2026-12-14T06:00',
  spot: { name: spot }, conditions: { tide, light, moon: { strong } },
});

test('patterns need three catches, then name what covers at least half', () => {
  assert.deepEqual(C.insights([caught('Kob', 'rising', 'night'), caught('Kob', 'rising', 'night')]), []);
  const lines = C.insights([
    caught('Kob', 'rising', 'night', 'Warner Beach', true),
    caught('Kob', 'rising', 'night', 'Warner Beach', true),
    caught('Kob', 'falling', 'dusk', 'Scottburgh'),
    caught('Shad', 'rising', 'dawn', 'Warner Beach'),
  ]);
  assert.ok(lines.includes('3 of 4 came on a tide coming in.'), lines.join(' | '));
  assert.ok(lines.includes('Your best spot is Warner Beach, with 3 catches.'));
  assert.ok(lines.includes('2 of 4 came near a new or full moon.'));
  assert.ok(lines.includes('Kob: 2 of 3 came on a tide coming in.'));
  assert.equal(lines.some((l) => l.startsWith('Shad:')), false, 'one shad is not a pattern');
});

test('no pattern is claimed when nothing covers half', () => {
  const lines = C.insights([
    caught('Kob', 'rising', 'night', 'A'), caught('Kob', 'falling', 'dawn', 'B'), caught('Kob', 'slack', 'day', 'C'),
  ]);
  assert.deepEqual(lines, []);
});

function render(options = {}) {
  const target = makeElement('section');
  const calls = [];
  const built = renderCatches(target, {
    catches: [], patterns: [], species: ['Kob', 'Shad'], spots: [{ id: 'w', name: 'Warner Beach' }],
    defaultSpotId: 'w', nowValue: '2026-12-14T09:00', now: new Date('2026-12-14T09:00:00Z'),
    onOpenForm: () => calls.push('open'), onCancel: () => calls.push('cancel'),
    onSave: (f) => calls.push(f), onRemove: (id) => calls.push(`remove ${id}`),
    ...options,
  });
  return { target, calls, built };
}

test('an empty log offers the button and says how many more to log', () => {
  const { target, calls } = render();
  assert.ok(textsOf(target).includes('Log 3 more catches to see patterns.'));
  byClass(target, 'catch-open')[0].fire('click');
  assert.deepEqual(calls, ['open']);
});

test('the form refuses an empty fish or a future time, then saves', () => {
  const { target, calls } = render({ formOpen: true });
  const form = byClass(target, 'catch-form')[0];
  form.fire('submit');
  const error = byClass(target, 'catch-error')[0];
  assert.equal(error.hidden, false);
  assert.equal(error.textContent, 'Say which fish you caught.');

  byId(target, 'catch-fish').value = 'Kob';
  byId(target, 'catch-when').value = '2026-12-14T10:00';
  form.fire('submit');
  assert.equal(error.textContent, 'That time has not happened yet.');

  byId(target, 'catch-when').value = '2026-12-14T06:15';
  byId(target, 'catch-size').value = '72';
  assert.equal(byId(target, 'catch-where').value, 'Warner Beach', 'starts on the open spot');
  byId(target, 'catch-where').value = '  My secret gully ';
  form.fire('submit');
  assert.deepEqual(calls.at(-1), {
    species: 'Kob', place: 'My secret gully', located: null, time: '2026-12-14T06:15', sizeCm: 72, kept: false, note: '',
  });
});

test('the Where box suggests saved spots and beaches, and can use your location', async () => {
  const here = { name: 'Near Scottburgh', lat: -30.28, lon: 30.75 };
  const { target, calls } = render({ formOpen: true, places: ['Scottburgh', 'Warner Beach'], onLocate: async () => here });
  const options = byId(target, 'catch-places').children.map((o) => o.value);
  assert.deepEqual(options, ['Warner Beach', 'Scottburgh']);

  const button = byClass(target, 'catch-locate')[0];
  for (const fn of button.listeners.click) await fn();
  assert.equal(byId(target, 'catch-where').value, 'Near Scottburgh');
  byId(target, 'catch-fish').value = 'Shad';
  byClass(target, 'catch-form')[0].fire('submit');
  assert.deepEqual(calls.at(-1).located, here);
});

test('a failed location says so and keeps what was typed', async () => {
  const { target } = render({ formOpen: true, onLocate: async () => null });
  const button = byClass(target, 'catch-locate')[0];
  for (const fn of button.listeners.click) await fn();
  assert.equal(byId(target, 'catch-where').value, 'Warner Beach');
  assert.match(byClass(target, 'catch-locate-note')[0].textContent, /Type the place instead/);
});

test('no location button where the browser cannot locate', () => {
  const { target } = render({ formOpen: true });
  assert.equal(byClass(target, 'catch-locate').length, 0);
});

const SAVED = {
  id: 'x', species: 'Shad', time: '2026-12-13T06:15', sizeCm: 41, kept: true, note: 'sardine',
  spot: { name: 'Umkomaas', lat: -30.2, lon: 30.8 }, conditions: { tide: 'rising' },
};

test('editing keeps the id and the order by time', () => {
  const list = [
    { id: 'b', species: 'Kob', time: '2026-12-12T20:00' },
    { id: 'a', species: 'Bream', time: '2026-12-10T06:00' },
  ];
  const moved = C.updateCatch(list, 'a', { time: '2026-12-13T07:00', sizeCm: 30 });
  assert.deepEqual(moved.map((c) => c.id), ['a', 'b']);
  assert.deepEqual(moved[0], { id: 'a', species: 'Bream', time: '2026-12-13T07:00', sizeCm: 30 });
  assert.equal(C.updateCatch(list, 'nope', { species: 'X' }), list);
});

test('only a new time or place needs the conditions worked out again', () => {
  assert.equal(C.movedCatch(SAVED, { time: SAVED.time, place: ' umkomaas ' }), false);
  assert.equal(C.movedCatch(SAVED, { time: '2026-12-13T07:00', place: 'Umkomaas' }), true);
  assert.equal(C.movedCatch(SAVED, { time: SAVED.time, place: 'Scottburgh' }), true);
  assert.equal(C.movedCatch(SAVED, { time: SAVED.time, place: 'Umkomaas', located: { lat: 1, lon: 2 } }), true);
  assert.equal(C.movedCatch({ ...SAVED, spot: null }, { time: SAVED.time, place: '' }), false);
});

test('Edit opens the form in place, filled in, and saves with the same id', () => {
  const { target, calls, built } = render({ catches: [SAVED], editingId: 'x', onEdit: () => {} });
  assert.ok(built, 'the form is there to focus');
  assert.equal(byClass(target, 'catch-open').length, 1, 'the new-catch button stays');
  assert.equal(byClass(target, 'catch-edit').length, 0, 'the row being edited is the form');
  assert.equal(byId(target, 'catch-fish').value, 'Shad');
  assert.equal(byId(target, 'catch-where').value, 'Umkomaas');
  assert.equal(byId(target, 'catch-when').value, '2026-12-13T06:15');
  assert.equal(byId(target, 'catch-size').value, '41');
  assert.equal(byId(target, 'catch-note').value, 'sardine');
  assert.equal(byClass(target, 'catch-save')[0].textContent, 'Save changes');
  byId(target, 'catch-size').value = '43';
  byClass(target, 'catch-form')[0].fire('submit');
  assert.deepEqual(calls.at(-1), {
    id: 'x', species: 'Shad', place: 'Umkomaas', located: null, time: '2026-12-13T06:15', sizeCm: 43, kept: true, note: 'sardine',
  });
});

test('each catch has an Edit button', () => {
  const edits = [];
  const { target } = render({ catches: [SAVED], onEdit: (id) => edits.push(id) });
  byClass(target, 'catch-edit')[0].fire('click');
  assert.deepEqual(edits, ['x']);
});

test('a backup round-trips, and loading it twice adds nothing', () => {
  const list = [
    { id: 'a', species: 'Shad', time: '2026-12-10T06:00' },
    { id: 'b', species: 'Kob', time: '2026-12-12T20:00', conditions: { tide: 'rising' } },
  ];
  const text = C.backupText(list, new Date('2026-12-14T08:00:00Z'));
  const back = C.readBackup(text);
  assert.deepEqual(back, list);

  const first = C.mergeCatches([{ id: 'z', species: 'Bream', time: '2026-12-13T07:00' }], back);
  assert.equal(first.added, 2);
  assert.deepEqual(first.list.map((c) => c.id), ['z', 'b', 'a']);
  const again = C.mergeCatches(first.list, back);
  assert.equal(again.added, 0);
  assert.equal(again.list.length, 3);
});

test('a file that is not a backup is refused with a plain message', () => {
  for (const text of ['not json', '{}', JSON.stringify({ kind: 'other', catches: [] }), '[1,2]']) {
    assert.throws(() => C.readBackup(text), /not a catch log backup/);
  }
  const mixed = JSON.stringify({ kind: 'fishing-conditions catch log', catches: [
    { id: 'a', species: 'Shad', time: '2026-12-10T06:00' }, { id: 'b' }, { id: 'c', species: 'Kob', time: 'yesterday' },
  ] });
  assert.deepEqual(C.readBackup(mixed).map((c) => c.id), ['a']);
});

test('the backup buttons show, and saving is off with nothing to save', () => {
  const { target } = render({ onExport: () => {}, onImport: () => {} });
  assert.equal(byClass(target, 'catch-export')[0].disabled, true);
  assert.equal(byId(target, 'catch-import').type, 'file');
});

test('each logged catch shows what, when, where and the conditions', () => {
  const entry = {
    id: 'x', species: 'Kob', time: '2026-12-14T06:15', sizeCm: 72, kept: true, note: 'Live mullet',
    spot: { name: 'Warner Beach' },
    conditions: { tide: 'rising', windSpeed: 12, windDir: 'NE', swell: 1.3, moon: { name: 'Waxing crescent', lit: 25 }, light: 'dawn' },
  };
  const { target, calls } = render({ catches: [entry] });
  const texts = textsOf(target);
  assert.ok(texts.includes('72 cm, Kept'));
  assert.ok(texts.includes('Today 06:15 at Warner Beach'));
  assert.ok(texts.includes('Tide coming in · Wind 12 km/h NE · Swell 1.3 m · Waxing crescent, 25% lit · Sunrise'));
  byClass(target, 'catch-remove')[0].fire('click');
  assert.equal(calls.at(-1), 'remove x');
});
