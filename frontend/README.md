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
| Dialogue, waiting and reactions | `features/thinking.tsx`, `features/headquarters.tsx` |
| Composer, Ask Bean, references and profile entry | `features/composer.tsx` |
| Officer preferences and Advanced | `features/personal.tsx`, `services/preferences.ts` |
| Mood labels, colors and expressions | `components/mood.tsx` |
| Reply and history | `features/reports.tsx` |
| Roster and promotion animation | `features/roster.tsx`, `features/academy/rank.tsx` |
| Draft, submit lock, recovery and account reset | `features/session.tsx` |
| Discovery, evidence and live case files | `features/cases/` |
| Mission briefing, runner and timer | `features/missions/`, `services/attempt.ts`, `services/timer.ts` |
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
- The original demo cases use 5 and 7 completed missions. Connected cases
  use server status and qualifying days. Thresholds are configurable and
  absent from the API, so the UI shows the count without guessing a target.
  Testing is a display phase for investigating suspects with mission activity.
  A report without a mention does not establish improvement.
- The detective name, reduced motion and suggestions are saved on the device
  with AsyncStorage (`services/preferences.ts`).

See [backend schemas](../backend/app/schemas.py) for field definitions.

## HQ handoff

Ask Bean uses local rules for questions, listening and editable mission proposals. A reference stays beside the draft
until removal, confirmed submission or session reset. The review sheet
requires a deliberate send without it. The regular report endpoint may
record evidence. Visitor AI gets the typed note and mood with the visitor's
key and returns a reply only. Hotline is a silent visual preview.

Proposed read-only exchange for Tayyab (fixture only, no endpoint enabled)

- Request `{"version":1,"exchangeId":"example","intent":"advice","references":[{"kind":"suspect","id":"owned-id"}],"text":"Where can I start?","mood":0,"timezone":"America/Chicago","depth":"Balanced","planRevision":2}`
- Reply `{"exchangeId":"example","reply":"Try opening your notes.","flagged":false}`

Authorize each ID from the signed-in session, bound history to relevant sources and exclude flagged notes. Validate optional answerTo, choices, planRevision and source IDs before rendering. Reject stale plan revisions. Separate approval is required for writes. Do not send attachments, visitor credentials or private history to this proposed route. The local guide is deterministic and English-only. It considers the first selected character, a matching outcome and one selected mission or nonvisitor report. It cannot establish causes. Server analysis, cross-device memory, saved corrections and model editing need independent verification.

## Phase 3 integration handoff

The integration starts at main `3fb2aa8`. PR #7 owns selectable portraits and
daily practice in the demo. PR #8 supplies live lead decisions, character
details, timers, feedback, the mission queue, thinking animation and saved
preferences. The separate case-file experiment remains on
`codex/phase-3-case-files`. Only the artwork and selected interactions carry
forward. No additional database migration or backend route is required beyond PR #8.

### Walkthrough

1. In default demo mode with visitor AI off, pick **I kept scrolling**, select
   a mood and send. Confirm the discovery or close the reply and review it in
   Dispatch. Dismissal asks for confirmation.
2. Open The Scrollfather, inspect evidence and start a mission. Tick a step,
   switch tabs and return. Pick an outcome. Check the next assignment,
   Police Report and Case History. The two guided missions are local fixtures.
   The other demo cases retain the daily checklist, notes and portrait picker.
3. In connected mode use the backend setup above and its mission-flow
   migration. A lead must meet the server's evidence requirements. Check the
   countdown after reload, submit a result and verify the next assignment.
   Once the plan ends, the API can repeat an earlier strategy under a new ID.
   Report-driven completions also come from the server.
4. In Academy check a custom recruit and its chosen portrait. Custom
   recruits, portrait choices and XP are demo features. Server ranks and
   streaks supersede those fixtures in connected mode.

### Integration boundaries

- [Identity](src/features/cases/identity.tsx) displays the connected and guided
  case artwork. Each image sheet uses later, snooze, cloud and scroll in
  reading order. Keep portrait keys stable when updating sheets. The existing
  picker and recruit illustrations stay with the roster components.
- [Session](src/features/session.tsx) reconciles confirmed actions even if
  subsequent reads fail. The timer uses the server start timestamp. Checklist
  ticks are per-session UI state inferred from multi-sentence instructions.
  The API has no structured checklist or partial step writes.
- The app reads the newest 50 reports and events. Older entries need pagination
  in the UI. Full evidence is available after promotion. A discovery reply can
  show its current quote before promotion. Visitor AI provides replies only.
- Shared deployment still needs account wiring. Test mode requires a separately
  configured test backend. Changing the frontend label alone cannot mock AI.

### Rendered examples

[Discovery](docs/phase3/discovery.png) · [Case](docs/phase3/case.png) ·
[Checklist](docs/phase3/checklist.png) · [Resumed timer](docs/phase3/timer.png) ·
[Desktop Dispatch](docs/phase3/desktop.png)

These screenshots use synthetic data. Connected checks used localhost FastAPI,
temporary PostgreSQL and the test suite’s FakeModel with one qualifying day
configured for the walkthrough. The production model and shared login were
outside that test.

## V3 integration notes

### Pass 1 · Context and navigation

HQ and profile entry points share one in-memory draft. The context picker
uses ordered pairs such as `[{"kind":"suspect","id":"later"},{"kind":"recruit","id":"focus"}]`.
These are fixture IDs. For Passes 3 and 4 use the account's IDs, deduplicate
by both fields and authorize each ID server-side. Local previews, origin tab,
names and quotes stay out of report writes. Sending without context is
explicit. A failed send keeps the draft. Changing accounts remounts it.
Native tabs manage system insets. On web the tab bar reserves its own space.
The measured HQ viewport excludes that space.

### Pass 2 · Records

The shared Clues and Timeline views in `features/cases/dossier.tsx` use
`features/cases/evidence.ts` to count distinct source reports and dates
within one character and clue. Wire evidence keeps the source ID, report
date, timestamp and timezone when available. Missing reports stay explicitly
unavailable. Demo group labels are fixture annotations. Live evidence has no
normalized clue field, so only sightings are grouped. Corrections are
session-only. A future correction write needs owner validation, scope, source
IDs, status and revision. Server clean-day qualification needs review before
claiming unrelated dates prove improvement. Rank thresholds match rules.py.

### V3 · Missions
Create in Dispatch or review a profile suggestion. Opening a tab does not start an attempt. Local plans, timers, steps, notes, group roles and due dates clear on reload. Only the unchanged daily Jail assignment counts for demo case progress. Practice XP remains separate. Connected missions use existing single-member start/result calls. Remix and Replay create independent session drafts. A connected result requires an explicit rating.

For persistence, agree with Tayyab on a versioned plan snapshot, ordered authorized participants, one attempt ID per replay, due instant and zone, pause intervals, checklist and terminal state independent of rating. Require revision checks and a replay-safe result write before enabling sync or automatic retries.

### V3 · Dispatch
Expand Missions to see all assignments or history. Police Report counts distinct nonvisitor entries over the last seven local calendar days in the loaded page. Helpful means worked divided by rated attempts. Partly and negative results stay in the denominator. Cancellations are excluded. Standing orders clear on reload. Forget removes only the order. Case History follows source IDs and marks missing sources. Connected lists need server pagination beyond 50 records.

### Return and recovery
In demo, file “I daydreamed during class today.” Confirm a new occurrence only if it happened. A contained or closed demo profile also offers manual confirmation. Review the recovery suggestion, try it, rate it helpful and explicitly confirm containment. Case History preserves the earlier milestones and the linked attempt. Pins and demo transitions clear on reload. Demo badges use levels 3, 5 and 7 for cosmetic rank bands. Connected badges use the exact returned rank.

Connected transitions still rely on server analysis. Tayyab should gate recurrence on an owned, confirmed current incident, reject historical mentions, and avoid treating unrelated notes as clean days. Persist a recovery link to the incident and allow one confirmation per cycle. No frontend-only event changes a server case.

## V3 review candidate

Start from `habit-police-v3` on Node 24. Run `npm ci`, set `EXPO_PUBLIC_REPORT_MODE=demo` and `EXPO_PUBLIC_VISITOR_AI=1`, then `npm run web`. The key-free walkthrough uses synthetic characters and reports. Try Real AI requires the existing same-origin visitor API. Never show credentials in a recording.

### Release gates

- **Public web · hold for review.** Jonathan and Hnhle should check physical phone keyboard, Back, text scaling, safe areas, screen reader focus and signed-out access on the approved URL. After review, repeat type, lint, tests and the all-platform export described above on the chosen commit.
- **Connected demo · blocked.** Tayyab should verify HTTPS, allowed origin, DEV_MODE off, two actual accounts, a revoked reference, one consented provider reply, restart and read-back. Verify a lost acknowledgement by reconciliation before retrying. Keep visitor replies separate.
- **Progression · high priority.** In `backend/app/repositories/reports.py`, `count_clean_days` unions all unflagged user report dates with helpful case mission dates. Reproduce by promoting a suspect and filing unrelated reports on three later days. Today they can cause containment. The existing tests explicitly encode this behavior. Agree on a case-specific affirmative check-in or worked attempt, de-duplicate local days, and update the tests with the backend owner. Test third-person, historical, negated, hypothetical and sensitive notes against a previously closed case. Confirm recurrence only from a new first-person incident, then verify recontainment and preserved events.
- **Recording and submission · hold.** Jonathan and Trinh should confirm track, credits, asset rights, event dates, team list, judge access to the exact source and an independently verified AI segment. Keep a backup recording with synthetic data and a public video under three minutes. Check signed-out playback and the final receipt. No submission or deployment is part of this review.

### Two-minute walkthrough

1. First 15 seconds — Show how losing focus can derail a study session. Identify the preloaded fictional history.
2. Through 35 seconds — In demo, send “I kept scrolling” and explicitly open the case. This is a scripted discovery. Use a third distinct day only if a prepared connected fixture actually contains two earlier days.
3. Through 55 seconds — Open Snooze Bandit, inspect Slow mornings and correct an interpretation. The original entries remain intact.
4. Through 80 seconds — Review the alarm plan, add Captain Focus, preview Make smaller and approve the draft. Show the session label.
5. Through 100 seconds — Start, pause and resume from Training, then finish in Dispatch. Disclose any cut and record only a genuine trial.
6. Through 125 seconds — Open Why this and Case History. Show the outcome and an approved standing order. Do not imply session memory survives reload. For a recovery variation, follow Return and recovery above.

### Devpost working copy

**Habit Police · A detective game for everyday habits**
Suggested track — AI + Education. Students often know they got distracted but struggle to identify what helped. Habit Police turns a short check-in into a case they can investigate. They can question a pattern, try a small intervention and see their own feedback beside the source. The intended benefit is a concrete next step without shaming slips. Impact has not been measured.

Expo and React Native power the illustrated interface. The existing FastAPI and PostgreSQL service uses structured AI analysis for reports. Try Real AI offers a separate current-note response. Local guidance, demo discoveries and session missions use deterministic rules. The V3 branch adds contextual drafts, grouped evidence, multi-person missions, guided local questions, linked history and recovery. Document earlier work separately and confirm which changes were made within the event window. Credit the repository contributors and disclose Codex assistance.

Check the [event page](https://forgehacks-december-2026.devpost.com/) and [rules](https://forgehacks-december-2026.devpost.com/rules) before submission. Team target December 26, 2026. Published deadline December 27 at noon Eastern.
