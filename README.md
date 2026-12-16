![Commit Message Agent Tools](./.github/assets/social-preview.png)

# Commit Message Agent Tools

[![CI](https://github.com/it-bens-ai/commit-message-agent-tools/actions/workflows/ci.yml/badge.svg)](https://github.com/it-bens-ai/commit-message-agent-tools/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/it-bens-ai/commit-message-agent-tools)](./LICENSE)

[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-D97757)](#claude-code)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-000000)](#codex)
[![Pi package](https://img.shields.io/badge/Pi-package-5A4FCF)](#pi)

A marketplace repository for a commit-message skill that AI coding agents run, and for the skill that adapts it to a project.

The [`commit-message-writer`](./plugins/commit-message-writer/) plugin writes and validates Conventional Commit messages from staged changes, a branch, or a single commit. The [`commit-message-writer-extension-setup`](./plugins/commit-message-writer-extension-setup/) plugin writes a project overlay, `.claude/hook-contexts/writing-commit-messages.md`, that changes the writer's defaults and adds project steps. Each host delivers that overlay to the writer in its own way. Both plugins moved here from `it-bens/ai-tools` in version 2.0.0.

## Components

| Plugin | Skill | Also ships or writes |
|---|---|---|
| [`commit-message-writer`](./plugins/commit-message-writer/) | `writing-commit-messages` | The Pi extension that delivers the overlay on Pi |
| [`commit-message-writer-extension-setup`](./plugins/commit-message-writer-extension-setup/) | `setting-up-commit-message-writer-extension` | Writes the overlay into your project, plus project hooks on Claude Code and a root `AGENTS.override.md` on Codex |

## Requirements

- `git`, and `bash` 4 or newer first on the `PATH`. The writer's gather script uses `mapfile`, which the `/bin/bash` 3.2 shipped with macOS lacks.
- Claude Code only: `jq` 1.6 or newer, which the project hooks written by the setup skill run.
- Pi only: Node.js 22.19 or newer and Pi 1.2.0 or newer. The writer's [Pi](./plugins/commit-message-writer/README.md#pi) section covers the tested versions.

## Install

### Claude Code

```bash
/plugin marketplace add it-bens-ai/commit-message-agent-tools
/plugin install commit-message-writer@commit-message-agent-tools
/plugin install commit-message-writer-extension-setup@commit-message-agent-tools
```

Installing `commit-message-writer-extension-setup` also installs `commit-message-writer`, which it declares as a dependency.

### Codex

```bash
codex plugin marketplace add it-bens-ai/commit-message-agent-tools
codex plugin add commit-message-writer@commit-message-agent-tools
codex plugin add commit-message-writer-extension-setup@commit-message-agent-tools
```

Start a new Codex task after installation.

### Pi

```bash
pi install npm:@it-bens-ai/commit-message-agent-tools
```

To install from the Git repository instead:

```bash
pi install git:github.com/it-bens-ai/commit-message-agent-tools
```

The package holds both skills and the extension that delivers the overlay. Run `pi list` to check that the package is configured.

## Documentation

Each plugin's README describes its skill: [`commit-message-writer`](./plugins/commit-message-writer/README.md) covers the modes, the extension contract, the named values, and Pi, and [`commit-message-writer-extension-setup`](./plugins/commit-message-writer-extension-setup/README.md) covers what the setup writes on each host. [Development](./docs/development.md) covers the repository layout, hosts, test commands, and CI, and [Releasing](./docs/releasing.md) covers version bumps and npm publishing.

## License

[MIT](./LICENSE).
