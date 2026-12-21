# Habit Police

Habit Police is a playful, serious-minded companion for noticing recurring
behavior patterns, changing unwanted habits, and practicing positive ones
through personalized missions and experiments.

The backend accepts a short daily report with a mood score. An AI finds the habits in
it, and each report adds evidence. After evidence on 3 different days, a bad
habit becomes a suspect (Jail) or a good habit becomes a recruit (Academy), if
the user chooses to open the case.

## Status

This is an early hackathon build, not a finished product.

- **Backend:** the first full flow works, from report to evidence to "Suspect
  found!" to character and first mission.
- **Frontend:** the interactive demo works offline with local fixtures.
  Start at HQ, combine a draft with suggestions, send it and choose
  **Just log it**. Open the clipboard and choose **Police Report** to see
  the session log. Reports and settings reset on reload. The demo never
  sends reports to the server.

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
- The web-only public landing page is at `/welcome`; its call to action opens HQ.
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
- Keep session writes in `src/features/session.tsx`. Review the
  [integration handoff](docs/frontend-contract.md) before replacing
  the demo service. The API client is available for isolated checks.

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
`npx tsc --noEmit` and `node --test tests/api.test.mjs` (Node 24) before sharing.

Backend: you need uv and Docker Desktop. Copy the variables you need from
`backend/.env.example` into `backend/.env`, then run from `backend/`:

```bash
uv sync
docker compose up -d --wait
uv run python -m scripts.migrate_local
uv run python -m scripts.seed
uv run uvicorn app.main:app --reload
```

The API docs are then at http://127.0.0.1:8000/docs. See
[backend/README.md](backend/README.md) for AI settings, the demo steps, tests,
and Supabase setup.

## Vercel

The web export is configured for static rendering. Import this repository into
Vercel; `vercel.json` builds the Expo web app and publishes `frontend/dist/`. To check a
production-style build locally, from `frontend/` run `npx expo export --platform web` followed
by `npx expo serve`.

## Team and project links

Jonathan Dawson and team

- Planning document: https://docs.google.com/document/d/105NqBND_UaCNWaTZ34C1478aZZD6u-qulbM5dOYmzQs/edit?tab=t.0#heading=h.wik6y5lj6nqg
- Trello: https://trello.com/b/AgYx6CG3/planning-architeture
