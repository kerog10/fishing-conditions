// Sun, moon and bite times for one local day. Pure: no DOM. The bite times
// are the same moon events the score uses, so the two never disagree.
import { CONFIG } from './config.js';
import {
  sunTimes, moonTimes, solunarPeriods, moonIllumination, daysFromNewOrFull,
} from './astro.js';
import { moonPhaseName } from './format.js';

const HOUR_MS = 3600000;

// Forecast hours are local wall-clock times stamped as UTC. "Now" has to be
// shifted the same way, or it reads two hours early in South Africa.
export const SA_OFFSET_SECONDS = 7200;
export function wallNow(offsetSeconds = SA_OFFSET_SECONDS, real = new Date()) {
  return new Date(real.getTime() + (offsetSeconds ?? SA_OFFSET_SECONDS) * 1000);
}

const noonOf = (date) => new Date(Date.UTC(
  date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12,
));

function bite(centre, halfHours, kind, reason, now) {
  const start = new Date(centre.getTime() - halfHours * HOUR_MS);
  const end = new Date(centre.getTime() + halfHours * HOUR_MS);
  return { start, end, kind, reason, past: end <= now, current: start <= now && now < end };
}

export function skyFor(date, lat, lon, offsetSeconds = 0, now = date) {
  const noon = noonOf(date);
  const { sunrise, sunset } = sunTimes(noon, lat, lon, offsetSeconds);
  const moon = moonTimes(noon, lat, lon, offsetSeconds);
  const { phase, fraction } = moonIllumination(noon);
  const { overhead, underfoot } = solunarPeriods(noon, lat, lon, offsetSeconds);
  const s = CONFIG.solunar;

  const bites = [
    [overhead, 'major', 'Moon overhead'],
    [underfoot, 'major', 'Moon underfoot'],
    [moon.rise, 'minor', 'Moonrise'],
    [moon.set, 'minor', 'Moonset'],
  ]
    .filter(([t]) => t)
    .map(([t, kind, reason]) => bite(t,
      kind === 'major' ? s.majorHalfWidthHours : s.minorHalfWidthHours, kind, reason, now))
    .sort((a, b) => a.start - b.start);

  return {
    key: noon.toISOString().slice(0, 10),
    date: noon,
    sunrise,
    sunset,
    moon: {
      name: moonPhaseName(phase),
      lit: Math.round(fraction * 100),
      rise: moon.rise,
      set: moon.set,
      strong: daysFromNewOrFull(noon) <= CONFIG.moonPhase.fullCreditDays,
    },
    bites,
  };
}
