# 0093. The setup ends by saving the first targets on Log, and Continue setup starts at Units

- **Status:** Accepted
- **Date:** 2026-12-12
- **Supersedes:** none

## Context

Phase 37's setup (decisions 0090 to 0092) ended on Plan until its last step existed. Its
scope ends it in the first targets, from the existing starting formula, saved as the first
check-in, and asks the app's three dead ends (Log's "Save a weekly check-in…" and Plan's
"Weigh in first…" and "Fill in your profile…") to point to the setup until it's done. The setup
has no step in its address (decision 0090). The user chose option A, Continue setup starting at
Units, on 2026-12-12.

## Decision

- **The last step, "Your first targets",** shows the first check-in as the guided check-in
  does: the targets (by day, if higher-calorie days are already set), the estimate with how it
  was worked out, and the goal. **Save targets** saves it on the device, so offline too, and
  opens Log in place of the setup, where the targets now show. A check-in marks the setup done
  (decision 0091), so no skip is remembered.
- **No toast:** the setup's toasts close with it, and Log's targets confirm the save.
- **No "started from" line:** the goal starts at this check-in, which isn't saved yet.
- **Continue setup** replaces Go to Plan, Go to Weight, and Go to Profile in the three dead ends
  while the setup is needed, and opens `#/setup` at Units. Steps already filled in move on
  without a save, so the targets are three taps further on.

## Alternatives

| Option | Why not |
|---|---|
| End on Plan, as before | Plan shows the check-in's cards; Log is where the targets are used each day. |
| A toast on Log | Needs the shell's toast area to outlive the setup, a shell change for one message. |
| Continue setup at the first missing step | Needs a start in the address or a second route, which decision 0090 turned down; the saved steps pass in a tap each. |
| Keep the old links beside Continue setup | Two ways out of one message; the setup covers what each link led to. |

## Consequences

- A new user's first targets come from the setup alone, which the phase's browser test checks.
- Once the first check-in exists, the dead ends link to Plan, Weight, and Profile again.
- A user who left the setup halfway taps Next through the steps already done.
