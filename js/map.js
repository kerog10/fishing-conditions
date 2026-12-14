// Leaflet is loaded as a classic script in index.html, so it is a global here.
/* global L */

const DEFAULT_VIEW = { lat: -29.85, lon: 31.05, zoom: 9 }; // Durban
const LAST_SPOT_KEY = 'fc:last-spot';

function saveLastSpot(lat, lon, zoom, name) {
  try {
    localStorage.setItem(LAST_SPOT_KEY, JSON.stringify({ lat, lon, zoom, name }));
  } catch {
    // Storage disabled; the map simply starts at the default next time.
  }
}

function loadLastSpot() {
  try {
    const raw = localStorage.getItem(LAST_SPOT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!Number.isFinite(v?.lat) || !Number.isFinite(v?.lon)) return null;
    return { ...v, name: typeof v.name === 'string' ? v.name : '' };
  } catch {
    return null;
  }
}

export function initMap(elementId, onPick) {
  const start = loadLastSpot() ?? DEFAULT_VIEW;
  const map = L.map(elementId).setView([start.lat, start.lon], start.zoom ?? 11);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map);

  const previewMarker = L.marker([start.lat, start.lon], { opacity: 0.6 }).addTo(map);
  const saved = L.layerGroup().addTo(map);
  const hotspots = L.layerGroup().addTo(map);

  const pick = (lat, lon) => {
    previewMarker.setLatLng([lat, lon]);
    saveLastSpot(lat, lon, map.getZoom());
    onPick({ lat, lon });
  };

  map.on('click', (e) => pick(e.latlng.lat, e.latlng.lng));

  return {
    start,
    // True for a first visit: nothing has been picked yet, so there is no
    // place worth previewing on launch.
    isFirstVisit: start === DEFAULT_VIEW,
    // Leaflet measures zero inside a closed <details>, so the map must be told
    // to re-measure when the disclosure opens. rAF rather than a bare call:
    // the toggle event fires before the browser has laid the element out. A
    // timeout would be a guess about how long that takes.
    invalidateSize() {
      requestAnimationFrame(() => map.invalidateSize());
    },
    // Where the map is looking, which the place search uses to rank nearby
    // matches first.
    center() {
      const c = map.getCenter();
      return { lat: c.lat, lon: c.lng };
    },
    moveTo(lat, lon, zoom = 12) {
      map.setView([lat, lon], zoom);
      pick(lat, lon);
    },
    // A tap saves bare coordinates; a search or starter beach then names them,
    // so the next launch shows "Scottburgh" rather than "-30.287, 30.760".
    nameLastSpot(lat, lon, name) {
      const last = loadLastSpot();
      if (last && last.lat === lat && last.lon === lon) saveLastSpot(lat, lon, last.zoom, name);
    },
    setPreview(lat, lon) {
      previewMarker.setLatLng([lat, lon]);
    },
    // Saved spots are drawn as labelled circles so they read differently from
    // the single translucent pin marking whatever you last tapped.
    setMarkers(spots, activeId) {
      saved.clearLayers();
      for (const spot of spots) {
        L.circleMarker([spot.lat, spot.lon], {
          radius: spot.id === activeId ? 10 : 7,
          color: '#2b6ea8',
          fillColor: spot.id === activeId ? '#2b6ea8' : '#17222a',
          fillOpacity: 1,
          weight: 3,
        }).bindTooltip(spot.name).addTo(saved);
      }
    },
    // Hotspots are a different kind of thing from saved spots: a saved spot is
    // a place you track, a hotspot is a place videos mentioned. They must not
    // read as the same marker. Rows without a coordinate are skipped -- the
    // Hotspots list still shows them, they just cannot be placed.
    setHotspots(rows, onPick) {
      hotspots.clearLayers();
      for (const row of rows) {
        if (!Number.isFinite(row.lat) || !Number.isFinite(row.lon)) continue;
        const pin = L.circleMarker([row.lat, row.lon], {
          radius: 9,
          color: '#e8b83b',
          fillColor: '#e8b83b',
          fillOpacity: 0.85,
          weight: 2,
        });
        pin.bindTooltip(
          `${row.name} · ${row.count} video${row.count === 1 ? '' : 's'}`,
          { className: 'hotspot-tip' },
        );
        pin.on('click', (e) => {
          // Otherwise the map's own click handler fires too and drops a
          // preview pin underneath the hotspot.
          L.DomEvent.stopPropagation(e);
          onPick(row.name);
        });
        pin.addTo(hotspots);
      }
    },
  };
}
