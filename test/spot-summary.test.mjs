import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summariseSpot, dayStrip, tidePhases } from '../js/spot-summary.js';

const H = (hour, { seaLevel = 1, final = 50, windSpeed = 12, windDirection = 45 } = {}) => ({
  time: new Date(Date.UTC(2026, 7, 19, hour)),
  seaLevel,
  final,
  windSpeed,
  windDirection,
});

const NOW = new Date(Date.UTC(2026, 7, 19, 10));

test('a rising tide is reported as rising', () => {
  const hours = [H(9, { seaLevel: 1.0 }), H(10, { seaLevel: 1.4 }), H(11, { seaLevel: 1.7 })];

  const card = summariseSpot(hours, [], [], NOW);

  assert.equal(card.tide.state, 'rising');
  assert.equal(card.tide.height, 1.4);
});

test('a falling tide is reported as falling', () => {
  const hours = [H(9, { seaLevel: 1.7 }), H(10, { seaLevel: 1.3 }), H(11, { seaLevel: 0.9 })];

  assert.equal(summariseSpot(hours, [], [], NOW).tide.state, 'falling');
});

test('a tide barely moving is slack, not a coin flip between rising and falling', () => {
  const hours = [H(9, { seaLevel: 1.40 }), H(10, { seaLevel: 1.41 }), H(11, { seaLevel: 1.41 })];

  assert.equal(summariseSpot(hours, [], [], NOW).tide.state, 'slack');
});

test('an inland spot has no tide state at all', () => {
  const hours = [H(9, { seaLevel: null }), H(10, { seaLevel: null })];

  const card = summariseSpot(hours, [], [], NOW);

  assert.equal(card.tide.state, null);
  assert.equal(card.tide.height, null);
});

test('the next turn is the first one still ahead of us', () => {
  const tides = [
    { time: new Date(Date.UTC(2026, 7, 19, 4)), type: 'high', height: 1.8 },
    { time: new Date(Date.UTC(2026, 7, 19, 16)), type: 'high', height: 1.9 },
  ];

  const card = summariseSpot([H(10)], [], tides, NOW);

  assert.equal(card.tide.nextTurn.time.getUTCHours(), 16, 'the 04:00 high is behind us');
});

test('the next window skips windows that have already closed', () => {
  const windows = [
    { start: new Date(Date.UTC(2026, 7, 19, 5)), end: new Date(Date.UTC(2026, 7, 19, 8)), peakFinal: 88 },
    { start: new Date(Date.UTC(2026, 7, 19, 15)), end: new Date(Date.UTC(2026, 7, 19, 18)), peakFinal: 81 },
  ];

  const card = summariseSpot([H(10)], windows, [], NOW);

  assert.equal(card.nextWindow.score, 81);
  assert.equal(card.nextWindow.start.getUTCHours(), 15);
});

test('a spot with nothing worth fishing says so rather than showing a blank', () => {
  assert.equal(summariseSpot([H(10)], [], [], NOW).nextWindow, null);
});

test('the score and wind come from the hour we are actually in', () => {
  const hours = [
    H(9, { final: 30, windSpeed: 8, windDirection: 90 }),
    H(10, { final: 72, windSpeed: 19, windDirection: 45 }),
    H(11, { final: 40, windSpeed: 25, windDirection: 20 }),
  ];

  const card = summariseSpot(hours, [], [], NOW);

  assert.equal(card.score, 72);
  assert.equal(card.wind.speed, 19);
  assert.equal(card.wind.direction, 45);
});

test('an empty forecast produces an empty card rather than throwing', () => {
  const card = summariseSpot([], [], [], NOW);

  assert.equal(card.score, null);
  assert.equal(card.tide.state, null);
  assert.equal(card.nextWindow, null);
});

test('a gap before now does not invert a rising tide', () => {
  // If the hour before now is missing, the code must compare against the hour
  // after. But the sign must follow whichever neighbour is actually used, or a
  // gap before a rising series looks like it is falling.
  const hours = [
    H(9, { seaLevel: null }), // gap
    H(10, { seaLevel: 1.0 }), // now
    H(11, { seaLevel: 2.0 }), // clearly rising from 1.0 to 2.0
  ];

  const card = summariseSpot(hours, [], [], NOW);

  assert.equal(card.tide.state, 'rising');
});

test('the summary carries the swell reading for the current hour', () => {
  const hours = [
    { time: new Date('2026-09-07T09:00:00Z'), final: 72, windSpeed: 19, windDirection: 45,
      seaLevel: 1.2, swellHeight: 1.6, swellPeriod: 11 },
  ];
  const card = summariseSpot(hours, [], [], new Date('2026-09-07T09:00:00Z'));

  assert.equal(card.swell.height, 1.6);
  assert.equal(card.swell.period, 11);
});

test('a missing swell reading reports null rather than NaN', () => {
  const hours = [
    { time: new Date('2026-09-07T09:00:00Z'), final: 72, windSpeed: 19, windDirection: 45,
      seaLevel: 1.2 },
  ];
  const card = summariseSpot(hours, [], [], new Date('2026-09-07T09:00:00Z'));

  assert.equal(card.swell.height, null);
  assert.equal(card.swell.period, null);
});

test('an empty hour series still yields a swell shape', () => {
  // The hero destructures summary.swell unconditionally; it must always exist.
  const card = summariseSpot([], [], [], new Date('2026-09-07T09:00:00Z'));

  assert.deepEqual(card.swell, { height: null, period: null });
});

// --- the best window and its tide -----------------------------------------

const W = (startHour, endHour, levels, meanFinal = 70) => ({
  start: new Date(Date.UTC(2026, 7, 19, startHour)),
  end: new Date(Date.UTC(2026, 7, 19, endHour)),
  meanFinal,
  peakFinal: meanFinal,
  hours: levels.map((seaLevel, i) => H(startHour + i, { seaLevel })),
});

test('the best window is the top-ranked one not yet over', () => {
  const over = W(6, 9, [1, 1.2, 1.4], 90);
  const next = W(14, 17, [1, 1.2, 1.4], 75);

  const card = summariseSpot([H(10)], [over, next], [], NOW);

  assert.equal(card.best.start.getTime(), next.start.getTime());
});

test('no window left means no best window', () => {
  assert.equal(summariseSpot([H(10)], [], [], NOW).best, null);
});

// The scored series the window was cut from, so the tide reads off real hours.
const withWindow = (w) => summariseSpot([H(10), ...w.hours], [w], [], NOW);

test('a window on a rising tide is fished on a pushing tide', () => {
  assert.equal(withWindow(W(14, 17, [0.6, 1.0, 1.4])).best.tide, 'pushing tide');
});

test('a window on a falling tide is fished on a dropping tide', () => {
  assert.equal(withWindow(W(14, 17, [1.4, 1.0, 0.6])).best.tide, 'dropping tide');
});

test('a one-hour window takes its direction from the hour before it', () => {
  const w = W(14, 15, [1.4]);

  const card = summariseSpot([H(13, { seaLevel: 1.0 }), ...w.hours], [w], [], NOW);

  assert.equal(card.best.tide, 'pushing tide');
});

test('a tide turn inside the window names the turn, not the direction', () => {
  const tides = [{ type: 'high', time: new Date(Date.UTC(2026, 7, 19, 15, 30)), height: 1.8 }];
  const w = W(14, 17, [1.4, 1.8, 1.4]);

  const card = summariseSpot([H(10), ...w.hours], [w], tides, NOW);

  assert.equal(card.best.tide, 'over high tide');
});

// --- the day strip -----------------------------------------------------------

const D = (day, hour, final) => ({ time: new Date(Date.UTC(2026, 7, day, hour)), final });

test('the strip keeps each day\'s best score, today onwards', () => {
  const hours = [
    D(18, 9, 90), // yesterday: dropped
    D(19, 6, 40), D(19, 15, 71),
    D(20, 5, 55), D(20, 18, 30),
  ];

  const days = dayStrip(hours, NOW);

  assert.deepEqual(days.map((d) => [d.key, d.score]), [['2026-08-19', 71], ['2026-08-20', 55]]);
});

test('today keeps its early hours, even after they have passed', () => {
  const days = dayStrip([D(19, 2, 80), D(19, 20, 20)], NOW);

  assert.equal(days[0].score, 80);
});

test('the strip stops at seven days', () => {
  const hours = Array.from({ length: 10 }, (_, i) => D(19 + i, 6, 50));

  assert.equal(dayStrip(hours, NOW).length, 7);
});

test('hours without a score are skipped', () => {
  assert.deepEqual(dayStrip([D(19, 6, null)], NOW), []);
});

test('a window with no tide data has no tide phrase', () => {
  assert.equal(withWindow(W(14, 17, [null, null, null])).best.tide, null);
});

const TIDES = [
  { type: 'high', time: new Date('2026-12-13T22:40:00Z'), height: 0.9 },
  { type: 'low', time: new Date('2026-12-14T05:10:00Z'), height: -0.8 },
  { type: 'high', time: new Date('2026-12-14T11:25:00Z'), height: 0.95 },
  { type: 'low', time: new Date('2026-12-14T17:40:00Z'), height: -0.7 },
  { type: 'high', time: new Date('2026-12-15T00:05:00Z'), height: 1.0 },
  { type: 'low', time: new Date('2026-12-15T06:15:00Z'), height: -0.85 },
  { type: 'high', time: new Date('2026-12-16T01:00:00Z'), height: 1.05 },
];

const AT_9 = new Date('2026-12-14T09:00:00Z');

test('each stretch runs from one turn to the next, with both times', () => {
  const { days } = tidePhases(TIDES, AT_9);
  const [first, second] = days[0].phases;

  assert.equal(first.direction, 'out');
  assert.deepEqual([first.start.toISOString(), first.end.toISOString()],
    ['2026-12-13T22:40:00.000Z', '2026-12-14T05:10:00.000Z']);
  assert.equal(first.to, 'low');
  assert.equal(first.toHeight, -0.8);
  assert.equal(second.direction, 'in');
  assert.equal(second.to, 'high');
});

test('a stretch over midnight shows on both days, and only two days show', () => {
  const { days } = tidePhases(TIDES, AT_9);

  assert.deepEqual(days.map((d) => d.key), ['2026-12-14', '2026-12-15']);
  assert.equal(days[0].phases.length, 4);
  const overnight = days[0].phases[3];
  assert.equal(days[1].phases[0], overnight);
  assert.equal(overnight.end.toISOString(), '2026-12-15T00:05:00.000Z');
});

test('the stretch happening now is marked, earlier ones are past', () => {
  const { now, days } = tidePhases(TIDES, AT_9);

  assert.deepEqual(days[0].phases.map((p) => [p.past, p.current]),
    [[true, false], [false, true], [false, false], [false, false]]);
  assert.equal(now.direction, 'in');
  assert.equal(now.to, 'high');
  assert.equal(now.until.toISOString(), '2026-12-14T11:25:00.000Z');
});

test('before the first turn in the data, the stretch has an end but no start', () => {
  const [lead] = tidePhases(TIDES.slice(1), new Date('2026-12-14T02:00:00Z')).days[0].phases;

  assert.equal(lead.start, null);
  assert.equal(lead.direction, 'out');
  assert.equal(lead.end.toISOString(), '2026-12-14T05:10:00.000Z');
  assert.equal(lead.current, true);
});

test('no tide data gives no stretches and no direction', () => {
  assert.deepEqual(tidePhases([], AT_9), { now: null, days: [] });
});
