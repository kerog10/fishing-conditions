import { fetchConditions, geocode } from './api.js';
import { loadMarks, matchMarks, nameForPoint, searchWithin } from './marks.js';
import { swipeToClose } from './sheet-swipe.js';
import { seaTemp } from './sea-temp.js';
import { buildShareUrl, readSharedPlace, sharePlace } from './share.js';
import { scoreHours } from './score.js';
import { findWindows } from './windows.js';
import { summariseDays, tideExtremes } from './daily.js';
import { load as loadCache, save as saveCache, clearAll, clearCaches } from './cache.js';
import { loadSpots, saveSpots, addSpot, removeSpot, makeSpot } from './spots.js';
import { initMap } from './map.js';
import {
  renderHero, renderWindows, renderSpotResults, highlightResult, setStatus, ageNotice,
  loadingBlock, skeleton,
} from './ui.js';
import { buildTable } from './table.js';
import { renderTable } from './ui-table.js';
import { renderSpotChips } from './ui-chips.js';
import { renderPlaceSheet } from './ui-sheet.js';
import { createSuggester, quickPicks } from './suggest.js';
import { CONFIG } from './config.js';
import { createTabs } from './tabs.js';
import { summariseSpot } from './spot-summary.js';
import { skyFor, wallNow, SA_OFFSET_SECONDS } from './sky.js';
import {
  loadCatches, saveCatches, addCatch, removeCatch, conditionsAt, insights, makeCatchId,
  backupText, readBackup, mergeCatches, updateCatch, movedCatch,
} from './catches.js';
import { renderCatches } from './ui-catches.js';
import { renderSkyWeek } from './ui-sky.js';
import { renderSpotsTab } from './ui-spots-tab.js';
import { loadFeed, currentEntry } from './feed.js';
import { renderFeedCard } from './ui-feed.js';
import { loadVideos, pickVideos } from './videos.js';
import { renderVideoList } from './ui-videos.js';
import { buildHotspots } from './hotspots.js';
import { attachIntel } from './spot-intel.js';
import { renderHotspots, hotspotRowId } from './ui-hotspots.js';
import { LEARN, SECTIONS } from './learn-content.js';
import { renderLearn } from './ui-learn.js';
import { renderLearnTabs } from './ui-learn-tabs.js';
import { RELEASE, RELEASE_GROUPS, RELEASE_TIPS } from './release-content.js';
import { renderRelease } from './ui-release.js';
import {
  LIMITS, PROTECTED, GENERAL, LIMITS_CHECKED, LIMITS_SOURCE,
} from './limits-content.js';
import { renderLimits } from './ui-limits.js';
import { BAITS, BAIT_RULES } from './bait-content.js';
import { renderBait } from './ui-bait.js';
import { FISH_IMAGES } from './fish-images.js';

const $ = (id) => document.getElementById(id);

const els = {
  status: $('status'),
  heroCard: $('hero-card'),
  now: $('now-bar'),
  windows: $('windows'),
  days: $('days'),
  skyWeek: $('sky-week'),
  daysPlace: $('days-place'),
  spots: $('spots'),
  sheet: $('place-sheet'),
  appMenu: $('app-menu'),
  resetApp: $('reset-app'),
  searchForm: $('spot-search-form'),
  search: $('spot-search'),
  results: $('spot-results'),
  spotCards: $('spot-cards'),
  feed: $('feed'),
  videos: $('videos'),
  hotspots: $('hotspots'),
  panels: {
    spots: $('panel-spots'), days: $('panel-days'), map: $('panel-map'),
    catches: $('panel-catches'), learn: $('panel-learn'),
  },
  tabButtons: {
    spots: $('tab-spots'), days: $('tab-days'), map: $('tab-map'),
    catches: $('tab-catches'), learn: $('tab-learn'),
  },
};

const state = {
  spots: loadSpots(),
  // spot id -> {hours, offset}. The offset travels with the hours because it is
  // a property of the spot's timezone, and every astronomy call needs it to
  // line up with hours that carry local wall-clock times stamped as UTC.
  scored: new Map(),
  failed: new Map(),  // saved spot id -> error message
  active: null,       // the saved spot the hero shows
  preview: null,      // {lat, lon, name, hours, offset, error} for the place sheet
  openDay: null,
  openSlot: null,
  feed: null,
  videos: null,
  feedLoading: true,
  videosLoading: true,
  locating: false,
  hotspots: [],
  spotShareNote: null, // {id, text} under the saved spot card just shared
};

const marineNote = (hasMarine) => (hasMarine
  ? ''
  : 'No tide or swell data here — scoring on weather and solunar only.');

// What the 7-day tab shows: the open place if there is one, else the saved spot.
function shown() {
  if (state.preview) {
    return state.preview.hours
      ? { spot: state.preview, hours: state.preview.hours, offset: state.preview.offset }
      : null;
  }
  const spot = state.spots.find((s) => s.id === state.active);
  const data = spot && state.scored.get(spot.id);
  return data ? { spot, ...data } : null;
}

function summaryOf(hours, now, place) {
  const summary = summariseSpot(hours, findWindows(hours), tideExtremes(hours), now);
  summary.sea = seaTemp(hours, now);
  if (place && hours.length) summary.sky = skyFor(now, place.lat, place.lon, place.offset, now);
  return summary;
}

// Geolocation needs a secure context, so over a plain-http LAN address the
// button is left out rather than offered and then refused.
const canLocate = Boolean(globalThis.isSecureContext && navigator.geolocation);

function goTo(lat, lon, name) {
  map.moveTo(lat, lon);
  previewPoint(lat, lon, name);
}

function setLocating(on) {
  state.locating = on;
  paintDetail();
  paintSpotCards();
}

function locate() {
  if (state.locating) return;
  setLocating(true);
  setStatus(els.status, 'Finding your location…', false, true);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      setLocating(false);
      setStatus(els.status, '');
      goTo(pos.coords.latitude, pos.coords.longitude, 'My location');
    },
    (err) => {
      setLocating(false);
      setStatus(els.status, err.code === err.PERMISSION_DENIED
        ? 'Location is blocked. Pick a beach or tap the map instead.'
        : 'Could not find your location. Pick a beach or tap the map instead.', true);
    },
    { timeout: 10000, maximumAge: 600000 },
  );
}

const startOptions = () => ({
  starters: CONFIG.starters,
  onStarter: (s) => goTo(s.lat, s.lon, s.name),
  onLocate: canLocate ? locate : undefined,
  onPickSpot: () => tabs.select('map'),
  locating: state.locating,
});

// Opens the 7-day tab on one day, or on today when dayKey is null.
function showDay(dayKey) {
  state.openDay = dayKey;
  state.openSlot = null;
  paintDetail();
  tabs.select('days');
  if (!dayKey) return;
  // After the tab is shown: a hidden panel has no layout to scroll within.
  requestAnimationFrame(() => {
    els.days.querySelector(`[data-day-key="${dayKey}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'start' });
  });
}

function retrySaved(id) {
  const spot = state.spots.find((s) => s.id === id);
  if (spot) loadSaved(spot);
}

function paintHero() {
  const spot = state.spots.find((s) => s.id === state.active);
  if (!spot) {
    renderHero(els.now, null, { now: wallNow(), ...startOptions() });
    return;
  }
  const data = state.scored.get(spot.id);
  const now = wallNow(data?.offset);
  renderHero(els.now, data ? summaryOf(data.hours, now, { ...spot, offset: data.offset }) : null, {
    now,
    name: spot.name,
    loading: !data && !state.failed.has(spot.id),
    error: data ? '' : (state.failed.get(spot.id) ?? ''),
    onRetry: () => retrySaved(spot.id),
    onDay: (key) => {
      state.preview = null;
      paintSheet();
      showDay(key);
    },
    ...startOptions(),
  });
}

function paintDays() {
  const view = shown();
  if (!view) {
    els.skyWeek.replaceChildren();
    els.daysPlace.replaceChildren();
    if (state.preview) {
      els.daysPlace.appendChild(loadingBlock(`Getting the forecast for ${state.preview.name}…`));
    } else {
      els.daysPlace.textContent = 'Pick a spot to see its next 7 days.';
    }
    els.windows.replaceChildren();
    els.days.replaceChildren();
    return;
  }

  const now = wallNow(view.offset);
  els.daysPlace.textContent = view.spot.name;
  const windows = findWindows(view.hours);
  renderWindows(els.windows, windows, now);
  const days = summariseDays(view.hours, view.spot.lat, view.spot.lon, view.offset);
  renderSkyWeek(els.skyWeek,
    days.map((d) => skyFor(d.date, view.spot.lat, view.spot.lon, view.offset, now)), now);
  renderTable(
    els.days,
    buildTable(days, now),
    now,
    {
      openKey: state.openDay,
      openSlot: state.openSlot,
      onSlot(dayKey, index) {
        state.openDay = dayKey;
        state.openSlot = index;
        paintDetail();
      },
    },
  );
}

function paintDetail() {
  paintHero();
  paintDays();
}

function previewId() {
  return state.preview ? makeSpot(state.preview.lat, state.preview.lon).id : null;
}

function savePreview() {
  const p = state.preview;
  const spot = makeSpot(p.lat, p.lon, p.name);
  const result = addSpot(state.spots, spot);
  if (result.error) return;
  state.spots = result.spots;
  saveSpots(state.spots);
  state.active = spot.id;
  paintSheet();
  paintChips();
  // Saved before its forecast arrived: load it as a saved spot, or its card
  // would wait forever.
  if (p.hours) state.scored.set(spot.id, { hours: p.hours, offset: p.offset });
  else loadSaved(spot);
  paintSpotCards();
  paintDetail();
}

function closeSheet() {
  state.preview = null;
  state.openDay = null;
  state.openSlot = null;
  paintSheet();
  paintChips();
  paintDetail();
}

// The sheet floats over Spots and Map. On 7 days the table is its full view,
// and Learn has nothing to do with a place, so it steps aside there.
function paintSheet() {
  const p = state.preview;
  const visible = Boolean(p) && ['spots', 'map'].includes(tabs.current());
  document.body.classList.toggle('sheet-open', visible);
  if (!visible) {
    renderPlaceSheet(els.sheet, null);
    return;
  }

  const already = state.spots.some((s) => s.id === previewId());
  const full = state.spots.length >= CONFIG.spots.max;
  renderPlaceSheet(els.sheet, {
    name: p.name,
    loading: !p.hours && !p.error,
    error: p.hours ? '' : p.error,
    summary: p.hours ? summaryOf(p.hours, wallNow(p.offset), p) : null,
    saved: already,
    canSave: !already && !full,
    reason: full ? `You can save up to ${CONFIG.spots.max} spots.` : '',
    shareNote: p.shareNote,
  }, {
    now: wallNow(p.offset),
    onShare: () => shareOpenPlace(p),
    onClose: closeSheet,
    onSave: savePreview,
    onDay: showDay,
    onRetry: () => previewPoint(p.lat, p.lon, p.name),
    onShowSpots() {
      closeSheet();
      tabs.select('spots');
      els.spotCards.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  });
}

const SHARE_NOTES = {
  copied: 'Link copied. Paste it in a message.',
  failed: 'Could not share from this browser.',
};

async function shareOpenPlace(p) {
  const url = buildShareUrl(globalThis.location.href, p);
  const result = await sharePlace(url, `${p.name} fishing forecast`);
  if (state.preview !== p) return;
  p.shareNote = SHARE_NOTES[result] ?? '';
  paintSheet();
}

const tabs = createTabs({
  names: ['spots', 'days', 'map', 'catches', 'learn'],
  onChange: () => paintTabs(),
});

function paintTabs() {
  for (const name of tabs.names) {
    const selected = name === tabs.current();
    const panel = els.panels[name];
    if (selected && panel.hidden) {
      panel.classList.add('panel-enter');
      panel.hidden = false;
      void panel.offsetHeight;
      requestAnimationFrame(() => panel.classList.remove('panel-enter'));
    } else {
      panel.hidden = !selected;
    }
    els.tabButtons[name].setAttribute('aria-selected', String(selected));
    els.tabButtons[name].tabIndex = selected ? 0 : -1;
  }
  // Map, Catches and Learn are screens of their own, so the score card steps aside.
  els.heroCard.hidden = ['map', 'catches', 'learn'].includes(tabs.current());
  if (tabs.current() === 'map') map.invalidateSize();
  if (tabs.current() === 'catches') paintCatches();
  if (tabs.current() === 'spots') paintSpotCards();
  paintSheet();
  globalThis.scrollTo?.({ top: 0 });
}

// --- Catch log ----------------------------------------------------------------

const catchLog = {
  list: loadCatches(), formOpen: false, editingId: null, savedNote: '', places: [],
};

// Suggestions for the Fish box. "Kob, shore and estuary" is a rule, not a fish.
const CATCH_SPECIES = [...new Set([
  ...BAITS.map((b) => b.fish),
  ...LIMITS.map((r) => r.name.split(',')[0]),
  ...RELEASE.map((r) => r.name),
])].sort();

function catchSpots() {
  const list = [...state.spots];
  const p = state.preview;
  if (p && !list.some((s) => s.id === previewId())) list.push({ ...makeSpot(p.lat, p.lon, p.name) });
  return list;
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Saving a catch must not hang on a slow network: past this, it saves
// with what it has.
const within = (ms, promise) => Promise.race([
  promise,
  new Promise((resolve) => { setTimeout(() => resolve(null), ms); }),
]);

// Turns what was typed into a place with a position, when it can: a saved
// spot, your location, a known beach, or a map search that names the place.
async function resolvePlace(text, located) {
  if (!text) return null;
  if (located && sameName(located.name, text)) return located;
  const spot = catchSpots().find((s) => sameName(s.name, text));
  if (spot) return spot;
  const mark = matchMarks(await marks, text, 1)[0];
  if (mark && sameName(mark.name, text)) return { name: text, lat: mark.lat, lon: mark.lon };
  try {
    const hit = ((await within(4000, searchPlaces(text))) ?? [])[0];
    if (hit && hit.name.toLowerCase().startsWith(text.toLowerCase())) {
      return { name: text, lat: hit.lat, lon: hit.lon };
    }
  } catch { /* offline: the name is still worth keeping */ }
  return { name: text };
}

// The forecast hours for a place, from memory, the cache or the network.
async function hoursFor(place) {
  if (!Number.isFinite(place?.lat)) return null;
  const id = makeSpot(place.lat, place.lon).id;
  const known = state.scored.get(id) ?? (id === previewId() && state.preview?.hours ? state.preview : null);
  if (known) return known;
  const { payload } = await loadSpotData(place.lat, place.lon);
  return payload ? score(payload, place.lat, place.lon) : null;
}

async function placeAndConditions(form) {
  const place = await resolvePlace(form.place, form.located);
  const data = await within(8000, hoursFor(place).catch(() => null));
  return {
    spot: place ? { name: place.name, lat: place.lat ?? null, lon: place.lon ?? null } : null,
    conditions: conditionsAt({
      time: new Date(`${form.time}:00Z`),
      hours: data?.hours ?? [],
      lat: place?.lat,
      lon: place?.lon,
      offset: data?.offset ?? SA_OFFSET_SECONDS,
    }),
  };
}

function locateForCatch() {
  if (!canLocate) return null;
  return () => new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      resolve({ lat, lon, name: nameForPoint(await marks, lat, lon) ?? 'My location' });
    }, () => resolve(null), { timeout: 15000, maximumAge: 60000 });
  });
}

function downloadBackup() {
  const now = wallNow();
  const blob = new Blob([backupText(catchLog.list, new Date())], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `catch-log-${now.toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  catchLog.savedNote = `Backup saved with ${catchLog.list.length} ${catchLog.list.length === 1 ? 'catch' : 'catches'}. Keep the file somewhere safe.`;
  paintCatches();
}

async function loadBackup(file) {
  try {
    const incoming = readBackup(await file.text());
    const { list, added } = mergeCatches(catchLog.list, incoming);
    catchLog.list = list;
    saveCatches(list);
    catchLog.savedNote = added
      ? `Added ${added} ${added === 1 ? 'catch' : 'catches'} from the backup.`
      : 'Nothing new in that backup. You already have those catches.';
  } catch (err) {
    catchLog.savedNote = err.message;
  }
  paintCatches();
}

function paintCatches() {
  const now = wallNow();
  const built = renderCatches(els.panels.catches, {
    catches: catchLog.list,
    patterns: insights(catchLog.list),
    species: CATCH_SPECIES,
    spots: catchSpots(),
    places: catchLog.places,
    defaultSpotId: state.preview ? previewId() : state.active,
    nowValue: now.toISOString().slice(0, 16),
    now,
    formOpen: catchLog.formOpen,
    editingId: catchLog.editingId,
    savedNote: catchLog.savedNote,
    onLocate: locateForCatch(),
    onExport: downloadBackup,
    onImport: loadBackup,
    onOpenForm() {
      catchLog.formOpen = true;
      catchLog.editingId = null;
      catchLog.savedNote = '';
      paintCatches();
    },
    onCancel() {
      catchLog.formOpen = false;
      catchLog.editingId = null;
      paintCatches();
    },
    onEdit(id) {
      catchLog.editingId = id;
      catchLog.formOpen = false;
      catchLog.savedNote = '';
      paintCatches();
    },
    async onSave(form) {
      const old = form.id ? catchLog.list.find((c) => c.id === form.id) : null;
      const facts = {
        species: form.species,
        time: form.time,
        sizeCm: form.sizeCm,
        kept: form.kept,
        note: form.note,
      };
      // A fixed size or note keeps the saved tide and wind. Only a new time
      // or place has to look them up again.
      const where = old && !movedCatch(old, form)
        ? { spot: old.spot, conditions: old.conditions }
        : await placeAndConditions(form);
      catchLog.list = old
        ? updateCatch(catchLog.list, old.id, { ...facts, ...where })
        : addCatch(catchLog.list, { id: makeCatchId(), ...facts, ...where });
      const ok = saveCatches(catchLog.list);
      catchLog.formOpen = false;
      catchLog.editingId = null;
      catchLog.savedNote = !ok
        ? 'Saved for now, but this phone would not store it. It may be lost on reload.'
        : old ? `Updated your ${form.species}.` : `Saved your ${form.species}.`;
      paintCatches();
    },
    onRemove(id) {
      const entry = catchLog.list.find((c) => c.id === id);
      // eslint-disable-next-line no-alert
      if (!entry || !globalThis.confirm(`Delete this ${entry.species}?`)) return;
      catchLog.list = removeCatch(catchLog.list, id);
      if (catchLog.editingId === id) catchLog.editingId = null;
      saveCatches(catchLog.list);
      catchLog.savedNote = '';
      paintCatches();
    },
  });
  built?.focus();
}

// Limits first: it is the page anglers check most, on the rocks.
const LEARN_TAB_KEY = 'fc:learnTab';
renderLearnTabs(els.panels.learn, [
  {
    key: 'limits',
    label: 'Bag limits',
    render: (box) => renderLimits(box, {
      limits: LIMITS,
      protectedList: PROTECTED,
      general: GENERAL,
      checked: LIMITS_CHECKED,
      source: LIMITS_SOURCE,
      images: FISH_IMAGES,
    }),
  },
  {
    key: 'bait',
    label: 'Bait',
    render: (box) => renderBait(box, {
      baits: BAITS, rules: BAIT_RULES, limits: LIMITS, images: FISH_IMAGES, release: RELEASE,
    }),
  },
  {
    key: 'release',
    label: 'Sharks and rays',
    render: (box) => renderRelease(box, {
      fish: RELEASE, groups: RELEASE_GROUPS, tips: RELEASE_TIPS, images: FISH_IMAGES,
    }),
  },
  ...SECTIONS.map((section) => ({
    key: section.key,
    label: section.key === 'knots' ? 'Knots and traces' : 'Reading water',
    render: (box) => renderLearn(box, LEARN, [section]),
  })),
], {
  initial: localStorage.getItem(LEARN_TAB_KEY),
  onChange(key) {
    localStorage.setItem(LEARN_TAB_KEY, key);
    globalThis.scrollTo?.({ top: 0 });
  },
});

for (const name of tabs.names) {
  els.tabButtons[name].addEventListener('click', () => tabs.select(name));
  els.tabButtons[name].addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = tabs.names.indexOf(name);
    const next = tabs.names[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.names.length) % tabs.names.length];
    tabs.select(next);
    els.tabButtons[next].focus();
  });
}

function placeholder(target, text) {
  target.hidden = false;
  target.replaceChildren(loadingBlock(text), skeleton(['line', 'line', 'line-short']));
}

function paintFeed() {
  const now = new Date();
  if (state.feedLoading) placeholder(els.feed, 'Loading the fishing report…');
  else renderFeedCard(els.feed, currentEntry(state.feed), now);
  // Both feeds load independently, so this runs correctly whichever arrives
  // first -- buildHotspots treats a missing feed as no evidence.
  state.hotspots = buildHotspots(state.videos, state.feed, now);
  renderHotspots(els.hotspots, state.hotspots, now);
  if (state.videosLoading) placeholder(els.videos, 'Loading recent videos…');
  else renderVideoList(els.videos, pickVideos(state.videos), now);

  // `map` is a const declared further down this file, so this is only safe
  // because paintFeed is never called at module top level.
  map.setHotspots(state.hotspots, (name) => {
    tabs.select('spots');
    document.getElementById(hotspotRowId(name))?.scrollIntoView({
      behavior: 'smooth', block: 'center',
    });
  });
}

function paintSpotCards() {
  // Refreshes state.hotspots, so the intel joined below is current.
  paintFeed();
  const now = wallNow();
  const intel = attachIntel(state.spots, state.hotspots);
  const cards = state.spots
    .map((s) => {
      const data = state.scored.get(s.id);
      let status;
      if (!data) status = state.failed.has(s.id) ? 'error' : 'loading';
      return {
        spot: s,
        summary: summaryOf(data?.hours ?? [], now),
        intel: intel.get(s.id) ?? null,
        status,
        error: state.failed.get(s.id),
      };
    })
    // Best first: the whole point of the tab is "which one right now".
    .sort((a, b) => (b.summary.score ?? -1) - (a.summary.score ?? -1));

  renderSpotsTab(els.spotCards, cards, {
    onOpen(id, dayKey = null) {
      state.active = id;
      state.preview = null;
      paintSheet();
      paintChips();
      showDay(dayKey);
    },
    onRemove: removeSpotById,
    onRetry: retrySaved,
    onShare: shareSavedSpot,
    shareNote: state.spotShareNote,
    start: startOptions(),
    now,
  });
}

async function shareSavedSpot(id) {
  const spot = state.spots.find((s) => s.id === id);
  if (!spot) return;
  const url = buildShareUrl(globalThis.location.href, spot);
  const text = SHARE_NOTES[await sharePlace(url, `${spot.name} fishing forecast`)] ?? '';
  state.spotShareNote = text ? { id, text } : null;
  paintSpotCards();
}

async function clearEverything() {
  const what = state.spots.length
    ? `Remove all ${state.spots.length} saved spots and every cached forecast?`
    : 'Clear every cached forecast and start fresh?';
  // eslint-disable-next-line no-alert
  if (!globalThis.confirm(what)) return;
  setStatus(els.status, 'Resetting…', false, true);
  clearAll();
  // Awaited, unlike the localStorage wipe: the reload below would otherwise
  // race the deletion and could be served the very shell being deleted.
  await clearCaches();
  // Reloading is the honest reset: it drops the in-memory scores, the map
  // markers and the remembered view in one step rather than unpicking them.
  globalThis.location.reload();
}

function removeSpotById(id) {
  state.spots = removeSpot(state.spots, id);
  state.scored.delete(id);
  state.failed.delete(id);
  saveSpots(state.spots);
  if (state.active === id) state.active = state.spots[0]?.id ?? null;
  paintChips();
  paintSpotCards();
  paintSheet();
  paintDetail();
}

function selectSpot(id) {
  state.active = id;
  state.preview = null;
  state.openDay = null;
  state.openSlot = null;
  const spot = state.spots.find((s) => s.id === id);
  if (spot) map.setPreview(spot.lat, spot.lon);
  paintSheet();
  paintChips();
  paintDetail();
}

function paintChips() {
  renderSpotChips(els.spots, state.spots, state.preview ? null : state.active, {
    onSelect: selectSpot,
    onRemove: removeSpotById,
  });
  map.setMarkers(state.spots, state.active);
}

// Falls back to the cache when the network fails. navigator.onLine is not
// consulted: it reports that a link exists, not that anything is reachable.
async function loadSpotData(lat, lon) {
  const cached = loadCache(lat, lon);
  let payload = cached?.payload ?? null;
  let stale = Boolean(cached && !cached.fresh);
  let error = null;

  try {
    payload = await fetchConditions(lat, lon);
    saveCache(lat, lon, payload);
    stale = false;
  } catch (err) {
    error = err;
  }

  return { payload, stale, error, ageMs: cached?.ageMs ?? 0 };
}

const score = (payload, lat, lon) => ({
  hours: scoreHours(payload.hours, lat, lon, payload.utcOffsetSeconds ?? 0),
  offset: payload.utcOffsetSeconds ?? 0,
});

let pending = 0;

async function previewPoint(lat, lon, name = '') {
  const token = ++pending;
  if (name) map.nameLastSpot(lat, lon, name);
  state.openDay = null;
  state.openSlot = null;
  const label = name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
  state.preview = {
    lat, lon, name: label, hours: null, offset: 0, error: '', shareNote: '',
  };

  // The sheet only shows on Spots and Map, so a pick made elsewhere moves there.
  if (!['spots', 'map'].includes(tabs.current())) tabs.select('spots');

  // A forecast saved earlier shows straight away, while a fresh one loads.
  const cached = loadCache(lat, lon)?.payload;
  if (cached) Object.assign(state.preview, score(cached, lat, lon));

  paintChips();
  paintSheet();
  paintDetail();

  const { payload, stale, error, ageMs } = await loadSpotData(lat, lon);
  // A newer point was tapped while this was in flight; its result wins.
  if (token !== pending || !state.preview) return;

  if (!payload) {
    state.preview.error = `Could not load a forecast. ${error.message}`;
    paintSheet();
    paintDetail();
    return;
  }

  Object.assign(state.preview, score(payload, lat, lon));
  paintSheet();
  paintDetail();
  setStatus(els.status, stale ? ageNotice(ageMs) : marineNote(payload.hasMarine), stale);
}

// Each spot paints as soon as its own forecast lands, not when all have.
async function loadSaved(spot) {
  const cached = loadCache(spot.lat, spot.lon)?.payload;
  if (cached) state.scored.set(spot.id, score(cached, spot.lat, spot.lon));
  state.failed.delete(spot.id);
  paintSpotCards();
  paintDetail();

  const { payload, error } = await loadSpotData(spot.lat, spot.lon);
  // Removed while loading: nothing left to paint.
  if (!state.spots.some((s) => s.id === spot.id)) return;
  if (payload) state.scored.set(spot.id, score(payload, spot.lat, spot.lon));
  else if (!state.scored.has(spot.id)) state.failed.set(spot.id, `Could not load the forecast. ${error.message}`);
  paintSpotCards();
  paintDetail();
}

const refreshSavedSpots = () => Promise.all(state.spots.map(loadSaved));

// A tap is named after the nearest known beach, so it reads "Near Warner
// Beach" rather than "-30.084, 30.881". Only runs on a tap, after marks exists.
const map = initMap('map', async ({ lat, lon }) => {
  previewPoint(lat, lon, nameForPoint(await marks, lat, lon) ?? '');
});

// Reset lives in the menu, away from everyday controls, because it wipes
// every saved spot.
els.resetApp.addEventListener('click', () => {
  els.appMenu.open = false;
  clearEverything();
});

swipeToClose(els.sheet, closeSheet);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && e.target !== els.search && !els.sheet.hidden) closeSheet();
});

// --- Place search -----------------------------------------------------------

// What is currently offered under the search box, and which of them the arrow
// keys have landed on. -1 means nothing is highlighted, so Enter submits the
// typed text instead of picking a suggestion.
let suggestions = [];
let activeIndex = -1;
let quickPicksShown = false;

const marks = loadMarks();
// Beach names for the catch form's Where box.
marks.then((gz) => {
  catchLog.places = (gz?.marks ?? []).map((m) => m.name).sort();
});

// Known marks first, then OpenStreetMap. A failed map search still shows any
// marks that matched; with none, the failure is reported as before.
async function searchPlaces(term) {
  return searchWithin(matchMarks(await marks, term), geocode(term, map.center()));
}

// A spinner in the search box while any look-up is still out.
let searching = 0;
async function trackedSearch(term) {
  searching += 1;
  els.searchForm.classList.add('is-searching');
  els.search.setAttribute('aria-busy', 'true');
  try {
    return await searchPlaces(term);
  } finally {
    searching -= 1;
    if (!searching) {
      els.searchForm.classList.remove('is-searching');
      els.search.removeAttribute('aria-busy');
    }
  }
}

function choose(r) {
  closeSuggestions();
  suggester.cancel();
  if (r.action === 'locate') {
    locate();
    return;
  }
  if (r.spotId) {
    els.search.value = '';
    selectSpot(r.spotId);
    if (['map', 'catches', 'learn'].includes(tabs.current())) tabs.select('spots');
    return;
  }
  const name = [r.name, r.admin, r.country].filter(Boolean).join(', ');
  els.search.value = name;
  els.search.blur();
  goTo(r.lat, r.lon, name);
}

function closeSuggestions() {
  quickPicksShown = false;
  suggestions = [];
  activeIndex = -1;
  els.results.hidden = true;
  els.search.removeAttribute('aria-activedescendant');
  els.search.setAttribute('aria-expanded', 'false');
}

function showSuggestions(results) {
  quickPicksShown = false;
  suggestions = results;
  activeIndex = -1;
  renderSpotResults(els.results, results, choose);
  els.search.setAttribute('aria-expanded', String(results.length > 0));
  els.search.removeAttribute('aria-activedescendant');
}

function moveActive(step) {
  if (!suggestions.length) return;
  // Wraps at both ends, and passes through -1 so you can arrow back out to
  // whatever you actually typed.
  const span = suggestions.length + 1;
  activeIndex = ((activeIndex + 1 + step + span) % span) - 1;
  const id = highlightResult(els.results, activeIndex);
  if (id) els.search.setAttribute('aria-activedescendant', id);
  else els.search.removeAttribute('aria-activedescendant');
}

const suggester = createSuggester({
  search: trackedSearch,
  // An emptied box goes back to the quick picks rather than to nothing.
  onResults: (results, term) => (term ? showSuggestions(results) : showQuickPicks()),
  // A failed look-up while typing is not worth an error banner: the next
  // keystroke usually fixes it, and the map is still there to tap.
  onError: () => {},
});

function showQuickPicks() {
  showSuggestions(quickPicks({ canLocate, spots: state.spots, starters: CONFIG.starters }));
  quickPicksShown = true;
}

els.search.addEventListener('input', () => {
  // Typing hides the quick picks at once. Left up until results land, a
  // fast tap on the first row ran "Use my location" instead of the search.
  if (quickPicksShown && els.search.value.trim()) closeSuggestions();
  suggester.query(els.search.value);
});
els.search.addEventListener('focus', () => {
  if (!els.search.value.trim()) showQuickPicks();
});

els.search.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    moveActive(e.key === 'ArrowDown' ? 1 : -1);
  } else if (e.key === 'Enter' && activeIndex >= 0) {
    e.preventDefault();
    choose(suggestions[activeIndex]);
  } else if (e.key === 'Escape') {
    closeSuggestions();
  }
});

// Tapping the map or anything else dismisses the list, but not while the tap
// is landing on a suggestion.
els.search.addEventListener('focusout', (e) => {
  if (!els.results.contains(e.relatedTarget)) closeSuggestions();
});

// Submitting still works: it is the fallback when the suggestions have not
// arrived yet, and on a phone keyboard it is the obvious thing to press.
els.searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const term = els.search.value.trim();
  if (!term) return;

  if (activeIndex >= 0) {
    choose(suggestions[activeIndex]);
    return;
  }

  suggester.cancel();
  setStatus(els.status, 'Searching…', false, true);
  try {
    const results = await trackedSearch(term);
    if (!results.length) {
      setStatus(els.status, `No match for “${term}”.`, true);
      closeSuggestions();
      return;
    }
    setStatus(els.status, '');
    if (results.length === 1) {
      choose(results[0]);
      return;
    }
    showSuggestions(results);
  } catch (err) {
    setStatus(els.status, `Search failed: ${err.message}`, true);
  }
});

if (state.spots.length) state.active = state.spots[0].id;
paintChips();
paintTabs();

// A shared link opens on its place, then leaves the address bar clean so a
// reload does not reopen it.
const shared = readSharedPlace(globalThis.location.search);
if (shared) {
  globalThis.history?.replaceState(null, '', globalThis.location.pathname);
  if (tabs.current() !== 'map') tabs.select('spots');
}

if (state.spots.length) refreshSavedSpots();

if (shared) {
  goTo(shared.lat, shared.lon, shared.name);
} else if (!state.spots.length && map.isFirstVisit) {
  // The default view is open sea off Durban, not a spot. Ask instead.
  paintDetail();
} else if (!state.spots.length) {
  previewPoint(map.start.lat, map.start.lon, map.start.name);
}

// Additive context, so it is deliberately not awaited: the forecast paints
// without it and the card appears whenever it arrives.
loadFeed().then((feed) => {
  state.feed = feed;
  state.feedLoading = false;
  paintFeed();
});

// Same reasoning: the video list is extra context, never a prerequisite.
loadVideos().then((videos) => {
  state.videos = videos;
  state.videosLoading = false;
  paintFeed();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    // Offline support is a bonus; the app works without it.
  });
}
