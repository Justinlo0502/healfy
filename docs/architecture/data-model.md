# Data model

Source of truth: [prisma/schema.prisma](../../prisma/schema.prisma) (304 lines). Postgres in both dev and prod, accessed through `@prisma/adapter-pg`; the generated client lives in `src/generated/prisma` and is built by the `postinstall: prisma generate` script. [prisma.config.ts](../../prisma.config.ts) reads `DATABASE_URL`, and [src/lib/db.ts](../../src/lib/db.ts) builds the runtime `PrismaClient` with `PrismaPg`, caching it on `globalThis` outside production so Next.js dev hot reload does not leak connections.

The schema says the app is single-tenant, but "modeling a real row (instead of a global singleton) keeps the schema honest and makes a future multi-athlete version a non-rewrite." Every data table therefore carries an `athleteId` foreign key to `Athlete` with `onDelete: Cascade`.

## Entity relationship diagram

All 13 models. Relationship labels are the relation shape, not Prisma field names. Optional foreign keys (`HevyRoutine.folderId`) are noted in the attribute comment.

```mermaid
erDiagram
  Athlete ||--o| StravaAccount : "connects"
  Athlete ||--o| GarminAccount : "connects"
  Athlete ||--o| HevyAccount : "connects"
  Athlete ||--o| RenphoAccount : "connects"
  Athlete ||--o{ Activity : "owns"
  Athlete ||--o{ DailyMetric : "owns"
  Athlete ||--o{ HevyRoutineFolder : "owns"
  Athlete ||--o{ HevyRoutine : "owns"
  Athlete ||--o{ HevyExerciseTemplate : "owns"
  Athlete ||--o{ HevyWorkout : "owns"
  Athlete ||--o{ HevyBodyMeasurement : "owns"
  Athlete ||--o{ RenphoMeasurement : "owns"
  HevyRoutineFolder |o--o{ HevyRoutine : "groups"

  Athlete {
    String id PK "cuid"
    String email UK
    String passwordHash "bcrypt cost 12"
    String displayName
    Int maxHR
    Int restingHR
    Int lthr "lactate threshold HR"
  }
  StravaAccount {
    String athleteId UK
    String stravaAthleteId UK
    String accessToken "plaintext"
    String refreshToken "plaintext"
    DateTime expiresAt
    Boolean webhookVerified
    DateTime lastSyncedAt
  }
  GarminAccount {
    String athleteId UK
    String encryptedSession "AES-256-GCM"
    DateTime lastSyncedAt
  }
  HevyAccount {
    String athleteId UK
    DateTime lastSyncedAt
    DateTime lastEventSyncAt "events cursor"
  }
  RenphoAccount {
    String athleteId UK
    DateTime lastSyncedAt
  }
  Activity {
    String id PK
    String athleteId FK
    ActivitySource source "STRAVA GARMIN MERGED"
    String stravaId UK
    String garminId UK
    String type
    DateTime startTime
    Int movingTimeSec
    Float distanceMeters
    Int avgHR
    Float temperatureC
    Json streamData "max 500 points"
    Float trainingLoad
    Float aerobicEfficiency
    Float hrDriftPct
  }
  DailyMetric {
    String athleteId FK
    DateTime date "UK with athleteId"
    Int bodyBattery
    String hrvStatus
    Float hrvMs
    Int restingHR
    Int sleepScore
    Int trainingReadiness
  }
  HevyRoutineFolder {
    String hevyFolderId UK
    String athleteId FK
    String title
    Int hevyIndex
  }
  HevyRoutine {
    String hevyRoutineId UK
    String athleteId FK
    String folderId FK "optional"
    String title
    Json exercises "Hevy nested shape"
  }
  HevyExerciseTemplate {
    String hevyExerciseTemplateId UK
    String athleteId FK
    String title
    String primaryMuscleGroup
    Boolean isCustom
  }
  HevyWorkout {
    String hevyWorkoutId UK
    String athleteId FK
    String title
    DateTime startTime
    DateTime endTime
    Json exercises "sets, reps, weight_kg"
  }
  HevyBodyMeasurement {
    String hevyMeasurementId UK
    String athleteId FK
    DateTime date
    Float weightKg
    Json otherMeasurements "catch-all"
  }
  RenphoMeasurement {
    String renphoMeasurementId UK
    String athleteId FK
    DateTime measuredAt
    Float weightKg
    Float bodyFatPct
    Float skeletalMusclePct
    Float muscleMassKg
    Json raw "full decoded record"
  }
```

## What each model holds

| Model | Written by | Holds |
|---|---|---|
| `Athlete` | `prisma/seed.ts` (login only), `PATCH /api/athlete` | The single user: login (`email`, bcrypt `passwordHash`) and the physiology inputs the insight math needs (`maxHR`, `restingHR`, `lthr`). The seed creates only this row, never fake data. |
| `StravaAccount` | OAuth callback, token refresh in `strava.ts` | OAuth tokens, expiry, `stravaAthleteId` (used to map webhook `owner_id` to an athlete), `lastSyncedAt` cursor, `webhookVerified`. |
| `GarminAccount` | `connectGarmin` | `encryptedSession`: the serialised Garmin OAuth token pair encrypted with AES-256-GCM. Never the password. |
| `HevyAccount` | `/api/auth/hevy/connect`, `syncHevyForAthlete` | Connection bookkeeping plus `lastEventSyncAt`, the cursor for `GET /v1/workouts/events`. Null forces a full backfill. |
| `RenphoAccount` | `/api/auth/renpho/connect`, `syncRenphoForAthlete` | Connection bookkeeping only; credentials are env vars. |
| `Activity` | Strava and Garmin syncs | One cardio activity per row. Unique `stravaId` and `garminId` give dedupe. Raw summary (`movingTimeSec`, `distanceMeters`, elevation, HR, pace), optional weather, a downsampled `streamData` series, and three **precomputed** metrics (`trainingLoad`, `aerobicEfficiency`, `hrDriftPct`) so pages never recompute them. Index on `(athleteId, startTime)`. |
| `DailyMetric` | Garmin sync | One recovery row per local day: body battery, HRV status and ms, resting HR, sleep score, training readiness. Unique on `(athleteId, date)`. |
| `HevyRoutineFolder`, `HevyRoutine`, `HevyExerciseTemplate` | Hevy sync (pull) and push functions (write-back) | Local mirror of Hevy's planning objects. `HevyRoutine.exercises` is JSON; `folderId` links routines to their folder. |
| `HevyWorkout` | Hevy sync | Completed strength sessions. `exercises` is Hevy's own nested JSON. Index on `(athleteId, startTime)`. This is the table the whole lifting analysis stack reads. |
| `HevyBodyMeasurement` | Hevy sync | Weight and a JSON catch-all for any other Hevy measurement. Index on `(athleteId, date)`. |
| `RenphoMeasurement` | Renpho sync | One weigh-in: weight, BMI, body fat, skeletal muscle, muscle mass, water, bone mass, visceral fat, BMR, metabolic age, fat-free weight, plus the full `raw` record. Index on `(athleteId, measuredAt)`. |

Notes:

- `ActivitySource` is an enum of `STRAVA`, `GARMIN`, `MERGED`. **`MERGED` is declared but no writer was found**; it looks like a placeholder for cross-source de-duplication that was never built (UNCLEAR).
- Strava and Garmin activities are separate rows even if they describe the same run. The `Activity` table does not reconcile duplicates.
- `HevyRoutine.folderId` is optional and does not state a cascade; everything else cascades from `Athlete`.

## JSON-blob design decisions

Five columns are `Json`. Each has a stated reason in the schema.

| Column | Reasoning in the schema | Consequence |
|---|---|---|
| `Activity.streamData` | "Downsampled time-series (time, heartrate, velocity, distance), capped at ~500 points - plenty of resolution for charts and the HR-drift calc without storing raw per-second data forever." | Bounded row size. The cap is enforced by `downsampleStream` in `insights.ts`. |
| `HevyRoutine.exercises` | "Hevy's own nested exercises/sets shape ... kept as JSON rather than normalized into more tables ... Hevy's shape is deep enough that flattening it would just be a lossy re-encoding of what Hevy already sends." | Zero transformation at sync time. The reading code ([hevyInsights.ts](../../src/lib/hevyInsights.ts), [sessionReport.ts](../../src/lib/sessionReport.ts)) owns the shape and parses it. SQL cannot easily aggregate sets. |
| `HevyWorkout.exercises` | "Same JSON-blob approach as HevyRoutine.exercises." The model is also "deliberately a separate model from Activity ... sets/reps/weight don't map onto those fields and mixing the two training types in one table would make both harder to query." | Strength and cardio are separate tables with separate analysis modules. |
| `HevyBodyMeasurement.otherMeasurements` | "Any other measurement fields Hevy returns ... beyond the weight_kg column above - this account's data only exercises weight_kg, so the rest is kept as an opaque catch-all rather than guessing at column names for fields never observed from the live API." | Avoids inventing columns for unobserved data. |
| `RenphoMeasurement.raw` | "Full decrypted record as returned by Renpho, for fields not broken out above." | Lets new columns be backfilled later without re-fetching. The earlier mislabelled-column bug was fixable partly because the raw payload exists. |

A second recurring decision is **ids as strings**: every Hevy id is `String` because template ids mix hex codes and UUIDs, and `renphoMeasurementId` is a string because Renpho ids are 64-bit integers "kept as strings to avoid JS precision loss".

A third is **precomputing derived values at write time** (`trainingLoad` and friends on `Activity`), trading some staleness if the formula changes for fast pages.

## Migrations

Directory [prisma/migrations](../../prisma/migrations), provider lock `postgresql`. Four migrations:

| # | Name | Effect |
|---|---|---|
| 0 | `0_init` | Creates the enum `ActivitySource` and the tables `Athlete`, `StravaAccount`, `GarminAccount`, `Activity`, `DailyMetric`, `PlannedWorkout`, `ChatMessage`, `HevyAccount`, `HevyRoutineFolder`, `HevyRoutine`, `HevyExerciseTemplate`, `HevyWorkout`, `HevyBodyMeasurement`, with indexes and foreign keys. A baseline of the Postgres switch (commit `755cb65`). |
| 1 | `1_renpho` | Adds `RenphoAccount` and `RenphoMeasurement` (initial columns included `musclePct` and `skeletalMusclePct`). Commit `ad4fe68`. |
| 2 | `2_renpho_muscle_fields` | Fixes two mislabelled Renpho columns: `skeletalMusclePct` becomes `muscleMassKg`, then `musclePct` becomes `skeletalMusclePct`. |
| 3 | `3_drop_planned_and_chat` | `DROP TABLE PlannedWorkout`, `DROP TABLE ChatMessage`. Irreversible. Part of the simplification commit `7615571`. |

Two ghost tables exist only in migration 0: `PlannedWorkout` (Garmin planned-run steps, JSON `structure`) and `ChatMessage` (AI coach history). They are not in the current schema; the schema comment on `HevyRoutine.exercises` still mentions `PlannedWorkout.structure`, a leftover reference.

Migrations are applied manually: `package.json` has no build-time `migrate deploy`; the README says to run `npx prisma migrate deploy && npm run seed` against the production database after the first deploy.
