# Commit Message Writer Extension Setup

One-time setup skill that wires up a project to extend the `commit-message-writer:writing-commit-messages` skill in Claude Code, Codex, or Pi. It provisions a shared overlay content file and, on Codex, the root `AGENTS.override.md` that points the agent to it.

The plugin name and the skill name are long on purpose, so neither activates by accident. Invoke the skill explicitly to set the extension up in a project.

## Quick Start

The install commands for Claude Code, Codex, and Pi are in the repository README's [Install](../../README.md#install) section. Then invoke the skill from the project root. On Claude Code:

```
/commit-message-writer-extension-setup:setting-up-commit-message-writer-extension
```

On Pi:

```
/skill:setting-up-commit-message-writer-extension
```

The skill detects the active host and gathers the overlay content in `.agents/extensions/commit-message-writer/writing-commit-messages.md`. When the project already has an overlay under `.pi` or `.claude` at the same subpath, the skill keeps it there. When overlays exist under several roots, the skill lists them and recommends the first in the order `.agents`, `.pi`, `.claude`. It then stops without changing a file until the user keeps only one. On Claude Code the `commit-message-writer` plugin's hooks read the file. The skill checks with `claude plugin list` that the plugin is installed and enabled at 3.0.0 or newer. Codex uses a committed root `AGENTS.override.md` that instructs the agent to read the same file whenever the writing skill is used. On Pi the extension in the `@it-bens-ai/commit-message-agent-tools` package reads the file. The skill checks with `pi --version` that Pi is 1.2.0 or newer and with `pi list` that the package is installed. When a check fails, it tells the user how to fix it and reports the setup as incomplete. On Pi, when the overlay is under `.pi`, it tells the user that Pi asks whether they trust the project.

A project set up before 3.0.0 has its overlay at `.claude/hook-contexts/writing-commit-messages.md` and hook entries in `.claude/settings.json` or `.claude/settings.local.json`. The writer's hooks and Pi extension from 3.0.0 on do not read that path. Run the skill again. It offers the former content as the starting point for the overlay at the new path. After you approve the plan, it deletes the former file and removes the former hook entries.

## Skills

### Setting Up the Extension

**Triggers:** "set up the commit-message-writer extension", "wire up the writing-commit-messages overlay", "migrate the commit-message-writer overlay".

**Produces in the target project:**
- `.agents/extensions/commit-message-writer/writing-commit-messages.md`, or an existing overlay under `.pi` or `.claude` at the same subpath: overlay content. Holds the named-value assignments and `## Pre-Step-N` / `## Post-Step-N` sections that the parent skill formally exposes as extension points. The setup skill translates free-form user intent into these formal options.
- For Codex, a committed root `AGENTS.override.md` section that instructs the agent to read the overlay file whenever the writing skill is used. Existing root `AGENTS.md` guidance is retained through an explicit read instruction, because Codex replaces AGENTS files instead of stacking them and resolves no `@path` references inside them.
- For Claude Code and Pi, nothing beyond the overlay file.

**Removes from the target project**, after approval: the former overlay file `.claude/hook-contexts/writing-commit-messages.md` and the hook entries in `.claude/settings.json` and `.claude/settings.local.json` whose command reads it.

## Tests

No automated tests cover the setup skill. To validate a change by hand, run the skill again on a project it already configured, with the same input. The second run must change nothing. Then inspect the overlay file and, for Codex, the root `AGENTS.override.md`. After a migration, check that `.claude/hook-contexts/writing-commit-messages.md` is gone and that no hook entry in `.claude/settings.json` or `.claude/settings.local.json` reads it.

## License

MIT
