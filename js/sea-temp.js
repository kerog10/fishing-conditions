import { nearestIndex } from './spot-summary.js';

const HOUR_MS = 3600000;
// A fall this big within a day is the cold upwelling KZN anglers know puts
// fish off. A slow seasonal change of the same size is not flagged.
export const COLD_DROP_C = 2;
const STEADY_C = 0.5;
const AHEAD_H = 72;
const SPAN_H = 24;

const tempOf = (h) => (Number.isFinite(h?.seaSurfaceTemperature) ? h.seaSurfaceTemperature : null);
const round1 = (v) => Math.round(v * 10) / 10;

// Finds the first sudden cold drop up to three days ahead: a reading at
// least COLD_DROP_C below the warmest of the 24 hours before it.
function coldDrop(hours, nowIndex, now) {
  const limit = now.getTime() + AHEAD_H * HOUR_MS;
  for (let j = 0; j < hours.length && hours[j].time.getTime() <= limit; j += 1) {
    const t = tempOf(hours[j]);
    if (t === null) continue;
    let warm = null;
    for (let k = j - 1; k >= 0 && hours[j].time - hours[k].time <= SPAN_H * HOUR_MS; k -= 1) {
      const v = tempOf(hours[k]);
      if (v !== null && (warm === null || v > warm.value)) warm = { value: v, time: hours[k].time };
    }
    if (!warm || warm.value - t < COLD_DROP_C) continue;
    // An earlier drop the water has already recovered from is old news.
    const started = j <= nowIndex;
    if (started && tempOf(hours[nowIndex]) > warm.value - COLD_DROP_C) continue;

    // Report the bottom of the drop, not the first hour past the line.
    let low = { value: t, time: hours[j].time };
    for (let k = j + 1; k < hours.length && hours[k].time - hours[j].time <= SPAN_H * HOUR_MS; k += 1) {
      const v = tempOf(hours[k]);
      if (v !== null && v < low.value) low = { value: v, time: hours[k].time };
    }
    return {
      from: round1(warm.value),
      to: round1(low.value),
      by: round1(warm.value - low.value),
      at: low.time,
      started,
    };
  }
  return null;
}

// The sea temperature now, which way it is heading over the next day, and
// any sudden cold drop. null when the place has no sea readings.
export function seaTemp(hours, now = new Date()) {
  const i = nearestIndex(hours, now);
  const current = i >= 0 ? tempOf(hours[i]) : null;
  if (current === null) return null;

  const later = hours.filter((h) => h.time - hours[i].time > 0
    && h.time - hours[i].time <= SPAN_H * HOUR_MS && tempOf(h) !== null);
  const change = later.length ? tempOf(later.at(-1)) - current : 0;
  const trend = Math.abs(change) < STEADY_C ? 'steady' : change > 0 ? 'warming' : 'cooling';

  return {
    now: round1(current),
    trend,
    change: round1(change),
    drop: coldDrop(hours, i, now),
  };
}

const DAY = new Intl.DateTimeFormat('en-ZA', { weekday: 'short', timeZone: 'UTC' });
const hhmm = (d) => d.toISOString().slice(11, 16);
const sameDay = (a, b) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
const when = (d, now) => (sameDay(d, now) ? `today ${hhmm(d)}` : `${DAY.format(d)} ${hhmm(d)}`);
const deg = (v) => `${Math.round(v)}°C`;

export function trendWords(sea) {
  if (!sea) return '';
  if (sea.trend === 'steady') return 'Steady';
  return `${sea.trend === 'warming' ? 'Warming' : 'Cooling'} ${Math.abs(sea.change).toFixed(1)}°C`;
}

// One plain warning line, or '' when the water is behaving.
export function dropWarning(sea, now = new Date()) {
  const d = sea?.drop;
  if (!d) return '';
  if (d.started) {
    return `Cold water: the sea has dropped ${d.by.toFixed(1)}°C to ${deg(d.to)}. Fish often go off the bite.`;
  }
  return `Cold water coming: the sea drops from ${deg(d.from)} to ${deg(d.to)} by ${when(d.at, now)}. Fish often go off the bite.`;
}
