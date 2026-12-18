# Commit Message Writer Extension Setup

One-time setup skill that wires up a project to extend the `commit-message-writer:writing-commit-messages` skill in Claude Code, Codex, or Pi. It provisions a shared overlay content file and the host-specific project configuration that exposes it to the agent.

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

The skill detects the active host and gathers the overlay content in `.claude/hook-contexts/writing-commit-messages.md`. Claude Code delivers it through project hooks. Codex uses a committed root `AGENTS.override.md` that instructs the agent to read the same file whenever the writing skill is used. On Pi the extension in the `@it-bens-ai/commit-message-agent-tools` package reads the file, so the skill writes nothing else. It checks with `pi --version` that Pi is 1.2.0 or newer and with `pi list` that the package is installed. When a check fails, it tells the user how to fix it and reports the setup as incomplete.

## Skills

### Setting Up the Extension

**Triggers:** "set up the commit-message-writer extension", "wire up the writing-commit-messages overlay", "install the commit-message-writer hook plumbing".

**Produces in the target project:**
- `.claude/hook-contexts/writing-commit-messages.md`: overlay content. Holds the named-value assignments and `## Pre-Step-N` / `## Post-Step-N` sections that the parent skill formally exposes as extension points. The setup skill translates free-form user intent into these formal options.
- `.claude/settings.json` (or `.claude/settings.local.json`) entries:
  - `PostToolUse` with matcher `Skill`, gated on `tool_input.skill == "commit-message-writer:writing-commit-messages"`.
  - `UserPromptSubmit`, gated on a prompt that begins with `/commit-message-writer:writing-commit-messages`.
- For Codex, a committed root `AGENTS.override.md` section that instructs the agent to read `.claude/hook-contexts/writing-commit-messages.md` whenever the writing skill is used. Existing root `AGENTS.md` guidance is retained through an explicit read instruction, because Codex replaces AGENTS files instead of stacking them and resolves no `@path` references inside them.
- For Pi, nothing beyond the overlay file.

## Tests

No automated tests cover the setup skill. To validate a change by hand, run the skill again on a project it already configured, with the same input. The second run must change nothing. Then inspect the project's `.claude/settings.json` (or `.claude/settings.local.json`) and the overlay file.

## License

MIT
