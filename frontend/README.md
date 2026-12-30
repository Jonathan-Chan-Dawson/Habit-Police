# Habit Police frontend

## V5 daily planner

Tap **Today** for the checklist. Use **Skip today** to leave one item out of the daily goal without changing its schedule. Both modes show logged items by default. Detective lets you collapse them. A strikethrough marks a win. The calendar beside Bean or the date above the week opens the month. Pick a date to use its checklist under the month. **Show week** keeps that date selected. **Today** in the bottom bar returns to the current day. **Today**, **HQ** and **Habits** stay in the same positions throughout. In **Habits**, switch between **Jail** and **Academy**. From HQ, tap Jail or Academy to preview members. Tap a portrait to open its profile or **See all** for the roster. On Today and in Habits, tap a habit name to open its profile. **Check in** opens daily actions for either kind of habit. Partial progress changes the button to **Update**. Mint marks wins, blue marks incidents on the progress bar, and gray shows what’s left. Tap again to collapse. A circle finishes the habit, while **Small step** marks a start. Tap **Habit Police** to go home. **Detective** and **Minimal** keep the same navigation and share progress. Jail and Academy scenery is on by default in Detective. **Menu → Appearance** controls backgrounds and Minimal’s colors, art, names and levels. Appearance, Sound & music and Accessibility open in the menu. Choose **All settings** for Bean, daily routines and advanced controls. Minimal opens chat when you tap Bean. Turn **Show Officer Bean at HQ** off for a shield. **Menu → Sound & music** controls audio. Minimal stays quiet unless you enable audio in that mode.

The demo saves personal routines locally. Its game progress resets on reload. Demo entries stay separate from signed-in accounts. In connected mode, file practice and reports from HQ or the roster to update server records.

Signed-in profiles with the [V5 backend](../backend/README.md#v5-planner-backup) automatically sync the planner after a local save, on foreground and every 30 seconds while active. This includes routines, reminders, entries, goals, pace, focus, pins, mission steps and checks, home view and week start. Chats, drafts, audio settings and notification permissions stay separate. An empty device restores the latest snapshot. Offline changes persist locally. **Calendar → Settings icon → Cloud backup** shows the status and provides manual sync. If both copies changed the same record, select which copy to keep for conflicting records. Independent changes merge either way.

For pinned habits and missions, use the reminder bell. For a new item, enter a reminder time under **Options** and allow notifications on each device. Native builds queue the next 60 alerts within a rolling 60-day window, refreshed on app use. Open the app periodically to replenish the queue. Browser notifications require permission and an open tab. Completion, rest, archiving and quota changes cancel upcoming alerts when that device receives the update. A closed second device may still deliver a previously scheduled alert. Rebuild native clients after adding Expo Notifications.

### Check the planner

1. Start with an empty calendar. Choose **Add to today**, enter a name and select **Just once**. Add steps under **Options**. Check them off, then use **Undo**. Verify the item only appears on the selected date.
2. On a future day, add a daily habit and select **Options → Weekdays**. Check that the first matching date opens. For a minutes goal, try a 20-minute walk with a five-minute minimum. Use the settings icon to change **Today’s goals** to **Light**. Logging the minimum counts once. **Stretch** uses a higher goal if set. The pace resets at local midnight.
3. On today’s walk, expand the row and tap **Focus timer**, adjust minutes and tap **Start timer**. Close the timer, verify it pauses and wait for the local save. Reload, resume and finish after at least one active minute. Review the total and tap **Save time**. Timer expiry also opens review. Saved minutes go to the session’s starting date, even across midnight.
4. In Academy, choose **Check in → Schedule → Add to calendar** to pin a recruit’s habit in either appearance. Log practice on the shift and check the roster. Switch to Minimal from the menu and verify the same progress. Reload the demo and verify that the personal plan survives while the sample practice resets.
5. Open **View progress**, select 7, 30 or 365 days and expand a habit. Tap a dated entry to open it in **Calendar**. Practice days count each day with a minimum or full target once. One-time tasks have their own section.
6. **Today → Unfinished items** holds open one-time tasks past their due date. Move one to today or choose a new date. Earlier entries remain on their original dates. Restore archived items in **Calendar → Settings icon → Archive**.
7. Enable **Proactive coaching** under Settings. Open Calendar and dismiss the suggestion for today. Check that it stays dismissed after switching modes.

Run these focused tests from `frontend/` with Node 24. See [Verification](#verification) for the full suite.

```sh
node --test tests/routines.test.mjs tests/routine-focus.test.mjs tests/planner.test.mjs tests/task-helpers.test.mjs tests/review-summary.test.mjs tests/coach.test.mjs
```

## Classic HQ

The default office follows the height of Bean’s portrait on small screens.
Open Settings → Seasonal touches → Classic HQ to preview it. Switch off
“Show the detective’s office” for plain navy. Automatic returns to the
chosen classic background outside the holiday dates. Tap the date above the week to open the month and **Show week** to fold it again.

## V4.1 review

**Christmas at HQ** — Open Menu → Settings → Appearance & accessibility →
Seasonal touches. Choose Christmas to preview Bean in the snow. Go back to HQ
with a clear draft. Tap Bean seven times with humor on for the Silent Night
line and a star burst. Reduce motion keeps the scene still. Turn humor off to
keep the costume without the jokes. Off restores classic HQ. Automatic uses
local dates (Dec 18–26, Dec 30–Jan 4, Feb 14 and Oct 31).

Open Menu → Profile to see your detective record. For the local guide, open
Jail → Snooze Bandit → Ask Bean → Investigate. Type “I keep sleeping in.”
Choose Low energy, then Explore further → Five minutes. Check the case note,
try Change answers, then Review mission. Reviewing does not start a timer or file
a report. Guided mode asks both questions up front.

Start at HQ → Today → Choose from my department. Select Studying and
Procrastination together. The picker excludes archived and already pinned habits.
Pinning a habit adds it to Calendar. Unpinning keeps its history. Existing
weekday choices still apply. Use New for an independent task.

| Check | Session demo | Connected |
| --- | --- | --- |
| Practice and training | Reversible demo practice, separate training credit | Filed evidence, one daily credit across both sources |
| Rank | Best practice streak including sample history | Server-awarded permanent badge |
| Incident | Local return with limited undo | Confirmed report, may reopen the case, no undo |
| Close call, Avoided, Small step | Local note | Latest note per character on this device |
| Reports and events | Session and sample data | All pages from the API, original entries expand in batches |
| Bean and visitors | Temporary tap game, local encounter preferences | Same game, no practice credit |

One eligible practice date earns 25 XP. Every 100 XP advances one level.
Badge targets are 3, 5 and 7 consecutive days. A helpful suspect mission
earns mission credit, which does not establish an incident-free day. Old API
fields retain their names for compatibility. Use the matching V4.1 API for retries.

Review with the Node tests, TypeScript and lint below, plus backend pytest using
disposable PostgreSQL. Check an empty roster, two accounts, a lost response,
a date change, a return after inactivity and a history beyond 50 rows. Leave
visitor AI disabled for normal consumer previews. A web export does not prove
native playback or production sign-in.

## V4 daily use

- Open Today from HQ. When a mission is running, its controls take priority. Dispatch still opens the agenda.
- Add a habit in Academy or Jail. A name is enough. New manual habits join the Watchlist. Use the eye to opt other characters in or out. Schedule options live under the character settings and the roster’s three dots.
- A practice report is evidence. A worked training mission may already have earned that date’s XP. The report can still be filed without earning a second award. Small step, Avoided and Close call are editable notes, never evidence or clean days.
- Confirm It happened only for a current sighting. A connected sighting can reopen a case. Filed observations cannot be undone. Use New without a team for a standalone task. Finishing it requires no strategy rating.
- Tap the illustrated Jail or Academy banner to tour the filtered lineup, Watchlist first. For one character, open their profile and choose Cell inspection or Training grounds next to Ask Bean. Use Previous and Next to browse, tap a photo for a reply and exit to return to the original file.
- Demo play resets on reload. Connected mode stores pins, weekday choices and the latest personal note per member in the existing device workspace by owner. Server records hold actual evidence, mission outcomes and progression. Deploy the matching API before enabling connected V4. Existing V3 judge preview credentials are not automatically available on this branch.

## Vercel demo

The public build enables **Demo & AI** with `EXPO_PUBLIC_VISITOR_AI=1`.
Sample replies work without credentials. Personal keys live in memory until
disconnect or reload. Reports send text and optional mood to xKiro. Ask Bean
also sends style, up to six exchanges and explicitly approved context. Mission
edits send the objective, timer, steps and instructions. Discoveries require
confirmation. Visitor and judge play is local to the session, without account
sync, server credits or persistent progression. Never log keys, invitations,
request bodies or provider responses.

The judge invitation is a bearer link for the exact protected V4 preview.
Opening it exchanges the fragment via POST for a signed HttpOnly session cookie.
AI still requires opt-in. Keep the full link out of source control and public
screenshots. Ordinary preview links do not open the sponsorship dialog.

Vercel preview variables scoped to `habit-police-v4` only: `JUDGE_XKIRO_KEY`,
`JUDGE_SECRET` (random signing secret), `JUDGE_END` (UTC epoch seconds), and
`BLOB_READ_WRITE_TOKEN` for a dedicated private quota store. The invite
fragment is `#judge=` followed by the hex HMAC-SHA256 of `invitation` using
the signing secret. Never use EXPO_PUBLIC for any secret. To stop access
immediately revoke the deployment share and provider key. Changing variables
alone requires a redeploy and does not update old deployments.

One call at a time, up to 20 per browser session, 6/minute and 40/day per
IP, 125/day across judges. Days reset at UTC midnight. Reservations count
even on failures. The private ledger stores timestamps, busy flags and keyed
pseudonyms only. Remove it after judging. The server checks free model prices
and a 50k free-token reserve before each sponsored call. Limits or outages
leave the local demo available. No model fallback or automatic AI retry.

The web build and Python function deploy together from the repo root.
Static Expo hosting alone cannot serve the function. Keep credentials server-side. Keep the demo opt-in flag off for ordinary
Expo development.

Run Expo from this folder with Node 24. Start with `npm ci` and `npm run web`.
See the [project guide](../README.md) for backend setup and other platforms.

## Where to work

Paths below are relative to `src/`. Follow the
[connection guide](#connecting-hq-to-fastapi) to switch between data sources.

| Change | Start here |
| --- | --- |
| Calendar, checklists, routines and focus | `features/agenda/calendar-screen.tsx`, `features/agenda/schedule.ts`, `features/agenda/routines.ts`, `features/agenda/focus.ts` |
| View preferences and device storage | `services/preferences.ts`, `services/workspace.ts` |
| HQ layout and Officer Bean | `features/hq/headquarters.tsx`, `components/art/officer.tsx` |
| Dialogue, waiting and reactions | `features/hq/thinking.tsx`, `features/hq/headquarters.tsx` |
| Composer, Ask Bean, references and profile entry | `features/hq/composer.tsx`, `features/hq/conversation.tsx` |
| Chat with Bean (game help and small talk) | `features/chat/`, `services/chat.ts` |
| Officer preferences and Advanced | `features/settings/personal.tsx`, `services/preferences.ts` |
| Mood labels, colors and expressions | `components/mood.tsx` |
| Reply and history | `features/dispatch/reports.tsx`, `features/dispatch/dispatch.tsx` |
| Sound effects and music | `services/audio.ts`, `assets/audio/`, `features/settings/quick-settings.tsx` |
| Roster and promotion animation | `features/characters/roster.tsx`, `features/academy/rank.tsx` |
| Draft, submit lock, recovery and account reset | `features/session.tsx` |
| Discovery, evidence and live case files | `features/characters/` |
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

- Open `/`, check the automatic handoff to HQ and visit both departments. Returning to HQ should skip the intro. Check narrow phone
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

**Optional day skipping for local testing.** Use a disposable local database
with `DEV_MODE=true` and the exact web origin in `CORS_ORIGINS`. From
`backend`, run `python -m scripts.playtest` in place of the normal server.
Set `$env:EXPO_PUBLIC_PLAYTEST = '1'` before starting Expo in local mode above.
Open Menu → Dev tools. The test date is shared by tabs on that server.
Advancing it grants no credit. Complete a connected mission for the suspect
and choose “It worked” on each of three different days after a recurrence.
Resetting the date or restarting the server leaves recorded progress intact.

In shared mode, `src/features/auth/gate.tsx` shows the sign-in screen and passes the
signed-in account to `SessionProvider`. Set `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_KEY` (publishable key only). The adapter checks the current user
on every protected request. Changing users resets history and drafts. Visitors can choose
**Try the demo**, which uses sample data. Missing configuration never opens the demo by
itself. Password reset is not built yet.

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
- Discovery, missions, timers and case files are live. `features/characters/` holds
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

Smart Bean is the HQ default. Choose File a report to save a check-in. Mood is optional. An unrated check-in sends null.
Attachments stay out of reports. Demo chat uses the local guide.
Visitor AI uses the shared guidance schema and keeps gameplay session-only.

In connected mode, Ask Bean uses the read-only /ask endpoint. Smart Bean adjusts to the
message. Specific modes guide tone and suggestions. The client keeps the last six exchanges
in session memory, sends them with the next question and lets users review selected context
before sharing. New chat clears the active conversation.
Save chat explicitly stores one snapshot on this device, scoped by mode and account.
It excludes attachment records but replies may mention their details. Use the picker to
restore or delete the copy. Never use a shared device for sensitive notes. Draft report copies the user's words for
review without submitting. Suggested missions open for review. Connected plans save only after approval.
Live failures offer retry or local guidance. Hotline previews the call screen with a radio cue. No call is placed.

An optional loopback visitor adapter can advertise `GET /api/preview-status` with `{ready:true}` and handle `POST /api/preview-reply` with a server-side key. Require the preview host, exact same origin and `X-Habit-Preview: 1`. Keep these development routes off shared deployments.

POST /ask accepts the HQ mode, text, recent exchanges and explicitly reviewed summaries.
The earlier intent and single-reference contract remains available for existing clients.
Only POST /reports writes a new entry. If the API returns counted=false, the detective
can reclassify it with POST /reports/{id}/count. This reuses the same entry and original date.
GET /stats returns account totals. The seven-day screen uses the latest loaded reports.

## Phase 3 integration handoff

The integration starts at main `3fb2aa8`. PR #7 owns selectable portraits and
daily practice in the demo. PR #8 supplies live lead decisions, character
details, timers, feedback, the mission queue, thinking animation and saved
preferences. The separate case-file experiment remains on
`codex/phase-3-case-files`. Only the artwork and selected interactions carry
forward. Use the current backend migrations for the integrated V3 features.

### Walkthrough

1. In demo mode, choose **File a report**, enter **I kept scrolling**, select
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
4. In Academy check a custom recruit and its chosen portrait. Demo portrait choices and XP are session-only. Connected accounts can also create recruits. Server ranks and
   streaks supersede those fixtures in connected mode.

### Integration boundaries

- [Identity](src/features/characters/identity.tsx) displays the connected and guided
  case artwork. Each image sheet uses later, snooze, cloud and scroll in
  reading order. Keep portrait keys stable when updating sheets. The existing
  picker and recruit illustrations stay with the roster components.
- [Session](src/features/session.tsx) reconciles confirmed actions even if
  subsequent reads fail. The timer uses the server start timestamp. Checklist
  ticks are per-session UI state inferred from multi-sentence instructions.
  The API has no structured checklist or partial step writes.
- The app reads the newest 50 reports and events. Older entries need pagination
  in the UI. Full evidence is available after promotion. A discovery reply can
  show its current quote before promotion. Visitor AI can invite characters into the current session.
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

The shared Clues and Timeline views in `features/characters/dossier.tsx` use
`features/characters/evidence.ts` to count distinct source reports and dates
within one character and clue. Wire evidence keeps the source ID, report
date, timestamp and timezone when available. Missing reports stay explicitly
unavailable. Demo group labels are fixture annotations. Live evidence has no
normalized clue field, so only sightings are grouped. Corrections are
session-only. A future correction write needs owner validation, scope, source
IDs, status and revision. Server clean-day qualification needs review before
claiming unrelated dates prove improvement. Rank thresholds match rules.py.

### V3 · Missions
Review an AI suggestion or create a plan from Dispatch. In connected mode Save and Start
submit the approved plan once, including ordered characters, checklist, duration,
schedule, effort and resource. The primary character receives progression. Personal
plans save without case credit. Remix and Replay open new drafts. The original
assignment queue continues independently. The server persists pause, resume, cancel
and results. Checkmarks, unapproved drafts and standing orders remain session-only.
Demo attempts stay local. The daily demo Jail assignment retains its own rules.

A regular check-in can lead to an optional investigation. Failed or partial attempts
offer Adjust with Bean. Approve the context before sending. No second AI call runs
just because a report or result was saved.

### Sound & music

Audio uses expo-audio for playback only. The original cues and loops live in
`assets/audio`. Effects default to 60% and music to 35%. Music starts off. Select a station in HQ radio to turn it on. Browsers may wait for the first interaction before playing audio. Profiles without a saved radio preference stay off. Former Patrol and Night selections use Footprints and Blue Hour. Music pauses in the background. Track and volume choices persist locally.

### V3 · Dispatch
Expand Missions to see all assignments or history. Police Report counts distinct nonvisitor entries over the last seven local calendar days in the loaded page. Helpful means worked divided by rated attempts. Partly and negative results stay in the denominator. Cancellations are excluded. Standing orders clear on reload. Forget removes only the order. Case History follows source IDs and marks missing sources. Connected lists need server pagination beyond 50 records.

### Return and recovery
In demo, file “I daydreamed during class today.” Confirm a new occurrence only if it happened. A contained or closed demo profile also offers manual confirmation. Review the recovery suggestion, try it, rate it helpful and explicitly confirm containment. Case History preserves the earlier milestones and the linked attempt. Watchlist selections, custom suspects and recruits, and demo transitions clear on reload. Connected rosters support discovery and manual creation. Manage archives or restores files across sessions. Archiving hides roster shortcuts while keeping evidence, missions and progression active. Demo changes reset on reload. Demo badges use levels 3, 5 and 7 for cosmetic rank bands. Connected badges use the exact returned rank.

Connected transitions still rely on server analysis. Tayyab should gate recurrence on an owned, confirmed current incident, reject historical mentions, and avoid treating unrelated notes as clean days. Persist a recovery link to the incident and allow one confirmation per cycle. No frontend-only event changes a server case.

## V3 review candidate

- **Discovery** — Three distinct evidence dates normally unlock an invitation. “I walk every morning” or confirming a repeated pattern can unlock one on day one. Check that the actual count stays at one and the roster stays unchanged until approval.
- **Clean days** — In a connected suspect’s Overview, choose Quick check-in for a day you avoided the habit. Start the untimed mission and rate it “It worked” only if true. Only the primary earns credit, once per date after the last sighting. Existing totals carry forward until a new sighting.
- **History** — Skip rating on a started linked plan. Check for one completion after reload, no progress and no success vote. Cancelling should leave the completed count unchanged.
- **Schedule** — Saved times follow the original zone after travel. Repeated minutes use the first occurrence. Nonexistent spring-forward times require a new time. Explicit early starts remain available.

Start from `habit-police-v3` on Node 24. Run `npm ci`, set `EXPO_PUBLIC_REPORT_MODE=demo` and `EXPO_PUBLIC_VISITOR_AI=1`, then `npm run web`. The key-free walkthrough uses synthetic characters and reports. Try Real AI requires the existing same-origin visitor API. Never show credentials in a recording.

### Release gates

- **Public web · hold for review.** Jonathan and Hnhle should check physical phone keyboard, Back, text scaling, safe areas, screen reader focus and signed-out access on the approved URL. After review, repeat type, lint, tests and the all-platform export described above on the chosen commit.
- **Connected demo · blocked.** Tayyab should verify HTTPS, allowed origin, DEV_MODE off, two actual accounts, a revoked reference, one consented provider reply, restart and read-back. Verify a lost acknowledgement by reconciliation before retrying. Keep visitor replies separate.
- **Progression.** Only distinct days with a successful server mission for that suspect after its last sighting count toward containment. Previously earned statuses and history remain intact. Test mixed and negated reports against the configured provider.
- **Recording and submission · hold.** Jonathan and Trinh should confirm track, credits, asset rights, event dates, team list, judge access to the exact source and an independently verified AI segment. Keep a backup recording with synthetic data and a public video under three minutes. Check signed-out playback and the final receipt. No submission or deployment is part of this review.

### Connected rehearsal

Use a disposable local profile with the matching API. Start with no attachments. These are synthetic inputs. The suggested action should reflect the correction even when the wording changes.

1. In Smart Bean, send “Every time I open my chemistry homework I check my phone. I think it’s boredom.”
2. Reply “Actually, I get stuck when I don’t know how to start the first problem.”
3. Add “I’m studying at home, not in class. Please don’t suggest putting my phone away. I need it for two-factor login.”
4. Ask “Give me a two-minute plan I can start at my desk. Keep my phone available.” Check the first step against the correction. Review the plan before approving. A personal mission alone earns no suspect progress.
5. For the attachment test, start a new chat with a synthetic case and a relevant past report. Review what will be shared, back out and check the draft. Only share approved test data.

For recovery, record a current occurrence on day zero in an isolated test account. With the default server settings, advance the local playtest clock one date at a time and finish a helpful mission linked to that suspect on each of days 1–3. Check containment. A historical mention should leave it intact. File a new current occurrence, verify the jailbreak, then repeat on three distinct later dates for recontainment. Closure needs seven eligible dates after the last sighting. Label time jumps in the recording. Never use the test clock on a shared account.

### Two-minute walkthrough

Use this as the labeled offline fallback. For the main video, show the connected correction above and a real accepted mission, then verify the result after refresh. Keep a recording of the actual provider run in case the network stalls.

Start a fresh **demo** session on `habit-police-v4`. The six recruits and five suspects have fictional histories. Reloading clears demo activity, so keep the same tab open through the debrief. Device preferences survive reload. The timings below are presentation targets. Disclose any time cut or timer adjustment.

| Time | Show | What to point out |
| --- | --- | --- |
| 0–15 s | Show the homework problem at HQ. | “I keep reaching for my phone when I’m stuck. What can I try next?” |
| 15–35 s | Open the **Smart Bean** picker, select **File a report**, enter “I kept scrolling instead of studying” and send. Choose **Open the case**. | Chat is the default. Only filing the report starts this scripted discovery. The detective confirms the lead. |
| 35–55 s | Choose **View case file**. Show The Scrollfather’s HP-014 mugshot, then Evidence → Open report. Show Confirm, Correct, Unsure and Dismiss before moving to Missions. | A clue can be checked against its source. A correction should preserve what the user actually wrote. |
| 55–85 s | Open a timed mission. Start, check a step, pause and resume. Use Full screen, then close the workspace and reopen the same mission from HQ or Dispatch. | Leaving the workspace keeps the attempt active. An expired clock does not mark a habit as fixed. |
| 85–105 s | Choose Finish, rate a genuine attempt, then Record result. Show the outcome and any follow-up offered. | “Haven’t tried it yet” keeps the result honest. Show a next suggestion only when one is actually offered. |
| 105–120 s | Open Dispatch → Case History, then Police Report. | Trace the attempt back to its case. Distinguish a helpful rating from an unrated completion. |

### Integrated V3 demo variations

- **Academy** — Open Captain Focus → Training → Log practice. From a fresh demo, 75 XP plus 25 rolls level 5 to 6. The flame moves from a six-day sample streak to seven days, and the button changes to Practiced today. Return to the roster to verify both changes. Officer Riff starts without a streak. New custom recruits start at zero. Demo badges use best practice streaks. Connected recruits use the server’s streak and earned rank, with promotion targets at 3, 5 and 7 consecutive days. Missing a day does not revoke an earned rank.
- **Jail** — Show the evidence board, at-large count and color-coded case files. Open Captain Cloudhead → Report a return → Confirm recurrence. The demo starts with three at large and moves to four. Check the red Jailbreak label and HQ preview. Choose Recovery mission, review the plan and try it. After a helpful result, use Confirm it’s contained again. Show both events in Case History.
- **Roster controls** — Use the eye to add someone to Watchlist. Use Manage to archive and restore a sample character. Archiving hides the shortcut and preserves history. Add recruit and Add suspect are manual paths. Change a demo portrait and verify that its roster, file and HQ preview agree. HQ shows only a selection and prioritizes a jailbreak.
- **HQ** — Smart Bean, Just listen, Get advice, Plan a mission and Investigate are conversation choices. File a report is a separate action. Mood is optional. A starter fills the draft. Enter or the send button submits. Review attachments before sharing chat context. Reports exclude attachments. The handset opens the Officer Hotline preview, with no live call. Low moods and sensitive reports keep Bean’s response calm.
- **Mission controls** — Review the objective, people, duration and checklist before starting. Save for later, save edits, schedule or start as available. One timed mission can run at once. The clock adjusts by ±10 seconds, ±1 minute or ±10 minutes. Extending an expired timer starts from now. Use the sound icon inside the mission and Back to mission without leaving the attempt. Timer adjustments are local. Do not promise that they sync across devices.
- **Dispatch and Profile** — Missions shows current work and history. Expand for more detail. Police Report summarizes the loaded reporting window. Case History links events to source records. Profile shows counts and shortcuts. Edit the display name in Profile. Open Settings for humor, guidance, reduced motion, suggestions and audio. Optional chat snapshots are device-local and separate from report history.

### What is live

Demo uses scripted examples and session state. The scrolling example is a shortcut for the presentation. A real discovery depends on the evidence and confirmation returned by the connected service. Visitors can also confirm session-only discoveries. It does not establish account sync.

Connected chat uses `/ask`. A report uses `/reports`. Character creation, archiving, practice, mission approvals and corrections require the matching backend and migrations. Verify account isolation, interrupted saves, read-back after restart and real provider responses separately. The seven-day review uses loaded records, so confirm pagination before treating it as a complete long-term history. Do not claim persistent demo progress, background reminders or a production deployment from a branch push.

### Sound check for the demo

In **Settings → Sound & music**, set effects to **60%** and music to **35%**. Try 20% music when narrating. Tap **Preview effect** to hear the clue. The mission speaker opens the same controls. Returning to the mission keeps the attempt running.

- **HQ radio** — A fresh profile starts with music off. The selected radio and both volumes persist on this device. Older saved profiles with no radio setting start Off. Choose Stakeout or Lamplight, one of Footprints, Blue Hour and Pursuit, or Mix to rotate Footprints, Pursuit, Stakeout and Blue Hour with a time-of-day opener. Off stops the radio. Switching away pauses playback.
- **Everyday actions** — Buttons use a dry click. Top navigation is softer. Back and Close have a release click. File opening, Watchlist and the Hotline preview have their own cues. The mixer keeps one foreground effect at a time. It suppresses clicks within 110 ms of a click and 420 ms of a longer cue, and spaces reply sounds at least eight seconds apart. Rapid tapping still advances the counter.
- **Bean** — Listen for the pop, laugh and clue during the first five taps. Every ten taps earns a level with its own reaction and sound through the crown at 100. A small medal shows the tap count without a level or progress bar. A quick burst of stars marks each milestone when motion is enabled. Keep tapping past 100 to show the count climbing without repeating the reward. The crown clears after 8 seconds of inactivity. This is a temporary HQ game with no effect on Academy progression.
- **Progress** — Recruits share practice, level-up and badge cues. Suspects share discovery, jailbreak, containment and closure cues. Listen for the bolt when recovery is confirmed. Missions have start, pause, resume, checklist and result feedback. A single report with multiple updates plays one priority cue.
- **Mute check** — Set effects to zero with music playing, tap Bean, then restore 60%. Set music to zero and preview the clue alone. Restore 35%. Choose Off if the next session should be quiet.

**Contributor map** — Under `frontend/assets/audio/`, use `ui/` for controls, `hq/` for Bean and Hotline, `cases/` for Jail and clues, `missions/` for attempts, `rewards/` for milestones and `music/` for radio tracks. Keep lowercase hyphenated filenames. Map assets and maximum gains in `frontend/src/services/audio.ts`. Use the shared controls in `features/settings/personal.tsx` and defaults in `services/preferences.ts`.

### Dispatch and mission editing

- Dispatch → Missions contains assignments. Check **Today**, **Upcoming** and **Past**. The featured mission shows its timer and first unchecked step. Open Calendar for daily tasks and habit check-ins. Expand an item for details, corrections or timer controls.

- Open Dispatch and expand Police Report to see seven days of Field Notes. Checkmarks show days with eligible check-ins. Case History separates sample activity from dated events. The Missions filter narrows history. The shield tab returns to your assignments.
- In Missions, create a mission with an objective and two checklist steps. Use the three dots to move the second step up. Choose First step only to preview the shorter plan. Keep original cancels the change. Use just this step replaces the objective and checklist while keeping the team. Start the mission and check the step to show 1/1.
- With Ask Bean available, edit steps on an unsigned brief before saving. In the mission editor, try Simplify, Break down or Challenge, then Preview with Bean. Check the proposed timer and steps before choosing Apply draft or Keep original. Applying a draft still leaves you in the editor.
- In HQ, try two different moods to hear their cues. Turn effects down independently of the radio. Mix appears first in the radio list. The saved station stays selected.

### Integrated build handoff

The release branch is [habit-police-v3](https://github.com/Jonathan-Chan-Dawson/Habit-Police/tree/habit-police-v3). It combines the illustrated Academy and Jail, Smart Bean, the focused mission workspace and the shared audio controls. The integration checkout is `codex/v3-integration`. The earlier six passes remain planning history. Use this walkthrough when they differ from the running app.

- **Rehearsal shortcut** — Academy → Captain Focus → Training → Review plan → Start mission. The sample uses a two-minute focus timer. Open Mission sound settings, preview the effect, choose Back to mission and add 10 seconds. Check the time increases without resetting the attempt. For practice XP, use Log practice separately.
- **Verified locally** — 51 frontend tests, TypeScript, lint and 155 backend tests passed. Backend tests used a temporary PostgreSQL instance and a simulated chat model. Chrome demo checks covered the crown through tap 103 and reset, Smart Bean → File a report → discovery → original evidence, Watchlist, Manage, recruit practice, portrait selection, jailbreak, timer adjustment and mission audio controls.
- **Before release** — Verify the deployed API and migrations, authentication with two separate accounts, one consented live model call, restart and read-back, and physical phone keyboard, safe areas, accessibility and audio. Check that the demo remains usable without a visitor key. A branch push does not confirm deployment.
- **Phase 4** — Prioritize connected end-to-end tests, then durable recovery links, synced timer adjustments and paginated history. Check later suggestions against actual rated outcomes and preserve an unrated path. Retest navigation and audio on physical devices before adding more effects.

The main files are under `frontend/src/`. Start with `features/hq/` for Bean and the composer, `features/characters/` for shared profiles and rosters, `features/academy/` and `features/jail/` for department logic, `features/missions/` and `services/timer.ts` for attempts, `features/dispatch/` for history, `features/settings/personal.tsx` for Profile and Settings, and `features/session.tsx` for coordination. Keep demo fixtures in `services/demo.ts`. Check `services/connected.ts`, `api.ts` and `wire.ts` before changing contracts.

### Optional Bean gag after the walkthrough

After showing the core flow, return to HQ before selecting a mood or typing. Leave the draft and references empty, close the Hotline and keep humor on Moderate or High. Say “Even our detective gets distracted.” Tap Bean once for a wink. At 10 watch the first level light up. Stop at 30 for the sunglasses, fake mustache and “Bean? Never heard of him.” After five seconds without a tap, Bean returns to normal.

Optional live encore — Keep tapping with pauses under five seconds until the crown at 100. The crown holds for eight seconds. Extra taps advance the counter without replaying the badge. When a surprise visitor appears, open the clue and compare the colored choices. Use Maybe later to return to HQ.

| Total taps | Reaction |
| --- | --- |
| 1 | Wink |
| 3 | Laugh |
| 5 | Surprise |
| 10 | Dizzy spiral eyes |
| 15 | Star eyes |
| 20 | Undercover sunglasses |
| 25 | Fake mustache • stop here for the demo |
| 40 | Bean dozes off |
| 50 | Golden uniform and stars |
| 60 | Golden uniform • “I can see my face in my badge.” |
| 75 | Gold sunglasses |
| 90 | Gold sunglasses • “Does this crown fit over a hat?” |
| 100+ | Crown and star eyes • 8-second hold |

The gag is cosmetic. It never changes rank, habits or mission progress. Reduced motion keeps the expressions and skips the bounce.

### Devpost working copy

**Habit Police · A detective game for everyday habits**
Suggested track — AI + Education. Students often know they got distracted but struggle to identify what helped. Habit Police turns a short check-in into a case they can investigate. They can question a pattern, try a small intervention and see their own feedback beside the source. The intended benefit is a concrete next step without shaming slips. Impact has not been measured.

Expo and React Native power the illustrated interface. The existing FastAPI and PostgreSQL service uses structured AI analysis for reports. Try Real AI offers a separate current-note response. Local guidance, demo discoveries and session missions use deterministic rules. The V3 branch adds contextual drafts, grouped evidence, multi-person missions, guided local questions, linked history and recovery. Document earlier work separately and confirm which changes were made within the event window. Credit the repository contributors and disclose Codex assistance.

Check the [event page](https://forgehacks-december-2026.devpost.com/) and [rules](https://forgehacks-december-2026.devpost.com/rules) before submission. Team target December 26, 2026. Published deadline December 27 at noon Eastern.

## V4.2 daily habits

The original daily habit logic now lives in `src/features/agenda`. See the [V5 walkthrough](#v5-daily-planner) for current controls. The pure model owns goal validation, date arithmetic, snapshots and totals. The hook owns journal updates, scheduling and practice credit. The editor, calendar, meter and HQ list reuse those rules. The existing session supplies roster data, report actions and device storage. Appearance assets stay in `components/art`, with preference controls in `features/settings`.

- Open Today and choose Enlist a recruit. Set a 10-page target, a 3-page minimum, a 20-page stretch and three flexible days per week.
- Enable Light day on HQ. Log the minimum, then tap the total and change it to 20. Expect one practice day and at most one XP award. Light day expires on the next local date.
- Open Calendar, edit a past date and check the 7, 30 and 90 day totals. Blank dates are unknown. Rest is recorded separately. Past edits never file reports or earn XP.
- In Settings, switch the week start and change Bean’s humor. Check that a reload keeps these preferences. Demo progress clears on reload.
- In connected mode, journal entries and goals stay in the local profile. Use File practice for Academy credit. Calendar corrections do not change filed reports.

Run `node --test tests/*.test.mjs` from this folder. Calendar and goal regression tests live in `tests/daily.test.mjs`.
