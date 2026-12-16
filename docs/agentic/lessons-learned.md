# Lessons learned: failures and the guardrails they produced

Working with agents on a real project went wrong in specific, repeatable ways. I treat each failure as a missing control, and I record the control somewhere the next session will see it (memory, a skill rule, a script flag, a test, or a brief template). Back to the [overview](README.md).

## Failures to guardrails

| # | Date (2026) | What went wrong | How it was caught | Guardrail added |
|---|---|---|---|---|
| 1 | Oct 1 | After a database switch, a re-seed filled the site with mock runs and metrics | I saw it on the site | Memory: seed creates the login only, never fallback data. Repeated in every subagent brief ("do not seed, insert or fake data"). Skill rule: never invent sets, notes or numbers |
| 2 | Before Oct 4 | The agent improvised a training plan that followed no published program | I rejected it | Memory: base programs on named, cited programs. The next block began with 6 searches and a reviewed proposal |
| 3 | Nov 13 to 15 | Hevy recorded failed single attempts as completed reps, inflating the estimated max (232.5 versus a real 210 to 215) | My correction, before the next block's loads were pushed | Memory: confirm top singles before calling a PR or basing loads on them |
| 4 | Nov 17 | Hevy rate-limited (429) a 25-routine push | Push output | Resume flags (`--from-week`, `--day`), background retry, re-push only what changed |
| 5 | Nov 24 | Accepting Hevy's "update routine?" prompt overwrites the plan with logged sets, so plan-versus-done reads as all hit | The agent compared the stored routine to the log | Skill rule: brief against `program.ts`, not the stored routine; a session's plan is the routine as it stood that day |
| 6 | Nov 24 | The Renpho sync had silently failed for about five weeks | I noticed missing data | Root cause fixed and verified end to end; upstream error codes surfaced in messages so failure is loud |
| 7 | Nov 24 | A subagent reported its checklist green, but a value overflowed its column and a pill broke mid-word at 360 px | The orchestrating session read screenshots instead of trusting the report | A 360 px Playwright project and a layout test; subagent output is never merged on its own say-so |
| 8 | Nov 30 to Dec 1 | The agent invented a progression scheme (bench set counts and weights changing together; weighted pull-up jumps) and then corrected it after the fact each week | I challenged it; the agent agreed the pattern came from no program | Skill rules rewritten to published-program logic; rules mirrored on the site's Rules panel |
| 9 | Dec 1 | The agent offered two options instead of applying a rule-derived change | I told it to just push | Skill: do not ask again for changes the rules produce |
| 10 | Dec 4 | A credential change was blocked by the permission classifier, then made on my follow-up, and could not be restored because only a hash was stored | The agent's own report | Confirm before overwriting credentials; irreversibility must be stated up front |
| 11 | Dec 4 | A worker assumed a PR was still pending when it was already merged | `git fetch` and `git merge-base` | Verify repository state before acting; undo trial merges |
| 12 | Dec 1 | A quoted routine load differed from the program's | Report comparison | Skill sentence on which source is authoritative (item 5) |

## Four that taught me the most

### 1. Fake data (item 1)

Re-seeding after a database change put mock runs on a site that is supposed to show my real training. The fix was not "be careful". It was a memory file with a reason and a how-to-apply, a seed script that creates only the login, and the same sentence in every later subagent brief. The skill then cites the memory by name. The lesson: a rule that matters must live where every agent, including a fresh subagent with no history, will read it.

### 2. An invented progression scheme (item 8)

This is the failure I think matters most for anyone deploying agents on a domain with real rules. Across several update runs the agent's bench ladder (set counts and weights moving together) and weighted pull-up jumps were its own construction, not a published program's. It was also inconsistent, and it kept needing after-the-fact correction, which left the plan about a week behind me. When I challenged it, the agent said so directly: the pattern was its invention.

What I changed:

- I rejected the plan as not following any published program and asked the agent to apply published logic.
- The skill's rules were rewritten: Monday bench fixed at 4x8 with a +5 only after a clean week; weighted pull-ups on double progression (add 2.5 lb only after all sets reach the top of the rep range); main lifts per the named program; the deload dropped and a test week added.
- When the agent considered two alternative programs, it rejected both because they would have cut my loads below what I had actually logged, which honoured an earlier memory rule.
- The rules are mirrored on the site's Rules panel, so the human and the agent read the same text. If they ever diverge, that is a visible bug, not a silent one.

### 3. "All green" from a subagent (item 7)

During the UI rounds a subagent finished against an explicit pass/fail checklist and reported success. The orchestrating session did not accept that. It opened the screenshots and found a superset pill breaking mid-word on a narrow screen. Earlier it had caught a value overflowing its column by looking at the render. The fix was twofold: the defect was repaired by the orchestrator, and the missing check was encoded as a 360 px Playwright project so the next round could not regress. The lesson: an agent's own checklist verifies what the agent thought to check. The independent check has to be something it does not control.

### 4. Failed attempts logged as completed (item 3)

Hevy shows a failed 225 lb single as a completed set. Taken at face value, two such sets made my estimated max look like 232.5 instead of 210 to 215, and almost set the next block's loads too high. Only I knew they were failures. The agent now asks before treating a top single as a PR or building loads from it. The lesson: when a data source cannot represent a fact (a failed rep), the agent cannot recover it by reasoning, so the process must ask the human.

## Principles I now apply

1. **A subagent's report is evidence, not approval.** Review diffs and render output yourself; define the independent check before delegating.
2. **Turn every correction into a durable artefact** (memory, skill rule, test, flag) the same day, with the reason recorded.
3. **Put the same rules where the human and the agent both read them.** Mirrored text surfaces drift.
4. **Anything that writes to an external system gets a preview mode and resume flags.** Dry run first, then real.
5. **Never let an agent invent domain rules.** Require a named, published source, and require that it check new rules against my real recorded data.
6. **Shared code beats shared prose.** One library feeds the script, the page and the agent's report.
7. **Delegation economics:** the larger model orchestrates and reviews, cheaper models implement and measure, and commit authority stays with me or the orchestrator.
8. **Be honest about attribution and gaps.** State what the agent did, what I did, and what is not yet measured.

Related: [orchestration.md](orchestration.md), [playbook.md](playbook.md), [skills-and-tools.md](skills-and-tools.md).
