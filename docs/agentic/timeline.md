# Timeline: git phases and agentic milestones

Source: `git log` on `main` (23 commits, 2026-08-15 to 2026-12-04; 17 carry a Claude Co-Authored-By trailer) plus surviving Claude Code session transcripts. The earliest agentic work (first skill, first memories, MCP wiring) is evidenced by git and memory metadata, not transcripts. Back to the [overview](README.md).

```mermaid
timeline
  title Healfy: 7 git phases and agentic milestones
  section Phase 1 Foundation
    2026-08-15 : Repository created
    2026-09-22 : App source and Postgres switch
               : Project MCP server added
               : AGENTS.md guardrail committed
  section Phase 2 Program and bodyweight
    2026-10-01 : No-fake-data memory
    2026-10-04 : Program and Bodyweight pages
               : block-diagram skill and 44-test kit
    2026-10-12 : Block week 2 loads
  section Phase 3 Skills and reports
    2026-10-21 : Progress page
    2026-10-26 : healfy-update skill
    2026-10-27 : Planned-vs-done report and Playwright
  section Phase 4 Weekly updates
    2026-11-01 : Update run
    2026-11-08 : Week 5 update
  section Phase 5 New block and UI
    2026-11-15 : 23-minute block rollover
    2026-11-24 : Renpho root cause
               : 3-round orchestrated UI compaction
  section Phase 6 Block extension
    2026-11-27 : W2 briefings and week 3 loads
    2026-11-30 : Progression rewritten to published logic
  section Phase 7 Simplification
    2026-12-04 : PR 1 verified by coordinator and worker
    2026-12-15 : This documentation fan-out
```

## Milestones

| Date (2026) | Milestone | Agentic technique | Evidence |
|---|---|---|---|
| Aug 15 | Repository created with a placeholder README | None yet | `c3b652d` |
| Sep 22 | First working app (Strava, Garmin, Hevy, Prisma on Postgres, Vercel config) | `CLAUDE.md` pointing to `AGENTS.md` ("this is not the Next.js you know, read the bundled docs first") so every agent session starts from the same guardrail; permission allowlist in `.claude/settings.json` | `755cb65`, [../../AGENTS.md](../../AGENTS.md) |
| Sep 22 | Project MCP server `healfy` | Agent-facing tool surface (5 tools) reusing the app's data layer; registered in `.mcp.json` | `755cb65`, [../../mcp-server/index.ts](../../mcp-server/index.ts) |
| Oct 1 | Mock data appeared across the site after a re-seed; rule added that seed creates the login only | Feedback memory (`no-fake-data`) | Memory file; see [lessons-learned.md](lessons-learned.md) |
| Oct 4 | Program page and Bodyweight page (Renpho) | Memory for training-program preferences added in the same period | `ad4fe68` |
| Oct 4 | draw.io diagram kit and `block-diagram` skill | Model extracts a YAML spec, scripts do geometry, linter gates, 44 pytest tests, Cursor-portable prompts | `ad4fe68`, [../../.claude/skills/block-diagram/SKILL.md](../../.claude/skills/block-diagram/SKILL.md), [../diagrams/README.md](../diagrams/README.md) |
| Oct 12 | Block week 2 loads and warm-ups | Manual-with-agent content update, the chore the skill later absorbed | `8fcd55c` |
| Oct 26 | `healfy-update` skill created with `scripts/healfy-update.ts` | One-word trigger replaces "propose, wait for approval"; `allowed-tools` limited to 4 commands; memory for analyse-after-sync | `6b05387`, [../../.claude/skills/healfy-update/SKILL.md](../../.claude/skills/healfy-update/SKILL.md) |
| Oct 27 | Planned-vs-done report on the program page; Playwright installed | Shared library used by both script and page, so the agent and the UI cannot disagree; e2e becomes a verification gate | `f02c74c`, `e2e/program.spec.ts` |
| Nov 1 | Weekly update through the skill; cleanup step added after learning Hevy cannot delete routines | Skill grows rules from API limits | `529723c`, [../../scripts/routine-cleanup.ts](../../scripts/routine-cleanup.ts) |
| Nov 8 | Week 5 briefings, week 6 loads, swaps | Skill run | `6d78e88` |
| Nov 15 | Regressive Underload block created in 23 minutes: research, reviewed proposal, archive, 25 Hevy routines, site, push | Research before build, dry run then real push, memory and skill updated in the same commit | `738c69c`, [../../scripts/push-program.ts](../../scripts/push-program.ts) |
| Nov 17 | Hevy rate limiting (HTTP 429) during a push | Resume flags `--from-week` and `--day`, background retry, only re-push what changed | Session transcript; push script flags |
| Nov 24 | Renpho sync dead since Oct 19, root cause found | Live-API reproduction, `web-fetch` subagent reading the upstream client, end-to-end sync check, asked before pushing | `e102f7d` |
| Nov 24 | 3-round orchestrated UI compaction | "You are the orchestrator": sequential Sonnet subagents with pass/fail checklists, orchestrator reviews diffs and screenshots, 360 px Playwright project added | `5c6de91`, `5c62c64`, `0c8b8ae` |
| Nov 24 | Briefings for W1 and W2 Monday; paused bench back on Wednesday | Skill plus a correction folded into memory and skill | `1b5e382` |
| Nov 27 | W2 Wednesday and Friday briefed; week 3+ loads set | Skill run | `595b2ae` |
| Nov 30 | Bench and pull-up progression rewritten after I rejected an invented scheme; block extended to week 7 with a Dec 5 test day | Rules rewritten to published-program logic and mirrored on the site's Rules panel | `9add314`, [lessons-learned.md](lessons-learned.md) |
| Dec 4 | PR #1: drop AI coach, planned runs, trends (31 files, +440 / -1886) | Coordinator session spawned workers; worker verified branch with Playwright, private preview, merge-state check | `7615571` |
| Dec 15 | This documentation set | Parallel fan-out of 4 research subagents (3 Sonnet, 1 Haiku), then 3 writer subagents; orchestrator fact-checked against git | [orchestration.md](orchestration.md) |

## Phase summary

| Phase | Dates | Commits | Theme |
|---|---|---|---|
| 1. Foundation | Aug 15 to Sep 22 | 5 | App, Postgres, Vercel, MCP server |
| 2. Program and bodyweight | Oct 4 to Oct 12 | 3 | Program page, Renpho, units, diagram kit |
| 3. Progress, skills, planned-vs-done | Oct 21 to Oct 27 | 4 | Skills and the first Playwright test |
| 4. Weekly program updates | Nov 1 to Nov 8 | 2 | The recurring chore the skill absorbs |
| 5. New block and logged-session cards | Nov 15 to Nov 24 | 6 | Block rollover, Renpho fix, UI rounds |
| 6. Block extension | Nov 27 to Nov 30 | 2 | Rule rewrite, week 7 |
| 7. Simplification | Dec 4 | 1 | Net deletion of about 1,450 lines |

The 50,738 lines in `755cb65` are mostly copied third-party skill reference docs, not application code. Related: [skills-and-tools.md](skills-and-tools.md), [../architecture/README.md](../architecture/README.md).
