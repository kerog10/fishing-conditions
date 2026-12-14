import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  setStatus, renderHero, renderWindows, bestLine, renderSpotResults, renderDayStrip,
} from '../js/ui.js';

function makeStatusElement() {
  const classes = new Set();
  return {
    textContent: '',
    classList: {
      toggle(name, force) {
        const on = force === undefined ? !classes.has(name) : Boolean(force);
        if (on) classes.add(name); else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    },
  };
}

test('setStatus adds status.loading when isLoading is true', () => {
  const target = makeStatusElement();
  setStatus(target, 'Loading forecast…', false, true);
  assert.equal(target.classList.contains('loading'), true);
  assert.equal(target.classList.contains('error'), false);
});

test('setStatus clears status.loading once loading ends', () => {
  const target = makeStatusElement();
  setStatus(target, 'Loading forecast…', false, true);
  setStatus(target, 'Ready', false, false);
  assert.equal(target.classList.contains('loading'), false);
});

test('setStatus still supports the 2 and 3-argument forms unchanged', () => {
  const target = makeStatusElement();
  setStatus(target, 'plain message');
  assert.equal(target.textContent, 'plain message');
  assert.equal(target.classList.contains('error'), false);
  assert.equal(target.classList.contains('loading'), false);
  setStatus(target, 'an error', true);
  assert.equal(target.classList.contains('error'), true);
});

// --- hero card --------------------------------------------------------------
// Minimal DOM stub, same approach as test/ui-hotspots.test.mjs, plus recorded
// listeners so the empty state's button can actually be exercised.
function makeNode(tag = 'div') {
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    children: [],
    listeners: {},
    textContent: '',
    className: '',
    classList: {
      add: (...n) => n.forEach((x) => classes.add(x)),
      remove: (...n) => n.forEach((x) => classes.delete(x)),
      contains: (n) => classes.has(n),
    },
    attributes: {},
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
}

function installDom() {
  globalThis.document = { createElement: (tag) => makeNode(tag) };
}

const heroText = (node) => [node.textContent, ...node.children.map(heroText)].join(' ').trim();

const findByTag = (node, tag) => (node.tagName === tag ? node
  : node.children.map((c) => findByTag(c, tag)).find(Boolean));

const SUMMARY = {
  score: 68,
  wind: { speed: 19, direction: 200 },
  tide: { state: 'rising', height: 1.2, nextTurn: { type: 'high', time: new Date('2026-09-07T14:20:00Z') } },
  swell: { height: 1.6, period: 11 },
  nextWindow: { start: new Date('2026-09-08T05:30:00Z'), end: new Date('2026-09-08T08:00:00Z'), score: 74 },
};

test('the hero leads with the score and its band', () => {
  installDom();
  const target = makeNode();

  renderHero(target, SUMMARY, { now: new Date('2026-09-07T09:00:00Z') });

  assert.match(heroText(target), /68/);
  assert.equal(target.classList.contains('band-good'), true);
});

test('the hero shows wind in km/h, matching the rest of the app', () => {
  installDom();
  const target = makeNode();

  renderHero(target, SUMMARY, { now: new Date('2026-09-07T09:00:00Z') });

  assert.match(heroText(target), /19 km\/h/);
  assert.doesNotMatch(heroText(target), /\bkt\b/);
});

test('the hero reports swell and the tide state', () => {
  installDom();
  const target = makeNode();

  renderHero(target, SUMMARY, { now: new Date('2026-09-07T09:00:00Z') });
  const out = heroText(target);

  assert.match(out, /1\.6 m/);
  assert.match(out, /Coming in/);
  assert.doesNotMatch(out, /rising/i);
  assert.match(out, /14:20/);
});

test('the hero shows the sea temperature, its trend and a cold-water warning', () => {
  installDom();
  const target = makeNode();
  const sea = {
    now: 23.6, trend: 'cooling', change: -2.4,
    drop: { from: 24, to: 21, by: 3, at: new Date('2026-09-08T18:00:00Z'), started: false },
  };
  renderHero(target, { ...SUMMARY, sea }, { now: new Date('2026-09-07T09:00:00Z') });
  const out = heroText(target);
  assert.match(out, /Sea 24°C/);
  assert.match(out, /Cooling 2\.4°C/);
  assert.match(out, /Cold water coming: the sea drops from 24°C to 21°C by Tue 18:00/);
});

test('no sea, as inland, shows no sea cells and no warning', () => {
  installDom();
  const target = makeNode();
  renderHero(target, SUMMARY, { now: new Date('2026-09-07T09:00:00Z') });
  assert.doesNotMatch(heroText(target), /Sea|Cold water/);
});

test('a missing reading renders a dash rather than null or NaN', () => {
  installDom();
  const target = makeNode();

  renderHero(target, {
    score: 41,
    wind: { speed: null, direction: null },
    tide: { state: null, height: null, nextTurn: null },
    swell: { height: null, period: null },
    nextWindow: null,
  }, { now: new Date('2026-09-07T09:00:00Z') });

  assert.doesNotMatch(heroText(target), /null|NaN|undefined/);
});

test('with no spot the hero offers a way to pick one', () => {
  installDom();
  const target = makeNode();
  let asked = 0;

  renderHero(target, null, { onPickSpot: () => { asked += 1; } });

  assert.match(heroText(target), /pick a spot/i);
  const button = findByTag(target, 'BUTTON');
  assert.ok(button, 'the empty state needs an actionable control, not just text');
  button.listeners.click();
  assert.equal(asked, 1, 'the button must open the map disclosure');
});

test('a summary with no score is treated as no spot', () => {
  installDom();
  const target = makeNode();

  renderHero(target, { score: null, wind: {}, tide: {}, swell: {}, nextWindow: null });

  assert.match(heroText(target), /pick a spot/i);
});

test('re-rendering clears the previous band rather than stacking bands', () => {
  installDom();
  const target = makeNode();

  renderHero(target, SUMMARY, { now: new Date('2026-09-07T09:00:00Z') });
  renderHero(target, { ...SUMMARY, score: 12 }, { now: new Date('2026-09-07T09:00:00Z') });

  assert.equal(target.classList.contains('band-good'), false);
  assert.equal(target.classList.contains('band-poor'), true);
});

test('window cards render their metrics line', () => {
  // renderWindows had no coverage at all, so deleting a helper it depended on
  // left the whole suite green while the page threw on load.
  installDom();
  const target = makeNode();

  renderWindows(target, [{
    start: new Date('2026-09-08T05:30:00Z'),
    end: new Date('2026-09-08T08:00:00Z'),
    meanFinal: 71,
    meanBite: 71,
    minComfort: 0.9,
    reasons: ['Light offshore wind'],
    hours: [{ windSpeed: 12, windDirection: 200, swellHeight: 1.4, swellPeriod: 10, pressure: 1016 }],
  }], new Date('2026-09-07T09:00:00Z'));

  const out = heroText(target);
  assert.match(out, /12 km\/h/);
  assert.match(out, /1\.4 m swell @ 10s/);
  assert.match(out, /1016 hPa/);
});

test('no windows renders a message rather than an empty panel', () => {
  installDom();
  const target = makeNode();

  renderWindows(target, [], new Date('2026-09-07T09:00:00Z'));

  assert.match(heroText(target), /No windows above the threshold/);
});

// --- the plain answer and the first-run offer -------------------------------

test('the best line reads as one plain sentence', () => {
  const line = bestLine({
    start: new Date('2026-09-08T05:00:00Z'),
    end: new Date('2026-09-08T08:00:00Z'),
    tide: 'pushing tide',
  }, new Date('2026-09-07T09:00:00Z'));

  assert.equal(line, 'Best: Tomorrow 05:00–08:00, pushing tide.');
});

test('a best window already under way reads as now', () => {
  const line = bestLine({
    start: new Date('2026-09-07T08:00:00Z'),
    end: new Date('2026-09-07T11:00:00Z'),
    tide: null,
  }, new Date('2026-09-07T09:00:00Z'));

  assert.equal(line, 'Best: now until 11:00.');
});

test('no best window says so rather than staying silent', () => {
  assert.match(bestLine(null), /No good window in the next 7 days/);
});

test('the hero gives the plain answer under the score', () => {
  installDom();
  const target = makeNode();

  renderHero(target, {
    ...SUMMARY,
    best: { start: new Date('2026-09-08T05:00:00Z'), end: new Date('2026-09-08T08:00:00Z'), tide: 'pushing tide' },
  }, { now: new Date('2026-09-07T09:00:00Z') });

  assert.match(heroText(target), /Best: Tomorrow 05:00–08:00, pushing tide\./);
});

const findAllByTag = (node, tag) => [
  ...(node.tagName === tag ? [node] : []),
  ...node.children.flatMap((c) => findAllByTag(c, tag)),
];

test('a first visit is offered its location and starter beaches', () => {
  installDom();
  const target = makeNode();
  let located = 0;
  const picked = [];

  renderHero(target, null, {
    starters: [{ name: 'Blue Lagoon', lat: -29.8, lon: 31.0 }, { name: 'Scottburgh', lat: -30.3, lon: 30.8 }],
    onLocate: () => { located += 1; },
    onStarter: (s) => picked.push(s.name),
    onPickSpot: () => {},
  });

  const buttons = findAllByTag(target, 'BUTTON');
  const byText = (t) => buttons.find((b) => b.textContent === t);
  byText('Use my location').listeners.click();
  byText('Scottburgh').listeners.click();

  assert.equal(located, 1);
  assert.deepEqual(picked, ['Scottburgh']);
  assert.ok(byText('Open the map'), 'the map stays on offer');
});

test('a quick pick shows its hint beside the name', () => {
  installDom();
  const target = makeNode('ul');
  target.hidden = true;

  renderSpotResults(target, [{ name: 'Blue Lagoon', lat: -29.8, lon: 31.0, hint: 'Popular' }], () => {});

  assert.equal(target.hidden, false);
  assert.match(heroText(target), /Blue Lagoon/);
  assert.match(heroText(target), /Popular/);
});

// --- the 7-day strip ---------------------------------------------------------

const DAYS = [
  { key: '2026-09-07', date: new Date('2026-09-07T06:00:00Z'), score: 85 },
  { key: '2026-09-08', date: new Date('2026-09-08T06:00:00Z'), score: 62 },
  { key: '2026-09-09', date: new Date('2026-09-09T06:00:00Z'), score: 44 },
  { key: '2026-09-10', date: new Date('2026-09-10T06:00:00Z'), score: 12 },
];

test('the strip has one cell per day, coloured by band', () => {
  installDom();

  const strip = renderDayStrip(DAYS, new Date('2026-09-07T09:00:00Z'));

  assert.equal(strip.children.length, 4);
  assert.deepEqual(strip.children.map((c) => c.className),
    ['day-cell bg-excellent', 'day-cell bg-good', 'day-cell bg-fair', 'day-cell bg-poor']);
});

test('the strip names today and then short weekdays', () => {
  installDom();

  const strip = renderDayStrip(DAYS, new Date('2026-09-07T09:00:00Z'));

  // 7 Sep 2026 is a Monday.
  assert.deepEqual(strip.children.map((c) => c.children[0].textContent), ['Today', 'Tue', 'Wed', 'Thu']);
  assert.deepEqual(strip.children.map((c) => c.children[1].textContent), ['85', '62', '44', '12']);
});

test('each day cell says its day, score and band to a screen reader', () => {
  installDom();

  const strip = renderDayStrip(DAYS, new Date('2026-09-07T09:00:00Z'));

  assert.equal(strip.children[1].attributes['aria-label'], 'Tomorrow: best 62, good');
});

test('tapping a day reports its key', () => {
  installDom();
  const opened = [];

  const strip = renderDayStrip(DAYS, new Date('2026-09-07T09:00:00Z'), { onDay: (k) => opened.push(k) });
  strip.children[2].listeners.click();

  assert.deepEqual(opened, ['2026-09-09']);
});

test('the hero shows the strip when the summary has days', () => {
  installDom();
  const target = makeNode();

  renderHero(target, { ...SUMMARY, days: DAYS }, { now: new Date('2026-09-07T09:00:00Z') });

  assert.ok(target.children.some((c) => c.className === 'day-strip'));
});

test('without geolocation the location button is left out', () => {
  installDom();
  const target = makeNode();

  renderHero(target, null, { starters: [], onPickSpot: () => {} });

  assert.doesNotMatch(heroText(target), /Use my location/);
});

const findClass = (node, cls) => (String(node.className).split(' ').includes(cls) ? node
  : node.children.map((c) => findClass(c, cls)).find(Boolean));

test('a loading hero names the spot and shows a spinner, not the welcome', () => {
  installDom();
  const target = makeNode();

  renderHero(target, null, { name: 'Warner Beach', loading: true, starters: [], onPickSpot: () => {} });

  assert.match(heroText(target), /Warner Beach/);
  assert.match(heroText(target), /Getting the forecast/);
  assert.equal(findClass(target, 'loading-line').attributes.role, 'status');
  assert.doesNotMatch(heroText(target), /Pick a spot/);
});

test('a failed hero shows the error with Try again', () => {
  installDom();
  const target = makeNode();
  let retried = 0;

  renderHero(target, null, { name: 'Warner Beach', error: 'Could not load the forecast.', onRetry: () => { retried += 1; } });
  findClass(target, 'retry').listeners.click();

  assert.match(heroText(target), /Could not load the forecast/);
  assert.equal(retried, 1);
});

test('the hero says which way the tide goes, and each stretch with both times', () => {
  installDom();
  const target = makeNode();
  const T = (iso) => new Date(`2026-09-${iso}Z`);
  const out1 = { direction: 'out', start: T('06T22:40:00'), end: T('07T05:10:00'), to: 'low', toHeight: -0.8, past: true, current: false };
  const in1 = { direction: 'in', start: T('07T05:10:00'), end: T('07T11:25:00'), to: 'high', toHeight: 0.9, past: false, current: true };
  const in2 = { direction: 'in', start: T('07T23:00:00'), end: T('08T06:15:00'), to: 'high', toHeight: null, past: false, current: false };
  const tidePlan = {
    now: { direction: 'in', until: T('07T11:25:00'), to: 'high' },
    days: [
      { key: '2026-09-07', date: T('07T00:00:00'), phases: [out1, in1, in2] },
      { key: '2026-09-08', date: T('08T00:00:00'), phases: [in2] },
    ],
  };

  renderHero(target, { ...SUMMARY, tidePlan }, { now: T('07T09:00:00') });
  const box = findClass(target, 'tide-times');
  const out = heroText(box);

  assert.match(out, /Coming in now, until high tide at 11:25/);
  assert.match(out, /Going out 22:40 Sun to 05:10 low -0\.8 m/);
  assert.match(out, /Coming in 05:10 to 11:25 high 0\.9 m/);
  assert.match(out, /Coming in 23:00 to 06:15 Tue high/);
  assert.match(out, /Tomorrow/);
  assert.match(findClass(box, 'is-now').attributes['aria-label'], /happening now$/);
  assert.match(findClass(box, 'is-past').attributes['aria-label'], /already over$/);
});

test('while locating, the location button is busy and disabled', () => {
  installDom();
  const target = makeNode();

  renderHero(target, null, { onLocate: () => {}, locating: true });
  const button = findClass(target, 'hero-empty-action');

  assert.equal(button.textContent, 'Finding you…');
  assert.equal(button.disabled, true);
  assert.equal(button.attributes['aria-busy'], 'true');
});
