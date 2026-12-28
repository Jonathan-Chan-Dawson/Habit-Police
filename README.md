# Habit Police

**Plan your day and find out what helps you follow through.** Check off habits, track a focus session or ask Officer Bean to investigate what keeps getting in the way.

[Play the demo](https://habit-police.vercel.app/) · [Watch a case unfold](https://raw.githubusercontent.com/Jonathan-Chan-Dawson/Habit-Police/main/docs/showcase/case.mp4) · [Watch Academy training](https://raw.githubusercontent.com/Jonathan-Chan-Dawson/Habit-Police/main/docs/showcase/training.mp4)

<p align="center">
  <a href="https://habit-police.vercel.app/"><img src="docs/showcase/habit-police-santa.png" width="680" alt="Santa Officer Bean above the Habit Police title as a rabbit officer chases a doughnut thief through the city"></a>
</p>

## Why we built it

You planned to study at nine. At ten, you’re still in bed. A missed checkmark tells you how the morning ended. What would help tomorrow?

We built Habit Police for the moment after a plan falls apart. Giving oversleeping a name like **Snooze Bandit** makes it a little easier to talk about. Officer Bean helps you look for clues, pick one change to try, and remember whether it helped. You decide which patterns deserve a case.

## Try the V5 planner

[Run this version locally](#run-locally). Tap the date by Bean to open today’s checklist. Choose **Month** to browse dates. Tap **Habit Police** to go home.

1. Tap **Add to today** on an empty day, or **Add** above an existing list. Enter a name, choose **Every day** or **Just once**, and tap **Add to list**. You can also choose a habit you already track.
2. Expand **Options** for individual days, reminders, goals or checklist steps. Use **I want to cut back** for a habit you want to reduce. The calendar shows your scheduled items first, followed by anything you can do anytime. Unscheduled missions stay in Dispatch until you start them.
3. Tap a circle to check something off. Expand a minutes goal to log time or start the timer. Choose **View progress** to review the last 7, 30 or 365 days. Use the settings icon to manage your list.

Choose **Detective** or **Minimal** in the menu. Both use the same progress. In Settings you can customize Minimal’s artwork, character names and colors, or turn on **Proactive coaching** for one daily suggestion in either mode.

The demo saves personal tasks locally. Sample game progress resets on reload. Signed-in accounts on the [V5 backend](backend/README.md#v5-planner-backup) can check sync status under **Calendar → Manage → Cloud backup**. [See the walkthrough and tests](frontend/README.md#v5-daily-planner).

## Explore the Compounds!

| Jail | Headquarters | Academy |
| :---: | :---: | :---: |
| [![Jail roster with Professor Later and Snooze Bandit](docs/showcase/jail.png)](docs/showcase/jail.png) | [![Officer Bean in the snowy office with Smart Bean and Today’s Shift](docs/showcase/headquarters.png)](docs/showcase/headquarters.png) | [![Academy recruits with practice buttons, ranks and streaks](docs/showcase/academy.png)](docs/showcase/academy.png) |
| Investigate habits you want to change. | Talk to Bean and plan today’s shift. | Practice habits you want to keep. |

## Try it in one minute

Open the [public demo](https://habit-police.vercel.app/) on a phone or desktop. Both walkthroughs use sample data and work without an account or API key.

### Investigate the Snooze Bandit

1. In **Jail**, open **Snooze Bandit** and choose **Ask Bean**.
2. Open the chat style picker, select **Investigate**, and send “I keep sleeping in.”
3. Choose **Low energy**, then **Explore further** and **Five minutes**.
4. Choose **Review mission**. Bean suggests putting your alarm across the room before bed. You can edit the goal, save it for later, or start the timer.

| Read the evidence | Follow a clue | Choose the experiment |
| :---: | :---: | :---: |
| [![Snooze Bandit case file showing prior evidence](docs/showcase/case.png)](docs/showcase/case.png) | [![Bean suggests moving the alarm after a low-energy morning](docs/showcase/answer.png)](docs/showcase/answer.png) | [![Mission editor with a five-minute timer and checklist](docs/showcase/mission.png)](docs/showcase/mission.png) |

[Watch the investigation · 29 seconds, silent MP4](https://raw.githubusercontent.com/Jonathan-Chan-Dawson/Habit-Police/main/docs/showcase/case.mp4)

### Train Captain Focus

Open **Academy** and tap **Log practice** under **Captain Focus**. Watch the XP bar and streak change, then return to **HQ → Today’s Shift** to find the practice in Calendar. The sample recruit starts one practice away from leveling up.

[Watch the promotion · 15 seconds, silent MP4](https://raw.githubusercontent.com/Jonathan-Chan-Dawson/Habit-Police/main/docs/showcase/training.mp4)

### Make it your own

- **File a report.** Choose **Smart Bean → File a report** and try “I kept scrolling instead of studying.” Review the suggested case and decide whether to open it. Ordinary chat stays separate from a filed report.
- **Chat with Bean.** Tap the blue speech bubble at HQ to ask how the game works or request a joke. Nothing is filed. The demo uses prepared answers until you connect live AI.
- **Plan a lighter day.** Set a reading target of ten pages with a three-page minimum. Use **Light day** when three is realistic. The calendar distinguishes rest from an unrecorded day.
- **Check the outcome.** In Dispatch, revisit a mission and record how it went. Finishing a timer alone doesn’t tell Bean whether the idea helped.
- **Find Santa Bean.** Open **Menu → Settings → Appearance & accessibility → Seasonal touches → Christmas**. The screenshots show this theme with the illustrated backgrounds enabled.

## What uses AI?

| Mode | What happens |
| --- | --- |
| Public demo | Local guidance, sample cases and practice work without credentials. Reloading resets the demo game. |
| Optional live replies | **Demo & AI** lets visitors use their own xKiro key. Vercel forwards the key, request and relevant context to the provider. The app keeps the key in memory until you disconnect or reload. Provider charges may apply. |
| Connected backend | FastAPI validates structured AI responses. PostgreSQL stores reports, evidence, character progress and mission results. The user confirms discoveries. This mode needs a configured backend and is separate from the public session demo. |

Use fictional examples for a public walkthrough. Keep API keys, private reports and judge invitation links out of screenshots, logs and commits.

## Run locally

Use Node.js 24 and npm. The sample experience starts without a database.

```sh
cd frontend
npm ci
npm run web
```

For Android or iOS, run `npm start` and use an Expo SDK 58 compatible client. For connected development, follow the [FastAPI and PostgreSQL setup](backend/README.md#run-it-locally-no-supabase-account-needed) and [frontend connection guide](frontend/README.md#connecting-hq-to-fastapi). The optional seed command resets the local demo user.

### Where to contribute

| Path | Responsibility |
| --- | --- |
| [frontend/src/app](frontend/src/app) | Expo Router screens, launch sequence and navigation |
| [frontend/src/features](frontend/src/features) | HQ, daily goals, characters, missions, Dispatch and settings |
| [frontend/src/components/art](frontend/src/components/art) | Officer Bean, portraits and seasonal artwork |
| [frontend/src/services](frontend/src/services) | Demo data, API adapters, validation and device preferences |
| [backend/app](backend/app) | FastAPI routes, AI prompts, habit rules and data access |
| [backend/supabase/migrations](backend/supabase/migrations) | PostgreSQL schema changes |
| [api](api) | Vercel functions for the public web experience |

Run these checks from `frontend/` before sharing a change.

```sh
npm run lint
npx tsc --noEmit
node --test tests/*.test.mjs
npx expo export --platform web
```

See the [frontend walkthroughs](frontend/README.md), [backend test instructions](backend/README.md) and [Vercel configuration](vercel.json) for more detail.

## Docker and Railway

The root `Dockerfile` builds one image that runs everything except the database.
The website is at `/` and the API is under `/api` (`backend/app/web.py`).

On Railway, deploy the repository root with `/api/health` as the healthcheck path.
Set `DATABASE_URL`, `SUPABASE_URL`, `DEV_MODE=false` and the `LLM_*` variables from
`backend/.env.example`. Never set `DEV_MODE=true` there: every visitor would share one
account. Apply the migrations to a hosted Supabase project first, as described in
[backend/README.md](backend/README.md).

The site is built in demo mode by default. For accounts and saved reports, set
`EXPO_PUBLIC_REPORT_MODE=shared`, `EXPO_PUBLIC_API_URL=https://<domain>/api`,
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (the publishable key, never
the secret or `service_role` key), then redeploy. These values are public and are fixed
at build time. In Supabase, set the Site URL to the deployed domain. Confirmation emails
need custom SMTP, or turn off **Confirm email** for testing.

## Team and project links

Built by the [Habit Police contributors](https://github.com/Jonathan-Chan-Dawson/Habit-Police/graphs/contributors) for ForgeHacks 2026. We used Codex to assist with development, testing and documentation.

[Project plan](https://docs.google.com/document/d/105NqBND_UaCNWaTZ34C1478aZZD6u-qulbM5dOYmzQs/edit?tab=t.0#heading=h.wik6y5lj6nqg) · [Team board](https://trello.com/b/AgYx6CG3/planning-architeture) · [Submission checklist](https://trello.com/b/IEJ9l8pY/testing-submission-stretch) · [License](LICENSE)
