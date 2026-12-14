# Racket Tracker

A personal, installable web app for tracking tennis and padel racket use, setups, feel, and arm/body check-ins. The app is a static PWA: it has no build step, backend, account, or synchronization service.

## Features

- Track rackets, string jobs, overgrip jobs, play time, and photos.
- Keep floating, timestamped thoughts in a global journal, optionally linked to any number of sessions, rackets, or setups.
- Log a session across one or more rackets, including an optional ordered racket rotation with a duration for each block.
- Record optional per-racket lent use with or without your own session; it adds equipment wear without increasing your own play or body/load time.
- Browse a collapsed, sport-specific session history; expand entries, use the small edit/copy icons, or copy all sessions for that sport.
- Keep Play, Feel, and Look in collapsible sections of the same session form. Multi-racket time is recorded as ordered blocks, with repeated racket use supported.
- Record session kinds, optional opponent levels, and physical intensity separately.
- For tennis, record optional descriptive Feel ratings, per-aspect racket preferences, a match-choice verdict, and a per-racket Feel note. Look condition chips, notes, and photos are per racket.
- Track expected playable hours and calendar age for current string jobs. Optionally mark expected undegraded hours and age on their gauges; use or age beyond each mark is striped.
- Track overgrip changes and expected playable hours for both tennis and pádel, including wear from lent use. Equipment gauges show time remaining or exceeded against the estimate.
- Pádel sessions support the same Play notes and Body fields as tennis; tennis-only Feel and Look fields are not shown.
- Open Pain and Load directly from the single-row mode selector, which stays visible while scrolling.
- Compare active body parts on a shared pain trend chart, with daily peak ratings and selectable series. Dots are reports; dashed lines connect nearby reports, while longer gaps remain unconnected.
- Compare daily activity, recorded fatigue dots, a fatigue line, a pain/soreness index, and an adjustable accumulated-load balance on one timeline. The exploratory pain index combines recent reports across body parts and is held briefly between reports; tap a day for its contributors. The fatigue line passes through daily recorded peaks and uses exploratory estimates on other days. Fatigue check-ins gradually correct the balance and can slowly adapt activity sensitivity; pain changes do not establish that load caused them.
- Expand the fatigue and Other workout histories to review, edit, or copy individual records, or copy an entire history.
- Turn on **What if?** to plan multiple activities per day over the next 14 days and see their projected effect on the same timeline. Plans are separate from actual activity and expire after their planned end, or at midnight if untimed; log actual activity separately and delete its plan if needed to avoid temporary double-counting.
- See provisional recovery cues when the displayed balance reaches the reference. These are exploratory planning cues, not injury predictions.
- In each sport, browse rackets, racket time split (when there are multiple rackets), all activity, then session history. Sport home charts default to All.
- Changing a range synchronizes charts within that mode; Tennis, Pádel, and Pain keep separate selections. All timelines fit without horizontal scrolling; finite ranges retain historical scrolling. Each racket's All timeline begins at its acquisition/addition date, or earlier recorded use/setup if present, so All timelines need not have the same calendar span.
- Keep arm/body check-ins separate from sessions, with optional play-session and racket attribution.
- Review racket and setup history, Feel summaries, and free-power/firmness trends.
- Use the app offline after the static shell has been loaded; session data stays in browser storage.

## Run locally

From the repository root, start any static HTTP server. For example, with Python:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/> in a browser. Do not open `index.html` as a `file://` URL: browser storage and service workers require an HTTP origin. No packages or build tools are needed to run the app.

## Deploy

Publish the repository root to a static web host over HTTPS. Netlify Drop is one option; there is no server-side runtime to configure. Keep the files together and preserve their relative paths.

When changing the app shell or its assets, increment `CACHE_NAME` in `sw.js` so installed copies replace their cached shell. Deploy updates to the same origin to keep access to that origin's saved data.

## Data and backups

- Live data is stored in IndexedDB in the browser, under the app's origin. It is not uploaded or synchronized.
- Different browsers or site origins have separate data. Moving the app to a different URL does not move existing data.
- Paths on the same origin share website-data controls: clearing `maruelz.github.io` can remove both Racket Tracker and Bean Log. Separate origins (different hosts) are needed to isolate them; changing a path or cache name is not sufficient.
- Before moving to a different origin, export a backup with photos from the old app and save it outside browser storage. Open the new origin and import the backup; confirm the data and photos are present before removing anything at the old origin. Imports replace existing data.
- In **Settings**, export a JSON backup with or without photos. Import replaces the current data, so export a backup before importing.
- Thought entries and their related-record links are included in both backup formats.
- Do not commit exported backups or personal photos to the repository.

## Project files

- `index.html` — app UI and logic
- `manifest.webmanifest` — install metadata and app icons
- `sw.js` — offline shell cache
- `icon-1024.jpg` — modern source image; PNG app-icon sizes and a maskable variant are generated from it
- `DATA_SPEC.md` — current IndexedDB and backup data contract
- `Racket Tracker Design Document.md` — as-built behavior and design notes
- `tests.js` — pure-logic and stubbed-DOM smoke test (not a browser test)

The database schema is currently version 1. See `DATA_SPEC.md` before changing stored records or backup behavior. Run `node tests.js` to run the existing smoke test; there is no build pipeline.
