<p align="center">
  <img src="frontend/public/favicon.svg" alt="Rio Tinto tennis ball" width="72">
</p>

# Rio Tinto Tennis

<p align="center">
  <a href="https://status.henriquesf.me/endpoints/public_tennis"><img src="https://img.shields.io/website?url=https%3A%2F%2Ftennis.henriquesf.me&label=frontend&up_message=up&down_message=down&up_color=2e5b3e&down_color=991b1b" alt="Frontend uptime"></a>
  <a href="https://status.henriquesf.me/endpoints/public_tennis-api"><img src="https://img.shields.io/website?url=https%3A%2F%2Fapi.tennis.henriquesf.me&label=api&up_message=up&down_message=down&up_color=2e5b3e&down_color=991b1b" alt="API uptime"></a>
  <a href="https://github.com/HenriqueSFernandes/tennis/actions/workflows/lint.yml"><img src="https://img.shields.io/github/actions/workflow/status/HenriqueSFernandes/tennis/lint.yml?branch=dev&label=CI" alt="CI status"></a>
  <a href="https://github.com/HenriqueSFernandes/tennis/releases"><img src="https://img.shields.io/github/v/release/HenriqueSFernandes/tennis?label=release" alt="Latest release"></a>
  <a href="https://github.com/HenriqueSFernandes/tennis/stargazers"><img src="https://img.shields.io/github/stars/HenriqueSFernandes/tennis?style=flat" alt="GitHub stars"></a>
</p>

> This project was vibe coded out of necessity. I did not look at a single line of code while it was being written, which is either a great advertisement for current AI tools or a warning. Decide for yourself.

Rio Tinto has two free public tennis courts. Booking one on the official site means juggling a separate riotinto.pt login per court, so two consecutive hours means two accounts, two sessions, and a lot of clicking through a slow, buggy UI.

This app wraps that booking system in something usable. Link all your riotinto.pt accounts to one login here, see both courts on one weekly grid, and book, cancel, and favourite slots from a single dashboard. It also keeps a friends list, so you can see when people you know have booked a court.

## What it does

- Link multiple riotinto.pt accounts to one app login (email/password or Google) and switch between them underneath a single session
- Browse the weekly schedule for both courts, with your own bookings, friends' bookings, and occupied slots marked in the grid
- Book a free slot or cancel an existing one, directly against riotinto.pt
- Favourite recurring slots (including ones you already booked) from the grid star or the cancel dialog
- Bulk-book favourites across this week and next week in one pass, with an option to cancel and replace conflicting bookings
- See friends' bookings, send and accept friend requests, and choose whether your own bookings are visible to friends
- Export your bookings as an `.ics` calendar file
- Light and dark themes ("night court"), persisted per browser

## Quick start

You need Node.js 22 (the repo pins it through the Nix flake and direnv), npm, and Docker for the local database.

```bash
git clone https://github.com/HenriqueSFernandes/tennis.git
cd tennis
direnv allow        # optional, if you use the Nix flake
npm install
```

Start Postgres and create the schema:

```bash
docker compose up -d db
cd api
cp .env.example .env
npx prisma migrate dev
cd ..
```

Fill in `api/.env` first. At minimum it needs `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `ENCRYPTION_KEY`. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are only needed if you want Google sign-in locally.

Then run both dev servers from the repo root:

```bash
npm run dev:api        # API on http://localhost:3000
npm run dev:frontend   # frontend on http://localhost:5173
```

The frontend talks to `VITE_API_URL` (see `frontend/.env.example`). Copy that file to `frontend/.env.local` and set it to `http://localhost:3000` for local development. Open http://localhost:5173, create your app account, then add your riotinto.pt account under Contas. You need a real riotinto.pt account first; the app only stores its credentials (encrypted) to book on your behalf.

Useful scripts, all from the repo root:

| Command | What it does |
| --- | --- |
| `npm run dev:api` | API with hot reload |
| `npm run dev:frontend` | Vite dev server |
| `npm run build` | Build API and frontend |
| `npm run format` | Biome check with fixes, both workspaces |
| `npm run format:check` | Biome check only, what CI runs |
| `make build` | Build both Docker images, tagged from the latest git tag |
| `make push` | Push those images to the registry |

## Releasing

`dev` is the default branch and where work happens. `main` only moves through release pull requests, so treat a green build on `dev` as "releasable", not "released".

To cut a release, run the **Cut release** workflow (`workflow_dispatch`) with a `patch`, `minor`, or `major` bump. It opens a `release: vX.Y.Z` pull request from `dev` into `main`, and a guard check verifies the shape of that PR before anything can merge. Merging is the approval step.

On merge, the pipeline tags the merge commit, publishes Docker images as `registry.henriquesf.me/tennis/tennis-api:vX.Y.Z` and `.../tennis-frontend:vX.Y.Z` (plus `latest`), creates the GitHub Release with generated notes, and fast-forwards `dev` to `main`. Deployment itself is manual: pull the new images on the server and restart the stack.

Local image builds use the same names. `make build` tags from the latest git tag, or from an explicit `VERSION=vX.Y.Z` if you pass one.

## Project layout

```text
api/        Hono API: Better Auth, Prisma/PostgreSQL, the riotinto.pt scraper
frontend/   React SPA: Vite, Tailwind CSS v4, TanStack Query
.github/    CI and the release pipeline described above
Makefile    Local image build/push shortcuts
```

Server state on the frontend goes through TanStack Query (`frontend/src/features/*/hooks`), and the API caches the riotinto.pt schedule scrape for 90 seconds, stale-while-revalidate. That scrape is the slow part of this app, so the grids lean on skeletons while it runs.

## Configuration

| Variable | Used by | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `api/` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | `api/` | Session signing secret |
| `BETTER_AUTH_URL` | `api/` | Public API URL, used in auth redirects |
| `ENCRYPTION_KEY` | `api/` | Encrypts stored riotinto.pt passwords at rest |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | `api/` | Optional, enables Google sign-in |
| `BETTER_AUTH_API_KEY` | `api/` | Better Auth infra key |
| `VITE_API_URL` | `frontend/` | API base URL, baked in at build time |

## Notes

- There are no tests in this repo. CI runs Biome, and that is the whole gate.
- Code style, naming, and the design tokens live in `AGENTS.md` and `frontend/DESIGN.md`. The short version: no ball dots. The user hates them.
