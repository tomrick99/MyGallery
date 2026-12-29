# MyGallery version changelog

## V1.3 — Collections & Management (unreleased)

- Added a public Collections index and exhibition pages with collection-scoped Lightbox navigation. Monochrome starts empty and requires manual curation. Home retains all public photographs and the shared soundtrack player.
- Added collection editing, publication, display order, member covers, reusable photo memberships and explicit removal confirmations. Added admin search, filters, multi-selection and selective batch metadata editing.
- Extended the upload queue with collection selection, editable EXIF fields and separate exact-file and possible visual-match warnings. Verified original sizes are reported with coverage limits.
- Added Flyway V5 and V6. Isolated PostgreSQL 16 migration and collection deletion preserved all 30 fixture rows. The complete backend suite passed 96 tests. Chrome desktop and mobile emulation passed. Physical iPhone Safari acceptance is pending.
- See the [migration notes, API changes and acceptance checklist](V1.3.md).

## V1.2.1 — Mobile Player Fix

- On iPhone Safari, the collapsed player fades out during vertical scrolling and returns after the viewport settles. The owner verified the fades on an iPhone.
- See [Daily Soundtrack interaction](USER_FLOW.md#v121-iphone-safari) for timing and browser scope.

## V1.2 — Daily Soundtrack

- Added a shared, minimal public soundtrack player with play/pause, collapse/expand, autoplay fallback, loop playback, and 1.5 second audio-volume fades at loop boundaries.
- Added per-browser daily track selection with local-date persistence and up to two prior choices used to avoid recent repeats. No visitor account or fingerprint is used.
- Added a UTC-day administrator soundtrack override and **Restore random** control. Clearing the override resumes each browser's existing personal selection.
- Added authenticated admin music management for authorized MP3/WAV files up to 20 MiB, metadata and enabled-state editing, preview, and deletion. Admin mutations retain session, CSRF, and origin checks.
- Verified Flyway V2 to V4 on isolated PostgreSQL 16. All 20 photo fixtures matched after migration. Music metadata and the daily override survived backend restarts.
- Fixed HTTP 422 when Cloudinary reports audio codecs in flat or nested metadata and represents an absent video stream as an empty object with `has_video=false`. Identity, authenticated delivery, audio-only, format and size checks remain enforced.
- Verified signed MP3 and WAV uploads, playback after restart, designation and cancellation, disabling and deletion against Cloudinary. Chrome and Safari played both formats across origins with loop fades. Safari used the live daily API. Chrome admin preview buttons played both recordings.
- Cloudinary Admin API returned 404 for deleted test assets. CDN cache invalidation was not independently verified.
- Music playback uses administrator-provided or otherwise authorized recordings. A third-party catalog integration and production database/Cloudinary configuration were not established by this version.
