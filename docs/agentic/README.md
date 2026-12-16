<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../brand/banners/agentic-dark.svg">
  <img alt="Healfy agentic engineering" src="../brand/banners/agentic.svg" width="100%">
</picture>

# Agentic engineering in Healfy

A portfolio write-up of how I direct AI coding agents on a real, long-running project. It is written for an engineer or hiring manager who wants to know what I actually did, what the agents did, and how I checked their work.

**A note on authorship.** I am the developer. I set goals, made the decisions, reviewed the output and held commit authority. Claude Code (and the subagents it spawned) wrote most of the code and ran most of the commands. I am not claiming I typed this system by hand, and I am not claiming the agent worked unsupervised. The skill this repository is meant to show is the direction: choosing what to delegate, writing briefs, defining checks that do not depend on the agent's own say-so, and turning every failure into a durable guardrail.

Companion documents in this folder: [timeline.md](timeline.md), [lessons-learned.md](lessons-learned.md), [industry-alignment.md](industry-alignment.md), [skills-and-tools.md](skills-and-tools.md), [orchestration.md](orchestration.md), [playbook.md](playbook.md). System internals are in [../architecture/README.md](../architecture/README.md).

## TL;DR

- **One word replaces a manual weekly chore.** The `update:` skill turns a single message into sync, per-session briefing, rule-based re-plan of the remaining weeks and a push of about 20 to 25 routines to Hevy. It was created and then revised in 5 more commits over 5 weeks, and 8 update or rollover commits were produced with it between Oct 26 and Nov 30.
- **A whole training block rolled over in 23 minutes** (research, review of a proposal, archive, new program, 25 Hevy routines created, site updated, commit pushed). Commit `738c69c`: 14 files, +744 / -755.
- **Orchestrated UI work was measured, not asserted.** Three rounds of Sonnet subagents, reviewed by me and the orchestrating session, took one session card from 1307 to 645 px on desktop and 2402 to 984 px on mobile (after round 2), and grew the Playwright suite from 3 to 15 tests across three viewports.
- **Deterministic checks sit between the agent and the commit.** Dry-run flags on every script that writes to Hevy, `tsc --noEmit`, Playwright at 360 px, a lint-gated diagram generator with 44 pytest tests, and a rule that I (or the orchestrating session) commit, never a subagent.
- **Failures became rules.** Five durable memory files, each traced to a specific correction, plus rule text mirrored on the site so the human and the agent read the same rules. 17 of the 23 commits on `main` carry a Claude Co-Authored-By trailer.

## What Healfy is

Healfy is a single-athlete training dashboard built with Next.js 16, React 19, Prisma 7 and Postgres. It pulls data from Garmin, Strava, Hevy (lifting logs) and Renpho (body composition), computes training load and estimated one-rep maxes, and shows a planned-versus-done view of a periodised lifting block. The repository is small enough to hold in one head (about 8,900 lines under `src/`) and real enough to have rate limits, flaky upstream APIs, a database migration history and a deploy target.

I treat it as a testbed for agent-assisted engineering because it has the properties that make agents risky: unofficial third-party APIs that change under you, a write path to an external system (Hevy routines), and domain rules that an agent can plausibly invent. Those properties forced me to build the operating model below. System design details, including the sync pipeline, data model and domain logic, are in [../architecture/README.md](../architecture/README.md).

## The operating model: I direct, agents execute, deterministic code verifies

```mermaid
flowchart LR
  subgraph HUM["Human"]
    H1["Developer<br/>goals, taste, decisions"]:::human
    H2["Approval and<br/>commit authority"]:::gate
  end
  subgraph AGT["Agents"]
    O["Orchestrating session<br/>plans, briefs, reviews diffs"]:::agent
    S["Subagents<br/>implement and measure"]:::agent
    K["Skills and memory<br/>durable rules"]:::agent
  end
  subgraph DET["Deterministic code"]
    SC["Scripts and shared lib<br/>sync, report, push"]:::code
    M["Project MCP server"]:::code
    G1["Dry-run flag"]:::gate
    G2["tsc and lint"]:::gate
    G3["Playwright<br/>desktop, phone, 360px"]:::gate
  end
  subgraph EXT["External systems"]
    X1["Hevy API"]:::ext
    X2["Garmin, Strava, Renpho"]:::ext
    X3["Git and GitHub"]:::ext
  end
  H1 -->|"one-line directive"| O
  O -->|"brief with ground rules<br/>and pass/fail checklist"| S
  K -.->|"loaded rules"| O
  S -->|"edits and screenshots"| O
  O -->|"runs"| SC
  SC -->|"read"| X2
  M -->|"queries"| X2
  O -->|"queries"| M
  SC -->|"preview first"| G1
  G1 -->|"then real push"| X1
  O -->|"verify"| G2
  O -->|"verify"| G3
  G2 --> H2
  G3 --> H2
  H2 -->|"commit and push"| X3
  O -->|"report, not approval"| H1
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

The rules of the loop, each of which I enforce rather than hope for:

1. **Briefs open with ground rules.** Every subagent brief starts with: read `AGENTS.md` first, do not commit or push, do not seed or fabricate data, do not call Hevy or Garmin. Then context with file paths, then a measurable goal, then a checklist.
2. **Handbacks are reports, not approvals.** A subagent's "all green" is an input to review. It is never the reason to merge (see [lessons-learned.md](lessons-learned.md)).
3. **Anything that writes to an external system has a preview.** `scripts/push-program.ts` supports `--dry-run` and resume flags (`--from-week`, `--day`), is idempotent by title, and never touches past dated sessions.
4. **Shared code, not shared prose.** The script, the web page and the skill use the same library (`src/lib/sessionReport.ts`, `src/lib/progress.ts`), so the agent cannot disagree with the UI about what a number means.
5. **Commit authority stays with the orchestrator and me.** Named files are staged, never `git add -A`.

## Achievements

### 1. The `update:` skill: one word, whole-program revision

**Problem.** After each workout I used to have to: sync Hevy, read the logs, write a briefing per session, adjust six or seven weeks of loads, update cues, record the change, push 20 to 25 routines under a rate limit, list stale routines, and commit.

**What I asked.** I rejected the earlier "propose, then wait for approval" flow and asked for a one-word trigger that is the go-ahead to revise and push.

**Technique.** A project skill, [`healfy-update`](../../.claude/skills/healfy-update/SKILL.md), with nine numbered steps (analyse, brief every session, update future weights, handle substitutions, progression and expected PRs, log, push and verify, Hevy cleanup, concise reply). Its frontmatter `allowed-tools` limits the shell to four commands (the analysis script, the cleanup script, the push script and `tsc --noEmit`), so the skill runs with least privilege. A clear boundary separates "do not ask again for changes the rules produce" from "do ask when a rule says to" (main lifts are never auto-swapped). The analysis half, [`scripts/healfy-update.ts`](../../scripts/healfy-update.ts), only reads and reports. The write half, [`scripts/push-program.ts`](../../scripts/push-program.ts), has the dry run and resume flags.

**Verification.** Dry run before every real push; the script's own report is the source of numbers and the skill forbids recomputing them by hand; `tsc --noEmit` after edits; the skill requires "never invent sets, notes, or numbers" and to say plainly when something was not logged.

**Result.** On Nov 24 a single invocation briefed 4 sessions, switched Wednesday back to paused bench, swapped two accessories, rewrote cues, logged the change and pushed weeks 2 to 6 (about 20 routines). The surviving transcripts show roughly 15 to 25 tool calls over 5 to 10 minutes per update. I invoked it in 4 surviving sessions; git shows 8 update or rollover commits in 5 weeks, and the skill was revised 5 times after creation, each time in the same commit as the code it describes.

**Evidence.** `6b05387` (created Oct 26), `f02c74c`, `529723c`, `738c69c`, `1b5e382`, `9add314`; [SKILL.md](../../.claude/skills/healfy-update/SKILL.md); [scripts/routine-cleanup.ts](../../scripts/routine-cleanup.ts).

### 2. The 23-minute block rollover

**Problem.** Starting a new 6-week block meant research, a plan, archiving the old data, new loads, the site, 25 Hevy routines and a commit.

**What I asked.** I asked for a block with more volume, then, after a short proposal review, told the agent to proceed, name it "Regressive Underload", put it in its own Hevy folder, update the site and push to GitHub. I supplied my current estimated max and the fact that a recent top single had failed.

**Technique.** The agent read memory first, then researched published programs (GZCLP, Candito, 5/3/1 and daily-undulating-periodisation literature; 6 searches, 3 page fetches) before building, in line with a rule I had recorded earlier. It presented "five changes" for review, built, then verified: typecheck, ESLint, Playwright screenshots of the page, a dry run that resolved all 25 routines, the real push, memory and skill updates, commit and push.

**Result.** 23 minutes from first message to pushed commit. 25 routines created in a new Hevy folder, old block moved to `src/lib/archive` with `git mv`. Commit `738c69c`: 14 files, +744 / -755.

**Evidence.** `738c69c`; [scripts/push-program.ts](../../scripts/push-program.ts) (renamed from the earlier block-specific script in that commit).

### 3. Orchestrated, measured UI compaction (3 rounds)

**Problem.** The planned-versus-done session cards were far too long to scan.

**What I asked.** I asked for planned and done to sit side by side, told the session "you are the orchestrator, make the decisions", and later "run it until it's good, then push".

**Technique.** The orchestrating session launched three sequential background Sonnet subagents, each with a pass/fail checklist and an instruction to take screenshots and measure card heights. After each round the orchestrator read the diff and looked at the screenshots, named what still bothered it, and only then started the next round.

| Round | Subagent task | What review caught | Commit |
|---|---|---|---|
| 1 | Planned and done side by side | A value ("3 x 8-10 / arm") overflowed a 120 px column; the orchestrator widened it to 136 px itself | `5c6de91` |
| 2 | Fold coaching cues and the brief away on logged cards | Measured: 1307 to 645 px desktop, 2402 to 984 px mobile | `5c62c64` |
| 3 | One grid for every row, tighter chips, 360 px Playwright project, dark mode | The subagent reported all items green; the orchestrator found a superset pill breaking mid-word on narrow screens and fixed it | `0c8b8ae` |

**Verification.** Playwright at desktop, phone and 360 px; screenshots read back by the orchestrator; 15 passing tests at the end (up from 3). I did not verify the final desktop height of the first card, because the transcript's last measurement was truncated, so I only quote the round-2 numbers above.

**Result.** Three reviewed commits in about 45 minutes, with cards roughly half their original height after round 2.

### 4. Root cause of a silently dead sync in 8 minutes

**Problem.** The Renpho body-composition sync had been failing since Oct 19 without any visible symptom.

**What I asked.** One line: the Renpho data is not working.

**Technique.** The agent reproduced the failure against the live API (error code -114), then delegated reading of the upstream open-source Renpho client to a `web-fetch` subagent (5 fetches, about a minute) to compare headers and versions. It patched the login to send `appVersion` and `platform`, ran the real sync code against the database, deleted its own temporary script, and stopped to ask before pushing.

**Verification.** End-to-end run of the actual sync function, not a unit test of the patch; secrets redacted in all probe output.

**Result.** 102 weigh-ins recovered. Root cause identified and fixed in 8 minutes of session time.

**Evidence.** `e102f7d`; [src/lib/renpho.ts](../../src/lib/renpho.ts).

### 5. PR #1 verified by a coordinator and worker session pair

**Problem.** A large simplification (31 files, +440 / -1886: remove the AI coach, planned runs and trends) needed an independent look before merge.

**Technique.** A coordinator Claude session spawned two worker sessions on my machine through a remote relay. The worker was told explicitly that the coordinator's note was not from me, and it kept that trust boundary. It ran the PR branch locally, logged in, took screenshots of 7 pages with Playwright, published a private HTML preview with the screenshots, then checked merge state with `git fetch` and `git merge-base`. It found the PR had already been merged, undid its trial merge instead of creating an empty one, and reset to a clean tree.

**Result.** A verified merge (`7615571`) and a worker that checked state before acting instead of assuming the work was pending. This was a coordination test, not a high-throughput win; the numbers are modest (about 4 minutes for the preview session).

### 6. An MCP server that reuses the app's data layer

**Problem.** I wanted Claude Code, and Claude Desktop, to query my Garmin-derived training data directly, without building another API.

**Technique.** [`mcp-server/index.ts`](../../mcp-server/index.ts) is a stdio MCP server (name `healfy`, 5 tools: recent activities, activity detail, training-load status, recovery status, and a Garmin sync). The tool bodies live in `src/lib/data-tools.ts`, the same module the app used for its in-product chat. When PR #1 deleted the in-app chat, the module was renamed and the MCP surface survived unchanged. It is registered in `.mcp.json` at project scope, launched through `node node_modules/tsx/dist/cli.mjs` because `npx` resolution depended on the spawning process's working directory. No API key is needed because the client is the model; the server only answers tool calls.

**Result.** The MCP server was added Sep 22 (`755cb65`). Adding a typed tool is one registration plus one function in a module the app already tested. See [../architecture/agent-integration.md](../architecture/agent-integration.md) for the wiring.

### 7. A draw.io diagram kit: the model extracts structure, scripts do geometry

**Problem.** Agent-drawn diagrams are unreliable: overlapping boxes, invented coordinates, edits that destroy manual layout.

**Technique.** The [`block-diagram`](../../.claude/skills/block-diagram/SKILL.md) skill forbids hand-writing draw.io XML. The model reads the code and writes a YAML spec; it stops to show the spec and open questions; a 534-line Python builder lays it out (ELK); a linter reports rule-coded errors such as `label-overflow` and `edge-through-block`; the model may iterate at most 3 times; `--relayout` is forbidden without asking, to protect manual edits; ids are never renamed. The kit also ships `CURSOR_PROMPTS.md`, so it works from Cursor as well as Claude Code.

**Verification.** 44 pytest tests (verified by collection), plus the linter as a gate.

**Result.** A diagram workflow where the nondeterministic step (extraction) is separated from the deterministic one (layout and lint). Created Oct 4 in `ad4fe68`; I have no surviving transcript of it being invoked, so I claim the design, not usage. See [../diagrams/README.md](../diagrams/README.md).

### 8. Memory as durable guardrails

Five memory files, each tagged with the session that produced it, each with a "why" and a "how to apply". Examples: never show fabricated data; base programs on published, named programs and never start a lift below recently logged weights; analyse each new workout unprompted but change the program only on `update:`; treat failed attempts in Hevy as unconfirmed until I say otherwise; treat missing sets under an injury constraint as the constraint, not a miss. The skill refers to memories by name, so rules live in one place and are cited rather than copied. Full story in [lessons-learned.md](lessons-learned.md).

### 9. This documentation was itself produced by a parallel fan-out

The docs you are reading were built the way I build everything else. I directed a session that launched 4 research subagents in parallel (3 Sonnet, 1 Haiku: architecture facts, chip-company hiring research, past-session mining, git history), then 3 writer subagents that consumed those reports. The orchestrating session fact-checked the reports against git and corrected 2 errors before writing (the MCP server's introduction date and the number of session briefings in the current block), then corrected the writers' drafts the same way (for example this block-rollover commit's diff size). That fact-check step is the same pattern as the UI work: reports are inputs, git is ground truth. See [orchestration.md](orchestration.md).

## How this maps to what chip companies ask for

I researched current agentic-AI postings from semiconductor and EDA employers. The full mapping, with sources and an honest account of which postings I could verify, is in [industry-alignment.md](industry-alignment.md).

| What employers describe | What this repo shows | Strength of evidence |
|---|---|---|
| Tool use and function calling | Project MCP server with 5 typed tools; skills with narrowed `allowed-tools` | Partial: real tools, but no agent loop of my own beyond Claude Code |
| MCP servers and clients | [`mcp-server/index.ts`](../../mcp-server/index.ts), `.mcp.json` | Strong to build; not yet published or evaluated |
| Planner and task-agent orchestration | Orchestrator plus sequential and parallel subagents with checklists | Partial: real, but hand-directed and not framework-based |
| Deterministic checks and guardrails | Dry-run, resume flags, `tsc`, Playwright, lint-gated diagrams, 44 tests | Strong |
| Human review gates | Commit authority, "reports are not approvals", confirm-before-PR rule | Strong |
| Reusable skills and instruction libraries | 2 authored skills, 9 pinned third-party skills with hashes, memory | Strong |
| Evals and benchmarks | Measured UI heights, test counts; no model eval harness | Gap (see below) |
| EDA or RTL domain fluency | None here; this is a data and web project | Gap |

## What I would do next

I would rather state the gaps than have a reader find them.

- **No measured eval harness.** I verify outputs with tests and screenshots, but I have no task set with ground truth, no baseline and no success or override rate for the agent itself. This is the most valuable thing to build next, ideally on a hardware artifact (for example triaging simulation failures on an open-source core).
- **No hooks or CI gate.** Checks run because the skill or brief says so, not because the harness enforces them. A pre-commit hook for `tsc` and Playwright, and CI on pull requests, would remove that dependence on instruction-following.
- **Strava tokens are stored unencrypted** in the database (Garmin sessions are encrypted with AES-256-GCM; Strava's are not). That is a real finding from the architecture review and should be fixed.
- **Only 7 session transcripts survive**, and the earliest sessions (the first skill, memories and MCP wiring) are evidenced by git and memory metadata rather than transcripts. I should archive transcripts deliberately.
- **No domain evidence for chip design.** The patterns transfer; the subject matter does not. I would apply them to Verilog or UVM failure triage next.
- **Single user, single repo.** Everything here is one developer on one codebase. I have not shown multi-person review of agent output.

See [playbook.md](playbook.md) for the reusable version of these practices.
