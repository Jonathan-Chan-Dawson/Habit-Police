# Frontend integration handoff

Phase 1.5 keeps two separate boundaries. The running app uses [demo.ts](../frontend/src/services/demo.ts)
through [PrecinctService](../frontend/src/services/precinct.ts). The independent
[API client](../frontend/src/services/api.ts) reads the team's FastAPI routes.
No screen instantiates it. There is no automatic upload, live AI call, local persistence or fallback between modes.

## Read-only checks

Run `node --test tests/api.test.mjs` from `frontend/` with Node 24. The tests use an injected transport
and need no backend, account or credentials. For a local API follow the [backend guide](../backend/README.md).
To check connectivity from the same computer, run this from `frontend/` while the server is running.

```sh
node --input-type=module -e "import {createApi} from './src/services/api.ts'; console.log(await createApi({baseUrl:'http://127.0.0.1:8000'}).health())"
```

Supply a trusted base URL explicitly. Use HTTPS outside local development. The optional
`getAccessToken` callback must return the current user's access token per authenticated request.
Omit it only for public health checks or a dedicated local dev server. Keep service keys and AI
credentials on the server. Browser requests need an allowed CORS origin. A physical device's
localhost is the device itself. Never expose the shared dev user to an untrusted network.

## Current contract

[Backend schemas](../backend/app/schemas.py) and [routes](../backend/app/routers) define the wire format.
The client types describe the JSON and do not perform runtime validation. Before wiring a live session,
validate responses and map them in a separate service outside the screen components. Keep stable IDs
and use the backend's timestamps. Never pass private report bodies to logs.

| Client read | Endpoint | Mapping needed before live use |
| --- | --- | --- |
| `health()` | GET /health | Connectivity only |
| `reports(offset)` | GET /reports | Pages of 50, newest first. Map created_at to createdAt. |
| `readyLeads()` | GET /leads?status=ready | Keep discoveries separate from promoted characters. |
| `jail()`, `academy()` | GET /jail, GET /academy | Map kind, status, streak and rank. Keep the original server ID. |
| `character(id)` | GET /characters/{id} | Evidence and missions belong to this character. Only open missions count. |

## Decisions before Phase 2

- **Reports.** POST /reports requires text (1–5000 characters) and mood (integer 0–5).
  Agree on nullable mood before offering an optional input. Never invent a score. Send an IANA
  timezone for local-day rules. The response carries report_id and reply, not a history row.
  Preserve drafts on failure. Agree on retry deduplication and how to support local-only logging.
- **Discovery.** The service defaults to three distinct evidence days. Promotion and dismissal are
  explicit actions. Suspect promotion can create a mission. Recruit promotion currently creates none.
  Agree on optional follow-ups and corrections to automatic containment. Keep these decisions server-side.
- **Art and progression.** Select a stable portrait key independent of the display name. The backend
  provides streak and rank. XP, levels and artwork keys are demo-only. Agree on reward ownership
  before mapping them. No client-side awards or synthetic personal history.
- **Dispatch.** Agree on an aggregate mission count and case-event feed. Character detail exposes open
  and done missions with results worked, partly or didnt. No global mission or case history endpoint
  exists yet. Do not infer a complete timeline from current status.
- **Team coordination.** The independent academy-page branch uses the old flat route. Reconcile its
  components with frontend/src/app/(tabs)/academy.tsx before bringing that branch in. Avoid a second
  /academy route. Keep new UI out of this integration pass.
