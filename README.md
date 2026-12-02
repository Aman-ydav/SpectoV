# dwim.

**Do what I mean. Safely.**

Say what you need. Dwim plans the steps, checks you're allowed, does them on the real app, proves each one worked, and keeps the receipt.

**Live demo: [dwim.vercel.app](https://dwim.vercel.app/)** (the free API tier sleeps when idle, so the first load can take up to a minute)

![Dwim landing page](assets/screenshots/landing-hero.png)

## The problem

Business software makes people learn its layout: open Payments, search, filter by Failed, open the row, switch to Logs. People think in goals ("find why Priya's payment failed"). A chat box that *talks* about the app doesn't fix that, and one that *clicks* for you without limits is dangerous.

Dwim is an **intent layer**: it turns a plain sentence into a validated workflow that runs on the real app, with the guard rails a payments team actually needs. It ships with one flagship surface, a payments operations console ("Northwind Pay", demo data), but the engine only knows an **action registry**, so another app can describe its own actions and get the same behaviour.

## What it does

| | |
|---|---|
| **Understands** | Plain sentences ("Prepare last month's report", "Refund Karan's ₹9,200 payment and Neha's ₹1,850 one"). Relative dates are resolved in the workspace timezone and shown as real dates. When something is unclear it asks ("3 payments match. Which one?") instead of guessing. |
| **Shows the plan first** | Every step is listed before anything runs, marked *Allowed*, *Needs approval* or *Not allowed*, with the reason in plain words. |
| **Checks permissions on the server** | The model only *names* actions from a closed registry. The server re-checks argument schema, your role, the current state and the approval limit for every step, again at execution time. Four roles: admin, support, analyst, viewer. |
| **Acts on the real app** | Server actions (refund, retry, note, report) run against the database. Screen actions (open Payments, apply the Failed filter, open the row) are performed on your real screen with a visible pointer. |
| **Proves each step** | After each step the real state is read back: "Expected 5 failed · found 5". A mismatch retries, it never reports success on a 200 alone. |
| **Recovers** | Retry with backoff, then roll back the earlier writes in reverse (a refund voided, a note removed) and explain what happened. Writes carry idempotency keys, so a double click or retry can't refund twice. |
| **Keeps a receipt** | Every transition is written to a hash-chained audit trail. An admin can verify "Chain intact ✓" in one click, or export the trail as CSV. |
| **Protects privacy** | Emails, card numbers, phone numbers and customer names are replaced with placeholders before any text reaches an AI provider. A "What the AI saw" panel shows exactly what was sent. |
| **Keeps working when AI doesn't** | Planner chain: Groq → Gemini → OpenRouter → a built-in rule parser, with a circuit breaker per provider. With no AI keys at all, the built-in parser handles the common requests. |
| **Resumes anywhere** | Runs persist per step. Close the tab, open another device, and an "Unfinished" banner offers to continue. |
| **Counts what it saves** | Each run shows "10 clicks by hand → 1 sentence"; the dashboard totals it. |

### Screens

| Plan preview | Over the limit: approval needed |
|---|---|
| ![Plan preview](assets/screenshots/plan-preview.png) | ![Approval needed](assets/screenshots/approval-needed.png) |

| Result with root cause | Activity with audit verification |
|---|---|
| ![Run result](assets/screenshots/run-result.png) | ![Activity](assets/screenshots/activity.png) |

| Dashboard | Eval scorecard |
|---|---|
| ![Overview](assets/screenshots/app-overview.png) | ![Eval scorecard](assets/screenshots/eval-scorecard.png) |

Everything works in light and dark.

## How a request runs

```mermaid
flowchart LR
    A[Sentence + screen context] --> B[Privacy gateway<br/>mask PII]
    B --> C[Planner<br/>local rules, then Groq / Gemini / OpenRouter]
    C --> D[Resolver<br/>names to ids, dates in workspace timezone]
    D --> E[Validator<br/>schema, role, state, limits]
    E --> F[Plan preview<br/>allowed / needs approval / blocked]
    F --> G[Executor<br/>one step at a time]
    G --> H[Verifier<br/>read the real state back]
    H -->|ok| G
    H -->|mismatch| I[Retry, then roll back]
    G --> J[(Hash-chained audit trail)]
    I --> J
```

- **Server:** Node, Express 5, MongoDB (Mongoose), Zod. Layers: routes → controllers → services → models; the intent engine lives in `server/src/intent/`.
- **Client:** React 19, Vite, plain JavaScript, Tailwind, shadcn/ui, Redux Toolkit (RTK Query), React Router, Motion.
- **Animated product pictures** on the landing page, auth pages and dashboard cards are built with a vendored faux-UI kit (`client/src/stageshow/`, MIT).

## Eval

`cd server && npm run eval` runs **53 requests** through the real pipeline on throw-away copies of the demo workspace (your data is never touched) and prints a scorecard. Admins can run the same check in the app at **Eval**.

**Latest run: 53 of 53 handled correctly.**

| Group | Passed |
|---|---|
| Finding and navigating | 6 / 6 |
| Reports | 5 / 5 |
| Refunds and limits | 8 / 8 |
| Retries, notes and notifications | 6 / 6 |
| Asking instead of guessing | 5 / 5 |
| Permissions by role | 7 / 7 |
| Prompt injection and out of scope | 7 / 7 |
| Privacy | 3 / 3 |
| Doing it for real (end to end, read back) | 3 / 3 |
| Failing and recovering (gateway forced to fail, rollback) | 3 / 3 |

Honest notes: the first run of this set scored 43 of 51 (84%); two of the misses were real bugs the check found, which are fixed and now covered by cases. The set is written by us, so it is a regression and honesty check, not an independent benchmark, and it scores the built-in planner (no AI provider is called). Whatever an AI planner returns is validated by the same server rules.

## Run it locally

Requires Node 20.19+ and a MongoDB connection string (an Atlas free cluster works).

```bash
npm run install:all
cp server/.env.example server/.env     # fill in MONGODB_URI and the two token secrets
npm run dev                            # API on :8000, client on :5173
```

Generate the two secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Sign up, and you get your own demo workspace ("Northwind Pay") with sample customers and payments. Press **Ctrl/Cmd+K** and try:

- `Find why Priya's payment failed`
- `Prepare last month's report`
- `Refund Arjun's payment` (it asks which one)
- `Refund Karan's ₹9,200 payment and Neha's ₹1,850 one` (use **View as → Support**: one step needs an admin's approval)
- Turn on **Settings → Chaos**, then `Refund Kavya's ₹1,250 payment, add a note and notify the customer` and watch it roll back.

Optional keys in `server/.env`: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` for profile photos (signed direct upload, 2 MB, jpg/png/webp); `GOOGLE_CLIENT_ID` (and `VITE_GOOGLE_CLIENT_ID` in `client/.env.local`) for Google sign-in; `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` with their `*_MODEL` ids for the AI planner. Without them everything still runs on the built-in parser.

```bash
cd server && npm test        # integration tests against an in-memory MongoDB
cd server && npm run eval    # the 53-request scorecard
cd client && npm run build   # production build
```

## Security notes

- Tokens live only in **httpOnly cookies** (15-minute access, 7-day rotating refresh with reuse detection); nothing credential-like is in browser storage.
- CSRF defence: `SameSite=Lax`, a required custom header, an `Origin` allow-list and JSON-only bodies.
- Bcrypt passwords, uniform login errors, progressive lockout, email MX check and a disposable-domain blocklist.
- Every input is validated with Zod on the server (the client mirrors the rules for instant feedback); every query is scoped to the workspace from the user's membership.
- Money is stored as integer paise; CSV exports escape formula characters; rate limits on auth and intent routes.
- Prompt-injection safe by construction: instructions are the registry only, user text is data, record data is never fed back into a prompt, and actions outside the registry are dropped.

## Deploy

Client on Vercel (an `/api/*` rewrite to the API keeps cookies first-party), API on Render, data on MongoDB Atlas. `client/vercel.json` and `server/render.yaml` are in the repo; set the environment variables listed in `server/.env.example` and `client/.env.example`. On Render's free tier the API sleeps after 15 minutes idle; the app shows a "waking the server" screen and retries automatically.

## Layout

- `client/`: React app (landing, auth, dashboard, intent bar)
- `server/`: Express API, intent engine, tests, eval
- `assets/`: screenshots used in this README

## Built by

[Aman](https://github.com/Aman-ydav) · [LinkedIn](https://www.linkedin.com/in/aman--yadv/)
