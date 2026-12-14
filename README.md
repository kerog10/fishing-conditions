# Fishing Conditions

Ranks the next 7 days into fishing windows for any point on a map, using
weather, tide, swell and solunar data. Built for shore, rock-and-surf and
estuary fishing.

No API keys. No signups. No backend.

Search a beach or town in the always-visible search bar, or tap the map, and
a panel slides up with that place's score, best window and 7-day strip.
Focusing the empty search bar offers your location, saved spots and popular
beaches. Tap "Save this spot" in the panel to keep it, up to 6 spots. "Share"
sends a link like `?lat=-30.28716&lon=30.75978&name=Scottburgh` that opens
the app on that place. A map tap is named after the nearest known beach,
such as "Near Warner Beach", when one is within 3 km. Every
saved spot gets a coloured strip of each day's best score; tap a day to jump
to that spot's detail for that day.

The score card and the place panel both say which way the tide is going now,
e.g. "Going out now, until low tide at 11:55", then list today's and
tomorrow's tide as stretches with both clock times: "Coming in 11:55 to 17:55,
high 0.6 m". The stretch under way is highlighted and finished ones are
struck through. Tide words are "coming in" and "going out" everywhere.

The Catches screen is a catch log. "Log a catch" takes the fish, the spot,
the time, an optional length and note, and whether it was kept. The app adds
the tide, wind, swell, moon and light at that time from the spot's forecast
(`js/catches.js`). After three catches it names any pattern that covers at
least half of them, such as "3 of 4 came on a tide coming in". The log lives
in this browser under `catch-log:v1`, outside the `fc:` keys, so Reset app
keeps it. Where takes any typed place, a known beach or your location.
"Save a backup file" downloads the log as JSON, and "Load a backup" adds
back only the catches that are missing.

The Kingfisher card also shows "This week at a glance": for each part of
the weekly report and each coast, the fish and places it names. The feed
builder extracts these facts (`summarise` in `tools/feeds/kingfisher.mjs`);
no report sentences are stored.

Below the tides comes Sun and moon: sunrise, sunset, the moon phase and how
much of it is lit, and today's bite times from the moon (`js/sky.js`). The
two strong ones are the moon overhead and underfoot, the two smaller ones
moonrise and moonset, the same events the score uses. The 7 days screen
lists these for every day.

While anything loads, the app says so where the answer will appear: grey
placeholders, a spinner in the search box, a busy location button. A failed
load shows its message in the card that failed, with a "Try again" button.

A first visit opens on a choice rather than a forecast for open sea: use your
location, or pick one of four starter beaches (`CONFIG.starters`, with
coordinates copied from the gazetteer). Under the score, the hero card gives
the plain answer: "Best: Tomorrow 05:00–08:00, pushing tide."

A bottom bar with four screens: **Spots** ranks every saved spot by its
current score, with tide state, wind and the next good window on each card.
It also carries the human intelligence — the latest KZN fishing report,
a ranked list of hotspots, and recent videos from local anglers. **7 days**
shows one spot at a time as a Windguru-style forecast table: thirteen rows of
readings against 3-hourly columns, colour-banded by severity, marked where the
weather models disagree, and scroll-snapped a day at a time. Tap any column
for the reasons behind that slot's score. **Map** is a full screen to tap any
point on the coast. **Learn** carries the reference
material: SA size and bag limits for 26 KZN fish, with closed seasons
flagged when they are on (`js/limits-content.js`, checked 2026-12-14
against the MLRA regulations), Learn is split into five small pages picked from a row of buttons: bag
limits, bait, sharks and rays, reading water, and knots and traces. Sharks
and rays covers 14 fish anglers hook but should not eat
(`js/release-content.js`), with how to spot each and handle it safely. It shows
a picture of each fish from Wikimedia Commons
(`tools/fish-images.mjs` fetches them and their credits), a bait guide for 14 of them with where and
when to fish and their limit (`js/bait-content.js`), then how to read a beach for rips, gullies and sandbanks, and the knots
and traces for rock-and-surf and estuary fishing. It is static content - no
forecast, no feed, no network.

The place search suggests matches as you type (debounced, keyboard-navigable)
using Photon's OpenStreetMap search — no API key, no signup. Matches near the
map's current view are listed first, and streets and buildings are left out, so
suburbs and beaches such as Beachwood or uShaka Beach are found.

Search covers South Africa only: Photon is asked for a box around the country,
and anything whose country code is not `ZA` is dropped. Marks in
`data/gazetteer.json` that have coordinates are searched too, and listed
first. That is how beaches OpenStreetMap has no name for, such as Anstey's
Beach on the Bluff, are found. Apostrophes and spacing are ignored, so
"Ansteys Beach" finds "Anstey's Beach".

## Run it

```bash
npm run vendor   # once: downloads Leaflet and SunCalc into vendor/
npm run serve    # http://127.0.0.1:8090
```

ES modules do not load over `file://`, so it must be served. Any static host
works — GitHub Pages, Netlify, or the command above.

## Run it in a container

```bash
podman build --format docker -t fishing-conditions:1.0.0 .
podman run -d --name fishing -p 8090:8090 --restart unless-stopped fishing-conditions:1.0.0
```

Then open <http://127.0.0.1:8090>. `--format docker` is needed for the
`HEALTHCHECK` line; OCI format silently drops it.

### Reaching it from a phone

Podman runs inside a WSL VM, and WSL's relay only listens on `127.0.0.1` on the
Windows side, so publishing the port is not enough to reach it over wifi. In an
**Administrator** PowerShell:

```powershell
netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=8090 connectaddress=127.0.0.1 connectport=8090
New-NetFirewallRule -DisplayName "fishing-conditions 8090" -Direction Inbound -Protocol TCP -LocalPort 8090 -Action Allow -Profile Private
```

To undo:

```powershell
netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=8090
Remove-NetFirewallRule -DisplayName "fishing-conditions 8090"
```

Over plain `http://` on a LAN address the browser is not in a secure context, so
the service worker will not register: the app loads and fetches forecasts, but
"Add to home screen" and offline mode need HTTPS.

## Test

```bash
npm test
```

The logic (`config`, `astro`, `score`, `windows`, `cache`, `format`, `api`) is
pure and unit-tested. `ui` and `map` are verified in a browser.

## Editing the app

Edits show up on the next load. The service worker is network-first and asks
the server on every shell request (with `cache: 'no-cache'`, so the browser's
own HTTP cache cannot answer for it), and nginx sends `Cache-Control: no-cache`
for HTML, CSS and JS. The cache is the offline fallback, not the source of
truth, so an edit reaches an installed browser on the next load without
bumping a version.

The one thing that does need keeping in sync is the `SHELL` list in `sw.js`:
every module under `js/` must be listed, or the app breaks *offline* the
moment `main.js` imports one that was never precached. `npm test` asserts
this, and also asserts that `data/feeds/*.json` stays out of the list —
`caches.addAll` is atomic, and those files are cron-generated and may not
exist yet.

If you are running the container, the files are copied into the image at build
time — rebuild and restart it to pick up an edit:

```bash
podman build --format docker -t fishing-conditions:1.0.0 . &&   podman rm -f fishing &&   podman run -d --name fishing -p 8090:8090 --restart unless-stopped fishing-conditions:1.0.0
```

## Feeds

Two feeds add human intelligence beside the modelled forecast. Both are built
by a scheduled job, committed as JSON, and served same-origin — the browser
gains no API key and no third-party request.

```bash
npm run feeds    # builds data/feeds/*.json
```

`.github/workflows/feeds.yml` runs this daily and commits only when something
changed, so a quiet day produces no commit.

- **Kingfisher** — the weekly KZN fishing report. The WordPress REST API gives
  discovery only; the body is scraped from the post page. Their copyright, so
  the stored JSON holds a hard-capped 50-word excerpt plus title, date and
  link, and the card always links out.
- **YouTube** — recent videos from seven KZN fishing channels. The per-channel
  Atom feed is tried first and the channel page scraped when it fails, which
  it does intermittently; a watch-page fetch supplies the exact upload date.

`data/gazetteer.json` is a hand-curated list of KZN marks with aliases and
regions. Place names are matched against it at build time and never discovered
from prose — the reports mention Foton, Spotify and "Foot and Mouth Disease"
far more often than they mention beaches. It runs from Kosi Bay to Port
Edward. Marks may carry `lat`/`lon`. Plain geocoding was measured and rejected,
having put La Mercy at an airport and The Bluff at a hang-gliding site. So each
coordinate is either an OpenStreetMap beach, pier or river mouth, or a town
point snapped to the nearest OpenStreetMap coastline, and every one sits on
the shore. A mark without coordinates still ranks in the Hotspots list; it just
does not pin on the map and cannot be searched. Each build logs which marks
are still missing one.

## How the score works

Two numbers, never blended:

- **Bite (0–100)** — will fish feed? Pressure trend 30, tide movement 30,
  solunar period 20, dawn/dusk 15, moon phase 5.
- **Comfort (0–1)** — can you fish it? Wind, gusts, swell and rain, applied as
  a cap so a gale cannot be outvoted by good solunar timing.

`final = bite × comfort`. Both are shown, so a strong bite window in bad
weather reads as exactly that rather than quietly disappearing.

Every constant lives in `js/config.js`. Retuning the app against what you
actually catch is a change to that one file.

## Tides

Tide heights come from Open-Meteo's `sea_level_height_msl`, a global ocean
model. Open-Meteo's own documentation warns that accuracy is limited in coastal
areas and that the data is not suitable for coastal navigation.

**This is not SANHO data. Do not use it for navigation or bar crossings.** For
anything safety-critical, use the
[SA Navy Hydrographic Office](https://sanho.co.za/Default.htm) tide tables.

## Data sources

- [Open-Meteo Forecast API](https://open-meteo.com/en/docs) — wind, pressure, rain, sun times
- [Open-Meteo Marine API](https://open-meteo.com/en/docs/marine-weather-api) — tide, swell, sea temperature
- [Photon](https://photon.komoot.io) by komoot — place search, over
  [OpenStreetMap](https://www.openstreetmap.org/copyright) data
  © OpenStreetMap contributors, available under the Open Database License
- [SunCalc](https://github.com/mourner/suncalc) — moon position and phase, computed locally
- [Leaflet](https://leafletjs.com/) and [OpenStreetMap](https://www.openstreetmap.org/copyright) — map
- [The Kingfisher](https://www.kingfisher.co.za/) — weekly KZN fishing report (excerpt and link only)
- YouTube per-channel Atom feeds — recent videos from KZN fishing channels
