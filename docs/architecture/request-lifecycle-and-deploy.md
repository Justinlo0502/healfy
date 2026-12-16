# Request lifecycle, security and deployment

Colour legend: see the [README](./README.md#legend).

## Request lifecycle

Two kinds of callers reach the Vercel app: a logged-in browser, and machine callers (Vercel Cron, Strava) that cannot hold a session cookie. The same entry file, [src/proxy.ts](../../src/proxy.ts) (the Next.js 16 name for middleware; exported function `proxy`), treats them differently.

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant E as Vercel edge
  participant X as src/proxy.ts<br/>proxy()
  participant P as Server component<br/>dashboard page.tsx
  participant A as src/lib/auth.ts<br/>requireAthlete()
  participant D as src/lib/db.ts<br/>PrismaClient + PrismaPg
  participant PG as Postgres
  participant L as src/lib domain fns

  B->>E: GET /dashboard/program (cookie healfy_session)
  E->>X: matcher: /dashboard/:path*
  alt path in PUBLIC_PATHS
    X-->>E: NextResponse.next()
  else cookie present
    X->>X: jose jwtVerify(token, SESSION_SECRET)
    alt valid
      X-->>E: NextResponse.next()
    else invalid or missing
      X-->>B: 302 /login?next=/dashboard/program
    end
  end
  E->>P: render server component
  P->>A: requireAthlete()
  A->>A: getSessionAthleteId() reads cookie, jwtVerify
  A->>D: athlete.findUnique(id)
  D->>PG: SQL via pg adapter
  PG-->>D: Athlete row
  A-->>P: Athlete
  P->>D: hevyWorkout.findMany, hevyRoutine.findMany
  D->>PG: SQL
  PG-->>P: rows
  P->>L: buildSessionReports, liftProgress, acwr
  L-->>P: view models
  P-->>B: streamed HTML (RSC payload)
```

Details that matter:

- **Matcher scope.** `config.matcher` is `/dashboard/:path*`, `/settings/:path*`, `/api/:path*`. The root page [src/app/page.tsx](../../src/app/page.tsx) is outside it and does its own server-side `redirect()` to `/dashboard` or `/login` via `getSessionAthleteId`.
- **Two layers of check for pages.** The proxy verifies the JWT signature only; the page then calls `requireAthlete()`, which re-verifies the cookie and loads the `Athlete` row, returning `null` when there is no valid session or no such athlete (it does not redirect itself; each caller decides what to do with `null`).
- **Failure responses differ by surface.** For `/api/*` the proxy returns `401 {"error":"Unauthorized"}`; for pages it redirects to `/login?next=<path>`.
- **Reads bypass the API.** Pages query Prisma directly in server components; client components call APIs only for mutations and sync buttons.
- **Machine callers.** `/api/sync*` and `/api/webhooks/strava` are in `PUBLIC_PATHS`, so the proxy waves them through and the handler authenticates (see below). Because the check is "exact or prefix plus `/`", `/api/sync/hevy` is public to the proxy by design.

### Login

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser login form
  participant R as POST /api/auth/login
  participant DB as Postgres
  participant AU as src/lib/auth.ts<br/>createSession()

  B->>R: JSON credentials (path is in PUBLIC_PATHS)
  R->>DB: athlete lookup
  R->>R: bcrypt.compare(password, passwordHash)
  R->>AU: createSession(athleteId)
  AU->>AU: SignJWT HS256 {athleteId} SESSION_SECRET, 30 days
  AU-->>B: Set-Cookie healfy_session httpOnly sameSite=lax secure in prod
```

The commit log notes that after the simplification commit the login "accepts any username"; the handler's exact lookup logic was not re-verified for this document.

## Security model

| Concern | Mechanism | Where |
|---|---|---|
| Athlete login | bcrypt hash in `Athlete.passwordHash` (cost 12 at seed time) | `prisma/seed.ts`, `/api/auth/login` |
| Session | HS256 JWT `{athleteId}` signed with `SESSION_SECRET` via `jose`, 30-day expiry, cookie `healfy_session` (httpOnly, sameSite lax, secure in production) | [src/lib/auth.ts](../../src/lib/auth.ts), [src/proxy.ts](../../src/proxy.ts) |
| Route gate | Proxy `jwtVerify` on every matched path not in `PUBLIC_PATHS`; pages and handlers call `requireAthlete()` or `getSessionAthleteId()` again | proxy + handlers |
| Cron and manual sync | Handler-level `isAuthorized`: `Authorization: Bearer $CRON_SECRET` **or** a valid session cookie | `src/app/api/sync/**/route.ts` |
| Strava webhook | GET handshake checks `hub.verify_token === STRAVA_WEBHOOK_VERIFY_TOKEN`, else 403. POST has no signature (Strava does not sign events) and always returns 200 | `src/app/api/webhooks/strava/route.ts` |
| Garmin session at rest | AES-256-GCM, format `iv.tag.data` in hex, key `ENCRYPTION_KEY` (64 hex chars). Only the OAuth token pair is stored, never the password | [src/lib/crypto.ts](../../src/lib/crypto.ts), `GarminAccount.encryptedSession` |
| Hevy | One server-side key `HEVY_API_KEY`; no per-athlete credentials stored | env only |
| Renpho | `RENPHO_EMAIL`, `RENPHO_PASSWORD` env vars, fresh login per sync | env only |
| Strava tokens | Stored **unencrypted** in `StravaAccount` | see Known gaps |
| Secrets in git | `.env*` and `.vercel` are gitignored | `.gitignore` |

## Environment variables

Derived by grep of the code, because `.env.example` is not in the repository (the `.env*` ignore rule excludes it).

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | `prisma.config.ts`, `src/lib/db.ts`, scripts, MCP server | Postgres connection string. The README says dev and prod share one database |
| `SESSION_SECRET` | `src/proxy.ts`, `src/lib/auth.ts` | HS256 key for the session JWT |
| `ENCRYPTION_KEY` | `src/lib/crypto.ts` | 64 hex characters, AES-256-GCM key for the Garmin session |
| `CRON_SECRET` | `/api/sync*` handlers | Expected bearer token from Vercel Cron |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REDIRECT_URI` | `src/lib/strava.ts` | Strava OAuth app |
| `STRAVA_WEBHOOK_VERIFY_TOKEN` | `/api/webhooks/strava` | Subscription handshake |
| `HEVY_API_KEY` | `src/lib/hevy.ts` | Hevy API key |
| `RENPHO_EMAIL`, `RENPHO_PASSWORD` | `src/lib/renpho.ts` | Renpho login |
| `GARMIN_SIDECAR_URL` | `src/lib/garmin.ts` | Dev only: enables the local FastAPI sidecar |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `prisma/seed.ts`, `e2e/` | Seeds the single athlete, also used by Playwright login |
| `E2E_BASE_URL` | `playwright.config.ts` | Skip starting a dev server and test a deployed URL |
| `NODE_ENV` | various | Cookie `secure` flag, Prisma client caching |
| `GARMIN_EMAIL`, `GARMIN_PASSWORD`, `GARMINTOKENS` | `garmin-poc` sidecar only | Sidecar login and token store |
| `APP_URL` | mentioned in README only | Not found in code (UNCLEAR whether still needed) |

## Deployment pipeline

```mermaid
flowchart LR
  DEV["Operator laptop<br/>git push origin main"] --> GH["GitHub repo"]
  GH -->|"push, git integration UNCLEAR"| VB

  subgraph VERCEL["Vercel"]
    VB["Build<br/>npm install"]
    PI["postinstall<br/>prisma generate"]
    NB["next build"]
    FN["Serverless functions<br/>RSC pages + src/app/api routes"]
    PX["src/proxy.ts<br/>edge gate"]
    CR["Vercel Cron<br/>vercel.json"]
    ENV["Project env vars<br/>SESSION_SECRET, ENCRYPTION_KEY<br/>CRON_SECRET, STRAVA_*, HEVY_API_KEY<br/>RENPHO_*, DATABASE_URL"]
    VB --> PI --> NB --> FN
    NB --> PX
    ENV -->|"injected at runtime"| FN
    CR -->|"GET /api/sync* + Bearer"| FN
  end

  PG[("Postgres<br/>Neon or Supabase UNCLEAR")]
  FN -->|"Prisma + adapter-pg"| PG
  DEV -->|"manual: npx prisma migrate deploy<br/>npm run seed"| PG
  FN -->|"HTTPS"| EXT["Strava, Garmin, Hevy, Renpho"]

  classDef ext fill:#fde8d0,stroke:#c26a12,color:#000
  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  classDef agent fill:#ede9fe,stroke:#7c3aed,color:#000
  class GH,CR,EXT ext
  class VB,PI,NB,FN,PX,ENV internal
  class PG store
  class DEV agent
```

What the repo establishes:

- `package.json` has `postinstall: prisma generate`, so the generated client (output `src/generated/prisma`, which is gitignored) exists after install on Vercel. Commit `e032927` ("Regenerate Prisma client on install") added it.
- There is **no migrate step in the build.** Schema changes are applied by hand with `npx prisma migrate deploy` against the production `DATABASE_URL`; since dev and prod share one database per the README, running it locally effectively migrates production.
- Cron entries come from [vercel.json](../../vercel.json) (see [backend-pipeline.md](./backend-pipeline.md#cron-schedule)).
- Not on Vercel at all: the `garmin-poc` sidecar, `mcp-server`, `scripts/*` and the Claude Code skill. They run on the operator's machine.
- Testing: Playwright (`e2e/program.spec.ts`; projects desktop, Pixel 7, 360x740) and `npx tsc --noEmit`, ESLint 9. There is no unit-test runner for TypeScript, and no CI configuration was found.

## Known gaps

An honest list of things that are inconsistent, unverified or weak in the current code.

1. **Strava tokens are stored in plaintext** in `StravaAccount.accessToken` and `refreshToken`, while the Garmin session uses AES-256-GCM. The `encrypt` helper exists but `strava.ts` does not call it.
2. **The Strava webhook POST is unauthenticated**, because Strava does not sign events. It only triggers a sync for a known `owner_id`, but anyone could cause redundant syncs.
3. **`ActivitySource.MERGED` is unused.** No writer was found, and Strava and Garmin runs are never de-duplicated against each other.
4. **Stale wording after the simplification commit.** (The "coached by Claude" / "Anthropic API" wording in `docs/diagrams/diagram.config.yaml` was corrected when these docs were written.) `src/lib/narrative.ts` has a comment about being "no-AI-call". The `HevyRoutine.exercises` schema comment refers to `PlannedWorkout.structure`, a model that migration 3 dropped.
5. **Garmin timestamps** treat Garmin's local start time as UTC, so `startTime` is offset by the athlete's timezone.
6. **Garmin production data is thinner than dev**: only summaries, no weather or streams; those exist only with the local sidecar.
7. **Dev and prod share one database** (per README), so a local script or migration run touches production data.
8. **No automated migration on deploy**, and no CI configuration found.
9. **Cron timezone is not stated in the repo**; Vercel crons run in UTC.
10. **Unofficial APIs** (Garmin, Renpho, and Garmin's undocumented `connectapi` endpoints) can break without notice.
11. **UNCLEAR items.** Whether deploys use Vercel's git integration or the CLI; whether the database is Neon or Supabase (README allows either, the schema comment says "Neon/Supabase"); whether the Hevy claude.ai connector tools are ever used by hand (no repo code references them); whether the Strava connect link is present in the settings page markup (not re-verified); whether commits and pushes after a skill run are done manually.
