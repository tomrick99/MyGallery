# MyGallery

MyGallery is a personal photography website organized around time.

It is not a conventional gallery grid or a blog. It is a continuously evolving **Personal Photographic Archive** built around one principle:

> Photography First.

Visual direction:

```text
Modern Editorial Photography
× Apple Minimalism
× Analog Film Feeling
```

## Product Experience

```text
Homepage
├── Random Featured Hero
├── Horizontal Selected Frames
└── Timeline Archive

Collections
└── Curated exhibition → scoped Lightbox

About

Photo
└── Fullscreen Lightbox
```

The primary content structure is time:

```text
Year
└── Month
    └── Photos
```

Tags and categories may become supporting metadata later, but they are not the primary navigation or V1 content model.

### V1.1 — Photo Viewing Experience

Open the homepage cover or a Selected Frames photograph to browse the featured
pool. Archive photographs cycle in page order across months and years.
Use ← / → or swipe horizontally to change photographs.
Press Esc, select CLOSE, or tap the dark background to return to the same page and strip position. Automatic drift
pauses during viewing and resumes after the usual idle delay.

## Architecture

```text
Visitor
   │
   ▼
Next.js / Vercel
   │
 REST / HTTPS
   ▼
Spring Boot / Railway
   │
   ├── PostgreSQL / Neon
   └── Cloudinary
```

| Part | Responsibility |
|---|---|
| Frontend | Presentation, editorial layout, and browser interactions |
| Backend | Business authority, visibility, validation, authentication, and media policy |
| PostgreSQL | Photo and soundtrack metadata; date-scoped soundtrack override |
| Cloudinary | Private photo originals, fixed image variants, and authenticated audio assets |

The frontend never accesses PostgreSQL directly. Image binaries do not belong in PostgreSQL, and production original photographs must never be committed to GitHub.

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | Next.js 16, React, TypeScript, App Router, CSS Modules |
| Backend | Java 21 LTS, Spring Boot 4.1.x, Spring Web, Spring Security, Spring Data JPA, Bean Validation, Flyway |
| Database | PostgreSQL on Neon |
| Media | Cloudinary |
| Hosting | Vercel for frontend, Railway for backend |
| Source | GitHub monorepo |

The architecture is a separated frontend/backend monorepo with a Spring Boot modular monolith and REST/JSON API under `/api/v1/*`.

## Repository Structure

Target structure:

```text
MyGallery/
├── frontend/        # Next.js application — Step 5+
├── backend/         # Spring Boot application — Step 5+
├── docs/            # Product and technical design
├── prototype/       # Step 1 visual direction reference
├── testphoto/       # Temporary prototype test assets
├── README.md
├── AGENTS.md
└── .gitignore
```

`prototype/` is a **Visual Direction Reference**, not the production frontend. Formal development belongs in `frontend/`; do not copy the prototype's Vanilla JS implementation directly into Next.js.

`testphoto/` temporarily supports the prototype. It is not a long-term store for production photography.

## Documentation

**Simplicity First** is mandatory for the public site and admin. Read the [design principles and phased roadmap](docs/SIMPLICITY_FIRST.md) before planning or implementing a release.

| Document | Purpose |
|---|---|
| [Product Requirements](docs/PRD.md) | Product goals, scope, information architecture, and Photography First principles |
| [User Flow](docs/USER_FLOW.md) | Visitor journeys, archive navigation, lightbox behavior, and future admin flow |
| [Frontend Technical Design](docs/FRONTEND_TECHNICAL_DESIGN.md) | Next.js architecture, Server/Client boundaries, image variants, layout, and performance |
| [Backend Technical Design](docs/TECHNICAL_DESIGN.md) | Spring Boot modular monolith, REST API, media flow, database, deployment, and testing |
| [Data Model](docs/DATA_MODEL.md) | Photo fields, constraints, derived values, indexes, DTOs, and archive response |
| [Security Design](docs/SECURITY.md) | Admin authentication, cookies, CSRF, CORS, secrets, uploads, and original protection |
| [Version Changelog](docs/CHANGELOG.md) | Completed version summaries and validation notes |

These documents are the source of truth for implementation. Agent-specific working rules are in [AGENTS.md](AGENTS.md).

## Current Development Status

```text
Step 1 — Visual Direction       ✅
Step 2 — Product Definition     ✅
Step 3 — Technical Design       ✅
Step 4 — Repository Rules       ✅
Step 5 — Implementation         V1.3 release candidate; core device acceptance complete
```

The Next.js frontend and Spring Boot backend are implemented. V1.3 builds on the V1.2.1 mobile player fix. See the [V1.3 implementation and acceptance report](docs/V1.3.md) and [changelog](docs/CHANGELOG.md).

### V1.3 — Collections & Management

Open `/collections` to browse published exhibitions. The homepage continues to include every public photograph. **Monochrome** starts empty. In `/admin`, open a black-and-white photograph, check **Monochrome** and save. For multiple photographs, use **Select → Organize / edit**. Adding an existing photograph to another collection reuses the same asset. Removing it leaves the original and its other memberships intact.

The **Collections** editor manages publication, display order and covers. [Local simulated uploads](docs/V1.3.md#本地模拟上传) use temporary memory storage and never contact Cloudinary. Uploads support collection assignment, editable EXIF suggestions and duplicate warnings. Verified storage totals exclude unknown sizes. PostgreSQL requires both Flyway V5 and V6. No legacy photo backfill or new dependency is required.

## Development Workflow

```text
Read relevant docs
        ↓
Choose one feature
        ↓
Implement locally
        ↓
Run relevant tests
        ↓
Review the change
        ↓
Update affected docs if needed
        ↓
Commit
        ↓
Next feature
```

Build one coherent feature at a time. Do not ask an AI coding agent to generate the entire website in one uncontrolled change.

## Security Philosophy

```text
Original photographs are private.

The public site receives only web-sized derivatives.

No website can prevent screenshots or saving
an already rendered image.
```

The practical goals are to protect originals, control public resolution, protect the admin surface, and increase scraping cost. See [Security Design](docs/SECURITY.md) for the full threat model and controls.

## Deployment Plan

```text
frontend/  → Vercel
backend/   → Railway
PostgreSQL → Neon
Photos     → Cloudinary
```

This is the planned production topology only. Step 4 does not create services, configure providers, or deploy the application.

### V1.2 — Daily Soundtrack

The public layout shares one looping audio element across public pages. Each browser stores its local calendar date, personal track ID, pause preference, and the preceding two daily choices under `mygallery.soundtrack.v1`; refreshes retain the same personal choice and the API excludes recent choices when the enabled library is large enough. Admins can set a UTC-day site-wide soundtrack, which takes priority without replacing a browser's personal assignment. **Restore random** clears that date's override. An empty library hides the control. Playback uses a 1.5 second audio-volume fade at the beginning and end of each loop where the browser supports Web Audio.

In **Admin → Music library**, add an authorized file, enter its title and artist, and choose whether to enable it. Admins can preview a local file before upload and preview existing recordings while editing. Incomplete uploads are visible to the admin and can be deleted. A disabled track is excluded from new assignments. A browser which already loaded audio can finish playing its copy.

**Audio sources.** The [NetEase developer guide](https://developer.music.163.com/api/openplatform/developer/api/doc/category) describes partner onboarding, application review and playback APIs. Website playback rights for this project have not been established. V1.2 uses administrator-provided recordings.

- The local `memory` profile accepts MP3 and PCM WAV files up to 20 MiB. The library and samples last for the lifetime of the backend process. Failed local uploads leave no incomplete library entry.
- With `postgres,cloudinary`, Flyway V3 stores metadata. The browser uploads directly to a separate authenticated Cloudinary audio namespace using a server-signed request. Configure a dedicated signed `MYGALLERY_AUDIO_UPLOAD_PRESET` with an MP3/WAV allowlist and a 20 MiB upload limit before production use. Spring verifies the stored asset's identity, type, format, size and audio stream before making a track eligible. Credentials use the existing backend Cloudinary configuration.
- `GET /api/v1/music/daily` returns the effective selection and the browser's personal selection, or HTTP 204. Admin endpoints under `/api/v1/admin/music` use the existing session, origin policy and CSRF protection. The browser uses `NEXT_PUBLIC_ADMIN_API_BASE_URL` for daily assignments.
- Flyway V3 adds music metadata and V4 adds a date-keyed site-wide assignment. The local `memory` profile is process-local. For isolated PostgreSQL verification, see [V1.2 change record](docs/CHANGELOG.md).
