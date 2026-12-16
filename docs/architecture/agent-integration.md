# Agent integration: how Claude plugs in

Healfy has no LLM call anywhere in the deployed app. Claude is attached from the outside, on the operator's machine, through two surfaces: a **stdio MCP server** that exposes read-mostly data tools, and a **Claude Code skill** (`healfy-update`) that orchestrates deterministic scripts plus edits to source files. Colour legend: see the [README](./README.md#legend); purple is agent-side code.

## Design principle

> Deterministic scripts do I/O and arithmetic. The model does judgement. Humans gate.

| Role | Does | Examples in this repo |
|---|---|---|
| Deterministic scripts and lib code | Fetch, sync, compute, format, push. Same input gives the same output; no model call. | `scripts/healfy-update.ts` (sync and report), `src/lib/sessionReport.ts`, `src/lib/progress.ts` (`liftProgress`), the `proposeNext` rules in `scripts/healfy-update.ts`, `scripts/push-program.ts` |
| Claude (in Claude Code) | Reads the report, writes briefing prose, decides how to apply the progression rules and when a user note or injury overrides arithmetic, edits TypeScript data files. | `src/lib/briefings.ts`, `src/lib/program.ts`, `src/lib/programLog.ts` edits |
| Human | Triggers the loop with `update:`, owns the constraints the skill must respect, answers questions the skill refuses to auto-resolve (main-lift swaps, repeated dropped moves), and deletes stale Hevy routines by hand because the API cannot. | Message starting `update:`; Hevy app |

Guard rails written into the skill ([.claude/skills/healfy-update/SKILL.md](../../.claude/skills/healfy-update/SKILL.md)): everything derives from real Hevy logs, nothing is invented; `allowed-tools` is restricted to four commands (`healfy-update.ts`, `routine-cleanup.ts`, `push-program.ts`, `tsc --noEmit`); the `update:` message is the explicit go-ahead for the changes the rules produce, but main-lift swaps are never automatic; edits touch future sessions only; `tsc --noEmit` and `push-program.ts --dry-run` must pass before the real push.

## MCP server

```mermaid
flowchart LR
  CC["Claude Code<br/>local session"]
  MJ[".mcp.json<br/>server healfy<br/>node tsx mcp-server/index.ts"]

  subgraph MCPS["mcp-server/index.ts<br/>McpServer name healfy v1.0.0"]
    ENV["mcp-server/env.ts<br/>dotenv loads ../.env"]
    T1["get_recent_activities<br/>limit, days"]
    T2["get_activity_detail<br/>activityId"]
    T3["get_training_load_status"]
    T4["get_recovery_status<br/>days default 14"]
    T5["sync_garmin"]
    H["handle(name, args)<br/>athlete = db.athlete.findFirst()"]
  end

  DT["src/lib/data-tools.ts<br/>executeTool(name, args, athleteId)"]
  INS["src/lib/insights.ts<br/>acwr, timeInHrZones"]
  GSYNC["src/lib/garmin.ts<br/>syncGarminForAthlete()"]
  PG[("Postgres<br/>Activity, DailyMetric")]
  GAPI["Garmin Connect"]

  CC -->|"spawns, stdio JSON-RPC"| MJ
  MJ -->|"StdioServerTransport"| MCPS
  T1 --> H
  T2 --> H
  T3 --> H
  T4 --> H
  H -->|"function call"| DT
  T5 -->|"direct call, bypasses executeTool"| GSYNC
  DT -->|"activity.findMany, findUnique<br/>dailyMetric.findMany"| PG
  DT --> INS
  GSYNC -->|"Prisma upsert, create"| PG
  GSYNC -->|"garmin-connect"| GAPI
  ENV -.->|"loaded before db import"| H

  classDef ext fill:#fde8d0,stroke:#c26a12,color:#000
  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  classDef agent fill:#ede9fe,stroke:#7c3aed,color:#000
  class CC,MJ,ENV,T1,T2,T3,T4,T5,H agent
  class DT,INS,GSYNC internal
  class PG store
  class GAPI ext
```

Facts:

- **Registration.** [.mcp.json](../../.mcp.json) declares one server `healfy` that runs `node node_modules/tsx/dist/cli.mjs mcp-server/index.ts`. `.claude/settings.local.json` enables it for local use.
- **Transport.** `StdioServerTransport` from `@modelcontextprotocol/sdk`; input schemas are zod objects declared in [mcp-server/index.ts](../../mcp-server/index.ts). The header comment states that no `ANTHROPIC_API_KEY` is needed: "Claude Desktop is the model; this process only serves tool calls to it."
- **Athlete resolution.** There is no auth on the MCP server; it trusts local stdio and uses `db.athlete.findFirst()` (single-tenant by design).
- **Tool implementation.** Four tools are dispatched through `executeTool` in [src/lib/data-tools.ts](../../src/lib/data-tools.ts); `get_activity_detail` computes time in HR zones with the athlete's LTHR (default 160 if unset) and `get_training_load_status` runs `acwr` and turns the ratio into a sentence. `sync_garmin` is the one tool that writes: it calls `syncGarminForAthlete` directly.
- **Env loading.** `mcp-server/env.ts` loads the repo `.env` before `db` is imported, so `DATABASE_URL` is set when Prisma initialises. The ad-hoc scripts in `scripts/tmp/` reuse this file for the same reason.
- **Not covered by MCP:** Hevy data. The strength side is reached through scripts, not MCP tools. A Hevy connector exists in the claude.ai environment but no repo code references it (UNCLEAR whether it is used manually).

## The `update:` loop

```mermaid
flowchart TD
  U["User message<br/>update: optional notes"] --> CC["Claude Code<br/>matches skill by trigger"]
  CC --> SK[".claude/skills/healfy-update<br/>SKILL.md steps 1 to 9"]
  SK -->|"npx tsx scripts/healfy-update.ts"| HU["scripts/healfy-update.ts<br/>flags --no-sync --all --json"]
  HU -->|"syncHevyForAthlete()"| HAPI["Hevy REST API v1<br/>api-key header"]
  HU -->|"Prisma reads, upserts"| PG[("Postgres<br/>HevyWorkout, HevyRoutine")]
  HU -->|"buildSessionReports, liftProgress<br/>proposeNext"| REP["Deterministic report<br/>printed to stdout"]
  REP --> CC
  CC -->|"judgement edit"| BR["src/lib/briefings.ts<br/>BRIEFINGS W-n-Day"]
  CC -->|"judgement edit, future weeks only"| PR["src/lib/program.ts<br/>ladders, cues, swaps"]
  CC -->|"prepend entry"| PL["src/lib/programLog.ts<br/>PROGRAM_LOG"]
  PR --> TSC["npx tsc --noEmit"]
  TSC --> PP["scripts/push-program.ts<br/>--dry-run, then real run"]
  PP -->|"POST PUT /v1/routines<br/>POST /v1/routine_folders<br/>POST /v1/exercise_templates"| HAPI
  PP -->|"hevyRoutine create, update"| PG
  CC -->|"npx tsx scripts/routine-cleanup.ts"| RC["scripts/routine-cleanup.ts<br/>GET /v1/routines, read only"]
  RC -->|"checklist"| H1["Human deletes stale routines<br/>in Hevy app, no DELETE endpoint"]
  HAPI -->|"routines appear in app"| L["User lifts<br/>starts routine RU Wn Day"]
  L -->|"workout logged in Hevy"| HAPI
  HAPI -.->|"next sync, cron 03:20 or update:"| PG
  BR -.->|"git commit and deploy, manual, UNCLEAR"| SITE["Vercel site<br/>/dashboard/program"]
  PR -.-> SITE
  PL -.-> SITE

  classDef ext fill:#fde8d0,stroke:#c26a12,color:#000
  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  classDef agent fill:#ede9fe,stroke:#7c3aed,color:#000
  classDef client fill:#f3f4f6,stroke:#6b7280,color:#000
  class U,H1,L client
  class CC,SK,HU,PP,RC,TSC,REP agent
  class BR,PR,PL,SITE internal
  class HAPI ext
  class PG store
```

Step by step, following the nine sections of the skill:

1. **Trigger.** The user's message starts with `update:`. Anything after the colon (for example a note about a tight back) is context the model must weigh.
2. **Analyse (deterministic).** `scripts/healfy-update.ts` syncs Hevy via `syncHevyForAthlete`, then prints for every logged session without a briefing: each exercise's plan vs. done (the plan is the Hevy routine as it stood that day, frozen), AMRAP reps, e1RM, the user's own set notes, swaps, a substitution history, `proposeNext` loads, and expected-vs-actual 1RM with PR outlook from `liftProgress`. It is read-only apart from the Hevy-to-DB sync. If the sync fails the report is still produced from stored data.
3. **Brief (judgement).** Claude writes `BRIEFINGS` entries keyed `W<week>-<Day>`: `verdict` (ahead, on-plan, mixed, behind), `summary`, `highlights`.
4. **Re-plan (judgement over rules).** Claude starts from the proposed loads (rules such as "every set at target gives +5 lb, a miss repeats the load, a skipped session never advances the ladder") and edits ladders and cues in `src/lib/program.ts` for future sessions only. The skill states which overrides win: recent logged loads, the 75-minute cap, no supersets on compound lifts, elbow-friendly accessories, and anything the user says about pain.
5. **Substitutions.** A table in the skill decides when to replace an accessory automatically and when to ask. A main lift is never swapped without asking the human.
6. **Log.** Claude prepends an entry to `PROGRAM_LOG`.
7. **Verify and push (deterministic).** `npx tsc --noEmit`, then `push-program.ts --dry-run`, then the real run. The script resolves exercise templates, creates missing folder and custom exercises, and creates or updates routines for sessions dated today or later. Past routines are never touched, so they remain the historical plan.
8. **Clean up (human).** `routine-cleanup.ts` lists past-dated and stale duplicate routines; the human deletes them by hand since `DELETE /v1/routines/:id` returns 404.
9. **Reply.** A short summary in a fixed order. The checkmarks on `/dashboard/program` need no step: the page derives them from logged Hevy workouts.

Where the loop closes: the user lifts from the pushed routines in the Hevy app, the workout title carries the `RU W<n> <Day>` prefix, and the next sync pulls it into `HevyWorkout`, where [sessions.ts](../../src/lib/sessions.ts) recognises it (see [domain-logic.md](./domain-logic.md)). One known data caveat: failed single attempts are logged by Hevy as completed reps, so a "PR" has to be confirmed with the athlete rather than trusted from the data alone.

What is **not** automated: git commit, push and deployment. The skill contains no git step; the history shows commits like "Brief W2 Wed/Fri and set week 3+ loads", so the changes are committed, but whether by hand or by an ad-hoc request is UNCLEAR from the repo.

## History: the removed in-app AI coach

Before commit `7615571` ("Simplify the site: drop AI coach, planned runs and trends", 2026-12-04, 31 files, +440/-1,886 lines) the app contained its own LLM integration:

| Removed | Detail |
|---|---|
| Coach page and chat | `/dashboard/coach/page.tsx`, `src/components/ChatPanel.tsx`, `POST /api/chat`, `POST /api/activities/[id]/chat`, per-run `ActivityChat.tsx` |
| LLM dependency | The Anthropic SDK was removed from `package.json` (the MCP server's header comment still records that no `ANTHROPIC_API_KEY` is involved) |
| Persistence | `ChatMessage` table, dropped by migration `3_drop_planned_and_chat` |
| Related features | Garmin planned-workout sync and the `PlannedWorkout` table, the planned-runs page, the Trends page |
| Kept | The data functions: `chat-tools.ts` was renamed `data-tools.ts` and still backs the MCP tools |

The rename is the key detail. The coach's tools (recent activities, activity detail, ACWR, recovery) were a clean, model-agnostic data layer, so removal meant deleting the model-facing shell and keeping the tool functions, which the MCP server now serves to Claude Code instead.

Why it was a simplification (derived from the diff, not from a stated rationale beyond the commit title "Simplify the site"):

- **One place for the model.** Previously the model ran in two places: server-side inside the deployed app (needing an API key, a chat table and request handling) and in Claude Code. Now it runs only in Claude Code, where the user is already present and where the work can edit source files.
- **No runtime LLM cost, secret or latency in production.** The deployed surface has one fewer third-party API, one fewer secret and no streaming chat routes.
- **Less persistent state.** Two tables fewer; the schema went down by 35 lines.
- **The valuable AI work was not chat.** Program revision needs file edits, type checking and pushes to Hevy, which a chat panel on a website cannot do but a Claude Code skill can.
- **Deterministic output replaces generated text where possible.** `narrative.ts` explains runs with rules rather than a model call.

Residue from the old design is listed under [Known gaps](./request-lifecycle-and-deploy.md#known-gaps): the `no-AI-call` comment in `narrative.ts` and a schema comment that still mentions the dropped `PlannedWorkout` model.
