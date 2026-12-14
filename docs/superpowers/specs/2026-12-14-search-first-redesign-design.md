# Search-first redesign: find a spot, see how it will be

Status: changes 1 to 7 and 9 built on 2026-12-14. Change 8, the restyle,
waits for the owner to choose the web-components library. Written 2026-12-14.

Change 3 computes the strip from the scored hours (`dayStrip` in
`js/spot-summary.js`) rather than through `buildComparison`, so a spot card
does not pay for sun and moon maths it never shows. The "Week at a glance"
grid repeated the strips, so it and `buildComparison` were removed.

Change 6: the place sheet (`js/ui-sheet.js`) shows over Spots and Map. On
7 days the table is its full view, so the sheet steps aside there and comes
back on Spots or Map until it is closed. The hero card now shows only the
saved spot, by name.

Change 7: the bottom bar has four entries, not three. "7 days" stays
beside Spots, Map and Learn, because hiding the table behind a day tap left
no way back to it. The map is its own screen and the hero steps aside there.

## Goal

A new angler should, within ten seconds and without help:

1. See that they can search for any beach or place.
2. See how the next few days look there before saving anything.
3. Save it with one obvious tap, and find it again next time.

The second goal is "how is it going to be": a day-by-day picture, not just
the score for this hour.

## What gets in the way today

Each problem is something a first-time user sees on a phone.

| # | Problem | Where |
|---|---|---|
| 1 | Search hides behind a small pin icon in the top bar. Nothing says it is search until it is tapped. | `index.html` `#search-toggle`, glyph `&#9906;` |
| 2 | The map hides in a `<details>` disclosure. Its summary text reads like a heading, not a control. | `index.html` `#map-details` |
| 3 | After picking a place, "+ Add to compare" sits inside the map disclosure. With the map closed, there is no way to save. | `js/ui-compare.js` `renderPreview`, `#preview` inside `#map-details` |
| 4 | "Add to compare" describes a feature, not what the user wants. They want to save a spot. | `js/ui-compare.js:53` |
| 5 | A previewed place shows one score and one line. The days ahead are on the separate "7 days" tab, which a new user has no reason to open. | `js/main.js` `paintDetail`, `#panel-days` |
| 6 | The Spots tab opens on the Kingfisher report, hotspots and videos. Saved spots come after them, so a returning user scrolls past news to reach their beaches. | `index.html` `#panel-spots` order |
| 7 | The 7-day table is dense and expert-shaped: 13 rows by 3-hourly columns. It is right for experts and too much as the first view of a place. | `js/ui-table.js`, `CONFIG.tableRows` |
| 8 | "Clear all" and "Reset" sit beside the spots, so a destructive action shares space with everyday ones. | `js/ui-compare.js:34`, `js/ui-spots-tab.js` |

The 14 Dec 2026 change (starter beaches, "Use my location", the "Best:" line)
helps a first visit. It does not fix 1 to 8.

## Proposed flow

```
open app
  -> search bar, always visible at the top
       placeholder: "Search a beach or town"
       on focus, before typing: Use my location / Saved / Popular beaches
  -> pick a result
  -> place sheet slides up: name, Best line, 7-day strip, Save button
       tap a day  -> that day's windows and the detailed table
       tap Save   -> it joins My spots, sheet stays open
  -> home shows My spots, best first, each with its own day strip
```

### Home, returning angler

```
+--------------------------------------+
| [Q Search a beach or town        ]   |
+--------------------------------------+
| My spots                  best first |
| +----------------------------------+ |
| | Warner Beach               72 Go | |
| | Best: Tomorrow 05:00-08:00,      | |
| | pushing tide                     | |
| | Mo Tu We Th Fr Sa Su             | |
| | 72 41 38 66 55 30 28  (coloured) | |
| +----------------------------------+ |
| | Blue Lagoon               35 ... | |
| +----------------------------------+ |
|                                      |
| This week in KZN                     |
|  Kingfisher report / hotspots /      |
|  videos (moved below spots)          |
+--------------------------------------+
| [ Spots ]   [ Map ]   [ Learn ]      |
+--------------------------------------+
```

### Home, first visit

```
+--------------------------------------+
| [Q Search a beach or town        ]   |
+--------------------------------------+
| Find out when to fish.               |
| Search any beach, or start here:     |
| [ Use my location ]                  |
| Popular: Blue Lagoon  Virginia Beach |
|          Warner Beach  Scottburgh    |
+--------------------------------------+
```

### Place sheet, after a search

```
+--------------------------------------+
| Warner Beach                    [x]  |
| 38  Not today                        |
| Best: Tomorrow 05:00-08:00,          |
| pushing tide                         |
|                                      |
| Mo  Tu  We  Th  Fr  Sa  Su           |
| 38  72  41  66  55  30  28           |
| (tap a day for hours and reasons)    |
|                                      |
| Wind 15 km/h SW   Swell 1.2 m        |
| Tide falling, low 11:55              |
|                                      |
| [   Save this spot   ]               |
+--------------------------------------+
```

## The bottom navigation question

The 2026-09-07 design-foundation spec rejected a bottom nav bar together with a
bottom-sheet layout. This proposal reopens it for one reason: the map stops
being a disclosure and becomes a place you go. Three destinations, Spots, Map
and Learn, fit a thumb-reachable bar. If that is still unwanted, the plan works
with the existing top tabs, with "7 days" renamed to "Map" and the table moved
into the place sheet.

## Changes, in order

| # | Change | Fixes | Effort |
|---|---|---|---|
| 1 | Replace the pin icon with a full-width search field, always visible. Focus shows Use my location, Saved and Popular before any typing. | 1 | S |
| 2 | Rename "+ Add to compare" to "Save this spot". Move it out of the map disclosure, next to the forecast. | 3, 4 | S |
| 3 | Add a 7-day strip: one coloured cell per day with its best score. Reuse `buildComparison` for a single spot. Show it on the hero and on each spot card. | 5 | M |
| 4 | Put saved spots first on the Spots tab. Move the report, hotspots and videos under a "This week in KZN" heading below them. | 6 | S |
| 5 | Move Clear all and Reset into a small settings menu. | 8 | S |
| 6 | Turn the preview into a place sheet that slides up over the page. It holds the strip, the Best line and Save. Tapping a day opens the existing detailed table for it. | 5, 7 | M |
| 7 | Make the map a destination rather than a disclosure, behind a bottom bar or a renamed tab. | 2 | M |
| 8 | Finish design sub-project C: restyle spot cards, feed cards, the week grid and the 7-day table in the token system. | 7 | L |
| 9 | Loading feedback everywhere data is on its way. See below. | 9 | M |

### Change 9: loading feedback

Added 2026-12-14 at the owner's request: the app gives little sign that
data is on its way. Today the only signal is a small spinner in the status
line under the hero card, which is often below the fold.

| Where | What the user sees now | Fix |
|---|---|---|
| Hero, while a picked place loads | The "Pick a spot" welcome block, as if nothing happened | A loading hero: the place name, a spinner and "Getting the forecast…", with placeholder blocks for the score, the Best line and the strip |
| Spot cards on launch | A "–" score and "No tide data here", which reads as a fact, not a wait | A shimmering placeholder card until that spot's forecast arrives, and per card, not all or nothing |
| Search while typing | Nothing until results land | A small spinner inside the search field while a look-up is in flight |
| Fishing report, hotspots, videos | Sections appear suddenly and push the page down | Fixed-height placeholders while the feeds load, removed if a feed is missing |
| "Use my location" | Status line text only | The button itself shows a spinner and is disabled until it resolves |
| "Save this spot" | The button is replaced by "Saved" | A short confirmation, such as "Saved to My spots", that also points to where it went |
| A failed load | Red text in the status line | The same message inside the card that failed, with a "Try again" button |

Placeholders must respect `prefers-reduced-motion`: no shimmer, a still
grey block instead. Spinners get `role="status"` text for screen readers.

Changes 1, 2, 4 and 5 are small and independent. They can ship this week and
answer most of the discoverability problem on their own.

## Component library: MUI, PrimeReact, or neither

Both MUI and PrimeReact are React libraries. Adopting either means:

- **A React rewrite of every `ui-*.js` module and `main.js`.** That is roughly
  half of the ~4,000 lines in `js/`. The pure modules can stay as they are:
  `score`, `windows`, `daily`, `astro`, `compare`, `format`, `config`, `api`,
  `cache` and `spot-summary`.
- **A build step.** Neither library is practical without a bundler such as
  Vite. The app today has none, and is served as plain files.
- **A new service worker approach.** `sw.js` precaches a hand-kept list of
  every module, which `npm test` checks. A bundler emits hashed file names,
  so that list would have to be generated by a plugin instead.
- **New UI tests.** The `ui-*` tests use a small hand-written DOM stub. React
  components would need a different test setup, such as a DOM emulator.
- **More to download on a phone.** React and ReactDOM alone are about 45 KB
  gzipped, before any components. Measure before deciding.
- **A second theme.** The token layer and its contrast test in `app.css`
  would need mapping into the library's theme, or replacing.

Both libraries' core components are free under the MIT licence. MUI charges
for its advanced data grid and date pickers. PrimeReact charges for templates
and design blocks. Neither paid tier is needed here.

If React were chosen, PrimeReact fits this app slightly better. It has a
drawer that can open from the bottom, an autocomplete combobox and a dense
data table. Its unstyled mode can use the existing
tokens. MUI looks and feels like Android's Material design, which is harder to
make look like its own app.

**Recommendation: stay with vanilla JS for now.** None of the eight problems
above is caused by missing components. They are layout and wording problems.
Changes 1 to 7 are each a few hundred lines in the existing style, and keep
the app small, buildless and offline. A component library is worth
revisiting only if the app grows features like accounts or catch logs that
need many forms.

If you still want a library without React, a web-components library can be
vendored like Leaflet, with no build step. That would supply ready-made
dialogs, drawers and comboboxes, styled through CSS variables that the token
layer can feed.

## Decisions taken by the owner, 2026-12-14

1. **Bottom navigation bar: yes.** Spots, Map and Learn move to a bottom bar
   in change 7. This reverses the 2026-09-07 rejection.
2. **Component library: a vendored web-components library.** No React and
   no build step. Which library is still to be chosen. It must be vendored
   like Leaflet, themed from the token layer, and listed in the `sw.js`
   precache.
3. **Changes 1, 2, 4 and 5 ship first**, in plain JS, before any library
   arrives.

## Not covered here

- Scoring, fetching and caching. No change to how scores are worked out.
- Regions outside KwaZulu-Natal.
- Dark mode, still out of scope.

## How this was made

The plan was meant to come from three parallel helpers: a UX audit, a
library evaluation and research into forecast-app patterns. Each attempt to
start them was refused by a temporary rate limit. This document was written
directly from the code and phone-width screenshots instead. The pattern
research was not done, so no outside sources are cited.
