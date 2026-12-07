# Build: Design & Architecture

> What the app is, how it is put together, and why. For how to *work* on it (commands, push procedure, testing, workflow rules) see [CLAUDE.md](CLAUDE.md). For setup and a quick overview see [README.md](README.md).

**Contents**
[Overview](#overview) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Code layout](#code-layout) · [Data model](#data-model) · [Progression engine](#progression-engine) · [Workout flow](#workout-flow) · [AI coach](#ai-coach) · [Authentication](#authentication) · [Databases and environments](#databases-and-environments) · [Mobile](#mobile) · [Conventions](#conventions) · [Key decisions](#key-decisions)

---

## Overview

**Build** (formerly "5/3/1 Tracker") is a multi-user workout tracker built around Jim Wendler's **5/3/1**, plus pyramid, reverse pyramid, straight-set, timed-set and bodyweight progressions. Users define exercises, group them into **templates** (workout days), log **target vs. actual** sets, and watch their training max advance automatically. A **calendar** shows history and an **AI coach** answers questions and can add exercises.

| | |
|---|---|
| **Users** | Many; each user's data is fully isolated. Sign-in is Google only. |
| **Rendering** | Cache Components is on. App pages are partially prerendered: a static frame is built ahead of time and everything per-user is rendered on request and streamed in. `/overview` is fully static, and API routes are dynamic. What is cached is listed in [decision 2](#key-decisions). |
| **Backend** | None separate: Next.js server components and server actions run on Vercel and talk to Postgres. |
| **Primary device** | Phones, used mid-workout (see [Mobile](#mobile)). |

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (phone-first PWA shell)"]
        UI["React 19 UI<br/>server-rendered HTML + client components"]
        LS[("localStorage<br/>unfinished-workout drafts")]
    end

    subgraph Vercel["Vercel (Next.js 16 App Router)"]
        Pages["Server components<br/>(pages: read via lib/data.ts)"]
        Actions["Server actions<br/>(lib/actions.ts: all writes)"]
        Chat["POST /api/chat<br/>(coach stream)"]
        AuthJS["Auth.js v5<br/>(Google, JWT session)"]
        Engine["lib/531.ts<br/>pure progression engine"]
    end

    DB[("Neon Postgres<br/>Drizzle + HTTP driver")]
    Google["Google OAuth"]
    Gateway["Vercel AI Gateway<br/>(free models only)"]
    GitHub["GitHub Issues API"]

    UI -- "navigate / forms" --> Pages
    UI -- "mutations (POST)" --> Actions
    UI -- "useChat stream" --> Chat
    UI <--> LS
    UI -- "sign in" --> AuthJS --> Google
    Pages --> DB
    Actions --> DB
    Pages --> Engine
    Actions --> Engine
    Chat --> Engine
    Chat --> Gateway
    Actions -- "in-app issue form" --> GitHub
```

Reads happen in server components and writes in server actions, each checking the signed-in user before any database call. Both reads and writes call the **pure** progression engine so the numbers a user sees and the numbers that get saved cannot drift apart.

```mermaid
flowchart TB
    Repo["GitHub repo"] -->|push to <code>preview</code>| PrevDeploy["Vercel Preview deployment<br/>workout.dev.swvercel.io"]
    Repo -->|merge PR to <code>main</code>| ProdDeploy["Vercel Production deployment"]
    PrevDeploy --> PrevDB[("Neon branch: preview")]
    ProdDeploy --> ProdDB[("Neon branch: production")]
    PrevDeploy -.->|test-user login enabled| TU["Test user"]
```

---

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16** (App Router, React 19, Tailwind 4) | This Next.js differs from older versions: read `node_modules/next/dist/docs/` before using unfamiliar APIs. `params` and `searchParams` are Promises. `cacheComponents` is **on** (partial prerendering of the `AppShell` frame). |
| Database | **Neon Postgres** via **Drizzle ORM** + `@neondatabase/serverless` | HTTP driver, so there are **no interactive transactions**; use `db.batch([...])` for atomic multi-statement writes. |
| Auth | **Auth.js v5** (`next-auth@beta`), Google only, JWT sessions | `src/auth.ts` upserts a `users` row on first sign-in and stores our own `users.id` in the token. Requires a verified Google email. |
| AI | **Vercel AI SDK 7** (`ai`, `@ai-sdk/react`) through **Vercel AI Gateway** | Plain `provider/model` strings. Only zero-priced models are used. |
| Runtime | **Node 26** (`.nvmrc`) | Next 16 and the AI SDK need Node >= 22. |
| Hosting | **Vercel**, deployed via the GitHub integration | Project `swvercel/calisthenics-tracker`. |

---

## Code layout

```text
src/
├── auth.ts                    Auth.js config (Google, JWT, user upsert, test-user provider)
├── db/
│   ├── schema.ts              Drizzle schema
│   └── index.ts               Neon client
├── lib/
│   ├── 531.ts                 PURE progression engine (schemes, advance, projection, jokers, straight-set rule)
│   ├── 531.test.ts            engine tests (vitest)
│   ├── progressionLadders.ts  hard-coded calisthenics progressions (no model call needed)
│   ├── data.ts                read queries, all scoped by userId; requireUser()
│   ├── actions.ts             "use server" actions (exercise/template/profile CRUD, completeSession, coach helpers)
│   ├── exercises.ts           insertExercise(): shared by the form-adjacent code and the coach tool
│   ├── session.ts             Exercise -> SessionExercise view model for the workout form
│   ├── format.ts              number / seconds / set formatting (fmtSetValue, fmtSeconds, ...)
│   └── testLogin.ts           gate for the non-production test-user provider
├── ai/                        coach agent, system prompt, models, next-progression suggester
├── app/
│   ├── api/chat/route.ts      coach streaming endpoint (auth required)
│   ├── api/yt-thumb/[id]/     immutable-cached YouTube thumbnail proxy
│   ├── api/youtube-search/    signed-in video search (YouTube Data API) or pasted-link lookup (oEmbed)
│   ├── admin/catalog/page.tsx exercise library admin (ADMIN_EMAILS only)
│   ├── issues/page.tsx        in-app issue form -> GitHub issue + issue_reports row
│   └── */page.tsx             dashboard, exercises, templates, session/[templateId], workout/[id],
│                              calendar, progress, coach, settings
└── components/                AppShell/Nav, ExerciseForm, ProgressionFields, WorkoutForm,
                               TemplateForm, CycleProgress, ProgressChart, CoachChat,
                               ProgressionFaq, GetStartedDiagrams (/get-started), ProgressionTip (form tooltip)
scripts/
├── check-free-models.ts       verifies the coach's models are still priced at 0
└── smoke-live.sh              post-push smoke test of the live preview
```

### Page rendering with `AppShell`

**Summary:** pages render inside `<AppShell>`, which serves a prerendered frame at once and streams in everything per-user.

**The render-prop contract**

- Pages use `<AppShell>{({ userId, user }) => ...}</AppShell>`.
- `AppShell` reads the user id from the session cookie (JWT, no database).
- It starts loading the user row **without waiting for it**, and passes the page `userId` plus `user` (a Promise of the row).
- A page starts its queries with `userId` and awaits `user` in the same `Promise.all`, so the user lookup and the first queries overlap (about one database round trip saved per page).
- A missing user row redirects.
- Server actions use `requireUser()` (id + row) instead.

**Streaming order** (`cacheComponents` on, with `partialPrefetching` as Next recommends alongside it)

1. `AppShell` is a synchronous component. Its outer `<Suspense>` fallback (the user-less nav plus a page skeleton) is the **static shell**, prerendered at build time and served immediately (`x-nextjs-postponed`).
2. `ShellBody`, behind that boundary, reads the session cookie.
3. The nav and the page body then stream in, each through its own boundary, as their data resolves.

**Rules for request data**

- Never read `params`, `searchParams`, `cookies()` or `usePathname()` outside a `<Suspense>`.
- Pages read `params`/`searchParams` inside the render function, so the page component is not `async`.
- `BottomNav` uses `usePathname()`, so it sits in its own boundary.

**Redirects and the landing page**

- The shell is sent before the session is read, so an unauthenticated visitor gets the shell with a redirect delivered in the stream, not an up-front 307. No user data is in the shell.
- The landing page does the same for signed-in users.
- Its test-login form is rendered at request time (`await connection()`), so a build-time vs runtime env difference can never cause a hydration mismatch.

---

## Data model

```mermaid
erDiagram
    users ||--o{ exercises : owns
    users ||--o{ templates : owns
    users ||--o{ sessions : logs
    users ||--o{ workout_drafts : autosaves
    users ||--o{ issue_reports : files
    exercises ||--o{ exercise_videos : "how-to videos"
    templates ||--o{ template_exercises : "ordered by position"
    exercises ||--o{ template_exercises : "appears in"
    sessions ||--o{ workouts : contains
    exercises ||--o{ workouts : "performed as"
    workouts ||--o{ workout_sets : has

    users {
        uuid id PK
        text google_sub UK
        text unit "lb or kg"
        real rounding
    }
    exercises {
        uuid id PK
        text category "upper lower other bodyweight"
        text progression "531 pyramid reverse_pyramid straight_sets duration reps"
        real training_max
        real increment
        int block_number
        int current_cycle
        int current_week "4 is deload"
        bool archived
    }
    workouts {
        uuid id PK
        int block_number "snapshot"
        int cycle "snapshot"
        int week "snapshot"
        real training_max "snapshot"
    }
    workout_sets {
        text kind "main or joker"
        real target_weight
        int target_reps
        real actual_weight
        int actual_reps
        int rest_seconds
    }
```

| Table | Purpose |
|---|---|
| `users` | `google_sub` (unique), email, name, image, `unit` (lb\|kg), `rounding` (weight rounding increment). |
| `exercises` | A user's exercises, with their progression settings and position. See [Exercise columns](#exercise-columns). |
| `templates`, `template_exercises` | Named groups of exercises, ordered by `position`. `templates.archived` hides a template from the dashboard and from Start (the session page 404s and `completeSession` refuses); archived templates are listed and restored at `/templates/archived`. `templates.warmupId` optionally points to a saved warm-up (`ON DELETE SET NULL`). |
| `warmups` | A user's reusable warm-up checklists: `name` and `items` (one per line, max 20 of 100 chars, parsed by `src/lib/warmup.ts`). Managed at `/templates/warmups`; editing one changes every template that uses it. |
| `sessions` | One training day (optionally from a template), `performed_on` date, `duration_seconds` from the workout timer. |
| `workouts` | One exercise within a session. **Snapshots** `block_number`, `cycle`, `week` and `training_max` at the time it was done. |
| `workout_sets` | `kind` (main\|joker), target weight/reps, `is_amrap`, actual weight/reps, `rest_seconds` (rest chosen after the set; null if none). |
| `workout_drafts` | The autosaved in-progress workout (server-side copy of the browser draft). |
| `exercise_catalog` | **Global** library of default exercises. See [Exercise library](#exercise-library). |
| `exercise_catalog_videos` | How-to videos on a library entry (`youtube_id`, `title`). Copied into `exercise_videos` when a user creates an exercise from that entry (hidden `catalogId` field); later library changes do not touch existing exercises. |
| `exercise_videos` | YouTube how-to videos attached to an exercise (`youtube_id`, `title`; unique per exercise). Shown on the exercise page as click-to-play players. |
| `issue_reports` | Rows created by the in-app issue form, alongside the GitHub issue. |

### Exercise columns

| Group | Columns |
|---|---|
| Type | `category`, `progression` |
| Weight | `training_max`, `starting_tm`, `increment` |
| Position | `block_number`, `current_cycle`, `current_week` (**4 = deload**), `cycles_per_block` |
| Times per week (5/3/1-type only) | `sessions_per_week` (how often it is done each week), `week_sessions_done` (how many are done so far this week) |
| Sets | `set_count`, `rep_target` (straight sets, duration, bodyweight; for duration it is target **seconds**) |
| Growth | `duration_increment` (added to the target after a successful week: seconds, or reps for weightless straight sets) |
| Options | `jokers_enabled`, `next_progression` (bodyweight: the harder variation to move on to), `archived` |
| Tags | `body_parts` (text[], default empty) |

- **Archiving:** archived exercises can be restored from the Exercises page.
- **Reset progression:** returns position and training max to the start, keeping history.
- **Body-part tags:** `chest`, `back`, `shoulders`, `arms`, `legs`, `core`, `full_body` (`src/lib/bodyParts.ts`). Set in the exercise form and used by the Exercises screen filter (`?part=` query params, any-of match).

### Exercise library

**Summary:** `exercise_catalog` is the one global table, so it is the one exception to `userId` scoping.

- **Columns:** name, category, suggested progression and sets/reps, and `body_parts` tags. No training max.
- **Management:** admins edit it at `/admin/catalog`.
- **Creating an exercise:** a user's own `exercises` row is created from an entry when they set it up.
- **Tags:** same keys as `exercises.body_parts`; the starter set is tagged in `src/lib/catalog.ts`. An entry's tags pre-fill the form's checkboxes, and later library edits don't change existing exercises.

### Design rules

- **Nothing is deleted.** Users *archive* exercises (`archived = true`) so history stays intact.
- **History is self-contained.** Workouts snapshot their own training max and position, so editing or re-typing an exercise never rewrites the past.
- **Changing progression type** (edit form, including to/from bodyweight) keeps all logged workouts, resets `block_number` / `current_cycle` / `current_week` to 1/1/1, sets `starting_tm` and `training_max` to the entered value, and applies the form's sets/reps/increment. Moving to bodyweight zeroes TM and increment.
- **Every query is scoped by `userId`**, and server actions verify ownership of any id received from the client.
- **Schema changes** are additive where possible (nullable or defaulted columns; no drops, renames or type changes). See [Databases and environments](#databases-and-environments).

---

## Progression engine

All of it lives in `src/lib/531.ts` as **pure functions** (no I/O), covered by `src/lib/531.test.ts`.

**Shared cycle structure (all weighted types):** 3 build weeks, then after `cycles_per_block` cycles a deload week (week 4), then a new block begins.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> W1
    W1: Week 1
    W2: Week 2
    W3: Week 3
    D: Deload (week 4)
    W1 --> W2
    W2 --> W3
    W3 --> W1: next cycle (TM + increment)
    W3 --> D: last cycle of block
    D --> W1: new block
```

| Type | Scheme | How the weight moves |
|---|---|---|
| **5/3/1** | 65/75/85 ×5+, 70/80/90 ×3+, 75/85/95 ×5/3/1+, deload 40/50/60 ×5 | TM rises by `increment` after each 3-week cycle. Joker sets (5/3/1 only) are suggested in +5% steps above the top set. |
| **Pyramid / reverse pyramid** | Fixed percentage tables per week | TM rises per cycle like 5/3/1. |
| **Straight sets** | sets × reps (default 5×5) at the working weight (`training_max`), deload at 60% | **Performance-driven**, no automatic bump: after a non-deload week the weight rises by `increment` only if the target reps were hit (at the target weight or heavier) on **>= 50% of sets** (`evaluateStraightSets`). |
| **Duration (timed sets)** | Same as straight sets, but `rep_target` and every set's reps are **seconds** | After a successful week the weight rises (if weighted) and the target rises by `duration_increment` (if set). Weight is optional: `training_max = 0` means no weight. |
| **Bodyweight** | Weightless straight sets or duration (`category = bodyweight`, `training_max = 0`, `increment = 0`) | Only the target grows (`duration_increment` doubles as reps or seconds added). Offered as the only two types for bodyweight in the form; the coach's `addExercise` creates weightless straight sets. |
| **Legacy "just reps"** | `progression = reps`: no weights, TM, schedule or cycle tracking | The user decides when to move on. No new ones are created, but existing ones keep working and can be edited into the types above. |

### Times per week

Applies to 5/3/1, pyramid and reverse pyramid.

- `sessions_per_week` (1-7, default 1) is how many times an exercise is done each week.
- Every session in a week uses the same rep scheme (e.g. both days are the 5s week).
- `advance()` only moves the session counter (`week_sessions_done`) until the last session of the week, then advances the week and resets the counter.
- The deload week follows the same rule, and the training max still rises only when the 3-week cycle finishes.
- Straight and timed sets are performance-driven and always use 1.
- `completeSession` includes the in-week count in its stale-submission check, so the second session of a week is never mistaken for a double submit.
- Workout drafts are keyed with the count (only when non-zero).

### Explaining the types to users

**Summary:** one source of text and diagrams generated from the engine.

- `src/lib/progressionInfo.ts` holds, per type: what the sets look like, how it progresses, when to choose it, the trade-off, and verified links to Wendler's own site.
- It feeds the FAQ and "which should I pick" guide on **How to get started** (`/get-started`, `ProgressionFaq`; the dashboard only shows a banner linking to it).
- It also feeds the info tooltip beside the "Progression type" select (`ProgressionTip`, on the weighted and bodyweight forms).
- The page's bar diagrams (`GetStartedDiagrams`: `SetBars`, `CycleWave`) are generated from `weekScheme()`/`WEEK_SCHEMES`, so they follow the engine automatically.
- Keep the wording in sync with the table above when a type's rules change.

### Helpers

`isStraightLike()` groups straight sets and duration; `isWeightless()` identifies straight-like exercises with no weight. Format timed values with `fmtSeconds` / `fmtSetValue`.

**Rounding and estimates**

- Always call `effectiveRounding(user.rounding, ex.increment)` (not `user.rounding` directly) for an exercise's weights, so increases finer than the profile rounding (e.g. +0.5 with rounding 5) are not rounded away.
- All weights go through `roundWeight(value, rounding)`.
- 1RM estimates use **Epley**.

---

## Workout flow

```mermaid
sequenceDiagram
    actor U as User
    participant F as WorkoutForm (browser)
    participant A as completeSession (server action)
    participant E as Engine (531.ts)
    participant DB as Neon

    U->>F: open /session/[templateId] or /workout/[id]
    F-->>U: targets from engine, "Doing it" per exercise, optional jokers
    loop while training
        F->>F: autosave draft to localStorage (and rest timer, workout timer)
    end
    U->>F: Complete workout
    F->>A: submit (onSubmit + startTransition)
    A->>A: requireUser(), verify ownership, check week/cycle still match
    A->>E: advance() each exercise, evaluate straight sets
    A->>DB: db.batch: insert session, workouts, sets + update exercise state
    A-->>U: redirect to calendar for that date (?saved=1 clears drafts)
```

`/session/[templateId]` and `/workout/[id]` render `WorkoutForm`: one block per exercise, a "Doing it" checkbox and optional jokers. On completion, `completeSession`:

- validates ownership;
- checks that the submitted week/cycle still matches (a **stale / double-submit guard**, not applied to legacy bodyweight);
- writes everything in **one** `db.batch`, so a workout and its progression change are atomic.

### Last time

- Each exercise block shows the sets from the most recent workout of that exercise: weight, reps (or seconds), the date and the program week.
- "Most recent" is by workout date, then save time. With several sessions a week it can be an earlier session of the same week.
- Sets saved without reps show `–`.
- `getLastWorkouts()` loads it for all of a page's exercises (including addable ones) in two queries, scoped by `userId`.

### Warm-up

- The saved warm-up attached to a template renders as a checkbox list (`warmup_<i>`) at the top of its workout form.
- The ticks are plain form fields, so they ride in the autosaved draft and survive a reload or device switch.
- `completeSession` ignores them: nothing about the warm-up is stored in history, and the items are not exercises.

### Ad hoc exercises

**Summary:** a template workout can take extra exercises, and optionally add them to the template.

- **Adding:** on `/session/[templateId]` the form offers the user's other active exercises ("Add an exercise to today's workout").
- **Behavior:** added exercises are ordinary blocks (same stale guard and progression), sent as `extraId` fields.
- **Drafts:** the draft key stays that of the template's own exercises, so adding one doesn't orphan the saved draft or timer. The added ids ride inside the draft as `__extra`.
- **Updating the template:** on Complete, if any added exercise is ticked, the form asks whether to add it to the template. "Add to template and complete" sends `addToTemplate=1`, and `completeSession` appends the logged ones to the end of `template_exercises` in the same `db.batch` (skipping any already there).

---

## AI coach

```mermaid
flowchart LR
    CC["CoachChat<br/>(useChat)"] --> R["POST /api/chat"]
    R --> Ag["ToolLoopAgent<br/>max 6 steps, 4000 tokens,<br/>reasoning: low, last 40 messages"]
    Ag --> M["AI Gateway<br/>reflection/beam-free<br/>fallback nvidia/nemotron-3.5-lightning-free"]
    Ag --> T1["listExercises"]
    Ag --> T2["calculateTrainingMax"]
    Ag --> T3["projectProgression"]
    Ag --> T4["addExercise<br/>(requires user approval)"]
```

- **Endpoint:** `/coach` (client `CoachChat`, `useChat`) calls `POST /api/chat`, which uses `createAgentUIStreamResponse` with a per-request `ToolLoopAgent` (`src/ai/coach.ts`).
- **Rendering replies:** markdown (`react-markdown` + `remark-gfm`, styled by the `.md` class in `globals.css`). Raw HTML is not rendered, so model output can't inject markup. The user's own messages stay plain text.
- **Prompt:** `COACH_PROMPT` in `src/ai/prompt.ts` states the coach's role and tasks; `src/ai/coach.ts` appends the tool-usage notes. `src/ai/suggest.ts` uses `COACH_PROMPT` as its system prompt too.
- **No citations:** the prompt deliberately does not ask for sources. Without web search the models cited references that don't exist; revisit when moving to models that support web search.
- **Deterministic math in code, not the LLM:** `calculateTrainingMax` and `projectProgression` call the same engine the app uses.
- **Human in the loop:** `addExercise` requires approval (`toolApproval`); the UI shows an *Add it / Cancel* card.
- **Free models only** (`src/ai/models.ts`). Avoid `reflection/beam` (price varies by provider); `npm run check:models` guards this. Free models have no data-retention guarantees, so sensitive data stays out of prompts.
- **Reasoning-model caveat:** thinking tokens count against `maxOutputTokens`; a low cap yields an empty answer (`finishReason: "length"`). Keep the cap high and `reasoning: "low"`.
- AI Gateway auth is automatic via the Vercel OIDC token; the team has a card on file, so the coach works.

### Next-progression suggestions

- `src/ai/suggest.ts` returns the next harder variation of a bodyweight exercise (e.g. Pike HSPU → Elevated pike HSPU).
- **Hard-coded ladders first** (`src/lib/progressionLadders.ts`): HSPU, planche, front lever, pistol squat and muscle-up. A name on a ladder needs no model call; the last step has no suggestion. Only exact steps and listed spellings match.
- **Model fallback:** any other name is sent to the same models as the coach.
- Used by the exercise form (automatically when the name is entered, or via "Ask coach") and the exercise page.
- For every bodyweight type (straight sets, timed sets, legacy reps), `moveToNextProgression` archives the exercise, creates the next variation with the same type and targets, and swaps it into templates.

---

## Authentication

- **Google only**, **JWT sessions** (no session table). `src/auth.ts` upserts a `users` row on first sign-in and puts our own `users.id` in the token as `session.user.id`. A verified Google email is required.
- **Test-user provider** (non-production only): a Credentials provider `test-user` (`src/auth.ts`, `src/lib/testLogin.ts`), shown on the landing page only when `testLoginEnabled()`: `ENABLE_TEST_LOGIN === "true"`, `TEST_USER_PASSWORD` set, **and** `VERCEL_ENV !== "production"`. It is refused in Production even if the flag is wrongly set.
- The test user is a normal `users` row (`google_sub = local-test-user`, email `test-user@example.invalid`) in whichever database the deployment uses (the Neon preview branch). This lets automated smoke tests sign in without a Google account.

---

## Databases and environments

| Environment | Vercel env | Neon branch | Test login |
|---|---|---|---|
| **Production** | Production | `production` | disabled |
| **Preview** | Preview (`workout.dev.swvercel.io`) | `preview` (persistent) | enabled |

- **Region:** the Vercel functions run in `iad1` (N. Virginia) and both Neon branches are in AWS `us-east-1`, so they are in the same region and each query is a short hop. Keep them together: if either moves, move the other (Vercel project setting *Function Region*, or `regions` in `vercel.json`).
- `DATABASE_URL` is set separately per Vercel environment, so preview deployments and local dev against the preview branch never touch production data.
- Production receives a schema change **only** as part of creating/merging the PR from `preview` that requires it; the schema is applied before the code that uses it is deployed.
- The preview branch can drift from production; it can be reset from production in the Neon console (this discards its data).
- Operational steps (connection strings, the push procedure, approvals) live in [CLAUDE.md](CLAUDE.md).
- A public one-page summary of all this is at `/overview` (no sign-in; static content condensed from README.md, design.md and CLAUDE.md; update it when they change).

### Rollback

- **Code:** promote the previous good Production deployment in Vercel (Instant Rollback, or the CLI rollback command); no rebuild is needed.
- **Schema:** changes are additive and applied before the code that uses them, so older code keeps working against the newer schema. There are no down-migrations.
- **Data:** a code rollback does not roll data back. If data is affected, restore from Neon (the history window depends on the plan).
- **Otherwise:** fix forward by reverting on `preview` and opening a new PR.

---

## Mobile

Workouts happen on a phone in the gym, so the UI is phone-first.

- **Inputs:** `.input` is 16px below `sm` (iOS zooms smaller fields); `.btn` / `.btn-ghost` / `.btn-icon` are 44px tall on phones; weight and rep fields set `inputMode`.
- **Navigation:**
  - From `md` up, `Nav` shows links, with "Get started" first.
  - Below that, `BottomNav` (fixed tab bar + "More" sheet) is used, with `pb-28` on `<main>` and `.safe-bottom` for the home indicator. The viewport uses `viewport-fit=cover`.
  - On every screen size the signed-in name/avatar is a `UserMenu` dropdown (Profile, Sign out); there is no separate Profile tab or header Sign out button.
  - The admin-only library link is a "Library" button on the Exercises page, not in the nav.
- **Workout form resilience:** `WorkoutForm` saves an unfinished workout to `localStorage` (`wf:` keys, 36 h expiry) with a Restore/Discard banner, shows an offline banner, and keeps entries on a failed save (it submits via `onSubmit` + `startTransition`, not `<form action>`, which would reset the fields). `ClearWorkoutDrafts` clears drafts after a save.
- **Back links:** sub-screens of Templates and Exercises (new, edit, exercise detail, library) start with `<BackLink>` ("← Back to templates/exercises") so the browser back button is never needed.
- **Templates:** reordering uses pointer-event dragging (works on touch) plus up/down buttons; native HTML5 drag and drop is not used.
- **Calendar:** dots on phones and exercise chips from `sm`; wide tables have stacked-card versions for phones.

### Branding and PWA

- **Name and logo:** the app is called **Build**. The logo is a stack of Olympic bumper plates on a near-black tile:
  - green 10, yellow 15, blue 20, red 25;
  - same width, each thicker than the one above, for progression;
  - the red plate stands out (orange stays the in-app accent).
- **One definition:** `src/lib/brand.ts` (name, description, colours, plate geometry) feeds the in-app `Logo`/`Brand` components, the manifest and metadata, the tab icon (`src/app/icon.tsx`, replacing `favicon.ico`) and the app icons.
- **PWA:** `src/app/manifest.ts` and generated icons at `/pwa-icon/[size]?v=N` (180, 192, 512).
- **Icon caching:** the route is served `immutable` for a year, so bump `ICON_VERSION` in `src/lib/brand.ts` whenever the logo changes, or iOS and the CDN keep the old image.
- **Offline:** there is **no service worker**, so no offline loading and no offline submit queue.

---

## Conventions

- Every query is scoped by `userId`; server actions call `requireUser()` first.
- Mutating server actions call `revalidatePath("/", "layout")` and then `redirect(...)`. (`revalidatePath` clears the client router cache.)
- Calendar months and "today" use **UTC on the server**; the workout form defaults its date to the browser's local date.
- Don't write AI SDK code from memory: check `node_modules/ai/docs/` (v7 differs from older versions, e.g. `isStepCount`, `toolApproval`, `createAgentUIStreamResponse({ uiMessages })`).
- History is **bounded**. Don't add per-exercise or unbounded history queries to pages. The Progress page:
  - loads every exercise's history in two queries (workouts, then the sets of the retained workouts);
  - keeps only the latest 50 workouts per exercise, and the chart covers those;
  - shows the latest 10 rows with a "show more" link (`?all=<exerciseId>`).
- Tailwind component classes (`.card`, `.btn`, `.btn-ghost`, `.input`, `.label`, `.th`, `.td`) live in `src/app/globals.css`.

---

## Key decisions

| # | Decision | Why |
|---|---|---|
| 1 | **Server components and server actions instead of a data API** | Pages read the database on the server and every write is a server action, so there is no REST/GraphQL layer for exercises, workouts or templates to build and secure. The few API routes that exist (coach chat, video search, thumbnails, sign-in) serve streaming and external services, not app data. The signed-in user is checked before any database call, and ownership checks live in one place. |
| 2 | **Partial prerendering of the shell** (`cacheComponents` on) | The static frame (the `AppShell` nav and skeleton, or the landing page's fixed content) is prerendered and served immediately, and everything user-specific streams behind `<Suspense>`. `/overview` has no per-user content and is fully static. The responses cached with an immutable one-year header are `/api/yt-thumb/<id>` (decision 14) and the generated app icons, `/pwa-icon/<size>?v=N`, which are the same for everyone. |
| 3 | **Neon HTTP driver + `db.batch`** | Works well with serverless; atomic multi-statement writes without interactive transactions. |
| 4 | **Pure progression engine** | One source of truth for the UI, server actions and the coach; trivially unit-testable. |
| 5 | **Workouts snapshot TM, cycle and week** | History is stable even when an exercise is edited or changes progression type. |
| 6 | **Archive, never delete** | Preserves history and calendar/progress data. Archiving asks for confirmation and can be undone from the Exercises page. |
| 7 | **Performance-driven straight/timed sets** | Weight or target only rises when the user earns it (>= 50% of sets hit). |
| 8 | **One shared cycle/deload structure for all types; optional sessions per week** | Calendar, block tracking and progress views work identically for every progression. A weekly session counter lets an exercise repeat the same week's scheme when it is trained more than once a week. |
| 9 | **Google-only auth + JWT sessions** | No password handling and no session table; our own `users.id` is the stable key. |
| 10 | **Two Neon branches (production, preview)** | Safe testing against realistic data; production schema changes ship only with the PR that needs them, and are additive. |
| 11 | **Test-user login, non-production only** | Lets smoke tests sign in without Google; hard-refused in Production. |
| 12 | **Coach uses free models only; deterministic math in code** | Zero model cost, and numbers are never hallucinated; `addExercise` needs explicit approval. |
| 13 | **Phone-first UI with local drafts** | Workouts happen on a phone with unreliable signal; unfinished sessions survive reloads and failed saves. |
| 14 | **YouTube videos are embedded, never stored; thumbnail first** | Only the video id and title are saved. The page shows a thumbnail served from our own `/api/yt-thumb/<id>` route with an immutable cache header (edge and browser cached, like a static asset), and the YouTube player (`youtube-nocookie.com`, about 1 MB of script per video) loads only when play is pressed. Search runs server-side so `YOUTUBE_API_KEY` stays secret; with no key, pasting a link still works. |
| 15 | **Default exercises are a library, not copied rows** | Each user's exercise needs a training max, so a library entry only pre-fills the new-exercise form (progression, sets, reps; TM blank). Picking one in the template builder opens that form inline, so no half-configured exercises exist and library edits never need syncing. Admins are the emails in `ADMIN_EMAILS`, checked server-side in every library action and the page. |
| 16 | **No service worker** | Keeps deploys simple; offline loading and submit queues are out of scope. |
