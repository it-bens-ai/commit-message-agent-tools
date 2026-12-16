# Commit Message Agent Tools: Agent Guide

This file routes tasks to files and lists the rules for working in the repository.

## Documentation

| Topic | File |
|---|---|
| Pitch, requirements, install commands | `README.md` |
| Hosts, layout, tests, CI | `docs/development.md` |
| Versions, checklist, npm publishing | `docs/releasing.md` |
| Writer navigation and editing rules | `plugins/commit-message-writer/AGENTS.md` |
| Writer behavior, extension contract, Pi | `plugins/commit-message-writer/README.md` |
| Setup navigation and editing rules | `plugins/commit-message-writer-extension-setup/AGENTS.md` |
| Setup behavior per host | `plugins/commit-message-writer-extension-setup/README.md` |
| Released changes | `plugins/*/CHANGELOG.md` |

Plugin changes start at the plugin's `AGENTS.md`.

## Rules

- Do not `git add` or commit until asked. Commit messages use conventional-commit format.
- Run the checks in `docs/development.md` §Testing before asking for review.
- A release changes the version in every file `docs/releasing.md` §Version bumps lists; `.github/scripts/check-versions.sh` fails on any mismatch.
- The overlay path `.claude/hook-contexts/writing-commit-messages.md` is shared by every host. A change to it touches the setup skill, the Claude Code hook commands in that skill, and `plugins/commit-message-writer/pi/index.ts`.
- The Codex and Pi commands in `docs/development.md` §Local validation alter the user's Codex and Pi configuration. Run them only when the task is to install locally.
- A change to `package.json` `files` or `pi` changes what npm publishes and what Pi loads; keep `docs/development.md` §Hosts in step with it.
