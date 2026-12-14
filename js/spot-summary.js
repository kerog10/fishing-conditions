// One spot, boiled down to the four things worth reading off a list: how it
// scores now, which way the tide is going, what the wind is doing, and when
// the next decent window opens.

// Below this much movement in an hour the tide is not meaningfully going
// anywhere, and calling it "rising" on a 1 cm change is noise dressed as
// information.
const SLACK_M = 0.03;

const nearestIndex = (hours, now) => {
  let best = -1;
  let gap = Infinity;
  hours.forEach((h, i) => {
    const d = Math.abs(h.time - now);
    if (d < gap) { gap = d; best = i; }
  });
  return best;
};

function tideState(hours, i) {
  const here = hours[i]?.seaLevel;
  if (!Number.isFinite(here)) return null;

  // Prefer the hour behind us, fall back to the one ahead, so the first hour of
  // the series still gets a direction. The sign has to follow whichever one we
  // actually used: a gap behind us with data ahead would otherwise report a
  // rising tide as falling.
  const prev = hours[i - 1]?.seaLevel;
  const next = hours[i + 1]?.seaLevel;

  let delta;
  if (Number.isFinite(prev)) delta = here - prev;
  else if (Number.isFinite(next)) delta = next - here;
  else return 'slack';

  if (Math.abs(delta) < SLACK_M) return 'slack';
  return delta > 0 ? 'rising' : 'falling';
}

// A turn inside the window wins over the overall direction: fishing the top
// or bottom of the tide is the thing anglers plan around.
export function windowTide(window, tides, hours = window.hours ?? []) {
  const turn = tides.find((t) => t.time >= window.start && t.time < window.end);
  if (turn) return turn.type === 'high' ? 'over high tide' : 'over low tide';

  // From the hour before the start, so a one-hour window still has a direction.
  const from = window.start.getTime() - 3600000;
  const levels = hours
    .filter((h) => h.time >= from && h.time < window.end)
    .map((h) => h.seaLevel)
    .filter(Number.isFinite);
  if (levels.length < 2) return null;
  const delta = levels[levels.length - 1] - levels[0];
  if (Math.abs(delta) < SLACK_M) return 'slack tide';
  return delta > 0 ? 'pushing tide' : 'dropping tide';
}

const utcDayKey = (d) => d.toISOString().slice(0, 10);

// Best score per day, today onwards. Hours are wall-clock stamped as UTC, so
// the UTC date is the local date; past days are dropped, today is kept whole.
export function dayStrip(hours, now = new Date(), maxDays = 7) {
  const today = utcDayKey(now);
  const byDay = new Map();
  for (const h of hours) {
    if (!Number.isFinite(h.final)) continue;
    const key = utcDayKey(h.time);
    if (key < today) continue;
    const day = byDay.get(key);
    if (!day) byDay.set(key, { key, date: h.time, score: h.final });
    else if (h.final > day.score) day.score = h.final;
  }
  return [...byDay.values()].sort((a, b) => (a.key < b.key ? -1 : 1)).slice(0, maxDays);
}

// Highs and lows for today and the next day, grouped by day. Today's turns
// that are already over stay in the list, marked past, so the day reads whole.
export function tideTimes(tides, now = new Date(), maxDays = 2) {
  const today = utcDayKey(now);
  const byDay = new Map();
  for (const t of tides) {
    const key = utcDayKey(t.time);
    if (key < today) continue;
    if (!byDay.has(key)) {
      if (byDay.size >= maxDays) break;
      byDay.set(key, { key, date: t.time, turns: [] });
    }
    byDay.get(key).turns.push({
      type: t.type,
      time: t.time,
      height: Number.isFinite(t.height) ? t.height : null,
      past: t.time <= now,
    });
  }
  return [...byDay.values()];
}

export function summariseSpot(hours, windows, tides, now = new Date()) {
  const i = nearestIndex(hours, now);
  const hour = i >= 0 ? hours[i] : null;

  // findWindows ranks best first, so the first one not yet over is the best.
  const upcoming = windows.find((w) => w.end > now) ?? null;
  const nextTurn = tides.find((t) => t.time > now) ?? null;

  return {
    score: hour ? hour.final : null,
    wind: {
      speed: hour ? hour.windSpeed : null,
      direction: hour ? hour.windDirection : null,
    },
    swell: {
      height: Number.isFinite(hour?.swellHeight) ? hour.swellHeight : null,
      period: Number.isFinite(hour?.swellPeriod) ? hour.swellPeriod : null,
    },
    tide: {
      state: hour ? tideState(hours, i) : null,
      height: Number.isFinite(hour?.seaLevel) ? hour.seaLevel : null,
      nextTurn: nextTurn ? { type: nextTurn.type, time: nextTurn.time } : null,
    },
    nextWindow: upcoming
      ? { start: upcoming.start, end: upcoming.end, score: upcoming.peakFinal }
      : null,
    days: dayStrip(hours, now),
    tideDays: tideTimes(tides, now),
    best: upcoming
      ? { start: upcoming.start, end: upcoming.end, tide: windowTide(upcoming, tides, hours) }
      : null,
  };
}
