# commit-message-writer-extension-setup: agent notes

## Before editing

- The overlay path and its root order are shared with the writer's Pi extension and Claude Code hook; a change touches both plugins (../../docs/development.md §Hosts)
- Overlay content holds only the named values and `Pre-Step-N`/`Post-Step-N` sections the writer exposes (README §Setting Up the Extension)
- The Pi version check hard-codes the oldest supported Pi; raise it with every other listed place (../../docs/development.md §CI)
- A second run on a configured project must change nothing; no automated tests cover the skill (README §Tests)

## Navigation

- skills/setting-up-commit-message-writer-extension/SKILL.md: host detection, delivery entries, overlay template, former-setup removal, Pi checks
- README.md: what the setup writes on each host
- .claude-plugin/plugin.json, .codex-plugin/plugin.json: host manifests
- CHANGELOG.md: released changes
