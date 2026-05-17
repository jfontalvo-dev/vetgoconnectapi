# VetGoConnect API

REST API backend for the VetGoConnect veterinary application.

## Stack

- **Runtime:** Deno (latest)
- **Framework:** Hono
- **Database:** PostgreSQL
- **ORM:** Drizzle ORM (+ postgres.js)
- **Auth:** JWT (djwt)
- **Architecture:** Service-Oriented Architecture (SOA)
- **Testing:** Deno's native test runner

## Quick start

```bash
# 1. Copy env vars
cp .env.example .env
# Edit .env with your DB credentials and a strong JWT_SECRET

# 2. Create the database (PostgreSQL must be running)
createdb vetgoconnect

# 3. Apply the schema
psql -d vetgoconnect -f src/db/schema.sql

# 4. Run the dev server
deno task dev
```

The server listens on `http://localhost:8000`.

## Project structure

```
src/
├── main.ts                       # Bootstrap
├── config/                       # Env + constants
├── db/                           # Schema (Drizzle + SQL) and client
├── shared/                       # Cross-cutting types, errors, http helpers
├── middleware/                   # JWT auth, role gating, error handler
└── services/                     # One folder per business domain (SOA)
    ├── auth/
    ├── pet/
    ├── medical-history/
    ├── vaccine/
    └── notification/             # Includes Deno.cron schedules

tests/
└── integration/                  # End-to-end HTTP tests with real JWTs
```

Each service folder contains: `*.service.ts` (logic), `*.repository.ts` (DB),
`*.controller.ts` (HTTP), `*.routes.ts` (router), `*.schemas.ts` (Zod DTOs),
and `*.service.test.ts` (unit tests co-located with the code they test).

## Tasks

| Task | Description |
| --- | --- |
| `deno task dev` | Watch mode, full permissions for local dev |
| `deno task start` | Production server |
| `deno task test` | Run all tests |
| `deno task test:unit` | Co-located service unit tests |
| `deno task test:integration` | HTTP integration tests |
| `deno task test:coverage` | Tests with coverage report |
| `deno task lint` | Lint the codebase |
| `deno task fmt` | Format the codebase |

## Endpoints

### Auth (`/api/auth`)

| Method | Path | Description |
| --- | --- | --- |
| POST | `/register` | Register a new user (TUTOR or VETERINARIAN) |
| POST | `/login` | Login — role is read from DB and signed into the JWT |

### Pets (`/api/pets`)

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/` | Any | List pets (TUTOR sees only their own; VET sees all) |
| GET | `/:id` | Any | Get a pet (ownership validated for TUTOR) |
| POST | `/` | TUTOR | Register a new pet |

### Medical history (`/api`)

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/pets/:petId/history` | Any | Full consultation history (ownership validated for TUTOR) |
| POST | `/pets/:petId/consultations` | VETERINARIAN | Register a new consultation |

### Vaccines (`/api`)

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/pets/:petId/vaccines` | Any | List vaccines for a pet |
| POST | `/pets/:petId/vaccines` | VETERINARIAN | Add a vaccine record |
| PUT | `/vaccines/:id` | VETERINARIAN | Update a vaccine record |
| DELETE | `/vaccines/:id` | VETERINARIAN | Delete a vaccine record |

## Authentication

All endpoints except `/api/auth/*` and `/health` require a Bearer token:

```
Authorization: Bearer <jwt>
```

The token payload contains `sub` (user id), `email`, and `role` (read from
DB at login time — clients never specify their own role).

## Scheduled jobs

`Deno.cron` runs the vaccine reminder generator daily at 08:00 UTC. For pets
whose next dose falls within 7 days, a notification row is created for the
tutor. Idempotent: re-runs do not create duplicates.

See [`src/services/notification/notification.cron.ts`](src/services/notification/notification.cron.ts).
