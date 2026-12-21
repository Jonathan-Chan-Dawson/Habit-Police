# Habit Police backend

FastAPI + Postgres (Supabase) + LangChain. A report goes in, the AI finds habits, evidence adds
up, and after 3 different days the app announces a suspect or recruit that the user can promote.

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

If `check_ai` fails because the model does not support tools or `tool_choice`, set
`LLM_STRUCTURED_METHOD=json_mode` (or `json_schema`).

## Demo: "Suspect found!"

After the seed, two habits have evidence on 2 days each.

1. `POST /reports` with `{"text": "I was scrolling in bed until 1am again", "mood": 2}`.
   `newly_ready_leads` contains "Suspect found!".
2. `GET /leads?status=ready` and copy the `id`.
3. `POST /leads/{id}/promote` creates the character and its first mission.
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
   - paste `supabase/migrations/20261221000000_foundation.sql` into the SQL Editor and run it, or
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
| Ready | Evidence on 3 different days (`READY_THRESHOLD_DAYS`). |
| Dismissed | Suggested again only after 3 new days of evidence. |
| Clean day | A day with a report that does not mention the habit. Days without a report do not count. |
| Suspect | 3 clean days: contained. 7: closed. Seen again after either: jailbreak. |
| Recruit | Rank follows consecutive days: 3 private, 5 corporal, 7 sergeant. A missed day resets the streak, never the rank. The stored streak updates with the next report. |
| Safety flag | The report is saved, but adds no evidence and does not count as a clean day. |
| AI failure | `POST /reports` returns 503 and saves nothing, so the app can retry. |

`mission_update` is only a label for now. Mission results change only through their endpoint.
