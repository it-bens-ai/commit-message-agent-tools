# Commit Message Writer

Commit-message-writing skill for Conventional Commits. Mode detection (staged / squash / rewrite), a deterministic gather-script-driven workflow, an anti-slop check of the drafted message, and validation mode.

## Quick Start

The install commands for Claude Code, Codex, and Pi are in the repository README's [Install](../../README.md#install) section.

Without project-specific additions, the skill runs with universal defaults: Conventional Commits format, scope inferred from changed-file directories, kebab-case scope naming, 72-character subject cap, and a `Co-Authored-By: Claude <noreply@anthropic.com>` footer.

## Skills

### Writing Commit Messages

**Triggers:** "write a commit message", "generate a commit message", "what should I commit this as", "validate this commit", invocation with a SHA or range expression.

**Modes:**
- Staged: operates on `git diff --cached` (or working tree fallback) for uncommitted changes.
- Squash: operates on `<base>..HEAD` to summarize a branch.
- Rewrite: operates on `<sha>^..<sha>` to regenerate a single commit's message.

Mode detection happens inside the skill based on arguments and message context. No slash commands.

**Model:** On Claude Code, the skill pins `model: sonnet` and `effort: high` in its frontmatter. It runs on Sonnet with high effort for its turn, whatever the session model is. The override applies only while the skill is active, and the session model resumes on the next prompt. Sonnet's adaptive reasoning spends its thinking on the failure-sensitive parts: commit-type classification, intent inference from an ambiguous diff, breaking-change detection, and multi-concern squash. It stays cheap on trivial diffs.

## Extension Contract

The skill is extendable in two complementary ways:

1. Workflow positions. Each `Step N` in the skill body has an implicit `Pre-Step-N` position immediately before it and a `Post-Step-N` position immediately after. If context contains a `## Pre-Step-N` or `## Post-Step-N` section when Step N runs, the skill executes its content as additional instructions at that position.
2. Named configuration values. The skill body references certain values by backticked name (for example `` `subject.max_length` ``). If context assigns a value to that name, the skill uses the assignment; otherwise it uses the inline default given in the skill body.

Both shapes are additive. The skill works without any extension; defaults produce a sane Conventional Commits message.

## Authoring Overlays

An overlay is the project file `<root>/extensions/commit-message-writer/writing-commit-messages.md`, where `<root>` is `.agents`, `.pi` or `.claude`. It changes the skill's defaults and adds project steps through the two shapes in [Extension Contract](#extension-contract).

Use the companion plugin `commit-message-writer-extension-setup` to provision an overlay in your project. Its README section [Setting Up the Extension](../commit-message-writer-extension-setup/README.md#setting-up-the-extension) covers what the setup writes on each host.

### Overlay location

A new setup writes the overlay under `.agents`. When overlays exist under more than one root, the one under `.agents` is used before `.pi`, and `.pi` before `.claude`. Claude Code and Pi then show a warning that names every overlay path found. The writer's hooks and Pi extension do not read the former path `.claude/hook-contexts/writing-commit-messages.md`.

The Claude Code hook looks for the overlay only in `CLAUDE_PROJECT_DIR`. Pi also searches the parent directories up to the git root, so the two hosts can use different overlays.

Codex reads the overlay path that the root `AGENTS.override.md` names and does not warn about several overlays. After you move the overlay to another root, run the setup skill again so the override names the new path.

Pi treats `.pi/extensions/` in its working directory as a project resource that needs trust. In interactive mode, an overlay under `.pi` makes Pi ask whether you trust the project. Pi does not ask when a saved decision, an extension, a command-line option, or a `defaultProjectTrust` other than `ask` decides it. Print, JSON, and RPC modes do not ask. Trust does not change which overlay the package's extension reads.

## Recognized Named Values

| Name                           | Default                                                  | Effect                                                                                                                                     |
|--------------------------------|----------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| `modes.squash.default_base`    | `main`                                                   | Base ref used when summarizing a branch in squash mode without an explicit range argument.                                                 |
| `scope.naming_convention`      | `kebab-case`                                             | Allowed character set for an inferred scope. Scopes that violate the convention warn during validation.                                    |
| `subject.max_length`           | `72`                                                     | Hard cap on subject length, including the `type(scope): ` prefix. Drafts exceeding the cap are rewritten shorter.                          |
| `body.breaking_change_handoff` | Migration instructions written inline in the body        | String appended to the body whenever a `BREAKING CHANGE:` footer is emitted. Useful for delegating migration notes to a separate workflow. |
| `footer.template`              | `Co-Authored-By: Claude <noreply@anthropic.com>`         | Footer line, emitted verbatim. Set to the empty string to suppress the line.                                                               |
| `footer.extra_lines`           | (none)                                                   | Additional footer lines emitted after the template, one per entry. Use for trailers like `Refs: TICKET-123`.                               |

To suppress the footer template line, assign `footer.template` the empty string; `footer.extra_lines` still emits when present.

The defaults above are the inline defaults in `skills/writing-commit-messages/SKILL.md`.

## Claude Code

The plugin ships `hooks/hooks.json`. A `PostToolUse` hook on the `Skill` tool and a `UserPromptSubmit` hook run `hooks/scripts/inject-overlay.sh`, which needs `jq` 1.6 or newer. The script adds the overlay from the project directory to the model's context in two cases. The `Skill` tool loads `commit-message-writer:writing-commit-messages`, or a prompt starts with `/commit-message-writer:writing-commit-messages` followed by whitespace or nothing. The script stays silent for every other skill and prompt. It also stays silent when the project has no overlay, or one that holds only whitespace. When the overlay path holds something other than a readable regular file, the model receives a message naming the path and the reason. Claude Code shows the same message to the user.

## Pi

The repository root is a Pi package. The `package.json` fields that make Pi load this plugin are covered in the development guide's [Hosts](../../docs/development.md#hosts) section. Pi ignores the `model` and `effort` frontmatter fields, so the skill runs on the session model.

### Supported versions

The oldest supported Pi release is listed in the repository README's [Requirements](../../README.md#requirements). Older releases do not tell the extension whether a run starts from a user prompt, so the overlay never reaches a `/skill:writing-commit-messages` run there. The Pi releases CI tests are listed in the development guide's [CI](../../docs/development.md#ci) section. Pi has shipped breaking changes in 1.x minor and patch releases, so a release newer than the one pinned in `devDependencies` is untested. The package declares `@earendil-works/pi-coding-agent` as a peer dependency with the range `*`. Pi loads the extension against its own copy and does not check the range.

### Overlay delivery

Each time Pi loads the skill, the extension looks for the overlay under each of the three roots in Pi's working directory, then in each parent directory. The search stops at the nearest directory that holds an overlay under any root. It also stops at the first directory that contains `.git`, so an overlay above the git root is never used. Within that directory the overlay is chosen by the precedence in [Overlay location](#overlay-location). It is delivered in two cases:

- The model reads `skills/writing-commit-messages/SKILL.md` with the `read` tool. The extension appends the overlay to the result of a read that starts at the first line. A continuation read with a later `offset` gets no second copy.
- The user runs `/skill:writing-commit-messages`. The extension adds the overlay to the run as a message the model sees and the session view hides. This applies only when Pi loaded the skill from this package. A user or project skill with the same name gets no overlay.

Without an overlay file, or with one that holds only whitespace, the skill runs on its defaults and Pi shows nothing. When the path holds something other than a readable regular file, Pi shows a warning that names the path and the error. Without a UI, Pi writes the warning to stderr. A model-triggered read then returns the skill text with the same message added and is marked as an error. A `/skill:` run gets the same message as a hidden message instead of the overlay.

A `/skill:writing-commit-messages` command entered while the agent is still working is queued, and Pi expands queued commands without the hook the extension uses. That run gets no overlay. Send the command when the agent is idle, or ask the model to load the skill.

A package installed with `pi install -l` is declared in the project's `.pi/settings.json`, and Pi loads it, extension included, only after the project is trusted.

## License

MIT
