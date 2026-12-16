<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../brand/banners/architecture-dark.svg">
  <img alt="Healfy architecture" src="../brand/banners/architecture.svg" width="100%">
</picture>

# Healfy architecture

Healfy is a single-athlete training dashboard. It pulls cardio history from Strava and Garmin, strength training from Hevy and body composition from a Renpho scale into one Postgres database, and renders it as a Next.js site (Today, Program, Progress, Lifts, Body, Activities, Run detail). The same database is also exposed to Claude Code through a local MCP server, and a Claude Code skill (`healfy-update`) drives the weekly program revisions.

The interesting part is the backend. Four ingestion paths (Vercel Cron, a Strava webhook, "sync now" buttons and OAuth callbacks) feed one set of sync functions in [src/lib](../../src/lib). Those functions normalise third-party payloads into 13 Prisma models, deliberately keeping Hevy's nested workout shape as JSON. A layer of pure functions (HR zones, TRIMP, ACWR, e1RM, session reports) turns those rows into what the pages show, and a deterministic script pipeline lets Claude read the same data, make judgement calls about the next training week and push the result back to Hevy.

The system is intentionally small: one athlete, one database, no queue, no cache layer, no in-app LLM calls. Commit [7615571](#history-note) removed an AI coach, planned-run sync and a trends page to get there; see [agent-integration.md](./agent-integration.md) for why.

## Reading guide

| File | Read it for |
|---|---|
| [backend-pipeline.md](./backend-pipeline.md) | The ingestion layer: sync fan-out, per-source sequence diagrams, route table, cron schedule, failure modes |
| [data-model.md](./data-model.md) | All 13 Prisma models, relations, JSON-blob decisions, the 4 migrations |
| [domain-logic.md](./domain-logic.md) | The `src/lib` processing layer: dependency graph, raw Hevy JSON to session reports and e1RM, the cardio math |
| [request-lifecycle-and-deploy.md](./request-lifecycle-and-deploy.md) | Browser to Postgres, auth and security model, env vars, deploy pipeline, known gaps |
| [agent-integration.md](./agent-integration.md) | MCP server, the `update:` skill loop, the removed AI coach |

There is also an older draw.io block-diagram kit at [docs/diagrams](../diagrams/README.md). It is generated from a YAML spec and is independent of these Markdown diagrams.

## System context

```mermaid
flowchart LR
  subgraph EXT["External services"]
    STRAVA["Strava API v3<br/>www.strava.com/api/v3"]
    GARMIN["Garmin Connect<br/>connectapi.garmin.com"]
    HEVY["Hevy API v1<br/>api.hevyapp.com/v1"]
    RENPHO["Renpho cloud<br/>cloud.renpho.com"]
  end

  subgraph VERCEL["Vercel deployment"]
    CRON["Vercel Cron<br/>03:00 to 03:30 UTC"]
    PROXY["src/proxy.ts<br/>proxy() JWT gate"]
    ROUTES["src/app/api/**<br/>sync, auth, webhook routes"]
    SYNC["src/lib/strava.ts garmin.ts<br/>hevy.ts renpho.ts<br/>sync*ForAthlete()"]
    DOMAIN["src/lib domain layer<br/>insights, hevyInsights<br/>sessionReport, progress"]
    PAGES["src/app/dashboard/**<br/>server components"]
  end

  PG[("Postgres<br/>13 Prisma models")]
  BROWSER["Browser<br/>athlete"]

  subgraph LOCAL["Operator laptop"]
    SIDECAR["garmin-poc/server.py<br/>FastAPI :8787 dev only"]
    CC["Claude Code<br/>+ healfy-update skill"]
    MCP["mcp-server/index.ts<br/>stdio MCP server healfy"]
    SCRIPTS["scripts/healfy-update.ts<br/>push-program.ts"]
  end

  BROWSER -->|"HTTPS + cookie healfy_session"| PROXY
  PROXY -->|"NextResponse.next"| PAGES
  PROXY -->|"NextResponse.next"| ROUTES
  CRON -->|"GET /api/sync* + Bearer CRON_SECRET"| ROUTES
  STRAVA -->|"POST /api/webhooks/strava"| ROUTES
  ROUTES -->|"function call"| SYNC
  SYNC -->|"OAuth2 REST"| STRAVA
  SYNC -->|"garmin-connect npm + REST"| GARMIN
  SYNC -->|"header api-key"| HEVY
  SYNC -->|"AES-ECB JSON POST"| RENPHO
  SYNC -.->|"GET /daily-metrics, /activities"| SIDECAR
  SIDECAR -.->|"python-garminconnect"| GARMIN
  SYNC -->|"Prisma upsert, create"| PG
  PAGES -->|"Prisma findMany"| PG
  PAGES -->|"pure function calls"| DOMAIN
  DOMAIN -->|"reads rows"| PG
  CC -->|"stdio JSON-RPC via .mcp.json"| MCP
  CC -->|"npx tsx"| SCRIPTS
  MCP -->|"executeTool via Prisma"| PG
  SCRIPTS -->|"Prisma + Hevy REST"| PG
  SCRIPTS -->|"POST, PUT /routines"| HEVY

  classDef ext fill:#fde8d0,stroke:#c26a12,color:#000
  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  classDef agent fill:#ede9fe,stroke:#7c3aed,color:#000
  classDef client fill:#f3f4f6,stroke:#6b7280,color:#000
  class STRAVA,GARMIN,HEVY,RENPHO,CRON ext
  class PROXY,ROUTES,SYNC,DOMAIN,PAGES internal
  class PG store
  class CC,MCP,SCRIPTS,SIDECAR agent
  class BROWSER client
```

Two things the picture makes visible that a generic "frontend, backend, database" box diagram would hide:

- Writes into Postgres come from **four independent trigger paths** that all converge on the same `sync*ForAthlete()` functions, and pages never call those routes for reads: server components query Prisma directly.
- The Claude side does not go through the Vercel app at all. It talks to the same Postgres (and to Hevy) directly from the operator's machine using the `DATABASE_URL` and `HEVY_API_KEY` in the local `.env`.

## Legend

Every diagram in this folder uses the same colour classes.

| Colour | Class | Meaning | Examples |
|---|---|---|---|
| Orange | `ext` | Third-party service or scheduler outside this repo | Strava, Hevy, Renpho, Garmin Connect, Vercel Cron |
| Blue | `internal` | Code in this repo that runs on Vercel (routes, lib functions, pages) | `src/proxy.ts`, `syncHevyForAthlete()` |
| Green | `store` | Persistent state | Postgres, Prisma models |
| Purple | `agent` | Local, operator-run or Claude-facing code | `mcp-server/index.ts`, `scripts/*.ts`, the dev-only Garmin sidecar |
| Grey | `client` | A human or browser | Athlete, Browser |

Other conventions:

- Node text is `file path` then `function or endpoint`, so a node names the real thing rather than a layer.
- Edge labels are the actual interface: HTTP verb and path, header auth, function name, Prisma operation, or transport (stdio).
- Cylinder shapes are databases. Dashed edges are optional or dev-only paths.
- Where the code does not let us verify something, the text says **UNCLEAR** rather than guessing.

## History note

The git history has 23 commits between 2026-08-15 and 2026-12-04. The big structural events are the first app import (2026-09-22, Next.js + Postgres + Vercel), the Program/Renpho pages (2026-10-04), the `healfy-update` skill and planned-vs-done session reports (late October), the "Regressive Underload" block (2026-11-15), and the simplification commit `7615571` (2026-12-04, +440/-1,886 lines) that removed the in-app AI coach, planned runs and trends. Current size: about 8.9k lines in `src/`, 1.2k in `scripts/`, 173 in `mcp-server/`, 16 API routes, 7 dashboard pages, 13 models, 4 migrations.
