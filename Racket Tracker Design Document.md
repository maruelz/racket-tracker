# Racket Tracker: Design Document

*As-built project description · Updated 2026-11-07*

This document describes the app in the repository. `index.html` is the implementation; `DATA_SPEC.md` is the reference for stored records and backup compatibility.

## 1. Purpose and scope

Racket Tracker is a personal, single-user web app for tracking tennis and padel racket usage, equipment setups, impressions, and arm/body check-ins.

It is a static Progressive Web App (PWA). There is no account, server-side application, or synchronization service. Live data stays in browser storage for the app's origin.

## 2. Platform and delivery

- The app is implemented in plain HTML, CSS, and JavaScript in `index.html`; there is no build step or runtime package dependency.
- `manifest.webmanifest` provides install metadata and icons. `sw.js` caches the app shell and icons for offline use.
- Serve the repository root over HTTPS in production. `localhost` is suitable for local development. Do not open the app as a `file://` URL.
- Browser data is scoped to the site origin and browser profile. A new hostname or deployment URL does not inherit the old origin's data.
- Offline use depends on the shell being loaded and cached at least once. The service worker caches app files, not user records; records remain in IndexedDB.

### Main files

- `index.html` — app UI, styles, data access, and interactions
- `manifest.webmanifest` — app name, display settings, theme, and PNG icon declarations
- `sw.js` — install, activation, cache cleanup, and fetch behavior for the app shell
- `icon-1024.jpg` — modern source image for the generated icon PNGs
- `icon-192.png`, `icon-512.png`, `icon-1024.png` — standard PNG icon sizes
- `icon-maskable-512.png` — padded maskable PNG icon
- `DATA_SPEC.md` — current IndexedDB and backup data contract

## 3. Data and storage

The app uses IndexedDB database `rt`, with the `kv` store for the main data object and `ph` for photo data. The current schema version is 1. Totals and other summaries are derived from entries rather than stored separately.

Rackets can be tennis or padel. Both sports support overgrip jobs; tennis also supports string jobs. Jobs have dates, setup details, expected playable hours, and optional photos. String jobs may also record expected undegraded hours and age, marked on their gauges when within the playable scales; use or age beyond each mark is striped. Entries record play sessions, notes, or body check-ins. One multi-racket session is represented by multiple entries sharing a `sessionId`; each entry carries the share of hours attributed to its racket. Play notes are available for both sports.

Floating thoughts are stored separately in `thoughts`; they do not replace or alter notes attached to sessions, rackets, workouts, or check-ins. A thought has an event date, optional event time, creation/update timestamps, text, and an optional list of links to sessions, rackets, string jobs, or overgrip jobs. Links are independent references and are not deleted when the related record is removed.

The storage rules that matter to the UI are:

- Tennis Feel data is additive: `fit` holds optional 1–5 descriptive ratings, `lk` holds optional like/dislike choices, and `feelNote` is a free-text note per racket. New overall verdicts use versioned match-choice labels; older Hated–Loved verdicts remain identifiable in history.
- Shared session metrics may include ordered racket-use blocks, session-kind tags, an optional overall opponent-level estimate, and per-aspect racket preferences. Existing `entry.intensity` remains physical effort and continues to drive load calculations.
- The Feel characteristics are free power, free spin, launch, firmness, precision, and forgiveness. No combined score is calculated.
- `feel` is a legacy field. The current rubric does not read or write it, and editing a record preserves any legacy value still on that record.
- `about` remains for body check-ins and historical compatibility. New notes do not ask for a category; historical note categories remain in stored data and backups.
- `note` is shared session text. `feelNote` and `lookNote` are per-racket text. Tennis Look photos are stored by photo ID.
- Photos are kept in IndexedDB and can be included in or omitted from a JSON backup.

See `DATA_SPEC.md` for the complete record shapes, fields, and compatibility requirements.

## 4. Screens and interactions

### Home

The home screen shows racket cards with equipment-use hours (your play plus lent use), usage charts, and current overgrip summaries and wear bars. Tennis cards also show string summaries, playable-hour bars, and calendar age in decimal weeks. Global tabs are Tennis, Padel (when present), Pain, Load, and Thoughts in a single row. Personal play-session counts remain separate from equipment-use totals. Thoughts is a standalone chronological journal for floating notes, managed there rather than from session, racket, or setup forms.

The Tennis and Pádel home tabs order their cards as rackets, **Racket time split** (with multiple rackets), **All tennis activity** or **All pádel activity**, then collapsed **Sessions history**. Sport home charts default to All unless a range preference is saved. History groups multi-racket entries into one chronological session, expands to show the recorded details, and has adjacent small edit/copy icons plus a heading-level **Copy all** for that sport.

Time-range selections synchronize within each home mode, with separate preferences for Tennis, Pádel, and Pain; racket detail and Load retain their own ranges. All fits the entire timeline in the visible chart width without horizontal scrolling; finite windows retain a fixed daily scale and historical scrolling. Racket timelines start at the earliest acquisition/addition, recorded use, or setup date for that racket, not an unrelated racket's history. Independent All timelines therefore need not be date-aligned. Range changes preserve page scroll position and expanded history entries. Load's What if? view offers finite ranges only.

Typography uses shared CSS size and weight tokens: racket names are 18px, card titles 16px semibold, equipment names and subsection headings 14px, body text 15px, field labels 13px, and metadata/chips 12px. Large numeric summaries use 24px; chart axes remain compact. These roles are shared by Tennis, Pádel, Pain, Load, Thoughts, racket detail views, and forms. Card titles are not shrunk to make range controls fit; controls can move below the title on unusually narrow layouts.

Tapping a racket opens its detail view. The detail view has a Log tab and, for tennis, a Setups tab. The Log view shows the racket's entries and related setup events. Setups shows string and overgrip history, hours per setup, and tennis Feel summaries where data exists.

### Logging a session

A session can include one or more rackets and has a date, optional play time, shared session note, and tennis intensity. Play, Feel, and Look are collapsible sections in the same form—not separate logging modes. Feel and Look are stored with that session's ID and date; play time can remain blank.

- **Play:** total session time, racket selection and ordered time blocks, shared session kinds and note, opponent level(s), and physical intensity
- **Feel (tennis only):** optional 1–5 chips for each characteristic, an optional preferred racket per characteristic in multi-racket sessions, a match-choice verdict, and a per-racket Feel note
- **Look (tennis only):** per-racket string-bed condition chips, wear note, and photos
- **Lent:** optional, unordered per-racket durations for rackets used by someone else during the session. Lent time counts toward equipment and setup wear, but not the owner's play time or body/load metrics.
- **Lent-only:** the form can also save Lent without personal Play data. It becomes an equipment-use record, not a personal session, and may contain up to three hours in total.

Feel scores use 1–5, with the characteristic label opening a compact guide containing the italic prompt and one-line low/high anchors. Each characteristic has its five score chips and icon-only like/dislike buttons in one row, separated by a dot. Tapping a selected score or like/dislike again clears that value. Feel summaries show descriptive medians, sample counts, likes/dislikes, and verdict counts; they do not rank rackets or combine characteristics into a grade.

The Setups view can show a descriptive trend of free power and firmness against hours on the current string job, after enough entries have been rated. It is not a composite performance score.

Collapsing a section only hides its contents; it does not disable or delete its data. Clear the fields or selections explicitly when the intention is to remove values.

Session time is optional and selected in five-minute increments, up to three hours. When multiple rackets are selected, the form offers ordered blocks with repeated rackets allowed; block durations are five-minute increments bounded by the total session time, and their sum must match it when recorded. Each racket's existing session-hour entry remains the sum of its blocks. Session kinds and opponent levels are multi-select; opponent level is an overall estimate for the session, while physical intensity remains a separate effort rating.

When personal session time is entered, the aggregate Lent durations may not exceed it and the Lent section shows the remaining relationship live. Equality is not required. Racket selections may overlap between Play and Lent. If no personal fields are recorded, Lent is saved independently and does not create a personal play entry.

Padel sessions have no tennis-specific intensity, Feel, Look, notes, or photos. The Lent section is available for either sport.

### Body / arm check-ins

Body check-ins are separate from sessions. They record elbow and shoulder ratings, optional overhead load, a date, and an optional note. The Body view offers check-in history and a weekly view.

The app suggests a relationship when a nearby session exists: After for a same-day session or Next day for a previous-day session. During, After, Next day, and Not tied to play are available. Not tied to play clears both session and racket attribution; linked check-ins can be credited to one or more rackets. Deleting a session preserves its linked check-ins.

### Settings and backups

Settings provides racket setup, schema and last-backup information, JSON export with or without photos, and import. Import replaces the current data. The player should export a backup before importing another file.

## 5. Notes, jobs, and history

String and overgrip jobs retain their own setup information and dates. Entries store the job IDs to which play time is credited, so later setup changes do not rewrite old attribution. Racket and setup equipment totals include lent-use time, attributed from the linked session, as well as the owner's own entry hours. Personal session counts and play totals exclude lending.

New entries no longer collect note categories such as General or Strings. Existing category values are retained for compatibility but are not part of the current note UI.

Deleting a session does not delete associated body check-ins. Their session reference is cleared so a check-in remains usable even when the session is gone.

## 6. Backup, privacy, and data safety

- IndexedDB is the live store; the app does not upload data to a service.
- Browser site-data deletion can remove the app's records and photos. Export backups regularly, especially before changing the app origin or importing data.
- Export with photos includes photo data in the JSON backup; export without photos omits it.
- Import replaces existing app data.
- A backup may contain personal notes and photos; keep it private and do not commit it to the repository.

## 7. Updating the app

Publish the repository root to the same static HTTPS origin. Increment `CACHE_NAME` in `sw.js` when changing the app shell or its assets; the service worker removes older caches during activation.

The manifest uses PNG icons derived from the modern `icon-1024.jpg` source. Standard PNG variants have transparent rounded corners; the maskable icon has a safe inset and app-colored background. If a platform continues showing a previous icon after an update, reinstall the PWA to refresh launcher metadata.

The stored schema is currently version 1. Additive fields can be introduced without changing the IndexedDB layout when they remain backward-compatible. For an incompatible data-shape change, update `DATA_SPEC.md`, add and test a migration in `index.html`, increment the schema version, and bump the service-worker cache.

## 8. Change and verification checklist

For changes to the app:

1. Keep session, Feel, Look, Padel, and body-check-in behavior consistent with this document and `DATA_SPEC.md`.
2. Preserve legacy fields unless a deliberate data migration is planned.
3. Check export and import behavior when changing stored data.
4. Verify the app through a local HTTP server; test service-worker and install behavior on the intended browser/device before release.
5. Bump the service-worker cache when the shell or its assets change.
