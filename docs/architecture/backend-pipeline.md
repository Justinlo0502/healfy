# Backend pipeline: ingestion layer

Everything that writes third-party data into Postgres lives in four modules, one per source: [strava.ts](../../src/lib/strava.ts), [garmin.ts](../../src/lib/garmin.ts), [hevy.ts](../../src/lib/hevy.ts), [renpho.ts](../../src/lib/renpho.ts). Each exposes one entry point named `sync<Source>ForAthlete(athleteId)`. The route handlers in [src/app/api](../../src/app/api) are thin: they authenticate, loop over account rows and call that function. Colour legend: see the [README](./README.md#legend).

## Overall fan-out

```mermaid
flowchart LR
  subgraph TRIG["Triggers"]
    CRON["Vercel Cron<br/>vercel.json, 4 schedules"]
    HOOK["Strava push<br/>subscription webhook"]
    UI["NavBar.tsx Sync now<br/>+ Hevy, Renpho forms"]
    OAUTH["Strava OAuth redirect"]
  end

  subgraph ROUTES["Route handlers src/app/api"]
    R1["GET POST /api/sync"]
    R2["GET POST /api/sync/garmin"]
    R3["GET POST /api/sync/hevy"]
    R4["GET POST /api/sync/renpho"]
    R5["POST /api/webhooks/strava"]
    R6["GET /api/auth/strava/callback"]
  end

  subgraph LIB["src/lib sync functions"]
    F1["strava.ts<br/>syncStravaForAthlete()"]
    F2["garmin.ts<br/>syncGarminForAthlete()"]
    F3["hevy.ts<br/>syncHevyForAthlete()"]
    F4["renpho.ts<br/>syncRenphoForAthlete()"]
  end

  subgraph EXT["External APIs"]
    E1["GET /athlete/activities<br/>GET /activities/id/streams"]
    E2["garmin-connect npm<br/>connectapi.garmin.com"]
    E3["GET /v1/workouts/events<br/>GET /v1/routines ..."]
    E4["POST renpho-aggregation<br/>/user/login, /device/count"]
  end

  subgraph DB["Postgres via Prisma"]
    M1[("Activity<br/>StravaAccount")]
    M2[("DailyMetric<br/>Activity<br/>GarminAccount")]
    M3[("HevyWorkout HevyRoutine<br/>HevyRoutineFolder<br/>HevyExerciseTemplate<br/>HevyBodyMeasurement<br/>HevyAccount")]
    M4[("RenphoMeasurement<br/>RenphoAccount")]
  end

  CRON -->|"GET + Bearer CRON_SECRET"| R1
  CRON -->|"GET + Bearer CRON_SECRET"| R2
  CRON -->|"GET + Bearer CRON_SECRET"| R3
  CRON -->|"GET + Bearer CRON_SECRET"| R4
  UI -->|"POST + session cookie"| R1
  UI -->|"POST + session cookie"| R2
  UI -->|"POST + session cookie"| R3
  UI -->|"POST + session cookie"| R4
  HOOK -->|"POST owner_id, object_type"| R5
  OAUTH -->|"code query param"| R6
  R1 --> F1
  R5 -->|"fire and forget"| F1
  R6 -->|"first sync"| F1
  R2 --> F2
  R3 --> F3
  R4 --> F4
  F1 -->|"Bearer access_token"| E1
  F2 -->|"decrypted OAuth tokens"| E2
  F3 -->|"header api-key"| E3
  F4 -->|"AES-128-ECB encryptData"| E4
  F1 -->|"activity.create"| M1
  F2 -->|"dailyMetric.upsert, activity.create"| M2
  F3 -->|"upsert, deleteMany"| M3
  F4 -->|"createMany skipDuplicates"| M4

  classDef ext fill:#fde8d0,stroke:#c26a12,color:#000
  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  class CRON,HOOK,UI,OAUTH,E1,E2,E3,E4 ext
  class R1,R2,R3,R4,R5,R6,F1,F2,F3,F4 internal
  class M1,M2,M3,M4 store
```

Note that Strava is the only source with a push channel (webhook). Garmin, Hevy and Renpho are poll-only, so their freshness is bounded by the nightly cron or a manual "Sync now". The global "Sync now" button in [NavBar.tsx](../../src/components/NavBar.tsx) POSTs to all four sync routes in parallel; the Hevy and Renpho settings forms also have their own per-source sync buttons (`HevyConnectForm`, `RenphoConnectForm`).

## Routes and auth

[src/proxy.ts](../../src/proxy.ts) matches `/dashboard/:path*`, `/settings/:path*` and `/api/:path*`. Its `PUBLIC_PATHS` list lets four path prefixes through without a session cookie: `/login`, `/api/auth/login`, `/api/sync`, `/api/webhooks/strava`. Because the match is "exact or prefix plus `/`", `/api/sync` also covers `/api/sync/garmin`, `/api/sync/hevy` and `/api/sync/renpho`. Those handlers therefore authenticate themselves.

| Method | Path | Auth mode | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public (in `PUBLIC_PATHS`) | bcrypt check against `Athlete.passwordHash`, set `healfy_session` cookie |
| POST | `/api/auth/logout` | Proxy session check | `destroySession` |
| PATCH | `/api/athlete` | Proxy + `getSessionAthleteId` | Update `maxHR`, `restingHR`, `lthr`, `displayName` |
| GET | `/api/auth/strava/connect` | Proxy + `requireAthlete` | Redirect to Strava authorize URL |
| GET | `/api/auth/strava/callback` | Proxy + `requireAthlete` | `exchangeCodeForToken`, create or update `StravaAccount`, run first sync |
| POST, DELETE | `/api/auth/garmin/connect` | Proxy + `requireAthlete` | `connectGarmin` (login, encrypt tokens, upsert `GarminAccount`) or disconnect |
| POST, DELETE | `/api/auth/hevy/connect` | Proxy + `requireAthlete` | `getUserInfo()` key check, create or delete `HevyAccount` |
| POST, DELETE | `/api/auth/renpho/connect` | Proxy + `requireAthlete` | `verifyCredentials()`, create or delete `RenphoAccount` |
| GET, POST | `/api/sync` | Handler `isAuthorized`: Bearer `CRON_SECRET` or session cookie | Strava sync for every `StravaAccount` |
| GET, POST | `/api/sync/garmin` | Same dual auth | `syncGarminForAthlete` per `GarminAccount` |
| GET, POST | `/api/sync/hevy` | Same dual auth | `syncHevyForAthlete` per `HevyAccount` |
| GET, POST | `/api/sync/renpho` | Same dual auth | `syncRenphoForAthlete` per `RenphoAccount` |
| GET | `/api/webhooks/strava` | Public, verify token | Subscription handshake: echo `hub.challenge` if `hub.verify_token` equals `STRAVA_WEBHOOK_VERIFY_TOKEN`, else 403 |
| POST | `/api/webhooks/strava` | Public, no signature (Strava does not sign) | If `object_type` is `activity`, look up `StravaAccount` by `stravaAthleteId = owner_id` and fire off `syncStravaForAthlete`. Always returns 200 |
| POST, PUT | `/api/hevy/routines` | Proxy + `requireAthlete` | `pushNewRoutine`, `pushRoutineUpdate` |
| POST | `/api/hevy/routine-folders` | Proxy + `requireAthlete` | `pushNewRoutineFolderIfMissing` |
| POST | `/api/hevy/exercise-templates` | Proxy + `requireAthlete` | `pushNewExerciseTemplateIfMissing` |

## Cron schedule

Defined in [vercel.json](../../vercel.json). Vercel Cron issues a GET with `Authorization: Bearer $CRON_SECRET`. Vercel crons run in UTC; the repo does not state a timezone, so treat the times below as UTC.

| Schedule | Path | Source |
|---|---|---|
| `0 3 * * *` | `/api/sync` | Strava |
| `10 3 * * *` | `/api/sync/garmin` | Garmin |
| `20 3 * * *` | `/api/sync/hevy` | Hevy |
| `30 3 * * *` | `/api/sync/renpho` | Renpho |

The sources are staggered ten minutes apart. The code does not say why; the plausible reason is to avoid four concurrent serverless invocations opening Postgres connections at once. Treat that as inference.

---

## Strava

Files: [src/lib/strava.ts](../../src/lib/strava.ts), [webhook route](../../src/app/api/webhooks/strava/route.ts), [callback route](../../src/app/api/auth/strava/callback/route.ts).

```mermaid
sequenceDiagram
  autonumber
  participant T as Trigger<br/>cron, webhook, callback
  participant R as route handler
  participant S as strava.ts<br/>syncStravaForAthlete
  participant API as Strava API v3
  participant I as insights.ts
  participant DB as Postgres

  T->>R: GET or POST /api/sync, POST /api/webhooks/strava
  R->>S: syncStravaForAthlete(athleteId)
  S->>DB: athlete.findUnique + stravaAccount.findUnique
  S->>S: getValidAccessToken (expiresAt check)
  opt token expired
    S->>API: POST oauth/token grant_type=refresh_token
    API-->>S: new access and refresh token
    S->>DB: stravaAccount.update tokens, expiresAt
  end
  S->>API: GET /athlete/activities?after=lastSyncedAt or 90 days
  API-->>S: activity summaries
  loop each activity, max 30 new
    S->>DB: activity.findUnique stravaId (skip if exists)
    S->>API: GET /activities/id/streams?keys=time,heartrate,velocity_smooth,distance
    API-->>S: streams (or error, stored as null)
    S->>I: trainingLoadForActivity, aerobicEfficiency, hrDriftPct, downsampleStream
    S->>DB: activity.create source=STRAVA
  end
  S->>DB: stravaAccount.update lastSyncedAt
```

Step list:

1. **Fetch.** `getValidAccessToken` refreshes the OAuth token if expired and writes the new pair back. `listActivities(after)` uses `lastSyncedAt`, or a 90-day lookback on first connect (`INITIAL_SYNC_LOOKBACK_DAYS`). New activities are capped at `MAX_ACTIVITIES_PER_SYNC = 30` per run; the next run continues from the advanced cursor.
2. **Transform.** For each activity not already stored (dedupe via `stravaId` lookup), `getActivityStreams` fetches time, heart rate, velocity and distance. `insights.ts` derives `trainingLoad` (Banister TRIMP), `aerobicEfficiency` and `hrDriftPct`, and `downsampleStream` caps the series at 500 points.
3. **Upsert.** `db.activity.create` with `source = STRAVA`. It is a `create`, not an upsert: idempotency comes from the `findUnique({stravaId})` pre-check and the unique index on `stravaId`.

**Auth and storage.** OAuth2 authorization-code flow. `StravaAccount.accessToken`, `refreshToken` and `expiresAt` are stored **in plaintext** (see [Known gaps](./request-lifecycle-and-deploy.md#known-gaps)). App credentials are `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REDIRECT_URI`.

**Failure modes.**

- A failing streams call is caught and the activity is stored with `streamData = null`, so the activity is not lost but HR-derived metrics are missing.
- The webhook POST always returns 200 and the sync is fire-and-forget, so a failed sync is silent from Strava's point of view. The nightly `/api/sync` is the safety net.
- The POST webhook is unsigned. Anyone who can reach the URL can trigger a sync for a known `owner_id`, though the only effect is an extra sync of that athlete's own data.
- Retroactively edited or deleted Strava activities are not reconciled; existing rows are skipped.

---

## Garmin

Files: [src/lib/garmin.ts](../../src/lib/garmin.ts), [src/lib/crypto.ts](../../src/lib/crypto.ts), dev-only [garmin-poc/server.py](../../garmin-poc/server.py).

Garmin has no public API for this use. Production uses the unofficial `garmin-connect` npm package (v1.6.2). A local FastAPI sidecar wrapping `python-garminconnect` exists for richer data (weather, streams) but is **never deployed**.

```mermaid
sequenceDiagram
  autonumber
  participant R as POST /api/sync/garmin
  participant G as garmin.ts<br/>syncGarminForAthlete
  participant C as crypto.ts
  participant SC as garmin-poc sidecar<br/>localhost:8787 dev only
  participant GC as garmin-connect npm<br/>connectapi.garmin.com
  participant DB as Postgres

  R->>G: syncGarminForAthlete(athleteId)
  G->>DB: garminAccount + athlete maxHR, restingHR
  G->>C: decrypt(encryptedSession)
  C-->>G: OAuth1 and OAuth2 token JSON
  G->>GC: loadToken
  loop last 14 days
    alt GARMIN_SIDECAR_URL set
      G-->>SC: GET /daily-metrics?date=YYYY-MM-DD
      SC-->>G: metrics (any failure falls through)
    end
    G->>GC: getSleepData, getHeartRate
    G->>GC: GET wellness-service bodyBattery/reports/daily
    G->>GC: GET metrics-service trainingreadiness/date
    G->>DB: dailyMetric.upsert athleteId_date (nulls do not overwrite)
  end
  alt sidecar configured
    G-->>SC: GET /activities?limit&known_ids
  else production
    G->>GC: getActivities(0, 100)
  end
  G->>G: pace, trainingLoadForActivity, aerobicEfficiency, hrDriftPct
  G->>DB: activity.create source=GARMIN (skip known garminId)
  G->>DB: garminAccount.update lastSyncedAt
```

Step list:

1. **Connect (one time).** `POST /api/auth/garmin/connect` receives email and password, `connectGarmin()` logs in and keeps **only the OAuth1/OAuth2 token pair**. The tokens are serialised and encrypted with AES-256-GCM (`iv.tag.data`, hex, key `ENCRYPTION_KEY`) into `GarminAccount.encryptedSession`. The password is never stored.
2. **Fetch daily metrics.** For each of the last 14 days, `fetchDailyMetrics` tries the sidecar first (if `GARMIN_SIDECAR_URL` is set). Otherwise it uses `getSleepData` (sleep score, HRV status and ms) and `getHeartRate` (resting HR), plus two undocumented endpoints through `client.get()`: `fetchBodyBattery` and `fetchTrainingReadiness`.
3. **Upsert daily metrics.** `dailyMetric.upsert` on the composite key `athleteId_date`, with the date normalised to local midnight. Null values do not overwrite earlier non-null values, so a partial response never erases data.
4. **Fetch and store activities.** Known `garminId`s are loaded from the DB first. The sidecar (`/activities?limit&known_ids`) or `getActivities(0, 100)` supplies candidates; only new ones are stored via `activity.create`. Production activities are summaries only; weather (`temperatureC`, `humidityPct`) and `streamData` come only from the sidecar.
5. **Cursor.** `garminAccount.update({lastSyncedAt})`.

**Auth and storage.** Session tokens are encrypted at rest; the key lives only in Vercel/local env. If the stored session cannot be decrypted or loaded and a sidecar is configured, an empty client is used so the sidecar path still works.

**Failure modes.**

- Garmin can invalidate sessions or change its undocumented endpoints at any time; the typed library calls and the raw `client.get()` fallbacks are the fragile part. `scripts/tmp/diagnose-garmin.ts` and `decrypt-check.ts` are ad-hoc probes for this.
- `startTime` is Garmin's local start time interpreted as UTC, so activity timestamps are offset by the athlete's UTC offset.
- MFA is only handled by the sidecar (a stdin prompt). The in-app connect form has no MFA step in the code reviewed, so an MFA-protected account would need the sidecar to establish the session. This is an inference from the code, not something that was tested.
- There is no cap besides the 14-day and 100-activity windows; older gaps are never backfilled.

---

## Hevy

Files: [src/lib/hevy.ts](../../src/lib/hevy.ts), [routes under src/app/api/hevy](../../src/app/api/hevy), [scripts/push-program.ts](../../scripts/push-program.ts).

Hevy is the richest integration because it runs in **both directions**: workouts, routines, folders, templates and body measurements are pulled; routines, folders and custom exercise templates are pushed back from [src/lib/program.ts](../../src/lib/program.ts).

### Pull: sync

```mermaid
flowchart TD
  A["POST or GET /api/sync/hevy"] --> B["hevy.ts<br/>syncHevyForAthlete()"]
  B --> C["syncRoutineFolders()<br/>GET /v1/routine_folders"]
  B --> D["syncRoutines()<br/>GET /v1/routines"]
  B --> E["syncExerciseTemplates()<br/>GET /v1/exercise_templates"]
  B --> F["syncBodyMeasurements()<br/>GET /v1/body_measurements"]
  B --> G{"HevyAccount<br/>lastEventSyncAt null?"}
  G -->|"yes, first run"| H["fullWorkoutBackfill()<br/>listAllWorkouts()<br/>GET /v1/workouts page size 10"]
  G -->|"no"| I["incrementalWorkoutSync()<br/>GET /v1/workouts/events?since"]
  C -->|"upsert"| P1[("HevyRoutineFolder")]
  D -->|"upsert, exercises Json"| P2[("HevyRoutine")]
  E -->|"upsert"| P3[("HevyExerciseTemplate")]
  F -->|"upsert, otherMeasurements Json"| P4[("HevyBodyMeasurement")]
  H -->|"upsert, exercises Json"| P5[("HevyWorkout")]
  I -->|"updated events: upsert"| P5
  I -->|"deleted events: deleteMany"| P5
  H --> Z["hevyAccount.update<br/>lastSyncedAt, lastEventSyncAt"]
  I --> Z
  Z --> P6[("HevyAccount")]

  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  class A,B,C,D,E,F,H,I,Z internal
  class P1,P2,P3,P4,P5,P6 store
```

Step list:

1. **Fetch.** Every call goes through `hevyFetch`, which sends the header `api-key: $HEVY_API_KEY`, retries up to 4 times on HTTP 429 honouring `Retry-After`, and throws `HevyApiError` otherwise.
2. **Transform.** Almost none, on purpose. Hevy's nested `exercises` and `sets` shape is stored as JSON (see [data-model.md](./data-model.md#json-blob-design-decisions)); only scalar fields (`title`, `startTime`, `endTime`, ids) become columns. All Hevy ids are kept as opaque strings because template ids mix short hex codes and UUIDs.
3. **Upsert.** Each sync step upserts on its unique Hevy id (`hevyWorkoutId`, `hevyRoutineId`, `hevyFolderId`, `hevyExerciseTemplateId`, `hevyMeasurementId`).
4. **Cursor logic.** `HevyAccount.lastEventSyncAt` is the cursor for `GET /v1/workouts/events?since=...`. **Null means no successful sync yet**, which triggers a full paginated backfill instead. After a successful run both `lastSyncedAt` and `lastEventSyncAt` are advanced. Events of type updated are upserted, deleted events cause `hevyWorkout.deleteMany`, so edits and deletions made in the Hevy app propagate.

### Push: write-back of routines

```mermaid
sequenceDiagram
  autonumber
  participant P as scripts/push-program.ts
  participant PR as src/lib/program.ts<br/>PROGRAM_DAYS
  participant H as hevy.ts push functions
  participant API as Hevy API v1
  participant DB as Postgres

  P->>PR: exercisesFor, hevyRoutineTitle, dayDate, warmupSets
  P->>H: pushNewRoutineFolderIfMissing(HEVY_FOLDER_TITLE)
  H->>API: POST /v1/routine_folders
  P->>H: pushNewExerciseTemplateIfMissing(custom exercises)
  H->>API: POST /v1/exercise_templates
  loop each program day dated today or later
    alt routine already known (has a Hevy id)
      P->>H: pushRoutineUpdate
      H->>API: PUT /v1/routines/id
      H->>DB: hevyRoutine.update
    else new
      P->>H: pushNewRoutine
      H->>API: POST /v1/routines
      H->>DB: hevyRoutine.create
    end
  end
```

Constraints worth knowing: the Hevy API has **no routine DELETE** (it returns 404, noted in the skill). Stale or duplicate routines therefore pile up in the Hevy app, which is why [scripts/routine-cleanup.ts](../../scripts/routine-cleanup.ts) exists: it only prints a checklist for the human to delete by hand. The same push functions are also reachable from the web app via `/api/hevy/routines`, `/api/hevy/routine-folders` and `/api/hevy/exercise-templates` (session auth).

**Auth and storage.** A single long-lived server-side key (`HEVY_API_KEY`). There is no per-athlete token, so `HevyAccount` is bookkeeping only (`connectedAt`, `lastSyncedAt`, `lastEventSyncAt`). Hevy offers no webhook, so sync is poll-only.

**Failure modes.**

- Rate limiting is handled by the 429 retry loop; persistent failure surfaces as `HevyApiError` and the cursor is not advanced, so the next run repeats the same window.
- Failed attempts logged in Hevy appear as completed sets, so the data cannot distinguish a missed single from a made one. This is a data-quality caveat for the analysis layer, not a sync bug.
- Because `lastEventSyncAt` is the only incremental state, clearing it forces a full backfill (a safe recovery lever).

---

## Renpho

File: [src/lib/renpho.ts](../../src/lib/renpho.ts), ported from the StartupBros renpho-mcp-server.

```mermaid
sequenceDiagram
  autonumber
  participant R as POST /api/sync/renpho
  participant RN as renpho.ts<br/>syncRenphoForAthlete
  participant API as cloud.renpho.com
  participant DB as Postgres

  R->>RN: syncRenphoForAthlete(athleteId)
  RN->>API: POST renpho-aggregation/user/login (encryptData AES-128-ECB)
  API-->>RN: token, userId (code 101 = success)
  RN->>API: POST renpho-aggregation/device/count
  API-->>RN: list of scale tables
  loop each scale table
    RN->>API: POST paged fetch, page size 200 (headers token, userId)
  end
  RN->>RN: dedupe, keep rows where bUserId equals session userId
  RN->>DB: renphoMeasurement.createMany skipDuplicates (raw Json kept)
  RN->>DB: renphoAccount.update lastSyncedAt
```

Step list:

1. **Fetch.** `listAllMeasurements` does a fresh login every run (no session is persisted), asks `device/count` which scale tables exist, then pages through each table at 200 rows.
2. **Transform.** Each record is decrypted and mapped to typed columns (`weightKg`, `bmi`, `bodyFatPct`, `skeletalMusclePct`, `muscleMassKg`, ...). The full decoded record goes into `raw Json` so unmodelled fields are not lost. Fields the scale did not measure come back null or 0 and are stored as null.
3. **Upsert.** `createMany({ skipDuplicates })` keyed by `renphoMeasurementId`, a string because Renpho ids are 64-bit and would lose precision as JS numbers. Rows are filtered to the logged-in user's `bUserId` so shared-scale users do not leak in.

**Auth and storage.** `RENPHO_EMAIL` and `RENPHO_PASSWORD` env vars. Requests are JSON `{encryptData}` encrypted with AES-128-ECB using a key that is hard-coded in the source (the code ports it from the upstream project, so it is not a per-deployment secret). Required headers include `appVersion: 7.0.0` and `platform: android`; a missing-header bug broke login once (commit `e102f7d`).

**Failure modes.** Any non-101 code becomes a `RenphoApiError`. The API is unofficial, so a Renpho app update can break it. Renpho muscle columns were once mislabelled and fixed by migration `2_renpho_muscle_fields`.
