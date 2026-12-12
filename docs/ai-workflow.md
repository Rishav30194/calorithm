# AI-assisted development

How Calorithm is built with Claude Code, and the controls that keep AI-written code at
production quality. `CLAUDE.md` holds the short rules; this document explains the system
behind them.

## Principles

1. **The person owns every decision.** Claude proposes plans, code, and records; the user
   approves scope, dependencies, merges, and anything that touches the hosted project.
2. **Rules that matter are enforced by code, not by instructions.** An instruction in
   `CLAUDE.md` can be missed in a long session. A hook can't. Every rule that is costly to
   break has a hook, a CI check, or a database constraint behind it.
3. **Evidence over claims.** Work is done when a check passes in this session, not when the
   code looks right.
4. **Small, reviewable changes.** A PR a person can read in one sitting gets a real review.
5. **Context lives in the repository.** Plans, decisions, and handovers are files, so any
   session, or any person, starts from the same facts.

## Working with the user

- **Asking:** the user often asks for a push, a PR, and its merge in one message. In a
  question, they usually pick the recommended option.
- **The iPhone check:** the user checks each deployed change on their iPhone, and a phase is
  done only after it passes. For VoiceOver checks, the user drives it by touch, swipes, and
  double-tap; Siri only turns it on and off.

## Layers of control

| Layer | When it runs | What it catches |
|---|---|---|
| `CLAUDE.md` and docs | Every session | Wrong approach, wrong layer, missing context |
| `session-context.sh` | Session start | Wrong date, wrong phase, guessed library versions, and a stale picture of the branch, PR, or CI |
| `guard-edit.sh` | Before each edit | Secrets, edits to applied migrations or generated files |
| `check-edit.sh` | After each edit | Lint and format errors, impure domain code |
| `check-stop.sh` | End of each turn | Claiming work is done while checks fail; a handover left older than a commit or push |
| `guard-bash.sh` | Before each command | Commits without tests or checks, pushes to `main`, force pushes, remote database changes, secret reads |
| Permission rules | Before each tool use | Dependency installs, file deletion, pushes, PRs, and edits to `.claude/` and CI ask the user first |
| Code review skills | Before each PR | Bugs, security issues, and broken rules a test didn't cover |
| CI | Every PR | Anything skipped locally; runs on a clean machine |
| Database | Every write | Bad values and access to other users' rows, even from a modified client |
| Human review | Every merge | Whether the change is the right change |

## The loop for a phase

`CLAUDE.md`, "Workflow", holds the rules: plan first, test first, small steps, proof, review,
and decision records. Around them, a phase runs:

1. **Start.** Read `HANDOVER.md`, the phase in `docs/phases.md`, and the parts of `PLAN.md` and
   `docs/architecture.md` it touches.
2. **Plan, then build** on a branch from `main`, as `CLAUDE.md` says. Plan mode suits the plan.
3. **Verify in the app.** Run the app and use the feature, not only the tests. For screens,
   check both themes and a 360-pixel-wide viewport.
4. **Open the PR** with the template, after the user approves. The hook runs `check:full`
   first.
5. **Human review and merge.** The user reads the diff, and squash-merges once the checks pass.
6. **Close out.** Update the phase's status in `docs/phases.md` and the next steps in
   `HANDOVER.md`. Don't copy git or CI state into it; the session-start hook reads that live.

## Writing good prompts for this repository

- **Name the phase and the acceptance criterion** the work is for.
- **Point to the files**, rather than describing them.
- **Say what's out of scope.** Claude otherwise tends to improve nearby code.
- **Ask for the plan first** for anything that changes the schema, sync, or calculations.

## Dependencies and supply chain

AI tools can suggest packages that don't exist, or that someone registered under a plausible
name. Besides the user's approval (`CLAUDE.md`), every dependency:

- Is checked on the registry for its maintainer, download count, and last release.
- Is installed at an exact version, with `package-lock.json` committed and `npm ci` in CI.
- Gets `npm audit` in CI. Dependabot comes with the "Before friends join" checklist.

## Data, secrets, and guardrails

`CLAUDE.md` holds these rules: synthetic data only, no real logs or exports in a session,
`.env` files blocked, and changes to `.claude/` approved by the user, with
`.claude/hooks/test-hooks.sh` passing. A hook change also adds test cases there for its new
behavior, and loosening a rule needs a decision record explaining why.

## Traceability

- Commits made with Claude carry a `Co-Authored-By` trailer.
- The PR template asks what was verified and how, and which review findings were left open.
- Decision records capture why, so later sessions don't undo deliberate choices.
