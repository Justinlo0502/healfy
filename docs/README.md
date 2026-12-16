<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/banners/docs-dark.svg">
  <img alt="Healfy documentation" src="brand/banners/docs.svg" width="100%">
</picture>

# Healfy documentation

Healfy is a single-athlete training dashboard (Next.js 16, Prisma 7, Postgres on Vercel). It pulls data from Strava, Garmin, Hevy and Renpho, and it is driven week to week by Claude Code through a project MCP server and custom skills. This folder explains how it works and how it was built.

There are two halves:

| Folder | What it answers | Start here |
|---|---|---|
| <img src="brand/icons/architecture.svg" width="22" align="top"> [architecture/](architecture/README.md) | How does the system work? Data sources, sync pipeline, data model, domain logic, request lifecycle, deployment, and where Claude plugs in. 15 diagrams. | [architecture/README.md](architecture/README.md) |
| <img src="brand/icons/agentic.svg" width="22" align="top"> [agentic/](agentic/README.md) | How was it built? How I direct AI agents: skills, MCP, subagent orchestration, guardrails, lessons, and how this maps to what semiconductor and EDA employers ask for. 13 diagrams. | [agentic/README.md](agentic/README.md) |
| <img src="brand/icons/diagrams.svg" width="22" align="top"> [diagrams/](diagrams/README.md) | An editable draw.io block-diagram kit (YAML spec → ELK layout → linter, 44 tests), driven by the `block-diagram` skill. | [diagrams/README.md](diagrams/README.md) |
| <img src="brand/logo/app-icon.svg" width="22" align="top"> [brand/](brand/README.md) | The Healfy icon (SVG and PNG, 16 to 1024 px), logo, 1280×640 cover image, palette, typography, banners and the docs icon set, all generated from scripts. | [brand/README.md](brand/README.md) |

## Suggested reading paths

**"I have 5 minutes" (hiring manager).** [agentic/README.md](agentic/README.md), read the TL;DR and the operating-model diagram, then the [industry alignment matrix](agentic/industry-alignment.md#3-the-12-competency-matrix).

**"How does the backend work?" (engineer).** [architecture/README.md](architecture/README.md) (system context), then [backend-pipeline.md](architecture/backend-pipeline.md) (every sync path, route and cron), [data-model.md](architecture/data-model.md) (ER diagram), [domain-logic.md](architecture/domain-logic.md), and [request-lifecycle-and-deploy.md](architecture/request-lifecycle-and-deploy.md).

**"How does Claude fit in?"** [architecture/agent-integration.md](architecture/agent-integration.md) (MCP server and the `update:` loop as system diagrams), then [agentic/skills-and-tools.md](agentic/skills-and-tools.md) and [agentic/orchestration.md](agentic/orchestration.md).

**"I want to reuse this in another repo."** [agentic/playbook.md](agentic/playbook.md): skill, subagent-brief and memory-rule templates, a day-1 checklist, and a worked example for a chip-verification repo.

## Full index

| File | Contents |
|---|---|
| <img src="brand/icons/architecture.svg" width="22" align="top"> [architecture/README.md](architecture/README.md) | What Healfy is, system context diagram, diagram legend |
| <img src="brand/icons/sync-pipeline.svg" width="22" align="top"> [architecture/backend-pipeline.md](architecture/backend-pipeline.md) | Sync fan-out, route and auth table, cron schedule, one section per source (Strava, Garmin, Hevy, Renpho) |
| <img src="brand/icons/data-model.svg" width="22" align="top"> [architecture/data-model.md](architecture/data-model.md) | ER diagram of all 13 Prisma models, JSON-blob design choices, migration history |
| <img src="brand/icons/domain-logic.svg" width="22" align="top"> [architecture/domain-logic.md](architecture/domain-logic.md) | `src/lib` dependency graph, raw Hevy JSON to session reports and e1RM, training-load math as coded |
| <img src="brand/icons/deploy.svg" width="22" align="top"> [architecture/request-lifecycle-and-deploy.md](architecture/request-lifecycle-and-deploy.md) | Browser → proxy → server component → Prisma → Postgres, security model, env vars, deploy pipeline, known gaps |
| <img src="brand/icons/agent-integration.svg" width="22" align="top"> [architecture/agent-integration.md](architecture/agent-integration.md) | MCP server wiring, the `update:` skill loop, the removed in-app AI coach |
| <img src="brand/icons/agentic.svg" width="22" align="top"> [agentic/README.md](agentic/README.md) | Portfolio write-up: operating model, nine achievements with evidence, gaps |
| <img src="brand/icons/timeline.svg" width="22" align="top"> [agentic/timeline.md](agentic/timeline.md) | Project phases and agentic milestones, Aug–Dec 2026 |
| <img src="brand/icons/skills.svg" width="22" align="top"> [agentic/skills-and-tools.md](agentic/skills-and-tools.md) | Every agentic building block: skills, scripts, MCP server, memory, permissions |
| <img src="brand/icons/orchestration.svg" width="22" align="top"> [agentic/orchestration.md](agentic/orchestration.md) | Five orchestration patterns with diagrams, model routing, trust handling |
| <img src="brand/icons/guardrails.svg" width="22" align="top"> [agentic/lessons-learned.md](agentic/lessons-learned.md) | Failures and the guardrails that followed |
| <img src="brand/icons/chip.svg" width="22" align="top"> [agentic/industry-alignment.md](agentic/industry-alignment.md) | Semiconductor/EDA agentic-AI postings, a 12-competency matrix mapped to this repo, roadmap to close the gaps |
| <img src="brand/icons/playbook.svg" width="22" align="top"> [agentic/playbook.md](agentic/playbook.md) | Reusable templates for a new deployment |

## Conventions

- Diagrams are Mermaid and render on GitHub. All 28 were checked with the `mermaid` parser when written.
- Every claim about the code cites a file. Claims about how the project was built cite a commit or say they come from session transcripts. Anything that could not be verified is marked **UNCLEAR** or stated as a gap.
- Branding (banners, icons, logo) comes from [brand/](brand/README.md) and is generated by `brand/build-brand.mjs`.
- Figures are as of 2026-12-15 (23 commits on `main`, 16 API routes, 13 Prisma models, 4 migrations).
