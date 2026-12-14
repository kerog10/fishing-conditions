// Searches the KZN marks in data/gazetteer.json. Beaches like Anstey's Beach
// have no name in OpenStreetMap, so Photon alone can never find them.

const GAZETTEER_PATH = 'data/gazetteer.json';

// "Anstey's Beach", "ansteys  beach" and "Ansteys Beach" all compare equal.
export function normaliseName(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Marks with coordinates whose name or alias matches the typed term. A match
// at the start of a name ranks above one at the start of a later word.
export function matchMarks(gazetteer, term, max = 5) {
  const t = normaliseName(term);
  if (!t || !gazetteer?.marks) return [];
  const regions = gazetteer.regions ?? {};

  const scored = [];
  for (const mark of gazetteer.marks) {
    if (!Number.isFinite(mark.lat) || !Number.isFinite(mark.lon)) continue;
    const names = [mark.name, ...(mark.aliases ?? [])].map(normaliseName);
    let rank = Infinity;
    for (const n of names) {
      if (n.startsWith(t) || t.startsWith(`${n} `) || t === n) rank = Math.min(rank, 0);
      else if (n.includes(` ${t}`)) rank = Math.min(rank, 1);
    }
    if (rank === Infinity) continue;
    scored.push({
      rank,
      place: {
        name: mark.name,
        admin: [regions[mark.region], 'KwaZulu-Natal'].filter(Boolean).join(', '),
        country: '',
        lat: mark.lat,
        lon: mark.lon,
      },
    });
  }

  return scored
    .sort((a, b) => a.rank - b.rank || a.place.name.localeCompare(b.place.name))
    .slice(0, max)
    .map((s) => s.place);
}

function km(aLat, aLon, bLat, bLon) {
  const r = Math.PI / 180;
  const dLat = (bLat - aLat) * r;
  const dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// A name for a bare map tap: the mark itself when the tap is on it, "Near X"
// within a short walk, or null so the caller falls back to coordinates.
export function nameForPoint(gazetteer, lat, lon, { onKm = 0.5, nearKm = 3 } = {}) {
  let best = null;
  for (const mark of gazetteer?.marks ?? []) {
    if (!Number.isFinite(mark.lat) || !Number.isFinite(mark.lon)) continue;
    const d = km(lat, lon, mark.lat, mark.lon);
    if (!best || d < best.d) best = { d, name: mark.name };
  }
  if (!best || best.d > nearKm) return null;
  return best.d <= onKm ? best.name : `Near ${best.name}`;
}

// Local marks first, then the map search, without listing one beach twice.
export function mergePlaces(local, remote, max = 5) {
  const seen = new Set(local.map((p) => normaliseName(p.name)));
  return [...local, ...remote.filter((p) => !seen.has(normaliseName(p.name)))].slice(0, max);
}

// Known beaches must not wait on a slow map search. Past waitMs they show
// alone. With none, the map search is waited for as before.
export async function searchWithin(local, remote, waitMs = 4000) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), waitMs); });
  try {
    const found = await (local.length ? Promise.race([remote, late]) : remote);
    return found ? mergePlaces(local, found) : local;
  } catch (err) {
    if (local.length) return local;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Search still works without the marks, so a failed load resolves to null.
export async function loadMarks(fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl(GAZETTEER_PATH);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
