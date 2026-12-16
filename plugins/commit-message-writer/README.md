# Commit Message Writer

Commit-message-writing skill for Conventional Commits. Mode detection (staged / squash / rewrite), a deterministic gather-script-driven workflow, an anti-slop check of the drafted message, and validation mode.

## Quick Start

The install commands for Claude Code, Codex, and Pi are in the repository README's [Install](../../README.md#install) section.

Without project-specific additions, the skill runs with universal defaults: Conventional Commits format, scope inferred from changed-file directories, kebab-case scope naming, 72-character subject cap, and a `Co-Authored-By: Claude <noreply@anthropic.com>` footer.

## Skills

### Writing Commit Messages

**Triggers:** "write a commit message", "generate a commit message", "what should I commit this as", "validate this commit", invocation with a SHA or range expression.

**Modes:**
- **Staged**: operates on `git diff --cached` (or working tree fallback) for uncommitted changes.
- **Squash**: operates on `<base>..HEAD` to summarize a branch.
- **Rewrite**: operates on `<sha>^..<sha>` to regenerate a single commit's message.

Mode detection happens inside the skill based on arguments and message context. No slash commands.

**Model:** On Claude Code, the skill pins `model: sonnet` and `effort: high` in its frontmatter, so it runs on Sonnet with high effort for its turn regardless of the session model. The override applies only while the skill is active; the session model resumes on the next prompt. Sonnet's adaptive reasoning concentrates thinking on the failure-sensitive parts (commit-type classification, intent inference from an ambiguous diff, breaking-change detection, multi-concern squash) and stays cheap on trivial diffs.

## Extension Contract

The skill is extendable in two complementary ways:

1. **Workflow positions.** Each `Step N` in the skill body has an implicit `Pre-Step-N` position immediately before it and a `Post-Step-N` position immediately after. If context contains a `## Pre-Step-N` or `## Post-Step-N` section when Step N runs, the skill executes its content as additional instructions at that position.
2. **Named configuration values.** The skill body references certain values by backticked name (for example `` `subject.max_length` ``). If context assigns a value to that name, the skill uses the assignment; otherwise it uses the inline default given in the skill body.

Both shapes are additive. The skill works without any extension; defaults produce a sane Conventional Commits message.

## Authoring Overlays

Use the companion plugin `commit-message-writer-extension-setup` to provision an overlay in your project. Its `setting-up-commit-message-writer-extension` skill writes the overlay content file, `.claude/hook-contexts/writing-commit-messages.md`, on every host. On Claude Code it also merges the matching hook entries into the project's settings file, and on Codex it adds a read instruction to the root `AGENTS.override.md`. On Pi the package extension delivers the file; see [Pi](#pi).

## Recognized Named Values

| Name                           | Default                                                  | Effect                                                                                                                                     |
|--------------------------------|----------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| `modes.squash.default_base`    | `main`                                                   | Base ref used when summarizing a branch in squash mode without an explicit range argument.                                                 |
| `scope.naming_convention`      | `kebab-case`                                             | Allowed character set for an inferred scope. Scopes that violate the convention warn during validation.                                    |
| `subject.max_length`           | `72`                                                     | Hard cap on subject length, including the `type(scope): ` prefix. Drafts exceeding the cap are rewritten shorter.                          |
| `body.breaking_change_handoff` | (none)                                                   | String appended to the body whenever a `BREAKING CHANGE:` footer is emitted. Useful for delegating migration notes to a separate workflow. |
| `footer.template`              | `Co-Authored-By: Claude <noreply@anthropic.com>`         | Footer line, emitted verbatim. Set to the empty string to suppress the line.                                                               |
| `footer.extra_lines`           | (none)                                                   | Additional footer lines emitted after the template, one per entry. Use for trailers like `Refs: TICKET-123`.                               |

To suppress the footer template line, assign `footer.template` the empty string; `footer.extra_lines` still emits when present.

## Pi

The repository root is a Pi package. Its `pi.skills` field names this plugin's `skills/` directory, and its `pi.extensions` field names `pi/index.ts`. Pi ignores the `model` and `effort` frontmatter fields, so the skill runs on the session model.

### Supported versions

Pi support covers Pi 1.2.0 or newer. Earlier releases do not tell the extension whether a run starts from a user prompt, so the overlay never reaches a `/skill:writing-commit-messages` run there. CI tests the package against Pi 1.2.0 and against the release pinned in `devDependencies`. Pi has shipped breaking changes in 1.x minor and patch releases, so a release newer than the pinned one is untested. The package declares `@earendil-works/pi-coding-agent` as a peer dependency with the range `*`, because Pi loads the extension against its own copy and does not check the range.

### Overlay delivery

Each time Pi loads the skill, the extension looks for `.claude/hook-contexts/writing-commit-messages.md` in Pi's working directory, then in each parent directory. The search stops at the first directory that contains `.git`, so an overlay above the git root is never used. The first overlay path that exists is used:

- The model reads `skills/writing-commit-messages/SKILL.md` with the `read` tool. The extension appends the overlay to the result of a read that starts at the first line. A continuation read with a later `offset` gets no second copy.
- The user runs `/skill:writing-commit-messages`. The extension adds the overlay to the run as a message the model sees and the session view hides. This applies only when Pi loaded the skill from this package. A user or project skill with the same name gets no overlay.

Without an overlay file, or with one that holds only whitespace, the skill runs on its defaults and Pi shows nothing. When the path holds something other than a readable regular file, Pi shows a warning naming the path and the error, or writes it to stderr when Pi runs without a UI. A model-triggered read then returns the skill text with the same message added and is marked as an error. A `/skill:` run gets the same message as a hidden message instead of the overlay.

A `/skill:writing-commit-messages` command entered while the agent is still working is queued, and Pi expands queued commands without the hook the extension uses. That run gets no overlay. Send the command when the agent is idle, or ask the model to load the skill.

A package installed with `pi install -l` is declared in the project's `.pi/settings.json`, and Pi loads it, extension included, only after the project is trusted.

## License

MIT
