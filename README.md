# Habit Police

Habit Police is a playful, serious-minded companion for noticing recurring
behavior patterns, changing unwanted habits, and practicing positive ones
through personalized missions and experiments.

Users write a short daily report with a mood score. An AI finds the habits in
it, and each report adds evidence. After evidence on 3 different days, a bad
habit becomes a suspect (Jail) or a good habit becomes a recruit (Academy), if
the user chooses to open the case.

## Status

This is an early hackathon build, not a finished product.

- **Backend:** the first full flow works, from report to evidence to "Suspect
  found!" to character and first mission.
- **Frontend:** the landing page and the HQ, Jail, and Academy tabs are
  lightweight entry points. They are not connected to the backend yet.

## Repository layout

```
habit-police/
  backend/    FastAPI + Postgres (Supabase) + LangChain, managed with uv
  frontend/   Expo / React Native app
```

## Frontend structure

Paths in this section and the next are relative to `frontend/`.

- `src/app/_layout.tsx` is the root tab navigator. HQ, Jail, and Academy are
  the three app tabs at `/`, `/jail`, and `/academy`.
- The web-only public landing page is at `/welcome`; its call to action opens HQ.
- The app uses Expo Router NativeTabs on iOS/Android and Expo Router Tabs on web.
- `src/components/` contains reusable interface pieces shared by routes.
- `src/constants/` and `src/hooks/` contain shared theme values and hooks.
- `assets/brand/` contains editable brand artwork; `assets/images/` contains
  raster assets used by Expo and the app.

As the app grows, keep route files focused on navigation and page composition.
Put feature-specific screens, components, and logic in `src/features/` (for
example, `headquarters/`, `jail/`, and `academy/`), and keep shared UI in
`src/components/`. The planned top-level menu/settings controls, reports,
missions, profile, and detail previews are intentionally not implemented yet.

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

Frontend: run `cd frontend` and `npm install`, then run `npm start` and choose a platform, or use `npm run ios`, `npm run android`,
or `npm run web`.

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
