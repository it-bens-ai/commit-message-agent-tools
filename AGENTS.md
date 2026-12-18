# Commit Message Agent Tools: agent notes

## Before editing

- Do not `git add` or commit until asked; commit messages use Conventional Commits (docs/development.md §Contributing)
- Run every check before asking for review (docs/development.md §Testing)
- A release sets the version in every listed file; `.github/scripts/check-versions.sh` fails on any mismatch (docs/releasing.md §Version bumps)
- The overlay path is shared by every host; changing it touches the setup skill, its Claude Code hook commands, and `plugins/commit-message-writer/pi/index.ts` (docs/development.md §Hosts)
- The Codex and Pi commands alter the user's Codex and Pi configuration; run them only when the task is to install locally (docs/development.md §Local validation)
- A change to `package.json` `files` or `pi` changes what npm publishes and what Pi loads; update the hosts section with it (docs/development.md §Hosts)

## Navigation

- README.md: pitch, components, requirements, install commands
- docs/development.md: hosts, layout, tests, CI, local validation, contributing
- docs/releasing.md: version bumps, pre-release checklist, npm publishing
- plugins/commit-message-writer/: writer skill and Pi extension; plugin changes start at its AGENTS.md
- plugins/commit-message-writer-extension-setup/: setup skill; plugin changes start at its AGENTS.md
- plugins/*/CHANGELOG.md: released changes
