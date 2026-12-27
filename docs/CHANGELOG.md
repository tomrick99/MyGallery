# MyGallery version changelog

## V1.2 — Daily Soundtrack

- Added a shared, minimal public soundtrack player with play/pause, collapse/expand, autoplay fallback, loop playback, and 1.5 second audio-volume fades at loop boundaries.
- Added per-browser daily track selection with local-date persistence and up to two prior choices used to avoid recent repeats. No visitor account or fingerprint is used.
- Added a UTC-day administrator soundtrack override and **Restore random** control. Clearing the override resumes each browser's existing personal selection.
- Added authenticated admin music management for authorized MP3/WAV files up to 20 MiB, metadata and enabled-state editing, preview, and deletion. Admin mutations retain session, CSRF, and origin checks.
- Added Flyway V3/V4 schema for track metadata and the date-scoped override. Local memory-profile behavior and focused API/audio tests were exercised; **PostgreSQL schema application and persistence against a real database remain unverified**.
- Music playback uses administrator-provided or otherwise authorized recordings. A third-party catalog integration and production database/Cloudinary configuration were not established by this version.
