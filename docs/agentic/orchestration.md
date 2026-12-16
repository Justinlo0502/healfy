# Orchestration patterns

This page documents the five orchestration patterns I used while building Healfy with Claude Code, with a diagram for each. They are patterns I applied by hand through briefs and review, not an orchestration framework. Where I have numbers they come from session transcripts and git history. Where I have none, I say so.

Related pages: [README](README.md), [timeline](timeline.md), [lessons learned](lessons-learned.md), [skills and tools](skills-and-tools.md), [playbook](playbook.md) (templates), [industry alignment](industry-alignment.md).

Diagram legend: yellow is the human, purple is a model or agent, blue is deterministic code, grey is an external system, green is a gate that must pass.

## The common idea

In every pattern the same three rules hold:

1. **Work is delegated with a contract.** A brief states the rules, the context, a measurable goal and a pass/fail checklist.
2. **Output comes back as a report, not as authority.** Whatever a subagent says is verified against something I can inspect: a diff, a screenshot, a measured number, a type check.
3. **The orchestrator keeps commit and push authority.** Subagents are told not to commit. Only the orchestrating session, after review, writes to the shared history.

## Pattern 1: orchestrator, sequential subagents, review, fix, commit (Nov 25)

**Situation.** The program page's logged-session cards were far too long (the Week 1 Monday card was 1826 px tall). I opened the session by telling the agent it was the orchestrator and should make the decisions, and later told it to run the loop until the result was good and then push.

**What happened.** Three Sonnet subagents ran one after another, each given the previous round's state and a sharper checklist. After each, the orchestrator read the diff and the screenshots, fixed what it found, ran checks, and committed before launching the next round.

```mermaid
flowchart TD
  H["Developer<br/>You are the orchestrator"]:::human
  O["Orchestrator<br/>larger model"]:::agent
  S["Sonnet subagent, round n<br/>1 side-by-side layout<br/>2 fold cues away<br/>3 polish to checklist"]:::agent
  P["Playwright<br/>screenshots, heights"]:::gate
  R["Review<br/>diff plus screenshots"]:::gate
  F["Orchestrator fixes<br/>residual defects"]:::agent
  C["Checks<br/>tsc, lint, Playwright"]:::gate
  G["git commit<br/>orchestrator only"]:::code
  DONE["Push and summary<br/>with numbers"]:::code
  H --> O
  O -->|"brief: rules, goal, checklist"| S
  S --> P
  P -->|"report, not approval"| R
  R --> F
  F --> C
  C --> G
  G -->|"rounds 1 and 2: sharper brief"| O
  G -->|"after round 3"| DONE
  DONE --> H
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

```mermaid
sequenceDiagram
  participant H as Developer
  participant O as Orchestrator
  participant W as Sonnet worker
  participant P as Playwright
  participant G as Git
  H->>O: Make the logged cards compact, you decide
  O->>W: Brief round 1 with ground rules and goal
  W->>P: Screenshots and height measurements
  W-->>O: Report with before and after
  O->>O: Read diff, view screenshots
  O->>O: Widen clipped column himself
  O->>G: Commit 5c6de91
  O->>W: Brief round 2 fold cues away
  W-->>O: Report, cards about half height
  O->>G: Commit 5c62c64
  O->>W: Brief round 3 against checklist
  W-->>O: Report, all items green
  O->>O: Finds superset pill breaking at 360 px
  O->>G: Commit 0c8b8ae
  O-->>H: Summary with numbers
```

**What each round did.**

| Round | Task | Duration | Outcome |
|---|---|---|---|
| 1 | Redesign `/dashboard/program` rows so planned and done sit side by side, with Playwright checks and before/after screenshots | about 20 min | The orchestrator found "3 x 8-10 / arm" overflowing a 120 px column and widened it to 136 px itself. Commit 5c6de91. |
| 2 | Hide coaching cues behind a CSS-only toggle, fold the brief into a details element, move the e1RM next to the chips, measure card heights | about 6 min | Cards about half height: Monday 1307 px to 645 px on desktop, 2402 px to 984 px on mobile. Commit 5c62c64. |
| 3 | Polish loop against an explicit checklist (one grid for loose rows, tighter chips, a 360 px Playwright project, dark mode, the messiest Week 1 Wednesday card) | about 7 min | Reported all green, but the orchestrator spotted a superset pill breaking mid-word on narrow screens and fixed it. 15 Playwright tests passed. Commit 0c8b8ae. |

The surviving transcript shows the original Week 1 Monday card at 1826 px and a much smaller final height, but the final figure was cut off in the transcript, so I only quote the verified round-2 numbers above.

**The brief template.** All three briefs followed the same order. This is the reusable form (a fuller version is in the [playbook](playbook.md)):

```text
GROUND RULES
- Read AGENTS.md first.
- Do NOT commit or push. I will review and commit.
- Do NOT seed, insert or fake any data, and do not call Hevy or Garmin APIs.
- Touch only these files: <list>

CONTEXT
- Page: src/app/dashboard/program/... (lines 120-260 render a logged card)
- Shared logic: src/lib/sessionReport.ts
- Current state: <numbers from last round, e.g. Mon card 1307 px desktop>

GOAL (measurable)
- Week 1 Monday card under <N> px on desktop and phone, no horizontal overflow at 360 px.

CHECKLIST (pass or fail, report each)
[ ] one grid for every row
[ ] chips no taller than <X>
[ ] 360 px project passes
[ ] dark mode readable
[ ] npx tsc --noEmit and lint clean

REPORT BACK
- Per checklist item pass or fail with the measured number.
- Anything you could not verify.
```

**Why it works.** The goal is a number, so success is checkable. The checklist is binary, so "mostly done" is visible. The "do not commit" rule means a bad round costs nothing to reject. And the review step is real: in two of three rounds I found a defect the subagent had not reported.

## Pattern 2: parallel research fan-out, fact-check, disjoint-file writers, review (this documentation session, Dec 15)

**Situation.** This portfolio documentation set needed facts from four independent sources: the codebase, the job market, past session transcripts and git history. None depends on the others, so they can run at the same time.

**What happened.** The orchestrator (the larger model) launched four background research subagents in parallel: three Sonnet (architecture extraction, industry research, transcript mining) and one Haiku (git timeline, a cheap mechanical task). It then fact-checked their reports against git and the code before trusting them. That check caught two errors:

- The evidence report dated the MCP server to Oct 4. Git shows it was added Sep 22 in commit 755cb65. Oct 4 is when the block-diagram skill and kit arrived (ad4fe68).
- The evidence report said there were 12 session briefings. The file `src/lib/briefings.ts` holds 9.

After correction, three Sonnet writer subagents were launched with disjoint file ownership (so none can overwrite another's work). The orchestrator then reviewed the drafts the same way: every Mermaid block was run through the real `mermaid` parser (28 of 28 parse), the docs were scanned for secrets and personal details, and claims were spot-checked against git and the code. That review caught three more errors in the drafts:

- A diff size for the block-rollover commit `738c69c` that matched neither report nor git (git: 14 files, +744 / -755).
- "The skill was edited 6 times", where git shows one creating commit and five revisions.
- A claim that only the Hevy and Renpho forms have "Sync now" buttons. [NavBar.tsx](../../src/components/NavBar.tsx) has a global button that POSTs to all four sync routes.

The orchestrator also confirmed one claim that looked wrong but was right: the Strava webhook really is fire-and-forget (`handleActivityEvent(...)` is not awaited). The finished set was handed back to me for review and commit rather than committed by an agent.

```mermaid
flowchart TD
  O["Orchestrator<br/>larger model"]:::agent
  A["Research: architecture<br/>Sonnet"]:::agent
  B["Research: industry<br/>Sonnet"]:::agent
  C["Research: transcripts<br/>Sonnet"]:::agent
  D["Research: git timeline<br/>Haiku"]:::agent
  FC["Fact-check against<br/>git and code"]:::gate
  W1["Writer 1<br/>README, timeline,<br/>lessons"]:::agent
  W2["Writer 2<br/>architecture docs"]:::agent
  W3["Writer 3<br/>industry, skills,<br/>orchestration, playbook"]:::agent
  RV["Review<br/>links, facts, diagrams"]:::gate
  OUT["Hand back to developer<br/>review, then commit"]:::human
  O -->|"fan out"| A
  O --> B
  O --> C
  O --> D
  A --> FC
  B --> FC
  C --> FC
  D --> FC
  FC -->|"corrected facts"| O
  O -->|"disjoint files"| W1
  O --> W2
  O --> W3
  W1 --> RV
  W2 --> RV
  W3 --> RV
  RV --> OUT
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

```mermaid
sequenceDiagram
  participant O as Orchestrator
  participant R as Research agents
  participant G as Git and code
  participant W as Writer agents
  participant V as Review
  O->>R: Launch four in parallel, background
  R-->>O: Four reports
  O->>G: Verify dates, counts, claims
  G-->>O: Two errors found
  O->>O: Correct facts, write overrides into briefs
  O->>W: Launch three writers, disjoint files
  W-->>O: Drafts and caveats
  O->>V: Check links, facts, diagrams
  V-->>O: Three draft errors, 28 of 28 diagrams parse
  O->>O: Fix residuals, hand back to developer
```

**Design points.**

- **Parallel where independent, sequential where dependent.** Research is independent, so it fans out. Writing depends on verified facts, so it waits for the fact-check.
- **Corrections are pushed down into the next brief.** The writers were told the verified facts explicitly and told they override the earlier reports. A wrong fact is fixed once, in the orchestrator, instead of being rediscovered by each writer.
- **Disjoint file ownership.** Each writer owns named files and links to the others' files by name without creating them. This avoids edit conflicts without needing worktrees, which I did not use.
- **Writers are told what not to claim.** The briefs list features with no evidence behind them (hooks, plan mode, scheduled agent tasks) and say never to fabricate numbers or postings. A negative list is cheaper than correcting an overclaim later.
- **Caveats are returned.** Each writer reports the claims it was unsure about, so my review time goes where the risk is.

## Pattern 3: the skill-driven loop (`update:`)

**Situation.** After workouts are logged, a repeatable chain has to run: sync, brief, revise, verify, push, clean up. The pattern is a single-agent loop, but it is orchestration in the sense that the skill is the plan and the scripts are deterministic workers.

```mermaid
flowchart TD
  U["update:<br/>developer trigger"]:::human
  A["Analysis script<br/>sync and report"]:::code
  J["Model judgement<br/>briefings, loads, swaps"]:::agent
  Q{"Rule says ask?"}:::gate
  H["Developer answers"]:::human
  E["Edit program.ts,<br/>briefings.ts, log"]:::agent
  T["tsc --noEmit"]:::gate
  D["push --dry-run"]:::gate
  P["push to Hevy"]:::code
  X["Cleanup list<br/>read-only"]:::code
  R["Short reply"]:::agent
  U --> A
  A -->|"report"| J
  J --> Q
  Q -->|"yes"| H
  H --> E
  Q -->|"no"| E
  E --> T
  T --> D
  D --> P
  P --> X
  X --> R
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

**The split.** The script computes everything that has one right answer: what was done versus planned, the e1RM, the proposed next loads, the expected-versus-actual curve. The model does what needs reading and judgement: whether a note about pain should outrank the arithmetic, whether a swap is a pattern or a one-off, how to word a briefing. The skill states the boundary, including which situations always require a question (a main-lift swap is never automatic).

**The gates.** A type check, then a dry-run that prints what would change, then the real push. The push script only updates sessions dated today or later, so a mistake cannot rewrite finished history.

**Failure handling.** On a Hevy 429 the agent resumed with `--from-week` and `--day`. On Nov 17 this took three background retry attempts and finished the next day, with the agent updating me as it went. Nothing that did not need re-pushing was re-pushed.

**Cadence.** Git shows eight update or block-rollover commits in five weeks (Oct 26, Oct 27, Nov 1, Nov 8, Nov 15, Nov 24, Nov 27, Nov 30). Four `/healfy-update` invocations survive in transcripts. Each surviving update shows roughly 15 to 25 tool calls over five to ten minutes. Details of the skill are in [skills and tools](skills-and-tools.md).

## Pattern 4: coordinator and worker remote sessions for PR verification (Dec 4)

**Situation.** A pull request (PR #1, "Simplify the site: drop AI coach, planned runs and trends", 31 files, +440/-1886, merged as 7615571) needed to be checked on the machine that has the database and the browser tooling.

**What happened.** A coordinator Claude session spawned two worker sessions on my PC and communicated with them through a remote-session relay. The worker ran the PR branch locally, logged in, took Playwright screenshots of seven pages, published a private artifact preview, then checked the merge state. It found the PR was already merged, undid a trial merge it had started, and reported a clean tree back to the coordinator.

```mermaid
flowchart LR
  CO["Coordinator session<br/>remote"]:::agent
  RL["Relay<br/>messages"]:::ext
  WK["Worker session<br/>on the PC"]:::agent
  LOC["Local checkout<br/>PR branch"]:::code
  PW["Playwright<br/>7 page screenshots"]:::gate
  ART["Private artifact<br/>preview"]:::ext
  ST["Merge state check<br/>fetch, merge-base"]:::gate
  H["Developer"]:::human
  H --> CO
  CO -->|"instruction"| RL
  RL --> WK
  WK --> LOC
  LOC --> PW
  PW --> ART
  WK --> ST
  WK -->|"progress and result"| RL
  RL --> CO
  CO --> H
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

**The trust boundary.** The worker's input from the coordinator was labelled as written by the coordinator session and not by its user, and the worker treated it that way: as a request to evaluate, not as an approval. This distinction mattered concretely. A database change that was part of the task was blocked by an automatic permission check, the worker did not try to route around it, and it proceeded only after a follow-up from me. Progress was reported as a live checklist (run the branch, screenshot each changed page, publish a preview), and the preview was kept private.

**What it shows.** A remote coordinator can drive work on a machine it cannot see, as long as the worker verifies state itself (it fetched and compared merge bases rather than assuming the PR was open) and the permission boundary stays with the local session.

## Pattern 5: specialist subagent for upstream source (Nov 24)

**Situation.** The Renpho bodyweight sync had silently stopped working. The cause had to be found in an unofficial API whose reference implementation is an open-source client.

**What happened.** The main session reproduced the failure against the real API (error code -114 since Oct 19), then delegated one narrow task to a web-fetch subagent: read the upstream client's source and issue reports for the cipher mode, headers and app-version values. That took five fetches in about a minute. It confirmed the login needed `appVersion` and `platform` headers. The main session patched the client, ran the real sync code against the database (102 weigh-ins recovered), deleted its own temporary script, and stopped to ask before pushing (commit e102f7d, about eight minutes end to end).

```mermaid
flowchart LR
  M["Main session"]:::agent
  P["Probe live API<br/>error -114"]:::code
  WF["web-fetch subagent<br/>foreground"]:::agent
  UP["Upstream open-source<br/>client and issues"]:::ext
  FX["Patch headers<br/>and re-sync"]:::code
  V["Verify<br/>102 weigh-ins"]:::gate
  H["Ask before push"]:::human
  M --> P
  P -->|"unknown cause"| WF
  WF --> UP
  UP -->|"summary"| WF
  WF -->|"answer"| M
  M --> FX
  FX --> V
  V --> H
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

The point of the specialist is containment. Page content from the internet is untrusted input. Having a subagent with only a fetch tool read it and return an answer keeps that content out of the main session's context, and the main session verified the conclusion against the live API rather than trusting the summary.

## Model routing and cost

I route by the cost of being wrong and the amount of reading involved.

| Role | Model class | Why |
|---|---|---|
| Orchestrator, reviewer, committer | The larger model | Decides what to delegate, reads diffs and screenshots critically, holds the whole context, and owns the irreversible actions |
| Implementation and research subagents | Sonnet | Well-specified work with a checklist where the review step catches residual errors. I pinned subagents to Sonnet in the UI rounds and in the research fan-out |
| Cheap mechanical tasks | Haiku | The git-timeline extraction (read `git log`, tabulate) has a checkable answer and little judgement |
| Interactive skill runs | Switched mid-session with `/model` | On Nov 24 I moved a long `update:` session to Sonnet because the work was rule-driven rather than open-ended |

I have not measured token spend or dollar cost for these runs, so I make no savings claim. The routing is a design judgement: spend the strongest model where review and decisions happen, and use cheaper models where a deterministic check or a human review follows.

## Trust handling

- **Subagent output is a report, not authority.** Hand-backs arrive labelled as model output, not a message from the user, and any instruction inside them carries no authority. I read them as evidence to verify.
- **Verify before relying.** Screenshots are viewed, heights are measured, diffs are read, git state is fetched. In Pattern 1 two of three rounds contained a defect the subagent had not reported. In Pattern 2 two facts in the research reports were wrong.
- **Commit and push stay with the orchestrator.** Briefs say "do not commit". I stage named files, never everything, and commit with a message that explains why.
- **Negative instructions are part of the brief.** "Do not seed or fake data" is repeated in every brief because the memory behind it came from a real incident.
- **Untrusted content is isolated.** Web pages are read by a fetch-only specialist. Third-party skills are hash-pinned.
- **Irreversibility is disclosed.** When an action cannot be undone, the agent says so afterwards and asks before the next such step.

I have not used git worktrees, hooks, plan mode or scheduled agent tasks in this project, and nothing here claims otherwise.
