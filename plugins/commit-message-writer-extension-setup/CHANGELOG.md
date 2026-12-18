# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.0.0] - 2026-12-18

### Added

- Migration of a former setup. The skill offers the content of `.claude/hook-contexts/writing-commit-messages.md` as the starting point for the new overlay, then deletes that file and removes the hook entries that read it from `.claude/settings.json` and `.claude/settings.local.json`.
- On Claude Code, a check with `claude plugin list` that `commit-message-writer` 3.0.0 or newer is installed and enabled.
- On Pi, a note that Pi asks whether the user trusts the project when the overlay is under `.pi`.

### Changed

- **Breaking:** the skill writes the overlay to `.agents/extensions/commit-message-writer/writing-commit-messages.md`. It keeps an existing overlay under `.pi` or `.claude` at the same subpath, and stops without changing a file when there are several, until the user keeps only one. The Codex `AGENTS.override.md` section names the chosen path.

### Removed

- The Claude Code hook entries in project settings. The `commit-message-writer` plugin now delivers the overlay with its own hooks.

## [2.0.1] - 2026-12-16

### Changed

- No functional changes. The release updates development dependencies and CI actions only.

## [2.0.0] - 2026-12-16

### Added

- A Pi path. On Pi the skill writes only the overlay file, checks with `pi --version` that Pi is 1.2.0 or newer and with `pi list` that `@it-bens-ai/commit-message-agent-tools` is installed, and reports the setup as incomplete when either check fails.

### Changed

- The plugin moved from `it-bens/ai-tools` to `it-bens-ai/commit-message-agent-tools`. Install it from the `commit-message-agent-tools` marketplace, where its dependency on `commit-message-writer` also resolves.
- The plugin now shares one version with `commit-message-writer`, starting at 2.0.0.

## [1.1.3] - 2026-11-03

### Fixed

- The plugin now declares `commit-message-writer` as a Claude Code plugin dependency, so installing it also installs `commit-message-writer`. The setup skill invokes `writing-commit-messages` to confirm Claude Code delivery.

## [1.1.2] - 2026-07-20

### Fixed

- Codex delivery: the canonical `AGENTS.override.md` section referenced the overlay file and the root `AGENTS.md` via `@path` references, but Codex resolves no includes inside AGENTS files and reads them as literal strings, so neither file was ever loaded. The section and the `AGENTS.md` retention line are now explicit read instructions, and setup rewrites earlier `@path`-form sections.

## [1.1.1] - 2026-07-12

### Fixed
- Codex setup now uses a committed root `AGENTS.override.md` that conditionally references the shared `.claude/hook-contexts/writing-commit-messages.md` overlay. This avoids relying on project hook environment variables or relative working directories when Codex operates from a project subdirectory.

## [1.1.0] - 2026-07-12

### Added
- Codex plugin metadata and project-local Codex hook setup using `.codex/hooks.json`.

### Changed
- The setup workflow now chooses Claude Code or Codex overlay paths and delivery hooks while preserving the same extension contract.

## [1.0.1] - 2026-06-24

### Fixed
- Hook `command` strings now read the overlay file via `$CLAUDE_PROJECT_DIR/.claude/hook-contexts/writing-commit-messages.md` instead of a project-relative path. The relative path resolved against the hook's working directory, so once Claude changed directories mid-session the overlay file was no longer found, the hook errored, and `UserPromptSubmit`/`PostToolUse` delivery stopped.

## [1.0.0] - 2026-05-19

### Added
- `setting-up-commit-message-writer-extension` skill.
- Workflow that provisions `.claude/hook-contexts/writing-commit-messages.md` as the overlay content file and adds matching `PostToolUse:Skill` + `UserPromptSubmit` hook entries to the target settings file.
