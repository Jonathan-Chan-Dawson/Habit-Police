# Habit Police | ForgeHacks build guide

Unzip at the Expo project root. Keep this folder local unless the team chooses to share these references. All image paths below are relative to docs/habit-police/design/. Open overview.jpg for an index. The PNG numbers skip PDF transparency masks. These are planning references, never screen backgrounds or app assets.

## How to run

Give Astra the single launch sentence below. After each phase, review the evidence and use the next sentence with the next phase number. Use the same branch for phases 1–3. Once the interface contracts land, a teammate can work on phase 4 separately. Reserve the last day for phase 5.

> Read docs/habit-police/ASTRA.md and AGENTS.md. Execute Phase 1 only, including the shared instructions. Open the named PNGs, implement in the existing Expo project, run the app, inspect actual screenshots, fix issues and show me the result. Do not stop at a plan.

## Shared instructions for every phase

Work inside Jonathan-Chan-Dawson/Habit-Police. Check git status, local instructions, package.json, lockfile, README, src/app, src/components/app-tabs variants, theme, assets/brand and existing services. Adapt to newer work. Respect uncommitted changes. Keep Expo Router, React Native and TypeScript. Follow the installed Expo version and AGENTS.md for APIs and package commands. Preserve /welcome on web and /, /jail, /academy. Keep the existing native and web navigation strategies where practical. No second application, Vite conversion, template reset, major upgrades, push or merge.

Review each phase's named images at full size. State briefly which features you are taking from each. If file viewing is unavailable, identify the missing visual check and use the written brief. The approved interaction rules here resolve older sketches. Keep approved screens stable between phases. Keep demo data local and visibly identified. Never use invented stats as personal history. No user reports in console logs, screenshots of real users, or credentials in client code.

Keep routes thin. Share theme tokens, character art, roster rows, sheets and mission controls. Use a small number of typed modules with one state owner. Keep pure rules separate from UI and persistence. Comment non-obvious decisions, ownership boundaries and integration points. Explain why an effect exists or how an invariant is maintained. Avoid commentary on ordinary syntax. Extend existing docs. No empty architecture folders, placeholder buttons, speculative frameworks, or unrelated rewrites.

After each phase run the applicable lint, type check and tests. Start Expo web and inspect actual renders at 390×844 and 360×740, plus a desktop width. Test native where available. Report untested platforms plainly. List changed files, commands and outcomes, screenshot locations, remaining defects and the next team's integration point. Fix regressions in scope. Never claim a visual check from source inspection alone.

## Phase 1 — Make the three screens feel like one game

Implement the visual foundation with a working miniature interaction loop. Spend most of this pass on the first five seconds in HQ. A first-time user should see a character worth talking to and know where to type.

Open ref-000.png for Officer Bean, ref-003.png for proportions, ref-005.png for navy HQ and navigation, ref-006.png for expanded previews, ref-007.png for expressions, ref-009.png and ref-013.png for department palettes, ref-011.png for the compact row. Inspect existing brand art before drawing new assets.

Build one consistent dark mobile interface. Use deep ink navy near #151F31 on HQ, slightly lighter blue slate surfaces around #28374E, warm off-white text, readable muted blue-gray labels, and a clear medium-blue primary action. Jail shifts toward charcoal slate and amber. Academy shifts toward deep pine and mint. Use gold on the badge and achievements. Calibrate against the references. Favor clean shapes, strong silhouettes, restrained borders, simple rounded typography and generous empty space around the face. Avoid repeated boxes, giant marketing headings, floating gradients, filler labels, and decorative numbers. The yellow page is the document background.

HQ opens at /. Set tab order Jail | HQ | Academy with HQ selected on first launch even if Jail is first visually. Keep text labels and a clear selected state. Respect safe areas. Header has menu, centered Habit Police title and top-right mission icon with a real active count. Put settings in the menu. Two compact previews sit side by side above the officer. Tapping expands a few relevant entries with See all linking to the tab. Collapse the other preview.

Give Officer Bean the friendly, oversized portrait from ref-000. Blue peaked cap, gold star shield, rounded face, deep oval eyes with highlights, warm blush and a curved mouth. Face and hat dominate, with a small collar. Use original editable layers or suitable existing project artwork. No emoji as the officer, external hotlink, screenshot collage or miniature icon in a large circle. Aim for roughly 210–260 logical pixels at 390-wide when space permits. Animate occasional blinks and a small eyebrow lift or smile on a report. Support reduced motion. Reserve a stable line for “What’s up, Detective?” Make the expression and words change together.

Below the face give the composer a clear send affordance and placeholder “Report anything…”. Suggested chips such as Bored, Distracted, Stressed and Small win append to the draft without sending or erasing it. Disable empty submit. On submit show a short local reaction in a dismissible sheet, retain the submitted entry for the session and offer Just log it. Use synthetic demo state for this phase. No fake microphone or live AI claims. If the viewport is short, let content scroll and shrink the portrait before hiding controls. Test keyboard, large text and bottom inset.

Jail and Academy share a single-column roster. Borrow palette and prominence from the grid examples, use one row per character. Jail shows an original relevant mugshot, nickname, plain habit label, stage and chevron. Academy shows portrait, name, habit, level and XP bar. Use clear text alongside color. Seed Professor Later and Captain Focus so the app has personality. Keep The Scrollfather available for discovery. Filters, navigation, previews and dismissals work. Tapping a row opens a useful detail preview. Use a real empty state for zero missions. Hide deferred controls.

Save screenshots of HQ at rest, HQ expanded, Jail and Academy. Compare the actual renders with the references. Correct the biggest three differences in focal point, spacing, typography, contrast or alignment, then capture again. If the officer could be mistaken for a generic avatar, improve the portrait before adding features. End this phase with a runnable app and a visual review.

## Phase 2 — Connect reports to characters and missions

Open ref-020.png and ref-021.png for the response flow, ref-010.png and ref-024.png for the case file, ref-023.png for deployment, ref-027.png for Academy. Preserve Phase 1's approved visuals.

Implement one complete interaction from a free-text report to a ready mission. Define minimal shared types for Report, Suspect, Recruit, Evidence, Ability, Mission, MissionStep, MissionResult and OfficerResponse. Use stable IDs. Keep one deterministic demo adapter behind an asynchronous interface. Update docs/AI_CONTRACT.md with request, response, one valid example and error fallback. UI components consume typed results. Future backend work should change the adapter without touching layouts.

Route reports according to intent. A simple feeling may receive acknowledgement. A win can log practice. A recurring problem may propose a suspect. A request for help can go directly to a mission. Keep one primary action per sheet. Ask at most one optional question at a time when it changes the next action. Offer skip and log-only. Accept mixed case and punctuation, preserve unknown input, and avoid inventing a cause.

Implement the demo scenario “I keep scrolling instead of studying.” Suggest The Scrollfather with Confirm / Dismiss. On confirmation match or create one case. Ask “What usually gets in the way?” with Too big, Phone nearby, Not sure, Skip. Link answers as observations. A proposed trigger remains uncertain until confirmed. Let users correct or reject it. Make repeat reports update the same case.

In Jail, enable Active / Suspected / Closed, manual add, and a detail view with Overview / Evidence / Strategies. Include counts from real logs, latest discovery, available backup, a case-scoped report field, and actions for spotted urge, interrupted urge or incident. Containment and closure are user choices. No penalties for inactivity. Keep longer investigations on the detail screen.

Academy supports adding a recruit, logging practice, training and deploying. Captain Focus has Quick Start, a two-minute attempt at one homework question. Deployment attaches a meaningful step to the mission. If no recruit exists, offer a standalone step or recruit creation. Show the proposed operation, target, ability, duration and short rationale before acceptance. Save accepted missions in Dispatch and update the header count on every tab. Keep suggested missions out of the active count. Avoid duplicate entries on repeated taps. Verify dismissal, duplicate reports, missing recruit, and the successful path.

## Phase 3 — Complete the demo and prove memory

Open ref-008.png, ref-025.png and ref-026.png. Use ref-002.png only for optional recovery. Finish the working local demo before adding cloud dependencies.

Build a dispatch sheet and full-screen Operation First Move. Use a clean circular countdown, one dominant action and a short editable checklist. Put phone aside, open assignment, attempt one question. Allow start, pause, resume, simplify, change duration, try another, skip and finish early. Keep progress across navigation and restarts using a compatible persistence adapter. Derive remaining time from timestamps and paused duration. Never let a timer alone mark a task as helpful. A clearly labeled demo shortcut may shorten the timer for recording.

At a meaningful checkpoint, offer Easy / Difficult / Still stuck. Easy offers continuation, Difficult reduces the first step, Still stuck offers another strategy or rest. Debrief separately on completion and helpfulness (Yes / Somewhat / No / Skip). Keep feedback optional. Save one result and award practice XP once per completed attempt. Make retries idempotent. A completed but unhelpful attempt still counts as practice. A skipped rating is unknown. Show how the same result affected the suspect and recruit, using the paired layout in ref-026. Let users save a helpful action as a reusable ability.

Persist an isolated demo profile and provide confirmed Reset demo without deleting guest data. On a repeat scrolling report after reload, retrieve the recorded strategy and mention why it is offered. When prior feedback was negative, suggest something different. Never insert a success claim into fixture dialogue. Provide clear empty, offline and error states. Add a minimal Records view. If time remains, add Call for Backup (situation, available time, one action) and user-confirmed Jailbreak after containment. Keep previous evidence and XP.

Test the entire path, including reload, double completion, timer pause, skip and negative feedback. Write docs/DEMO.md with reset, exact input, expected changes, fallback and a 90-second walkthrough. Include run commands, file ownership and service replacement instructions in README. Capture mission and debrief screens.

## Phase 4 — Live AI and persistence integration

Open ref-019.png, ref-020.png and ref-022.png. Inspect the actual agreed backend and Phase 2 contract before implementation. Keep the local demo independently runnable. Use one server-side AI coordinator with only relevant case context, user-approved connections and past outcomes. Keep provider credentials server-side. Validate structured responses, allow only supported actions, verify referenced IDs belong to the current user, and keep progression arithmetic and trusted writes in application code. Never let model text change XP, close a case or invent evidence. Avoid diagnoses, blame and intrusive questions.

Use the team's existing backend when present. If cloud setup is unavailable, implement the typed adapter, local contract tests and configuration instructions. State what remains unverified. Never silently switch a live request to fabricated AI output. Handle timeout, malformed data, retries and user cancellation. Preserve drafts. Keep demo and real records separate. Test that two users cannot access each other's data before enabling shared storage. Coordinate schema changes with teammates. No production deployment or destructive migrations in this pass.

## Phase 5 — Judge rehearsal and polish

Freeze features. Run a clean launch, empty guest, seeded demo and repeat session. Check HQ keyboard and safe areas, long names, roster overflow, timer background/resume, accidental double taps, screen reader labels, reduced motion, contrast and web layout. Use representative screenshots from phases 1–3 for comparison. Fix actual issues, preserve working layouts and rerun checks. Capture representative before/after screenshots and give a concise defect list. Verify /welcome still opens HQ and a fresh checkout can run the documented demo.

Rehearse the story in 90 seconds. Report the problem, approve the suspect, choose a recruit, act, rate the result, then report again after relaunch. End on the Officer recalling the user's own result. Record a second take with negative feedback to prove adaptation. Identify exactly which steps use live AI and which use demo fixtures. If time is tight, cut friends, voice, relationship maps, advanced analytics and multi-suspect missions first.

## Targeted rescue prompt if HQ still looks generic

Open ref-000.png, ref-003.png and ref-005.png beside the latest actual HQ screenshot. Keep routing, data, services and all behavior unchanged. Identify the three largest visual discrepancies. Fix only the portrait, layout, typography or color tokens responsible. At a glance the face should be the focal point and the report box should be the obvious next action. Remove generic dashboard copy and redundant panel boundaries. Render at both phone widths, correct clipping and show before/after evidence. Do not redesign the rest of the app.
