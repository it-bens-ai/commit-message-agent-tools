---
name: setting-up-commit-message-writer-extension
version: 2.0.0
description: Use when the user explicitly asks to set up, install, configure, wire up, or create the commit-message-writer plugin's extension for the current project. Do not activate as a side effect of a commit-message-writing task.
---

# Setting Up the commit-message-writer Extension

Create the canonical extension setup for `commit-message-writer:writing-commit-messages` in the current project. All hosts share `.claude/hook-contexts/writing-commit-messages.md`. Claude Code delivers it through hooks, Codex discovers it through a committed root `AGENTS.override.md`, and Pi delivers it through the extension in the `@it-bens-ai/commit-message-agent-tools` package.

## Workflow

```dot
digraph setting_up_commit_message_writer_extension {
    "Start" [shape=doublecircle];
    "Confirm project root" [shape=box];
    "Host known?" [shape=diamond];
    "Ask the user for the host" [shape=box];
    "Host?" [shape=diamond];
    "Choose the settings target" [shape=box];
    "Use root AGENTS.override.md" [shape=box];
    "Check Pi version and package" [shape=box];
    "Pi 1.2.0 or newer and package listed?" [shape=diamond];
    "Tell the user to update Pi or install the package" [shape=box];
    "Gather overlay content" [shape=box];
    "Define the delivery entries" [shape=box];
    "Confirm the plan" [shape=box];
    "Plan approved?" [shape=diamond];
    "Stop without writing" [shape=octagon, style=filled, fillcolor=red];
    "Write the overlay content file" [shape=box];
    "Merge the delivery entries" [shape=box];
    "Verify" [shape=box];
    "All checks pass?" [shape=diamond];
    "Report setup incomplete" [shape=doublecircle];
    "Report and confirm delivery" [shape=doublecircle];

    "Start" -> "Confirm project root" -> "Host known?";
    "Host known?" -> "Host?" [label="yes"];
    "Host known?" -> "Ask the user for the host" [label="no"];
    "Ask the user for the host" -> "Host?";
    "Host?" -> "Choose the settings target" [label="Claude Code"];
    "Host?" -> "Use root AGENTS.override.md" [label="Codex"];
    "Host?" -> "Check Pi version and package" [label="Pi"];
    "Check Pi version and package" -> "Pi 1.2.0 or newer and package listed?";
    "Pi 1.2.0 or newer and package listed?" -> "Gather overlay content" [label="yes"];
    "Pi 1.2.0 or newer and package listed?" -> "Tell the user to update Pi or install the package" [label="no"];
    "Tell the user to update Pi or install the package" -> "Gather overlay content";
    "Choose the settings target" -> "Gather overlay content";
    "Use root AGENTS.override.md" -> "Gather overlay content";
    "Gather overlay content" -> "Define the delivery entries" -> "Confirm the plan" -> "Plan approved?";
    "Plan approved?" -> "Write the overlay content file" [label="yes"];
    "Plan approved?" -> "Gather overlay content" [label="content changed"];
    "Plan approved?" -> "Stop without writing" [label="rejected"];
    "Write the overlay content file" -> "Merge the delivery entries" -> "Verify" -> "All checks pass?";
    "All checks pass?" -> "Report and confirm delivery" [label="yes"];
    "All checks pass?" -> "Report setup incomplete" [label="no"];
}
```

### Step 1: Confirm scope

Confirm the current working directory is the project root that should receive the extension. If unclear, ask the user before doing anything else.

Identify the active host. Use the Claude Code path when running in Claude Code, the Codex path when running in Codex, and the Pi path when running in Pi. If the host cannot be determined, ask the user.

### Step 2: Choose the delivery target

For Codex, use `AGENTS.override.md` in the project root. This file must be committed with the project so Codex can discover the extension from the project root and its subdirectories.

For Pi, the overlay file is the only target. Run `pi --version`. If it prints a version older than 1.2.0, tell the user to update Pi, because older releases never deliver the overlay to a `/skill:writing-commit-messages` run, and report the setup as incomplete until Pi is updated. Run `pi list` and check that it lists `@it-bens-ai/commit-message-agent-tools`, the `it-bens-ai/commit-message-agent-tools` repository, or a local path whose `package.json` has that name. If it does not, tell the user to install the package with `pi install npm:@it-bens-ai/commit-message-agent-tools`, and report the setup as incomplete until `pi list` shows it. If the package is listed only under project packages, tell the user that Pi loads it only after the project is trusted.

For Claude Code, default to `.claude/settings.json`:

- If only `.claude/settings.json` exists, use it.
- If only `.claude/settings.local.json` exists, use it.
- If both exist, ask the user which one to edit.
- If neither exists, create `.claude/settings.json`.

### Step 3: Gather overlay content

The overlay extends `commit-message-writer:writing-commit-messages` through exactly two mechanisms exposed by the parent skill:

1. **Named-value assignments**: overrides for the configuration names documented in the parent plugin's README under "Recognized Named Values". Each name has a default and a documented effect.
2. **Workflow position extensions**: `## Pre-Step-N` or `## Post-Step-N` sections of imperative instructions, where `N` is one of the step numbers or labels in the parent skill's SKILL.md.

When the user invokes this skill without naming specific options, locate the installed parent plugin's files through the active host. If you cannot find them, ask the user. Read the README's Recognized Named Values table and the SKILL.md's step list, present both to the user, and ask which named values to assign and which workflow positions to extend.

When the user describes intent in free form, translate it to the supported mechanisms before writing. The parent skill matches the formal options more precisely than equivalent free text:

- A request that overrides a documented behavior maps to the named-value assignment whose effect matches.
- A request scoped to a specific step's behavior maps to the `Pre-Step-N` or `Post-Step-N` at that step.

If a request cannot be mapped to either mechanism, surface that to the user and ask whether to drop or rephrase it. Do not write content that lies outside the two mechanisms.

### Step 4: Define the delivery entries

Pi requires no delivery entries.

Claude Code requires two entries in the settings target.

`PostToolUse` matcher entry (matcher value: the exact string `Skill`):

```json
{
  "type": "command",
  "command": "jq --rawfile ctx \"$CLAUDE_PROJECT_DIR/.claude/hook-contexts/writing-commit-messages.md\" 'if .tool_input.skill == \"commit-message-writer:writing-commit-messages\" then {hookSpecificOutput: {hookEventName: \"PostToolUse\", additionalContext: $ctx}} else empty end'"
}
```

`UserPromptSubmit` matcher entry (matcher value: empty string `""`):

```json
{
  "type": "command",
  "command": "jq --rawfile ctx \"$CLAUDE_PROJECT_DIR/.claude/hook-contexts/writing-commit-messages.md\" 'if (.prompt // \"\" | startswith(\"/commit-message-writer:writing-commit-messages\")) then {hookSpecificOutput: {hookEventName: \"UserPromptSubmit\", additionalContext: $ctx}} else empty end'"
}
```

The two `command` strings above are the authoritative Claude Code form. Treat them as opaque: do not reformat, line-wrap, or reorder keys.

For Codex, add this section to the root `AGENTS.override.md`:

```markdown
## Commit Message Writer Extension

Whenever the `commit-message-writer:writing-commit-messages` skill is used, first read `.claude/hook-contexts/writing-commit-messages.md` and apply its project-specific instructions.
```

If a root `AGENTS.md` exists, `AGENTS.override.md` replaces it. Codex does not stack AGENTS files and resolves no `@path` references inside them. Ensure the override begins with an explicit instruction to read `AGENTS.md` (canonical line: "Read AGENTS.md before acting on anything else in this file. This override replaces it; all of its guidance still applies.") so the project's normal guidance remains active.

### Step 5: Confirm the plan

Present the user with:

- Delivery target file.
- Overlay content to be written.
- The host-specific delivery entries that will be merged (none for Pi).

Wait for explicit approval before any write. If the user amends the content, return to Step 3. If the user rejects the plan, stop without writing.

### Step 6: Write the overlay content file

Write the overlay to `.claude/hook-contexts/writing-commit-messages.md` for every host. Use this template, omitting any section with no entries:

````
## Named-value assignments

- `<name>` = `<value>`

## Pre-Step-<N>

<imperative instructions>

## Post-Step-<N>

<imperative instructions>
````

One bullet per assigned name under the single `## Named-value assignments` heading. One section per workflow position extension, ordered by step number. The body of each `Pre-Step-N` / `Post-Step-N` section is the imperative instruction text confirmed in Step 5.

Create `.claude/hook-contexts/` if it does not exist.

Verify after writing: every section in the file is one of the three template sections above and appears in the order shown.

### Step 7: Merge the delivery entries

For Claude Code, read the settings target (parse as JSON; if absent, start from `{}`). Ensure:

- `.hooks.PostToolUse` is an array. Find an element whose `matcher` is `"Skill"`. If none, append a new element `{ "matcher": "Skill", "hooks": [] }`. Append the Step 4 PostToolUse entry to that element's `hooks` array *only if* no existing entry in that array has the same `command` string.
- `.hooks.UserPromptSubmit` is an array. Find an element whose `matcher` is `""`. If none, append a new element `{ "matcher": "", "hooks": [] }`. Append the Step 4 UserPromptSubmit entry to that element's `hooks` array *only if* no existing entry has the same `command` string.

Do not modify any unrelated key, matcher, or hook entry. Write the result atomically (temp file in the same directory, then rename).

For Codex, read the root `AGENTS.override.md`; if absent, start with an empty file. Preserve all unrelated content. If root `AGENTS.md` exists, ensure the Step 4 read-`AGENTS.md` instruction appears once before the extension section. Add the Step 4 extension section only when it is absent; if the heading already exists, update that section to the canonical form without duplicating it (including any earlier form that used `@path` references, which Codex reads as literal strings).

For Pi, merge nothing.

Ensure `.claude/hook-contexts/writing-commit-messages.md`, and for Codex `AGENTS.override.md`, are not ignored by version control. They are project configuration and must be committed. Do not create a commit without the user's explicit approval, but report untracked or uncommitted state as incomplete setup.

### Step 8: Verify and report

Confirm in this order:

1. `.claude/hook-contexts/writing-commit-messages.md` exists and matches the Step 6 template.
2. Claude Code: the settings target is valid JSON and contains both Step 4 hooks.
3. Codex: root `AGENTS.override.md` contains the canonical extension section, retains root `AGENTS.md` through the explicit read instruction when applicable, contains no `@path` references (Codex reads them as literal strings), and both project files are tracked and committed.
4. Pi: `pi --version` prints 1.2.0 or newer, `pi list` shows the package, and the overlay file is tracked and committed.

If a check fails, report the setup as incomplete and name the failed check. Otherwise report the delivery target and files written. For Claude Code, invoke `commit-message-writer:writing-commit-messages` to confirm delivery. For Codex, start a new session from the project root or a subdirectory and invoke the writing skill to confirm the override is active. For Pi, start a new session in the project root and run `/skill:writing-commit-messages` to confirm the overlay arrives.
