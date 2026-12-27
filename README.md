# Habit Police

Habit Police is a playful, serious-minded companion for noticing recurring
behavior patterns, changing unwanted habits, and practicing positive ones
through personalized missions and experiments.

## Try the demo

Open HQ and choose **Smart Bean → File a report**. Type “I kept scrolling instead of studying” and send. Mood is optional. Open the suggested case, inspect its evidence, then try a mission and rate the result in Dispatch. This example uses scripted data. Reloading clears demo activity.

For a connected investigation, start with **Smart Bean**. Tell Bean what interrupted a study session, correct one detail and ask for a two-minute plan. Chat alone does not file a report. Review the proposed action before starting it.

- [Setup, two-minute walkthrough and release checks](frontend/README.md#v3-review-candidate)
- [Connect FastAPI](frontend/README.md#connecting-hq-to-fastapi) for server analysis, persistent reports and live rosters. Bean normally needs evidence on three distinct days. A clear recurring pattern in a report or your explicit confirmation can unlock an invitation on day one. Only observed days count. Opening a case or recruiting a character requires confirmation.
- [Testing and submission board](https://trello.com/b/IEJ9l8pY/testing-submission-stretch)

## Repository layout

```
habit-police/
  backend/    FastAPI + Postgres (Supabase) + LangChain, managed with uv
  frontend/   Expo / React Native app
```

## Frontend structure

Paths in this section and the next are relative to `frontend/`.

- `src/app/_layout.tsx` wraps the tab group and full-screen profiles in one
  stack. `src/app/(tabs)/` keeps Jail, HQ and Academy at `/jail`, `/` and
  `/academy`. HQ opens first. The menu links to `/profile` and `/settings`.
- `/character?id=later` and `/character?id=focus` show example profiles.
- Opening `/` shows the illustrated intro once per launch, then opens HQ automatically. `/welcome` replays it.
- The app uses Expo Router NativeTabs on iOS/Android and Expo Router Tabs on web.
- `src/components/` contains reusable interface pieces shared by routes.
- `src/constants/` and `src/hooks/` contain shared theme values and hooks.
- `assets/brand/` contains editable brand artwork; `assets/images/` contains
  raster assets used by Expo and the app.

### Parallel work

- Edit Bean, character portraits and icons in `src/components/art/`.
  Shared colors, type and column sizing live in `src/constants/precinct.ts`.
- In `src/features/`, work on HQ in `headquarters.tsx`, both departments
  and their profiles in `roster.tsx`, and menu and Dispatch in `panels.tsx`.
  Detective preferences and profile live in `personal.tsx`.
- Keep session writes in `src/features/session.tsx`. See the
  [frontend guide](frontend/README.md) for file ownership and verification.

## App icon and images

- The `icon` setting inside the `expo` object in `app.json` is the project-wide
  app icon setting. It points to the 1024 x 1024 PNG at `assets/images/icon.png`.
- The Android adaptive icon uses a foreground image over a solid background;
  Android can also use the monochrome image for themed icons.
- The splash-screen image is shown while the app starts. The web favicon is
  used in browser tabs.
- `assets/brand/habit-police-icon.svg` is the editable vector source for the
  current badge artwork. The PNG files are the platform-ready exports.

The removed `assets/expo.icon/` folder was a separate Apple icon asset bundle
containing the starter's Expo artwork. The iOS-only override is gone, so iOS
uses the same Habit Police app icon configured for the project.

## Development

Run frontend commands inside `frontend/`, including after moving from a
root-level checkout. Run `npm ci`, then `npm start` and choose a platform,
or use `npm run ios`, `npm run android` or `npm run web`. Use an SDK 58
compatible client for native testing. Run `npx expo lint`,
`npx tsc --noEmit` and `node --test tests/*.test.mjs` (Node 24) before sharing.

Backend: you need uv and Docker Desktop. Copy the variables you need from
`backend/.env.example` into `backend/.env`, then run from `backend/`:

```bash
uv sync
docker compose up -d --wait
uv run python -m scripts.migrate_local
uv run uvicorn app.main:app --host 127.0.0.1 --reload
```

The API docs are then at http://127.0.0.1:8000/docs. See
[backend/README.md](backend/README.md) for AI settings, the demo steps, tests,
and Supabase setup.

## Vercel

The web export is configured for static rendering. Import this repository into
Vercel; `vercel.json` builds the Expo web app and publishes `frontend/dist/`. To check a
production-style build locally, from `frontend/` run `npx expo export --platform web` followed
by `npx expo serve`.

## Docker and Railway

The root `Dockerfile` builds one image that runs everything except the database.
The website is at `/` and the API is under `/api` (`backend/app/web.py`).

On Railway, deploy the repository root with `/api/health` as the healthcheck path.
Set `DATABASE_URL`, `SUPABASE_URL`, `DEV_MODE=false` and the `LLM_*` variables from
`backend/.env.example`. Never set `DEV_MODE=true` there: every visitor would share one
account. Apply the migrations to a hosted Supabase project first, as described in
[backend/README.md](backend/README.md).

The site is built in demo mode. After sign-in is added, set
`EXPO_PUBLIC_REPORT_MODE=shared` and `EXPO_PUBLIC_API_URL=https://<domain>/api`, then
redeploy. These values are public and are fixed at build time.

## Team and project links

Jonathan Dawson and team

- Planning document: https://docs.google.com/document/d/105NqBND_UaCNWaTZ34C1478aZZD6u-qulbM5dOYmzQs/edit?tab=t.0#heading=h.wik6y5lj6nqg
- Trello: https://trello.com/b/AgYx6CG3/planning-architeture
