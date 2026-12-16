# Skills and tools: the agentic building blocks in Healfy

This page is a catalogue of every agentic building block in the repository: the custom skills, the scripts behind them, the project MCP server, the third-party skills, the memory system, the permission model, the guardrail file and the browser-based verification. For each one I record what it is for, how it is constrained, how it changed, and the design principle behind it.

Related pages: [README](README.md), [timeline](timeline.md), [lessons learned](lessons-learned.md), [orchestration](orchestration.md), [playbook](playbook.md), [industry alignment](industry-alignment.md). For the application these pieces serve, see [architecture](../architecture/README.md) and especially [agent integration](../architecture/agent-integration.md).

## How the pieces connect

```mermaid
flowchart TD
  U["Developer message<br/>update: ..."]:::human
  SK["healfy-update skill<br/>SKILL.md"]:::agent
  MEM["Memory rules<br/>5 feedback files"]:::agent
  AN["healfy-update.ts<br/>analysis, changes nothing"]:::code
  PP["push-program.ts<br/>--dry-run, --from-week, --day"]:::code
  RC["routine-cleanup.ts<br/>read-only list"]:::code
  TSC["tsc --noEmit"]:::gate
  LIB["src/lib<br/>sessionReport, progress,<br/>program, hevy"]:::code
  HEVY["Hevy API"]:::ext
  DB["Postgres via Prisma"]:::ext
  SRV["MCP server<br/>5 tools, stdio"]:::code
  DT["data-tools.ts<br/>executeTool"]:::code
  CC["Claude Code client<br/>is the model"]:::agent

  U -->|"triggers"| SK
  MEM -.->|"referenced by name"| SK
  SK -->|"1. analyse"| AN
  AN --> LIB
  LIB --> HEVY
  LIB --> DB
  SK -->|"edits program.ts,<br/>briefings.ts"| LIB
  SK -->|"gate"| TSC
  TSC --> PP
  PP -->|"push"| HEVY
  SK -->|"cleanup list"| RC
  CC -->|"tool calls"| SRV
  SRV --> DT
  DT --> DB

  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

The shape to notice: the model never talks to Hevy directly. It reads a report produced by a script, edits source files that are the single source of truth, passes a type check, and only then lets a script (with a dry-run mode) write to the external service.

## 1. Custom skills

### 1.1 `healfy-update`

File: [.claude/skills/healfy-update/SKILL.md](../../.claude/skills/healfy-update/SKILL.md) (136 lines today).

**Purpose.** One word replaces a manual weekly routine. After I log workouts in Hevy I type `update:` and the agent syncs the logs, writes a briefing for each newly logged session, revises the remaining weeks' loads and exercises by the program's published rules, refreshes the expected-versus-actual 1RM and PR outlook, logs the change, and pushes the revised routines back to Hevy. Done sessions get a check mark on the program page automatically because that page reads the Hevy log.

**Trigger.** The message starts with `update:` (or says "healfy update"). Anything after the colon is extra context. The skill states that the trigger is the explicit go-ahead: "Do not ask for approval again for changes the rules below produce; do ask when a rule says to." That sentence exists because an earlier propose-then-wait flow was rejected, and because on Dec 1 an agent that offered two options without applying either drew a one-line instruction to just push. It is the ask-versus-do-not-ask boundary written into the skill.

**Least-privilege tools.** The frontmatter is:

```yaml
allowed-tools: Bash(npx tsx scripts/healfy-update.ts*) Bash(npx tsx scripts/routine-cleanup.ts*) Bash(npx tsx scripts/push-program.ts*) Bash(npx tsc --noEmit*)
```

Shell access while the skill runs is limited to those four commands. The skill's file edits go through the normal edit tools, but the only way to reach the external API is through two scripts whose behaviour I can read in full.

**Step structure (nine steps).**

1. Run the analysis script. It syncs Hevy and prints, for each logged session without a briefing, plan versus done, AMRAP reps, e1RM, my own notes and swaps. If the sync fails the skill reports it and continues with stored data. If nothing is new it says so and stops without editing.
2. Brief each past workout in `src/lib/briefings.ts` (verdict, summary, highlights), keyed by week and day. Existing keys are never rewritten unless asked.
3. Update future weights from the "Proposed loads" section, which encodes the progression rules. Edit only sessions still to come.
4. Handle substitutions with a decision table (same swap twice means replace it, one partial swap means leave and mention, a swapped main lift means never auto-swap, ask).
5. Report progression and expected PR from `src/lib/progress.ts`, the single algorithm, without recomputing by hand.
6. Log the change at the top of `PROGRAM_LOG` in `src/lib/programLog.ts`.
7. Typecheck, dry-run the push, push, verify.
8. List Hevy routines to delete by hand.
9. Reply short and in a fixed order, without pasting the raw report.

**Design principles encoded in it.**

- *A session's plan is the Hevy routine as it stood that day, not today's program file.* Hevy overwrites a routine with the logged sets when you accept its "update routine?" prompt, so briefing against the stored routine would make every session look like a hit. The skill briefs against the plan as it stood and keeps past statuses honest after the program is revised.
- *Never invent sets, notes or numbers.* If the report says something was not logged, the reply says so. This is the no-fake-data memory restated as a skill rule.
- *Safety and stated constraints outrank arithmetic.* The script proposes loads, and the skill lists the judgement overrides (never start a lift below what was recently logged, session length cap, no supersets on compound lifts, an injury-substitute carried through). If a note mentions pain or a bad day, that wins and the reply says so.
- *The skill's Rules section mirrors the Rules panel on the program page*, so the user and the agent read the same rules. That sentence has a history, covered in lessons learned.

**Evolution.** Six commits in about five weeks:

| Commit | Date | Change |
|---|---|---|
| 6b05387 | Oct 26 | Created (about 115 lines) with the analysis script |
| f02c74c | Oct 27 | Small edit when the report moved into a shared library |
| 529723c | Nov 1 | Added the Hevy cleanup step after the API's missing delete was confirmed |
| 738c69c | Nov 15 | Rewritten for the new block |
| 1b5e382 | Nov 24 | Paused bench returned to Wednesday |
| 9add314 | Nov 30 | Double progression for the weighted pull-up, a test week, no deload, fixed-set Monday bench |

The rule changes landed in the same commit as the code and program changes they governed, so the skill never described a program that no longer existed.

### 1.2 `block-diagram`

File: [.claude/skills/block-diagram/SKILL.md](../../.claude/skills/block-diagram/SKILL.md) (56 lines). Created Oct 4 in commit ad4fe68 together with the whole kit in [docs/diagrams](../diagrams/README.md).

**Purpose.** Produce editable draw.io block diagrams of the codebase without the model ever writing diagram XML or coordinates.

**Trigger.** A request for a block or architecture diagram, or a refresh after code changes.

**Least-privilege tools.** `Bash(python3 docs/diagrams/*)` and `Bash(python docs/diagrams/*)`. Nothing else in the shell.

**Step structure.**

0. First run only: fill the `project:` section of the config. Unclear values are written as `UNSURE: <question>`, and the skill stops for my approval.
1. Update `spec.yaml` from the code. Every block has a stable id, label, parent and source file. Every connection carries the real interface name, not "data". The skill stops and shows me the spec and its questions before building.
2. Build with `build_diagram.py`. Layout is computed by the ELK engine and an A-star edge router, and the linter runs automatically.
3. Fix lint output, at most three iterations, always by editing the spec, never the XML. The skill carries a table mapping each lint rule to its usual fix.
4. If a PNG was exported, look at it and report what the linter cannot catch.

**Design principles.**

- *The model extracts structure and scripts do geometry.* The 534-line [build_diagram.py](../diagrams/build_diagram.py) and the linter are deterministic, covered by 44 pytest tests.
- *The linter is the gate.* Rules are coded (`label-overflow`, `edge-through-block`, `wrong-endpoint`, `missing-connection` and others), so the loop is mechanical and bounded.
- *Protect hand edits.* Ids are never renamed. `--relayout` and `--restyle` run only when asked, because a relayout discards manual positioning. The manifest file is committed with the diagram so cells added by hand survive rebuilds.
- *Cap what a reader has to hold.* The spec allows at most 12 blocks per page and bounds label lengths.
- *Do not invent.* Blocks and connections must come from the code, and unclear items become questions.

**Portability.** [CURSOR_PROMPTS.md](../diagrams/CURSOR_PROMPTS.md) lets the same kit run from a different editor: prompt 1 fills the config once, prompt 2 produces a spec per diagram. The README refers to a Cursor rules file for that route, which is not present in this repository, so I treat the Cursor route as documented but not exercised here. The kit is also tool-agnostic in that the scripts have no dependency on Claude Code. I have no surviving transcript of the skill being invoked, so I describe its design and tests but make no claim about how often it was used.

## 2. Scripts behind the skills

All three live in [scripts/](../../scripts/) and share library code in `src/lib` so that the script, the website and the skill agree on every number.

| Script | Lines | Role | Flags | Behaviour |
|---|---|---|---|---|
| [healfy-update.ts](../../scripts/healfy-update.ts) | 381 | Analysis half of `update:` | `--no-sync`, `--all`, `--json` | Syncs Hevy, prints per-session plan versus done, substitutions, proposed loads and expected-versus-actual 1RM. Changes nothing. |
| [push-program.ts](../../scripts/push-program.ts) | 237 | Writes the program to Hevy | `--dry-run`, `--from-week N`, `--day D` | Idempotent by routine title: existing routines are updated in place, missing ones created. Never touches sessions whose date has passed, so finished sessions stay as logged. |
| [routine-cleanup.ts](../../scripts/routine-cleanup.ts) | 60 | Cleanup checklist | none | Read-only. Lists routines for past sessions and stale duplicate copies. |

**Why the analysis script changes nothing.** The expensive mistakes in this workflow come from writing, so the half that reads is kept separate from the half that writes. The model edits files only after it has read the report, and the report can be re-run (`--no-sync` to skip the network, `--all` to re-brief everything, `--json` for machine-readable output) without side effects.

**Why `push-program.ts` is idempotent and resumable.** Hevy rate-limits with HTTP 429. On the Nov 17 push of weeks 1 to 6, a limit was hit part way through, and `--from-week` and `--day` let me resume rather than re-push everything. Idempotency by title makes a retry safe. `--dry-run` prints what would be created, and the skill always runs it before the real push. The script began life as `push-comeback-block.ts` and was renamed when the block rolled over on Nov 15 (commit 738c69c).

**Why `routine-cleanup.ts` only lists.** Hevy's public API has no routine delete: `DELETE /v1/routines/:id` returns 404, confirmed, and the skill says never to try. So the script reads Hevy and prints what I should delete by hand, which is past sessions and stale duplicates. It deliberately does not touch the local routine rows, because the program page and the update report read those as the plan each past session was done against. A tool that knows what it cannot do, and says so, is better than one that fails mysteriously.

**Shared logic.** [sessionReport.ts](../../src/lib/sessionReport.ts) and [progress.ts](../../src/lib/progress.ts) are used by both the scripts and the web page. When the report logic moved into the shared library on Oct 27 (commit f02c74c), the analysis script shrank from 534 to 381 lines. The point of that move is that the UI and the agent cannot disagree about whether a session was ahead or behind.

## 3. The project MCP server

Files: [mcp-server/index.ts](../../mcp-server/index.ts) (104 lines), [.mcp.json](../../.mcp.json), [src/lib/data-tools.ts](../../src/lib/data-tools.ts). Added Sep 22 in commit 755cb65.

- **Transport and registration.** A stdio server built on the MCP SDK, registered in `.mcp.json` at project scope so Claude Code starts it automatically. It is launched with `node node_modules/tsx/dist/cli.mjs` rather than `npx`, because `npx` resolution depends on the working directory of the spawning process.
- **Five tools:** `get_recent_activities`, `get_activity_detail`, `get_training_load_status`, `get_recovery_status` and `sync_garmin` (pulls fresh Garmin data without the dev server running). Each is declared with a zod schema and a description written for the model, including hints such as "get the activityId from get_recent_activities first".
- **No API key.** The server's header comment says it directly: the client is the model, and this process only answers tool calls. There is no model call inside the server.
- **Shared implementation.** The tool bodies live in one function, `executeTool`, in `data-tools.ts`. Before PR #1 (Dec 4) the same functions also served an in-app coach chat, which was deleted as part of simplifying the site while the MCP surface was kept (the file was renamed from `chat-tools.ts` to `data-tools.ts`). One implementation behind two possible clients is why removing the chat did not break the server.
- **Access control.** The athlete id is resolved server-side and never supplied by the client, so a tool call can only touch that athlete's data.
- **What it is not.** It is not published, versioned or covered by tests of tool-call quality. See [industry alignment](industry-alignment.md) for that gap.

The Hevy writes in the `update:` workflow do not go through MCP. They go through the repository's own API client and scripts, which are easier to dry-run and version. I have no evidence of calls to a Hevy connector from this repo, so I do not claim any.

## 4. Third-party skills with pinned hashes

Nine Prisma skills (CLI, client API, compute, database setup, driver adapter implementation, MongoDB upgrade, Postgres, Postgres setup, upgrade to v7) are installed under `.agents/skills/` and recorded in [skills-lock.json](../../skills-lock.json). Each entry names its source (`prisma/skills` on GitHub), its path and a SHA-256 `computedHash`. That is lockfile discipline applied to prompts: if the upstream skill text changes, the hash no longer matches, so a skill cannot silently change what the agent is told to do. I treat third-party skill content as code that influences behaviour and review it accordingly. I did not author these and do not claim them as mine.

## 5. Memory: rules traced to corrections

Memory lives outside the repository, in the per-project Claude Code memory folder, as one index file plus one file per rule. Every entry has a type, an origin session id, a description, and a body in a fixed shape: the rule, a **Why** line (the incident that produced it) and a **How to apply** line (when it should fire). Entries are cross-referenced with wiki-links, and the skill refers to two of them by name ("see the no-fake-data memory", "see the training-program-preferences memory"), which ties the two systems together.

| Rule | Triggered by | What it encodes |
|---|---|---|
| no-fake-data | The site showed mock data after a database re-seed during the move to Postgres (Oct 1) | Never seed, mock or fall back to fake values. The seed creates a login only. Empty data means an empty state. Reused as a guardrail in the skill and in every subagent brief. |
| training-program-preferences | An improvised plan I rejected as poor (Oct 4, edited Nov 15 and Nov 24) | Base programs on named, cited programs. Fixed weekly structure and a session length cap. Never start a lift below recent logs. Safe exercise selection around a known joint sensitivity. |
| workout-analysis-after-sync | I said I would update manually from then on (Oct 26) | Analyse every new workout unprompted and in depth, but change the program only when I write `update:`. This memory is what produced the skill. |
| hevy-failed-attempts | A failed max attempt was logged as completed reps and nearly set the next block's loads too high (Nov 15) | Confirm top singles before calling a PR or basing loads on them. |
| an injury constraint (squat and deadlift) | A one-line aside while recovering (Nov 30, updated Dec 1) | Missing sets for those lifts are the injury, not misses. Do not push loads or repeat them. Ask before removing or reintroducing. |

What I want a reader to take from this: the first rule came from an angry reaction and the last from a casual aside, and both are stored in the same structured form. Memory is the mechanism that turns a correction into a durable behaviour change rather than a repeated conversation. The rule files deliberately carry their reason, because a future session (or a colleague) can tell when a rule no longer applies.

## 6. Permissions

- [.claude/settings.json](../../.claude/settings.json) (committed) has three allow rules: a `curl` to the local sidecar port, `npx tsc --noEmit*`, and `tasklist *`. Everything else prompts.
- Each skill narrows the shell further through its own `allowed-tools` (section 1).
- A local settings file (not committed, ignored by git) holds machine-specific allowances and enables the project MCP server. I keep it out of the repository on purpose.
- During the Dec 4 session an automatic permission check blocked a database update it judged destructive. The agent did not look for a way around the block. It reported two options and proceeded only after my follow-up. It also disclosed afterwards that it could not restore the previous login, because only a one-way hash had been stored. That is the behaviour I want from an agent: stop at the boundary and be honest about irreversibility.
- Secrets handling: probes that printed API responses redacted tokens before output, and environment values were reported by key name and length only.

I use no hooks in this project. I have no evidence of hooks, plan mode or scheduled agent tasks in the repository or its sessions, so I do not claim them.

## 7. AGENTS.md and CLAUDE.md as a guardrail

[CLAUDE.md](../../CLAUDE.md) contains a single import of [AGENTS.md](../../AGENTS.md), which tells every agent that this version of Next.js has breaking changes and that it must read the relevant guide in `node_modules/next/dist/docs/` before writing code. The file is written and refreshed by `next dev` itself. It was committed with the app's first source import (755cb65), so the guardrail existed from the start. Every subagent brief I wrote later begins with "Read AGENTS.md first". It is a small file, but it addresses a specific failure mode: a model confidently writing against an API version it was trained on rather than the one installed.

## 8. Playwright as the agent's eyes

Playwright was added on Oct 27 (commit f02c74c) with the first spec in [e2e/program.spec.ts](../../e2e/program.spec.ts). Subagents later extended it to three projects (desktop, phone and a 360 px "small" viewport) and 15 tests, including dark mode. Its use is for verification by the model, not only for regression: subagents were told to take screenshots and measure element heights, and the orchestrator then read the images itself. That turned "looks better" into numbers (one session card went from 1307 px to 645 px on desktop in a single round). The 360 px project exists because the orchestrator saw, in a screenshot, a defect a subagent had reported as passing. The browser-extension tools were available in my sessions but I used Playwright for all browser verification.

## Summary of design principles

1. Deterministic scripts do analysis, geometry and writes. The model supplies judgement and prose.
2. Every write path has a dry-run, a gate, or both.
3. Shell access is narrowed per skill to the exact commands needed.
4. Rules live in version control next to the code they govern, and change in the same commit.
5. Corrections become memory with a recorded reason, and skills reference them by name.
6. The agent's claims about its own work are checked against something it cannot argue with: a type check, a linter, a measured height, a dry-run.
