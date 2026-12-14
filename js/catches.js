// The catch log: what was caught, where and when, and the conditions at the
// time. Pure, no DOM. Saved under its own key so "Reset app" keeps it.
import { nearestIndex, tideState } from './spot-summary.js';
import { sunTimes, moonIllumination, daysFromNewOrFull } from './astro.js';
import { moonPhaseName, compass } from './format.js';
import { CONFIG } from './config.js';

export const CATCHES_KEY = 'catch-log:v1';
const HOUR_MS = 3600000;
// Close enough to every KZN beach for sunrise to be off by minutes only.
export const KZN_CENTRE = { lat: -29.86, lon: 31.03 };

export function loadCatches(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(CATCHES_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((c) => c && c.id && c.species && c.time) : [];
  } catch {
    return [];
  }
}

export function saveCatches(list, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CATCHES_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// Newest first, which is how the list shows them.
export function addCatch(list, entry) {
  return [entry, ...list].sort((a, b) => b.time.localeCompare(a.time));
}

export function removeCatch(list, id) {
  return list.filter((c) => c.id !== id);
}

// Keeps the id, so a backup loaded later still sees it as the same catch.
export function updateCatch(list, id, changes) {
  const old = list.find((c) => c.id === id);
  if (!old) return list;
  return addCatch(removeCatch(list, id), { ...old, ...changes, id });
}

// The saved tide and wind belong to the old time and place. Change either,
// and they must be worked out again.
export function movedCatch(old, { time, place, located }) {
  const name = (s) => (s ?? '').trim().toLowerCase();
  return Boolean(located) || time !== old.time || name(place) !== name(old.spot?.name);
}

function light(time, sun) {
  const near = (event) => event && Math.abs(time - event) <= HOUR_MS;
  if (near(sun.sunrise)) return 'dawn';
  if (near(sun.sunset)) return 'dusk';
  if (sun.sunrise && sun.sunset && time > sun.sunrise && time < sun.sunset) return 'day';
  return 'night';
}

// time is a local wall-clock time stamped as UTC, like the forecast hours.
// Weather and tide only count if the forecast has an hour within 90 minutes.
export function conditionsAt({ time, hours = [], lat, lon, offset = 7200 }) {
  const place = Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : KZN_CENTRE;
  const sun = sunTimes(time, place.lat, place.lon, offset);
  const { phase, fraction } = moonIllumination(time);
  const out = {
    tide: null,
    windSpeed: null,
    windDir: null,
    swell: null,
    seaTemp: null,
    score: null,
    moon: {
      name: moonPhaseName(phase),
      lit: Math.round(fraction * 100),
      strong: daysFromNewOrFull(time) <= CONFIG.moonPhase.fullCreditDays,
    },
    light: light(time, sun),
  };
  const i = nearestIndex(hours, time);
  if (i < 0 || Math.abs(hours[i].time - time) > 1.5 * HOUR_MS) return out;
  const h = hours[i];
  out.tide = tideState(hours, i);
  out.windSpeed = Number.isFinite(h.windSpeed) ? Math.round(h.windSpeed) : null;
  out.windDir = Number.isFinite(h.windDirection) ? compass(h.windDirection) : null;
  out.swell = Number.isFinite(h.swellHeight) ? Math.round(h.swellHeight * 10) / 10 : null;
  out.seaTemp = Number.isFinite(h.seaSurfaceTemperature) ? Math.round(h.seaSurfaceTemperature * 10) / 10 : null;
  out.score = Number.isFinite(h.final) ? Math.round(h.final) : null;
  return out;
}

const TIDE_PHRASE = { rising: 'on a tide coming in', falling: 'on a tide going out', slack: 'at slack tide' };
const LIGHT_PHRASE = { dawn: 'around sunrise', dusk: 'around sunset', day: 'in daylight', night: 'after dark' };

function top(list, pick) {
  const counts = new Map();
  for (const item of list) {
    const key = pick(item);
    if (key === null || key === undefined) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = null;
  for (const [key, count] of counts) if (!best || count > best.count) best = { key, count };
  return best;
}

// A pattern is only worth saying when it covers at least half the catches.
function pattern(list, pick, phrases, lead) {
  const known = list.filter((c) => pick(c) !== null && pick(c) !== undefined);
  const best = top(known, pick);
  if (!best || best.count < 2 || best.count * 2 < known.length) return null;
  return `${lead}${best.count} of ${known.length} came ${phrases[best.key]}.`;
}

export const MIN_FOR_PATTERNS = 3;

export function insights(catches) {
  if (catches.length < MIN_FOR_PATTERNS) return [];
  const lines = [];
  const add = (line) => { if (line) lines.push(line); };

  add(pattern(catches, (c) => c.conditions?.tide, TIDE_PHRASE, ''));
  add(pattern(catches, (c) => c.conditions?.light, LIGHT_PHRASE, ''));
  const strong = catches.filter((c) => c.conditions?.moon?.strong).length;
  if (strong >= 2 && strong * 2 >= catches.length) {
    lines.push(`${strong} of ${catches.length} came near a new or full moon.`);
  }
  const spot = top(catches, (c) => c.spot?.name || null);
  if (spot && spot.count >= 2) lines.push(`Your best spot is ${spot.key}, with ${spot.count} catches.`);

  const bySpecies = new Map();
  for (const c of catches) bySpecies.set(c.species, [...(bySpecies.get(c.species) ?? []), c]);
  for (const [species, list] of bySpecies) {
    if (list.length < MIN_FOR_PATTERNS) continue;
    add(pattern(list, (c) => c.conditions?.tide, TIDE_PHRASE, `${species}: `)
      ?? pattern(list, (c) => c.conditions?.light, LIGHT_PHRASE, `${species}: `));
  }
  return lines;
}

// --- Backup file -------------------------------------------------------------

const BACKUP_KIND = 'fishing-conditions catch log';

export function backupText(list, now = new Date()) {
  return JSON.stringify({ kind: BACKUP_KIND, version: 1, saved: now.toISOString(), catches: list }, null, 1);
}

const validCatch = (c) => c && typeof c === 'object'
  && typeof c.id === 'string' && typeof c.species === 'string' && c.species.trim()
  && typeof c.time === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(c.time);

// Throws a message fit to show when the file is not a backup from this app.
export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a catch log backup.');
  }
  if (data?.kind !== BACKUP_KIND || !Array.isArray(data.catches)) {
    throw new Error('That file is not a catch log backup.');
  }
  return data.catches.filter(validCatch);
}

// Loading the same backup twice adds nothing.
export function mergeCatches(existing, incoming) {
  const known = new Set(existing.map((c) => c.id));
  const fresh = incoming.filter((c) => !known.has(c.id));
  let list = existing;
  for (const c of fresh) list = addCatch(list, c);
  return { list, added: fresh.length };
}

export function makeCatchId(now = Date.now(), random = Math.random) {
  return `${now.toString(36)}-${Math.floor(random() * 1e6).toString(36)}`;
}
