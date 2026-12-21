# Phase 1 frontend integration proposal

This is a client proposal for team review. No endpoint, database table or AI behavior is assumed. The source of truth for the UI shapes is [precinct.ts](../src/services/precinct.ts). The local [demo](../src/services/demo.ts) implements both calls.

| Operation | Proposed exchange | UI behavior |
| --- | --- | --- |
| `load()` | Read the signed-in detective's `Snapshot` | Show department rosters, recent case events and reports, and count active missions only. Show retry on failure. |
| `log(text)` | Submit a nonempty draft and receive one `Report` with stable ID, original text and ISO timestamp | Preserve the draft until success. Prepend the result once. The reaction is local copy. |

## Mapping rules

- Inject the agreed adapter through `SessionProvider` in the root layout. Keep authentication and transport details outside screen components. Never bundle server credentials or log report text.
- Use stable opaque IDs across reads. Match `CaseEvent.suspectId` to a visible Jail member. Supply newest events and reports first. Use empty arrays for empty lists.
- Map artwork keys to the local portrait catalog. The key is independent of the character ID. Keep undiscovered characters out of the returned member list.
- Recruit XP is progress within the displayed level on a 0–100 scale. Mission activity comes from the service. Neither is calculated from report count.
- The demo holds new reports only in React state. Keep the demo label and isolation until a live mode, data handling and sign-in are agreed. Never silently switch to demo after a failed live request.

## Decisions to confirm with backend, AI and database teammates

1. Agree on transport, authentication, character identifiers, case stages, event ordering, pagination and XP units. Confirm how to represent archived and missing characters.
2. Agree on text limits, duplicate protection, timestamp ownership, error codes, retry rules, and retention and deletion policies.
3. Decide whether analysis is a separate opt-in call. Logging alone should never start a mission or update progress. No analysis API is called in this phase.
