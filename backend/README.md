# Habit Police backend

FastAPI + Postgres (Supabase) + LangChain. A report goes in, the AI finds habits, evidence adds
up, and the user decides whether to promote a lead. The default is three distinct days. A clear
recurring pattern or explicit confirmation can unlock an invitation after one observed day.

## V5 planner backup

Apply [the planner migration](supabase/migrations/20261228000000_planner_backup.sql) after the existing migrations before deploying the V5 backend and shared frontend. Keep the existing Supabase login and Railway API configuration. The server derives the owner from the session. The table has row security enabled and no direct client grants.

GET `/api/planner` returns the current revision and latest snapshot. POST to the same URL with that revision and the replacement snapshot. A stale write returns HTTP 409 and must fetch again. Local FastAPI uses `/planner` without the deployment prefix. Each account has one current backup, limited to 4 MB per request. There is no historical rollback. Test with `uv run pytest tests/test_planner.py` using the local test database.

## Run it locally (no Supabase account needed)

You need [uv](https://docs.astral.sh/uv/) and Docker Desktop. Run everything from `backend/`.

1. Copy the variables you need from `.env.example` into `.env`, and fill in the `LLM_*` ones.
   Keep `DEV_MODE=true`, so requests without a token act as the dev user.
2. Run:

```bash
uv sync
docker compose up -d --wait              # Postgres on port 5433
uv run python -m scripts.migrate_local   # create the tables
uv run python -m scripts.check_ai        # check the AI settings with one test call
uv run python -m scripts.seed            # reset the dev user, add 5 sample reports
uv run uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/docs to try the API. To reach it from a phone running Expo, add
`--host 0.0.0.0` and use your computer's LAN address. With `DEV_MODE=true` anyone on that
network can use the dev user.

Restart the server after any change to `.env`: `--reload` only watches the code.

### AI settings

Any OpenAI-compatible API works. We use xkiro with `qwen/qwen3.7-max:free`:

- `LLM_BASE_URL` is required. Copy it from the provider's dashboard.
- The key can be named `LLM_API_KEY` or `XKIRO_API_KEY`.
- `LLM_STRUCTURED_METHOD=json_mode` is recommended for this model. With `function_calling` it
  sometimes leaves out a required field.
- An unusable answer is retried, up to 3 attempts in total. xkiro appears to cache identical
  requests, so each retry is made slightly different.
- Calls usually take 5 to 20 seconds and sometimes over 40. Nearly all of that is waiting in
  the free model's queue, so the app shows a loading state.
- `LLM_THINKING=false` (the default) stops Qwen from thinking before it answers. The slowest
  calls we measured were the ones where it did.
- An unusable answer is not retried if it already took half of `LLM_TIMEOUT_SECONDS`.
- `uv run python -m scripts.eval_ai` sends 27 made-up messages to the real model and scores the
  habits, quotes, missions, questions and safety flag. Run it after changing a prompt or the model.

### Ask Bean

Authenticated `POST /ask` accepts `{text, mode, answers, history?, context?, style?}` and returns `{reply, question, choices, goal, minutes}`. The web client includes up to six recent exchanges and up to eight approved summaries.
It uses the configured provider without filing a report, reading stored history or updating cases.
An empty goal means there is no mission suggestion. Regular reports still go to `POST /reports`.

Apply `20261223030000_optional_mood.sql` before accepting unrated reports. Omitted and null moods stay null. Zero remains a valid rating.

### Chat with Bean

Authenticated `POST /chat` is an open conversation about the game or anything else. It accepts
`{messages: [{role: "user" | "bean", text}], case_file?: [string]}`, oldest first and ending with
the user, and returns `{reply}`. The app keeps the conversation and the server stores nothing.
`case_file` is a short summary of the player's characters, leads and open missions, without reports.

It is one LangChain model call, not an agent: the rules and the roster fit in the prompt and Bean
has nothing to change, so an agent loop would only add slow calls. Move to `create_agent` if Bean
ever needs tools. The game rules Bean explains are in `_CHAT` in `app/ai/prompts.py`. Update them,
and the demo answers in `frontend/src/services/chat.ts`, when the game changes.

### Approved mission plans

Apply migrations in filename order. After `20261223000000_officer_requests.sql`, apply
`20261223010000_approved_missions.sql`, `20261223020000_manual_characters.sql`, then
`20261223030000_optional_mood.sql`. Check the existing migration ledger before upgrading.
The chat endpoint stays read-only. It can suggest up to six steps. Only an explicit
approval submits `POST /missions` with a per-draft `Idempotency-Key` and a body like

```json
{"text":"Pack the bag","minutes":3,"start":false,"plan":{"people":[],"steps":["Pack books","Add charger"]}}
```

Use the ordered character UUIDs in `people`. All must belong to the caller.
The first is primary. An empty list creates a personal plan. The transaction
preserves the single open assignment in the original queue. Approved plans can
coexist with that assignment. Only an explicitly rated successful result can
credit the primary. Personal plans never update a character. Reports cannot
auto-complete an approved plan.

Use the existing start and result endpoints. For an approved plan only, POST to
`/missions/{id}/control/{action}` with pause, resume, cancel or skip. Cancellation
ends the attempt without completion credit. Skipping the rating on a started linked plan records
one unrated completion in Case History and grants no progress. Only a worked result credits the
primary character. Existing clean-day totals carry forward until a new sighting. The client
resolves scheduled times in the saved zone. There are no
server notifications. Start timestamps use the actual clock during playtesting.

## Demo: "Suspect found!"

After the seed, two habits have evidence on 2 days each.

1. `POST /reports` with `{"text": "I was scrolling in bed until 1am again", "mood": 2}`.
   `newly_ready_leads` contains "Suspect found!".
2. `GET /leads?status=ready` and copy the `id`.
3. `POST /leads/{id}/promote` creates the character and its missions.
4. `GET /jail` lists it, and `GET /characters/{id}` shows its evidence and missions.
5. `POST /missions/{id}/result` with `{"result": "worked"}`.

For a recruit, report a morning walk instead and look in `GET /academy`.

## Tests

```bash
uv run pytest
uv run ruff check . && uv run ruff format --check .
```

The database from `docker compose` must be running. Each run creates and drops its own database.
The AI is mocked, so no key is needed.

## Use a hosted Supabase project

Supabase is Postgres plus user accounts. You need it for real logins.

1. Create a project at https://supabase.com.
2. Create the tables, either way:
   - paste each file in `supabase/migrations/` into the SQL Editor and run them in name order, or
   - run `npx supabase init`, `npx supabase login`, `npx supabase link`, `npx supabase db push`.
3. In `.env`, set `DATABASE_URL` (from the Connect button) and `SUPABASE_URL`, and set
   `DEV_MODE=false`. Set `SUPABASE_JWT_SECRET` only if the project still uses the legacy secret.
4. The app sends the user's access token as `Authorization: Bearer <token>`.

Never run `migrate_local` or `supabase/local/auth_shim.sql` against a hosted project.

Supabase can also run fully in Docker (`npx supabase start`), but that downloads its own Postgres
and several other images.

## Rules worth knowing

| Rule | Behavior |
|---|---|
| Day | The user's local day. Send `timezone` (like `Asia/Karachi`) with each report; default UTC. |
| Ready | Evidence on 3 different days by default (`READY_THRESHOLD_DAYS`), a clear recurring pattern in the report, or explicit confirmation of a tracked lead with evidence. An invitation adds no sightings and creates no character. |
| Dismissed | Suggested again only after 3 new days of evidence. |
| Clean day | A distinct local day after the last sighting with a mission marked worked for that suspect. Unrelated reports never count. |
| Missions | Each character starts with about three. One is open at a time, and a result opens the next. After the last one, missions repeat, starting with those that did not fail. |
| Mission results | `worked` makes the day clean for a suspect and counts as practice for a recruit, once per day. `partly` and `didnt` are only recorded. |
| Suspect | 3 clean days: contained. 7: closed. Seen again after either: jailbreak. |
| Recruit | Rank follows consecutive days: 3 private, 5 corporal, 7 sergeant. A missed day resets the streak, never the rank. The stored streak updates with the next report. |
| Safety flag | The report is saved, but adds no evidence and does not count as a clean day. |
| Questions | A message that only asks something or brings up an earlier report is kept in the history, but adds no evidence, finishes no mission and is not a clean day (`counted: false`). The user can overrule this with `POST /reports/{id}/count`. |
| Asking Bean | `POST /ask` saves nothing. Save a V3 proposal explicitly with `POST /missions`. Older clients accept with `POST /characters/{id}/missions`. |
| Accepted missions | It becomes the open mission and the one it replaces goes back in the queue. If that one was already started, the answer is 409. |
| Follow-up | A reply can carry one optional question in `follow_up`. Legacy answers use `follow_up_to` once. V3 sends recent turns and respects the selected guidance depth. |
| Rate limit | When the AI provider's limit is reached the API returns 429 and saves nothing. |
| AI failure | `POST /reports` and promote return 503 and save nothing, so the app can retry. |
| Duplicate sends | Send an `Idempotency-Key` header (1–100 characters, such as a UUID) with `POST /reports`. A retry with the same key returns the first result with `Idempotent-Replayed: true` and saves nothing. The same key with a different text or mood returns 409. Without the header every POST saves a new report. |
| Portraits | Each character has a `portrait_key` chosen by the AI. Suspects: `later`, `snooze`, `cloud`, `scroll`. Recruits: `focus`, `books`, `riff`, `strong`. |

## Endpoints

| Method and path | What it does |
|---|---|
| `GET /health` | Server check, no login needed |
| `POST /reports` | Send a report: `{text, mood?, timezone?}`, optional `Idempotency-Key` header |
| `POST /reports/{id}/count` | Count a message that was wrongly read as a question. Reads it again and counts it for the day it was sent. Safe to repeat |
| `GET /reports` | Report history, newest first |
| `POST /ask` | Ask Bean: `{intent: "mission" \| "advice" \| "investigate", text, mood?, timezone?, reference?: {kind: "case" \| "recruit" \| "mission" \| "report", id}, follow_up_to?: {text, question}}`. Returns `{reply, safety_flag, follow_up, mission}` |
| `POST /chat` | Talk with Bean: `{messages, case_file?}`. Returns `{reply}` and saves nothing |
| `GET /leads?status=ready` | Habits being tracked; `status` is optional |
| `POST /characters/suggest` | Preview an AI name and portrait without saving |
| `POST /characters` | Open a file without inventing evidence or practice |
| `POST /characters/{id}/archive` or `restore` | Toggle roster visibility. Department responses include archived files for history and restoration. Progress rules stay active. |
| `POST /leads/{id}/confirm` | Confirm a recurring pattern on an owned tracking lead with evidence. Repeating confirmation adds no days. |
| `POST /leads/{id}/promote` | Create the character |
| `POST /leads/{id}/dismiss` | Dismiss the lead |
| `GET /jail`, `GET /academy` | Suspects, recruits |
| `GET /characters/{id}` | Character with its evidence and missions |
| `POST /characters/{id}/missions` | Accept a suggested mission: `{text, minutes}` |
| `GET /missions?status=open` | Missions across all characters, newest first; `status` is optional |
| `POST /missions/{id}/start` | Start the timer (`started_at`, `minutes`). Repeating it keeps the first start |
| `POST /missions/{id}/result` | `{result: "worked" \| "partly" \| "didnt", timezone?}`. Returns the mission plus `next_mission` and `character_updates` |
| `GET /events?limit=50&offset=0` | Case timeline, newest first: `opened`, `contained`, `closed`, `jailbreak`, `rank_up`, `mission_done` |

A report can also finish an open mission: when the user writes that they tried one, the AI returns
its result and `POST /reports` lists it in `missions_done`.

V3 uses POST /ask with mode, text, answers and optional reviewed context. The earlier intent and reference shape remains supported. /reports/ask is a compatibility alias.

Migration 20261223000000 is reserved for officer_requests from main. The unpublished optional_mood migration moved to 20261223030000. Dropping NOT NULL again is safe for local databases that recorded its previous filename. If a shared database recorded optional_mood under the earlier version, reconcile its ledger and verify counts_as_day before applying updates.


## V4 compatibility

Apply the existing migrations in order. V4 requires no new schema or environment variables.
Ship the API alongside the UI. Character responses include last_seen (actual evidence)
alongside last_practice (combined training credit). Mission responses expose finished_on.
Unrated completions accept an optional timezone body on the existing skip action, falling
back to UTC. Old undated attempts remain in history.

POST /reports/incident/{character_id}?timezone=America/Chicago records a confirmed
current sighting for an owned active suspect. Like POST /reports/practice/{character_id},
it uses the normal report ledger under the user lock, returns ReportResult, and rejects
a repeated observation for the same day with 409. Neither endpoint calls a model.
Avoidance and partial steps are local notes only. Guidance includes safety_flag.
Clear English historical markers suppress inferred mission results and exclude
past clauses from evidence. This guard supplements the model and cannot disambiguate
every phrase or language.


## V4.1 check-in compatibility

Practice and incident requests accept an optional Idempotency-Key up to 50 characters.
Reuse it for a retry of the same check-in. A matching owned character and operation
replay the original receipt, including across midnight. A separate observation on
the same date still returns 409. This uses the existing report ledger and lock.
No new schema is needed. The UI calls clean_days mission credits because a helpful
mission does not prove an entire day without an incident.
