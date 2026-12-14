import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag) {
  return {
    tagName: tag, className: '', textContent: undefined, children: [], attributes: {},
    listeners: {}, hidden: false,
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return this.attributes[name]; },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    fire(type, event = {}) { for (const fn of this.listeners[type] ?? []) fn({ preventDefault() {}, ...event }); },
    focus() { globalThis.focused = this; },
  };
}
globalThis.document = { createElement: makeElement };

const { skyFor, wallNow, SA_OFFSET_SECONDS } = await import('../js/sky.js');
const { renderSky, renderSkyWeek } = await import('../js/ui-sky.js');
const { renderLearnTabs } = await import('../js/ui-learn-tabs.js');

const flatten = (node) => [node, ...(node.children ?? []).flatMap(flatten)];
const textsOf = (node) => flatten(node).map((n) => n.textContent).filter(Boolean);
const byClass = (node, cls) => flatten(node).filter((n) => String(n.className).split(' ').includes(cls));

const DURBAN = { lat: -29.86, lon: 31.03 };
// Local wall clock stamped as UTC, like every forecast hour in the app.
const LOCAL_9AM = new Date('2026-12-14T09:00:00Z');

test('wallNow shifts real time onto the local wall clock', () => {
  const real = new Date('2026-12-14T07:00:00Z');
  assert.equal(wallNow(SA_OFFSET_SECONDS, real).toISOString(), '2026-12-14T09:00:00.000Z');
  assert.equal(wallNow(undefined, real).toISOString(), '2026-12-14T09:00:00.000Z');
  assert.equal(wallNow(0, real).toISOString(), real.toISOString());
});

test('Durban in December: sunrise near 5, sunset near 7 in the evening', () => {
  const sky = skyFor(LOCAL_9AM, DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, LOCAL_9AM);
  assert.equal(sky.key, '2026-12-14');
  const hour = (d) => d.getUTCHours() + d.getUTCMinutes() / 60;
  assert.ok(hour(sky.sunrise) > 4.5 && hour(sky.sunrise) < 5.5, sky.sunrise.toISOString());
  assert.ok(hour(sky.sunset) > 18.5 && hour(sky.sunset) < 19.5, sky.sunset.toISOString());
});

test('the moon has a name, a lit share and bite times in order', () => {
  const sky = skyFor(LOCAL_9AM, DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, LOCAL_9AM);
  assert.match(sky.moon.name, /moon|crescent|quarter|gibbous/i);
  assert.ok(sky.moon.lit >= 0 && sky.moon.lit <= 100);
  assert.ok(sky.bites.length >= 2 && sky.bites.length <= 4);
  for (let i = 1; i < sky.bites.length; i++) assert.ok(sky.bites[i - 1].start <= sky.bites[i].start);
  assert.equal(sky.bites.filter((b) => b.kind === 'major').length, 2);
  const reasons = sky.bites.map((b) => b.reason);
  assert.ok(reasons.includes('Moon overhead') && reasons.includes('Moon underfoot'));
});

test('bite times before now are past, the one around now is current', () => {
  const sky = skyFor(LOCAL_9AM, DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, LOCAL_9AM);
  const first = sky.bites[0];
  const during = new Date(first.start.getTime() + 30 * 60000);
  const after = new Date(first.end.getTime() + 60000);
  assert.equal(skyFor(LOCAL_9AM, DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, during).bites[0].current, true);
  assert.equal(skyFor(LOCAL_9AM, DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, after).bites[0].past, true);
});

test('near full moon is flagged strong, a quarter moon is not', () => {
  const full = skyFor(new Date('2026-12-24T09:00:00Z'), DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS);
  const quarter = skyFor(new Date('2026-12-17T09:00:00Z'), DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS);
  assert.ok(full.moon.lit > 90, `lit ${full.moon.lit}`);
  assert.equal(full.moon.strong, true);
  assert.equal(quarter.moon.strong, false, `${quarter.moon.name} ${quarter.moon.lit}`);
});

test('the sun and moon block says sunrise, the moon and each bite time', () => {
  const sky = skyFor(LOCAL_9AM, DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, LOCAL_9AM);
  const box = renderSky(sky);
  const texts = textsOf(box);
  assert.ok(texts.some((t) => /^☀ Sunrise \d\d:\d\d, sunset \d\d:\d\d\.$/.test(t)), texts.join(' | '));
  assert.ok(texts.some((t) => /% lit/.test(t)));
  assert.equal(byClass(box, 'sky-bite').length, sky.bites.length);
  assert.ok(texts.some((t) => /^\d\d:\d\d to \d\d:\d\d$/.test(t)));
  assert.equal(byClass(box, 'sky-bite-tag').length, 2);
});

test('the week view draws one row a day', () => {
  const target = makeElement('div');
  const skies = [0, 1, 2].map((d) => skyFor(new Date(LOCAL_9AM.getTime() + d * 86400000),
    DURBAN.lat, DURBAN.lon, SA_OFFSET_SECONDS, LOCAL_9AM));
  renderSkyWeek(target, skies, LOCAL_9AM);
  assert.equal(byClass(target, 'sky-day').length, 3);
  assert.deepEqual(byClass(target, 'tide-day-name').map((n) => n.textContent).slice(0, 2), ['Today', 'Tomorrow']);
});

test('Learn tabs show one page at a time and remember the choice', () => {
  const target = makeElement('div');
  const chosen = [];
  const pages = ['limits', 'bait', 'knots'].map((key) => ({
    key, label: key, render: (box) => box.appendChild(makeElement('p')),
  }));
  renderLearnTabs(target, pages, { initial: 'bait', onChange: (k) => chosen.push(k) });
  const panels = byClass(target, 'learn-page');
  const tabs = byClass(target, 'learn-tab');
  assert.deepEqual(panels.map((p) => p.hidden), [true, false, true]);
  assert.equal(tabs[1].getAttribute('aria-selected'), 'true');

  tabs[2].fire('click');
  assert.deepEqual(panels.map((p) => p.hidden), [true, true, false]);
  tabs[2].fire('keydown', { key: 'ArrowRight' });
  assert.deepEqual(panels.map((p) => p.hidden), [false, true, true]);
  assert.equal(globalThis.focused, tabs[0]);
  assert.deepEqual(chosen, ['bait', 'knots', 'limits']);
});

test('an unknown saved tab falls back to the first page', () => {
  const target = makeElement('div');
  renderLearnTabs(target, [{ key: 'a', label: 'A', render() {} }, { key: 'b', label: 'B', render() {} }], { initial: 'gone' });
  assert.deepEqual(byClass(target, 'learn-page').map((p) => p.hidden), [false, true]);
});
