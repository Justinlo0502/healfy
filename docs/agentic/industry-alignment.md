# Industry alignment: what chip and EDA employers ask for, and what Healfy shows

This page maps the agentic-engineering work in this repository to what semiconductor and EDA employers say they want from engineers who build with AI agents. It is written to be checked, not admired: every claim in the "what I built" column links to a file or a commit, and every gap is called a gap.

Related pages: [README](README.md) (overview), [timeline](timeline.md) (how the work unfolded), [lessons learned](lessons-learned.md) (what broke), [skills and tools](skills-and-tools.md), [orchestration](orchestration.md), [playbook](playbook.md). For the application itself see the [architecture docs](../architecture/README.md), in particular [agent integration](../architecture/agent-integration.md).

## 1. Method and caveats

Healfy is a personal training dashboard, not a chip. I am not claiming domain experience in RTL or verification from it. What it does show is how I direct AI coding agents: the guardrails, the deterministic tooling around the model, the review discipline, and the places where I got it wrong and corrected course. The question this page asks is how well that transfers.

How the employer data was gathered (research date 2026-12-15):

- A research subagent searched for agentic-AI job postings at chip and EDA companies and for each company's public engineering material. I then spot-checked the report. It is a snapshot of what employers asked for during 2026, not a list of open jobs. Most postings are already closed or removed.
- **FETCHED** means the page was actually read. **SNIPPET** means the row rests on a search-result summary only, so details, dates and even the company attribution could be wrong. (One search result tagged as Apple turned out to be Etched, which is why that kind of row is flagged.)
- Most postings were found through aggregators (Built In, Dice, AnitaB, Peerlist, ZipRecruiter) that repost company listings. I did not confirm them on the companies' own careers sites.
- Most fetched postings are senior (8 to 10+ years). The best early-career exemplars are Cadence (new grad), NVIDIA (new grad), Apple (applied-AI track) and the Qualcomm Cork graduate role.
- Vendor numbers such as "50x faster closure" or "25% token savings" are self-reported marketing and I do not rely on them.
- No usable posting was found for TSMC or Google TPU, and Siemens EDA was not searched at posting level (only its public engineering blog was read). The Texas Instruments roles are factory-automation, not chip design.
- The hiring-advice sources (blogs and guides) are opinion, not survey data.

## 2. Employer snapshot

| Company | Role found | What the agentic ask looks like | Source | Confidence |
|---|---|---|---|---|
| NVIDIA | AI Chip Design Engineer, New College Grad 2026 | Production agent infrastructure; agents that read large codebases and waveform failures; RAG, vector DBs; LangChain/LangGraph/AutoGen/CrewAI; Verilog/SV, assertions | [Built In](https://builtin.com/job/ai-chip-design-engineer-new-college-grad-2026/8911564) | FETCHED (removed Jul 2026) |
| NVIDIA | Senior ASIC Design Engineer, Agentic AI | Agents for micro-architecture, RTL, synthesis- and timing-clean design; multi-agent systems; fine-tuning; RAG | [AnitaB](https://jobs.anitab.org/companies/nvidia/jobs/84380992-senior-asic-design-engineer-agentic-ai) | FETCHED (closed) |
| AMD | Sr. Staff SWE, AI Agentic Infrastructure; Sr Agentic AI Solutions Engineer | Verification-driven agentic workflows; code, build, test, iterate "safely"; orchestration, routing, evaluation | [WeAreDevelopers](https://www.wearedevelopers.com/en/jobs/ext/6020499/sr-staff-software-engineer-ai-agentic-infrastructure-systems), [Dice](https://www.dice.com/job-detail/843c7f8c-f821-4315-90e0-2b4f8d3f22dc) | SNIPPET |
| Intel / Altera | GenAI/ML Intern, Design Automation (AI Agents); AI Platform Engineer, Agentic AI | Agentic AI for design automation; production Python APIs; agentic coding assistants such as Claude Code; tool calling and retrieval | [Peerlist](https://peerlist.io/company/intel/careers/genai--machine-learning-intern--design-automation-ai-agents/jobh7b8mmo9pn667bcrggmjkqpkmrb), [Hirist](https://www.hirist.tech/j/ai-platform-engineer-agentic-ai-1678509) | SNIPPET |
| Qualcomm | Senior AI Systems Engineer, Graphics DV; Junior Graduate AI Automation Engineer (Cork) | Python tooling with LLMs, agentic workflows and MCP integrations for regression triage, debug, coverage; evaluation frameworks | [Dice](https://www.dice.com/job-detail/38713a8a-f496-4fc1-9dca-7f46ab52f683), [ZipRecruiter](https://www.ziprecruiter.ie/jobs/537595807-junior-graduate-ai-automation-engineer-cork-ireland-at-qualcomm) | SNIPPET (the first link returned 410 Gone, so likely closed) |
| Arm | Senior Software Engineer, AI Agents | Own an MCP server and its evaluation framework (prompt quality, retrieval accuracy, tool usage); publish MCP integrations | [Built In](https://builtin.com/job/senior-software-engineer-ai-agents/9198665) | FETCHED (removed Jul 2026) |
| Broadcom | Agentic AI Architect | Multi-agent systems for semiconductor design; MCP servers; human review gates, deterministic checks, guardrails, auditability; eval metrics | [Built In Austin](https://www.builtinaustin.com/job/agentic-ai-architect/11380315) | FETCHED (senior, 10+ yrs) |
| Marvell | Design Verification Infrastructure Sr Staff; Distinguished CAD Engineer | Multi-agent verification planning, coverage closure, debug; Python infrastructure with "deterministic guardrails"; comfort with AI coding agents and MCP | [Built In SF](https://www.builtinsf.com/job/design-verification-infrastructure-sr-staff-engineer/10380652) | SNIPPET |
| Micron | Intern Computer Engineer, AI/LLM; Agentic Solutions Engineer | LLM agents for design, layout, verification, fab/test data; some mention Claude Code, MCP, RAG | [Built In](https://builtin.com/job/intern-computer-engineer-ai-llm/8072568) | SNIPPET (mixed dates and locations) |
| Apple | Applied AI Engineer (EDA), Platform Architecture | Agents that review design changes and triage elaboration/simulation errors; experiments on token efficiency, task completion, hallucination rate; LEC, linting, waveform debug | [AnitaB](https://jobs.anitab.org/companies/apple/jobs/82643204-applied-ai-engineer-eda-platform-architecture) | FETCHED (closed) |
| Synopsys | R&D Engineer, Verdi Assistant (LLM/MCP/Agent) | LLM, MCP and agent work on verification software. Public blog describes bounded task agents, ground-truth engines, human checkpoints | [Careers](https://careers.synopsys.com/job/hsinchu/r-and-d-engineer-verdi-assistant-llm-mcp-agent/44408/95839918720), [blog](https://www.synopsys.com/blogs/chip-design/long-horizon-agentengineer-solutions.html) | Posting SNIPPET, blog FETCHED |
| Cadence | Agentic AI Engineer (early career) | Language and embedding models for EDA; retrieval pipelines; tool-calling specs; agent tools, memory, guardrails; offline benchmarks and online metrics; "bias to ship working code" | [Built In](https://builtin.com/job/agentic-ai-engineer/9608354) | FETCHED (removed Jun 2026) |
| Siemens EDA | No posting searched | Public blog: "self-verifying" agents checked by deterministic engines, MCP orchestration layer, skill files | [Siemens blog](https://blogs.sw.siemens.com/cicv/2026/07/29/self-verifying-eda-ai-agents/) | Blog FETCHED |
| Analog Devices | Senior AI/ML Applications Engineer | "Libraries of custom instructions, skills, and automation scripts for Agentic AI tools"; connect APIs to design DBs; MCP preferred; the posting itself says it is not an agentic-AI role though you create agents | [Built In](https://builtin.com/job/senior-ai-ml-applications-engineer/8444436) | FETCHED (removed Oct 2026) |
| Etched (not on my target list) | Applied AI Engineer, Silicon Engineering | Shipped LLM agents with real users; evals on real silicon tasks; tool calling and MCP into simulation, CI/regression, issue trackers | [Built In](https://builtin.com/job/applied-ai-engineer-silicon-engineering/9841759) | FETCHED. Included because it states the pattern most clearly |

Not verified: TSMC, Google TPU (nothing relevant found; AlphaChip is reinforcement learning, not LLM agents), and Texas Instruments (manufacturing, not chip design).

The common shape across these sources, in the vendors' own framing, is: bounded task agents with defined inputs and outputs, deterministic engines as ground truth, human checkpoints that relax as trust grows, and explicit metrics. My work follows that shape at a much smaller scale.

```mermaid
flowchart LR
  subgraph H["Healfy pattern"]
    A1["Script computes plan vs actual<br/>from real logs"]:::code
    A2["Model writes briefing and<br/>revises loads by rule"]:::agent
    A3["tsc plus push --dry-run"]:::gate
    A4["Hevy API push"]:::ext
    A1 --> A2 --> A3 --> A4
  end
  subgraph C["Chip-design analogue"]
    B1["Regression script clusters<br/>failing tests deterministically"]:::code
    B2["Model proposes root cause<br/>and RTL or testbench fix"]:::agent
    B3["Lint, simulation, LEC"]:::gate
    B4["Human approves and merges"]:::human
    B1 --> B2 --> B3 --> B4
  end
  A1 -.->|"same shape"| B1
  A3 -.->|"same shape"| B3
  classDef human fill:#fde68a,stroke:#b45309,color:#111;
  classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111;
  classDef code fill:#bfdbfe,stroke:#1d4ed8,color:#111;
  classDef ext fill:#e5e7eb,stroke:#374151,color:#111;
  classDef gate fill:#bbf7d0,stroke:#15803d,color:#111;
```

## 3. The 12-competency matrix

Ratings: **Strong** means the repository contains working, inspectable evidence. **Partial** means a real but smaller or differently shaped version of what employers describe. **Gap** means I have not done it.

### 1. Agent loop and tool use

- **What employers say:** Cadence asks for "tool-calling specs" and "agent tools, memory, and guardrails" ([Cadence](https://builtin.com/job/agentic-ai-engineer/9608354)). Etched wants agents connected to simulation and CI through tool calling and MCP ([Etched](https://builtin.com/job/applied-ai-engineer-silicon-engineering/9841759)). Qualcomm centres a role on LLM agents for regression triage (snippet).
- **What I built:** I designed the tool surface that an agent works through, rather than an agent runtime. The `healfy-update` skill restricts the shell to four named commands ([SKILL.md](../../.claude/skills/healfy-update/SKILL.md)). Those commands are scripts that return structured output (`--json` is supported by [healfy-update.ts](../../scripts/healfy-update.ts)). The project MCP server exposes five typed tools ([index.ts](../../mcp-server/index.ts)).
- **Rating: Partial.** The agent loop itself is Claude Code. I authored and constrained the tools, but I did not write a planner or a retry loop of my own, and I will not pretend otherwise.
- **Transfer:** the same tool-design skills apply to wrapping a simulator, linter or waveform parser so an agent can call it safely. Typed arguments, narrow permissions and machine-readable output are what matter.

### 2. MCP servers and clients

- **What employers say:** Arm's role is maintaining an MCP server with registry publishing and versioning ([Arm](https://builtin.com/job/senior-software-engineer-ai-agents/9198665)). Broadcom wants experience "building and consuming MCP servers and packaging reusable agent capabilities" ([Broadcom](https://www.builtinaustin.com/job/agentic-ai-architect/11380315)). Siemens' EDA agent uses an MCP orchestration layer ([Siemens](https://blogs.sw.siemens.com/cicv/2026/07/29/self-verifying-eda-ai-agents/)).
- **What I built:** a stdio MCP server with five tools registered with zod schemas ([mcp-server/index.ts](../../mcp-server/index.ts)), added on Sep 22 in commit 755cb65 and registered for the project in [.mcp.json](../../.mcp.json) so Claude Code picks it up automatically. Tool bodies live in one shared `executeTool` function in [data-tools.ts](../../src/lib/data-tools.ts). The server resolves the athlete id server-side, so a client cannot ask for someone else's data. It needs no API key because the client is the model.
- **Rating: Strong for building and consuming a server. Gap for publishing, versioning and evaluating one.** There is no registry publication, no release process and no test of tool-call quality.
- **Transfer:** a Verilator or Yosys MCP server is the same code shape. See the roadmap below.

### 3. Multi-agent orchestration

- **What employers say:** Synopsys describes a top-level agent that plans, delegates to bounded task agents, checks results and adjusts ([Synopsys](https://www.synopsys.com/blogs/chip-design/long-horizon-agentengineer-solutions.html)). NVIDIA, AMD, Broadcom and Marvell postings name multi-agent systems and frameworks.
- **What I built:** orchestrator-and-worker patterns using Claude Code subagents, documented with diagrams in [orchestration](orchestration.md): three sequential Sonnet workers with pass/fail checklists for a UI compaction (Nov 25), a parallel research fan-out with fact-check and disjoint-file writers (this documentation session), a coordinator and worker pair for PR verification (Dec 4), and a specialist web-fetch agent for upstream source (Nov 24).
- **Rating: Partial.** The patterns are real and the review discipline is deliberate (the orchestrator caught defects the subagents missed). But I used no orchestration framework, there is no inter-agent protocol beyond prose briefs, and the workloads were small.
- **Transfer:** task contracts (inputs, outputs, pass/fail, "do not commit") carry over directly to bounded task agents for lint cleanup, testbench stubs and log triage.

### 4. Evals and benchmarks

- **What employers say:** Apple wants experiments on "token efficiency, task completion, and hallucination rates" ([Apple](https://jobs.anitab.org/companies/apple/jobs/82643204-applied-ai-engineer-eda-platform-architecture)). Cadence wants "offline benchmarks and online metrics" ([Cadence](https://builtin.com/job/agentic-ai-engineer/9608354)). Arm extends an eval framework for retrieval accuracy and tool usage. Etched wants evals on real tasks.
- **What I built:** nothing that qualifies. I have deterministic checks (typecheck, 15 Playwright tests, 44 pytest tests for the diagram kit) that verify the code the agent produced, but no task set with ground truth, no baseline and no comparison of agent configurations.
- **Rating: Gap.** This is the single most requested competency I have not demonstrated, and it is the first thing on the roadmap.
- **Transfer:** none yet. See Project A below.

### 5. Verification and deterministic guardrails

- **What employers say:** Siemens checks every agent decision against deterministic engines before the next step ([Siemens](https://blogs.sw.siemens.com/cicv/2026/07/29/self-verifying-eda-ai-agents/)). Broadcom wants "human review gates, deterministic checks, and guardrails, with auditability". Marvell asks for "deterministic guardrails".
- **What I built:** this is the strongest theme in the repo. In the `update:` workflow a script does the analysis and computes proposed loads, the model supplies judgement, and the change must pass `tsc --noEmit` and `push-program.ts --dry-run` before anything is written to Hevy ([SKILL.md](../../.claude/skills/healfy-update/SKILL.md), steps 1, 3 and 7). The e1RM calculation lives in one function and the skill forbids recomputing it by hand. The [block-diagram kit](../diagrams/README.md) puts a rule-coded linter (`label-overflow`, `edge-through-block`, `wrong-endpoint` and others) between the model's spec and the output, with a three-iteration cap. UI work was gated on screenshots and measured heights rather than on a subagent's claim of success.
- **Rating: Strong.**
- **Transfer:** direct. "Agent steps validated by deterministic engines" is the Siemens and Synopsys description, and the block-diagram lint loop is the same structure as a lint- or LEC-gated RTL agent.

### 6. Human-in-the-loop design

- **What employers say:** Synopsys sets "checkpoints where people inspect results, validate decisions, and redirect the workflow". Broadcom lists human review gates. One hiring guide lists "Human Override Rate" as a metric ([Underdog](https://underdog.io/blog/agentic-ai-development-on-your-resume)).
- **What I built:** explicit boundaries about when the agent asks and when it does not. The `update:` trigger is the go-ahead for rule-derived changes. Rules that require a human decision (main-lift swaps, removing a repeatedly dropped move) say "ask". The block-diagram skill stops to show the spec before building and forbids `--relayout` without asking because it would erase hand edits. The orchestrator in every subagent session kept commit and push authority.
- **Rating: Strong for gate design. Gap for measurement.** I have not recorded an override rate.
- **Transfer:** the "ask versus do not ask" boundary in a skill is the control a verification team needs for any agent that can touch a shared repository.

### 7. RAG and domain context engineering

- **What employers say:** NVIDIA, Cadence, ADI, Arm and Intel postings list RAG and vector or graph databases. ChipNeMo used RAG with a domain-adapted retriever ([NVIDIA Research](https://research.nvidia.com/publication/2023-10_chipnemo-domain-adapted-llms-chip-design)).
- **What I built:** context engineering, not retrieval. [AGENTS.md](../../AGENTS.md) points agents at the framework docs shipped in `node_modules` before they write code. Skills encode domain rules in the repo, and a memory system carries corrections between sessions. There is no embedding index, no vector store and no retrieval measurement.
- **Rating: Gap for RAG, Partial for context engineering.**
- **Transfer:** the instinct (put the authoritative source where the agent will read it) transfers. The retrieval pipeline does not exist yet.

### 8. Reusable skills, instructions and prompt libraries

- **What employers say:** ADI wants "libraries of custom instructions, skills, and automation scripts for Agentic AI tools" ([ADI](https://builtin.com/job/senior-ai-ml-applications-engineer/8444436)). Siemens mentions skill files. Apple mentions AI harnesses and scripts.
- **What I built:** two authored skills with least-privilege `allowed-tools`: [healfy-update](../../.claude/skills/healfy-update/SKILL.md) (Oct 26, commit 6b05387, edited in six commits over five weeks) and [block-diagram](../../.claude/skills/block-diagram/SKILL.md) (Oct 4, commit ad4fe68). Nine third-party Prisma skills are installed and hash-pinned in [skills-lock.json](../../skills-lock.json). Details and design principles are in [skills and tools](skills-and-tools.md).
- **Rating: Strong.** I have not measured a skill against a before/after baseline, which an eval set would let me do.
- **Transfer:** skills for lint triage, regression summary or testbench scaffolding would use the same structure (trigger, numbered steps, rules, ask boundary).

### 9. Production engineering

- **What employers say:** Broadcom: Docker, Kubernetes, sandboxing. Etched: CI/CD, Docker. Cadence: "bias to ship working code". Hiring-side advice: repos that do not run from the README are a red flag ([Bouchard](https://www.louisbouchard.ai/what-i-look-for-when-hiring-ai-engineers/)).
- **What I built:** a deployed Next.js and Postgres application with scheduled sync, idempotent scripts with `--dry-run` and resume flags, a Playwright suite across desktop, phone and 360px projects, and a pytest suite for the diagram kit. Migrations are versioned (see [architecture](../architecture/README.md)).
- **Rating: Partial.** I have no CI pipeline running an eval suite, no containerised tool execution and no pinned seeds or recorded traces.
- **Transfer:** idempotent, resumable scripts that survive rate limits are the same discipline as resumable regression launches.

### 10. Domain fluency (RTL, verification, EDA flows)

- **What employers say:** NVIDIA: Verilog/SV, assertions, HW verification. Apple: LEC, linting, waveform debug. Marvell and Qualcomm: UVM, regression, coverage.
- **What I built:** nothing in RTL or verification. The block-diagram kit uses hardware vocabulary (its spec asks for interface names such as AXI4 or valid/ready rather than "data"), but I applied it to a web application.
- **Rating: Gap.** The roadmap below is how I plan to close it, with a hardware artifact I can show.

### 11. Measurable productivity outcomes

- **What employers say:** Synopsys cites large closure-time gains (vendor-reported). The Underdog guide: "Don't put benchmark numbers on your resume unless they came from your own instrumentation."
- **What I built:** numbers taken from the session transcripts and git, not from vendor marketing. The Nov 25 UI compaction measured one session card falling from 1307 px to 645 px on desktop and from 2402 px to 984 px on mobile (round 2 of three). A new six-week training block was researched, built, pushed as 25 Hevy routines and committed in about 23 minutes (commit 738c69c). A silent sync outage that had gone unnoticed since Oct 19 was diagnosed in about 8 minutes (commit e102f7d).
- **Rating: Partial.** These are before-and-after measurements on single events. I have no baseline of how long the same work took without the agent, so I do not claim a productivity multiple.

### 12. Judgment and communication

- **What employers say:** "'The agent chose it' is not an answer" ([Bouchard](https://www.louisbouchard.ai/what-i-look-for-when-hiring-ai-engineers/)). Underdog: explain why the workflow needed an agent and what broke first.
- **What I built:** a record of failures and the guardrails that followed. On Dec 1 the agent had invented a progression scheme that matched no published program. I challenged it, it admitted it, and the fix was to rewrite the skill's rules to follow published-program logic and mirror them on the site, so the user and the agent read the same rules. The five memory rules each trace to a specific correction. See [lessons learned](lessons-learned.md) and the [timeline](timeline.md).
- **Rating: Strong.**

### Summary

| # | Competency | Rating |
|---|---|---|
| 1 | Agent loop and tool use | Partial |
| 2 | MCP servers and clients | Strong (build), Gap (publish and eval) |
| 3 | Multi-agent orchestration | Partial |
| 4 | Evals and benchmarks | Gap |
| 5 | Verification and deterministic guardrails | Strong |
| 6 | Human-in-the-loop design | Strong (design), Gap (measurement) |
| 7 | RAG and domain context | Gap (RAG), Partial (context engineering) |
| 8 | Reusable skills and prompt libraries | Strong |
| 9 | Production engineering | Partial |
| 10 | Domain fluency | Gap |
| 11 | Measurable productivity | Partial |
| 12 | Judgment and communication | Strong |

Three clean Strong ratings (verification, skills, judgment), two more that are Strong for building and designing but have a measurement or publishing gap (MCP, human-in-the-loop), four Partial, and two outright Gaps (evals, domain), with RAG split between Gap and Partial. That is an honest picture: the work is strong on the verification and workflow-design side of agentic engineering and thin on evaluation, retrieval and hardware domain content.

## 4. Roadmap to close the gaps

Each project reuses a Healfy pattern on a hardware task, so the portfolio gains the missing evidence without starting from scratch.

**Project A: an eval harness for RTL bug triage (closes #4, supports #10 and #11).**
Build a small corpus of open-source RTL blocks (a FIFO, an arbiter, a UART) and inject known bugs into them (off-by-one in a pointer, missing reset, swapped bit order). Each case records the ground-truth fix. Run an agent against every case under at least two configurations, for example a single prompt versus a skill with a lint-then-simulate gate, and also a no-agent baseline. Report pass rate, tokens and wall-clock cost per case, and an error analysis of the failures. This is the harness Healfy lacks, and the compared configurations double as the before/after measurement for a skill.

**Project B: an MCP server wrapping Verilator and Yosys (closes #2's publish/version gap, supports #1 and #10).**
Reuse the structure of [mcp-server/index.ts](../../mcp-server/index.ts): one shared implementation module, zod-typed tools (`lint_rtl`, `run_sim`, `synth_stats`), stdio transport, project-scoped `.mcp.json`. Return structured diagnostics instead of raw logs. Add versioned releases and tool-call tests so the server itself has an eval.

**Project C: a simulation-log triage skill (closes #8's measurement gap, supports #5 and #10).**
A `triage:` skill modelled on `update:`. A deterministic script parses a regression run into failing tests grouped by error signature and first-failing cycle. The model reads the grouped report and proposes root-cause hypotheses. A lint and simulation gate verifies any suggested fix before a human sees it. The worked example in the [playbook](playbook.md) sketches this.

**Project D: measure the override rate on `update:` runs (closes #6's measurement gap).**
Every `update:` run already produces a diff to [program.ts](../../src/lib/program.ts), a log entry and a reply. I would add a short record per run of what I changed or reverted afterwards, then report the override rate and the categories of override. This is cheap, uses data I already generate, and is the "Human Override Rate" metric one hiring guide names.

**Project E: a retrieval pipeline over a real hardware spec (closes #7).**
Index an open ISA manual or an open-source core's documentation, answer questions with and without retrieval, and report retrieval accuracy on a hand-labelled question set.

Order of work: A first (it creates the harness the others reuse), then B and C together, then D in parallel since it needs no new infrastructure, then E.
