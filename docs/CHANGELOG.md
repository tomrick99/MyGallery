# MyGallery version changelog

## V1.3 — Collections & Management (unreleased)

- Refined Archive by Time with the Memory Canvas layout. Desktop keeps the V1.2.1 spacing, offsets and wrapping, with tall portraits limited to 80% of the small viewport height. Landscape phones use two columns, with archive images capped at 68% of the small viewport height and covers at 64%.
- Added a public Collections index and exhibition pages with collection-scoped Lightbox navigation. Monochrome starts empty and requires manual curation. Home retains all public photographs and the shared soundtrack player.
- Simplified creation to a name and optional description. **Create & publish** includes empty exhibitions on the public index. **Save draft** keeps them private. Admin generates unique addresses and preserves links on rename.
- Kept the homepage title and removed the repeated brand link on Home. Selected Frames centers uncropped images in a common display area. Width is capped at 1.35 times that of a 2:3 portrait, with aligned captions and years.
- Added collection editing, publication, display order, member covers, reusable photo memberships and confirmation before deleting a collection. Added admin search, filters, multi-selection and selective batch metadata editing.
- Extended the upload queue with collection selection, editable EXIF fields and separate exact-file and possible visual-match warnings. Verified original sizes are reported with coverage limits.
- Added Flyway V5 and V6. Isolated PostgreSQL 16 migration and collection deletion preserved all 30 fixture rows. The refined backend passed 98 tests, including transactional membership rollback.
- Restored the saved implementation for targeted refinement. Removed the title arrow and duplicate exhibition link. Existing photo editors and uploads share collection checkboxes. **Select** reveals batch actions. Filters, EXIF and storage details are collapsed.
- Replaced the sticky selection bar and nested scrolling with normal document flow and native modal dialogs. Core collection workflows passed owner acceptance. Extended iPhone Safari scrolling and soundtrack checks remain pending.
- Diagnosed preview proxy and browser policy failures. Added an opt-in memory-only upload simulator with local derivatives and explicit error messages. Live Cloudinary transfers remain untested for V1.3.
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
