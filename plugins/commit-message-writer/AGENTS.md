# commit-message-writer: agent notes

## Before editing

- Overlays target `Pre-Step-N`/`Post-Step-N` positions by step number and named values by backticked name (README §Extension Contract)
- The named-value defaults in README match the inline defaults in `SKILL.md`; change both together (README §Recognized Named Values)
- The overlay path and its root order are shared with the setup skill; a change touches both plugins (../../docs/development.md §Hosts)
- The Claude Code hook adds the overlay only when the `Skill` tool loads this skill and when a prompt starts with its slash command (README §Claude Code)
- The Pi extension adds the overlay only to a `SKILL.md` read from the first line and to a `/skill:writing-commit-messages` run from this package (README §Overlay delivery)
- Run the BATS, Pi end-to-end, and Node suites before review (../../docs/development.md §Testing)

## Navigation

- skills/writing-commit-messages/SKILL.md: workflow, mode detection, step bodies, named values
- skills/writing-commit-messages/references/type-detection.md: type-detection decision tree
- skills/writing-commit-messages/references/anti-slop-check.md: anti-slop ruleset for the drafted message
- skills/writing-commit-messages/references/validation-rules.md: validation-mode checks
- skills/writing-commit-messages/scripts/: `gather.sh` and `cleanup.sh`
- hooks/hooks.json, hooks/scripts/inject-overlay.sh: Claude Code hooks that deliver the overlay
- pi/index.ts: Pi extension that delivers the overlay
- ../../plugin-tests/commit-message-writer/: BATS suites, Pi end-to-end suite, Node tests in `pi/`
