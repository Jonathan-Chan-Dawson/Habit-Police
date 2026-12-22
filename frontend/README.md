# Habit Police frontend

## Vercel demo

The public build enables **Demo & AI** with `EXPO_PUBLIC_VISITOR_AI=1`.
Sample replies work without credentials. An optional xKiro key lives in tab
memory until disconnect or reload. Each AI submission sends only the current
note, mood and bearer key to `/api/analyze`. The function calls the team's
report analyzer with a per-request client. No team key, database, login or
model fallback is configured for this endpoint. Never log authorization
headers or bodies. Disconnect keeps session history. Reload clears it.

The web build and Python function deploy together from the repo root.
Static Expo hosting alone cannot serve the function. Keep team credentials
in the local backend environment. Keep the demo opt-in flag off for ordinary
Expo development.

Run Expo from this folder with Node 24. Start with `npm ci` and `npm run web`.
See the [project guide](../README.md) for backend setup and other platforms.

## Where to work

Paths below are relative to `src/`. Follow the
[connection guide](#connecting-hq-to-fastapi) to switch between data sources.

| Change | Start here |
| --- | --- |
| HQ layout and Officer Bean | `features/headquarters.tsx`, `components/art/officer.tsx` |
| Mood labels, colors and expressions | `components/mood.tsx` |
| Reply and history | `features/reports.tsx` |
| Roster and promotion animation | `features/roster.tsx`, `features/academy/rank.tsx` |
| Draft, submit lock, recovery and account reset | `features/session.tsx` |
| Discovery, missions, timers and live case files | `features/cases/` |
| HTTP, validation and reconciliation | `services/api.ts`, `services/wire.ts`, `services/connected.ts` |
| Mode selection and account identity | `services/config.ts`, `services/auth.ts` |
| Shared types and offline examples | `services/precinct.ts`, `services/demo.ts` |

## Verification

From this folder with Node 24, run the following. Export into a directory
that is separate from the running static preview on Windows.

```sh
npx tsc --noEmit
npx expo lint
node --test tests/*.test.mjs
npx expo export --platform all --output-dir .expo/phase-2-final --max-workers 3
```

From `../backend/` the local checks used `uv sync --frozen`, `ruff check .`,
`ruff format --check .` and `python -m pytest -q --tb=short --maxfail=2`
in the project environment. Use an isolated, disposable PostgreSQL database
for `TEST_DATABASE_URL`. All 84 backend and 14 frontend tests passed.

### Browser review

- Open `/welcome`, enter HQ and visit both departments. Check narrow phone
  widths (360 and 390 pixels), a short viewport and desktop web.
- With FastAPI and PostgreSQL running, send a synthetic walk report.
  Double-tap send and verify one POST. Compare the reply with Police Report
  after reload. Check the streak in Academy. Promotions should play once.
- Simulate a lost response after a committed write. **Check history** should
  recover the note without a second send. Test a failed health check and retry.
  For 401, 422 and 503 verify that mood 0 and the draft survive.

These checks used local PostgreSQL and FastAPI with a test model override.
Browser interception supplied error responses and the empty Academy case.
The live model, shared sign-in and physical devices still need verification.

## Connecting HQ to FastAPI

Restart Metro after changing modes. Only the mode
and API base URL belong in public Expo variables. Keep model keys in the backend.

| EXPO_PUBLIC_REPORT_MODE | Data source | Requirements |
| --- | --- | --- |
| demo (default) | Session-only fixtures | No API. Reload clears reports. |
| test | Local FastAPI with a mock model | Development on loopback. The test server must supply the model override. |
| local | Local FastAPI with AI | Development on loopback with backend model credentials. |
| shared | Per-user FastAPI | HTTPS, backend dev mode off and an authenticated account. |

### Local setup

Follow the [backend guide](../backend/README.md) with an isolated local database,
`DEV_MODE=true` and the team's model settings. Bind FastAPI to 127.0.0.1,
restrict CORS to the Expo origin and use synthetic notes. No seed is required.
For PowerShell, run these commands in a fresh frontend terminal.

```powershell
$env:EXPO_PUBLIC_REPORT_MODE = 'local'
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:8000'
npx expo start --web --localhost
```

Check `GET /health` and `GET /reports` on that server before sending a note.
Loopback on a physical device refers to the device itself.

For shared use, the auth owner needs to pass an `account` prop to
`SessionProvider` in `src/app/_layout.tsx`. Supply the signed-in user's
`userId` and `getSession: () => supabase.auth.getSession()`. Update the prop on
sign-in and sign-out. The adapter checks the current user on every protected
request. Changing users resets history and drafts. Missing configuration blocks
access. This branch does not include a sign-in screen.

### Report lifecycle

1. [The connected service](src/services/connected.ts) checks health,
   then loads the newest 50 reports, Jail and Academy. A failed load offers retry.
2. `POST /reports` analyzes a note such as
   `{"text":"I walked before class.","mood":0,"timezone":"America/Chicago"}`.
   Text is trimmed to validate 1–5000 characters. Mood is a required integer
   from 0 through 5. The device supplies the IANA time zone.
3. [Wire validation](src/services/wire.ts) maps `report_id`, `reply`,
   `response_type`, `safety_flag`, `habits_found`, `newly_ready_leads` and
   `character_updates` into [UI models](src/services/precinct.ts).
   Only a fresh promotion triggers a celebration. Flagged responses skip rewards.
4. Match the ID in `GET /reports` for the canonical `created_at` and history
   reply (`ai_reply`). Refresh both rosters for server-owned ranks and streaks.
   A roster failure keeps previous members plus returned character updates.
5. Keep unsent text and mood in memory on failure. Every send carries a new
   `Idempotency-Key`. A lost acknowledgement requires **Check history**, which
   looks for the report in history and, if it is missing, resends it with the
   same key. The server saves it at most once and replays the first result.
   Never automatically retry a POST.
6. `GET /missions` fills Dispatch's Missions tab and the badge count.
   `GET /events` fills Case History. Characters carry a `portrait_key`.
7. `GET /leads?status=ready` fills the "Suspect found!" cards. **Open the case**
   calls promote, which waits for the AI and can take as long as a report.

### Team decisions

- The server supports `Idempotency-Key`, so automatic retries are now safe to
  add. They are not enabled yet.
- Portraits come from the server's `portrait_key`. An unknown key, or one that
  belongs to the other department, falls back to the name-based guess. XP
  remains demo-only.
- Discovery, missions, timers and case files are live. `features/cases/` holds
  them, and `cases` in `services/connected.ts` holds the actions. The demo keeps
  its own sample case files and mission rules in `features/jail/`.
- The demo contains a case after 5 missions and closes it after 7. The server
  uses 3 and 7 clean days. The team still has to pick one rule.
- The detective name, reduced motion and suggestions are saved on the device
  with AsyncStorage (`services/preferences.ts`).

See [backend schemas](../backend/app/schemas.py) for field definitions.
