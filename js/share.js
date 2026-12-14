// Links that open the app on one place, e.g. ?lat=-30.08452&lon=30.86834&name=Warner+Beach

// South Africa, matching the place search, so a link cannot open open ocean.
const BOX = { minLat: -35, maxLat: -22, minLon: 16.3, maxLon: 33 };
const MAX_NAME = 80;

export function buildShareUrl(href, { lat, lon, name }) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('lat', lat.toFixed(5));
  url.searchParams.set('lon', lon.toFixed(5));
  if (name) url.searchParams.set('name', String(name).slice(0, MAX_NAME));
  return url.toString();
}

// The place a link asks for, or null when it carries none or a bad one.
export function readSharedPlace(search) {
  const params = new URLSearchParams(search);
  if (!params.has('lat') || !params.has('lon')) return null;
  const lat = Number(params.get('lat'));
  const lon = Number(params.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < BOX.minLat || lat > BOX.maxLat || lon < BOX.minLon || lon > BOX.maxLon) return null;
  const name = (params.get('name') ?? '').trim().slice(0, MAX_NAME);
  return { lat, lon, name };
}

// The phone's own share sheet where there is one, else the clipboard.
// Resolves to 'shared', 'copied', 'cancelled' or 'failed'.
export async function sharePlace(url, title, nav = globalThis.navigator) {
  if (nav?.share) {
    try {
      await nav.share({ title, url });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await nav.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
