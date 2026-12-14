import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag) {
  const classes = new Set();
  return {
    tagName: tag, className: '', textContent: undefined, type: undefined,
    hidden: false, disabled: false, children: [], attributes: {}, listeners: {},
    classList: { add: (...n) => n.forEach((x) => classes.add(x)), remove() {}, contains: (n) => classes.has(n) },
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
}

globalThis.document = { createElement: makeElement };

const { renderPlaceSheet } = await import('../js/ui-sheet.js');

const flatten = (node) => [node, ...node.children.flatMap(flatten)];
const textsOf = (node) => flatten(node).map((n) => n.textContent).filter(Boolean);
const byClass = (node, cls) => flatten(node).find((n) => n.className.split(' ').includes(cls));

const NOW = new Date('2026-12-14T09:00:00Z');
const SUMMARY = {
  score: 64,
  wind: { speed: 12, direction: 200 },
  swell: { height: 1.2 },
  tide: { state: 'rising' },
  best: null,
  days: [{ key: '2026-12-14', date: new Date('2026-12-14T00:00:00Z'), score: 64 }],
};

test('no place hides the sheet', () => {
  const target = makeElement('section');
  renderPlaceSheet(target, null);
  assert.equal(target.hidden, true);
  assert.equal(target.children.length, 0);
});

test('a loading place shows a spinner and placeholders, not a score', () => {
  const target = makeElement('section');
  renderPlaceSheet(target, { name: 'Kidds Beach', loading: true, canSave: true }, { now: NOW });

  assert.equal(target.hidden, false);
  assert.ok(textsOf(target).includes('Kidds Beach'));
  assert.equal(byClass(target, 'loading-line').attributes.role, 'status');
  assert.ok(byClass(target, 'skeleton'), 'placeholders missing');
  assert.equal(byClass(target, 'hero-score'), undefined);
});

test('a failed place says so and offers Try again', () => {
  let retried = 0;
  const target = makeElement('section');
  renderPlaceSheet(target, { name: 'Kidds Beach', error: 'Could not load a forecast.' }, {
    onRetry: () => { retried += 1; },
  });

  assert.ok(textsOf(target).includes('Could not load a forecast.'));
  byClass(target, 'retry').listeners.click();
  assert.equal(retried, 1);
});

test('a loaded place shows the score, the Best line, the strip and Save', () => {
  let saved = 0;
  let day = null;
  const target = makeElement('section');
  renderPlaceSheet(target, { name: 'Kidds Beach', summary: SUMMARY, canSave: true }, {
    now: NOW, onSave: () => { saved += 1; }, onDay: (k) => { day = k; },
  });
  const texts = textsOf(target);

  assert.ok(texts.includes('64'));
  assert.ok(texts.some((t) => /^Best:|No good window/.test(t)));
  assert.ok(texts.some((t) => /Wind 12 km\/h/.test(t)));
  byClass(target, 'day-cell').listeners.click();
  assert.equal(day, '2026-12-14');
  byClass(target, 'add-spot').listeners.click();
  assert.equal(saved, 1);
});

test('a saved place confirms where it went', () => {
  let shown = 0;
  const target = makeElement('section');
  renderPlaceSheet(target, { name: 'Kidds Beach', summary: SUMMARY, saved: true }, {
    now: NOW, onShowSpots: () => { shown += 1; },
  });

  assert.ok(textsOf(target).some((t) => /Saved to My spots/.test(t)));
  assert.equal(byClass(target, 'add-spot'), undefined);
  byClass(target, 'sheet-link').listeners.click();
  assert.equal(shown, 1);
});

test('the close button is labelled and calls onClose', () => {
  let closed = 0;
  const target = makeElement('section');
  renderPlaceSheet(target, { name: 'Kidds Beach', loading: true }, { onClose: () => { closed += 1; } });

  const close = byClass(target, 'sheet-close');
  assert.equal(close.attributes['aria-label'], 'Close');
  close.listeners.click();
  assert.equal(closed, 1);
});
