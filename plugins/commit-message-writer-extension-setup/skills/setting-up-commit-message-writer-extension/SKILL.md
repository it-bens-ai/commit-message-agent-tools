---
name: setting-up-commit-message-writer-extension
version: 3.0.0
description: Use when the user explicitly asks to set up, install, configure, wire up, or create the commit-message-writer plugin's extension for the current project. Do not activate as a side effect of a commit-message-writing task.
---

# Setting Up the commit-message-writer Extension

Create the canonical extension setup for `commit-message-writer:writing-commit-messages` in the current project. All hosts read one overlay file at `<root>/extensions/commit-message-writer/writing-commit-messages.md`, where `<root>` is `.agents`, `.pi` or `.claude`. When overlays exist under several roots, `.agents` wins over `.pi`, and `.pi` wins over `.claude`. New setups use `.agents`. Claude Code and Pi read the file through the `commit-message-writer` plugin and package. Codex discovers it through a committed root `AGENTS.override.md`.

## Workflow

```dot
digraph setting_up_commit_message_writer_extension {
    "Start" [shape=doublecircle];
    "Confirm project root" [shape=box];
    "Host known?" [shape=diamond];
    "Ask the user for the host" [shape=box];
    "Host?" [shape=diamond];
    "Check the writer plugin" [shape=box];
    "Writer 3.0.0 or newer available?" [shape=diamond];
    "Tell the user to install or update the writer plugin" [shape=box];
    "Use root AGENTS.override.md" [shape=box];
    "Check Pi version and package" [shape=box];
    "Pi 1.2.0 or newer and package listed?" [shape=diamond];
    "Tell the user to update Pi or install the package" [shape=box];
    "Find existing overlays and former setup" [shape=box];
    "Overlay files present?" [shape=diamond];
    "Use .agents/extensions/commit-message-writer/" [shape=box];
    "Keep the existing overlay path" [shape=box];
    "List the overlays, recommend the first in root order, and ask the user to keep only one" [shape=box];
    "Stop until one overlay remains" [shape=octagon, style=filled, fillcolor=red];
    "Gather overlay content" [shape=box];
    "Define the delivery entries" [shape=box];
    "Confirm the plan" [shape=box];
    "Plan approved?" [shape=diamond];
    "Stop without writing" [shape=octagon, style=filled, fillcolor=red];
    "Write the overlay content file" [shape=box];
    "Former setup present?" [shape=diamond];
    "Remove the former setup" [shape=box];
    "Merge the delivery entries" [shape=box];
    "Verify" [shape=box];
    "Host Pi and the overlay under .pi?" [shape=diamond];
    "Tell the user that Pi asks for project trust" [shape=box];
    "All checks pass?" [shape=diamond];
    "Report setup incomplete" [shape=doublecircle];
    "Report and confirm delivery" [shape=doublecircle];

    "Start" -> "Confirm project root" -> "Host known?";
    "Host known?" -> "Host?" [label="yes"];
    "Host known?" -> "Ask the user for the host" [label="no"];
    "Ask the user for the host" -> "Host?";
    "Host?" -> "Check the writer plugin" [label="Claude Code"];
    "Host?" -> "Use root AGENTS.override.md" [label="Codex"];
    "Host?" -> "Check Pi version and package" [label="Pi"];
    "Check the writer plugin" -> "Writer 3.0.0 or newer available?";
    "Writer 3.0.0 or newer available?" -> "Find existing overlays and former setup" [label="yes"];
    "Writer 3.0.0 or newer available?" -> "Tell the user to install or update the writer plugin" [label="no"];
    "Tell the user to install or update the writer plugin" -> "Find existing overlays and former setup";
    "Check Pi version and package" -> "Pi 1.2.0 or newer and package listed?";
    "Pi 1.2.0 or newer and package listed?" -> "Find existing overlays and former setup" [label="yes"];
    "Pi 1.2.0 or newer and package listed?" -> "Tell the user to update Pi or install the package" [label="no"];
    "Tell the user to update Pi or install the package" -> "Find existing overlays and former setup";
    "Use root AGENTS.override.md" -> "Find existing overlays and former setup";
    "Find existing overlays and former setup" -> "Overlay files present?";
    "Overlay files present?" -> "Use .agents/extensions/commit-message-writer/" [label="none"];
    "Overlay files present?" -> "Keep the existing overlay path" [label="one"];
    "Overlay files present?" -> "List the overlays, recommend the first in root order, and ask the user to keep only one" [label="several"];
    "List the overlays, recommend the first in root order, and ask the user to keep only one" -> "Stop until one overlay remains";
    "Use .agents/extensions/commit-message-writer/" -> "Gather overlay content";
    "Keep the existing overlay path" -> "Gather overlay content";
    "Gather overlay content" -> "Define the delivery entries" -> "Confirm the plan" -> "Plan approved?";
    "Plan approved?" -> "Write the overlay content file" [label="yes"];
    "Plan approved?" -> "Gather overlay content" [label="content changed"];
    "Plan approved?" -> "Stop without writing" [label="rejected"];
    "Write the overlay content file" -> "Former setup present?";
    "Former setup present?" -> "Remove the former setup" [label="yes"];
    "Former setup present?" -> "Merge the delivery entries" [label="no"];
    "Remove the former setup" -> "Merge the delivery entries";
    "Merge the delivery entries" -> "Verify" -> "Host Pi and the overlay under .pi?";
    "Host Pi and the overlay under .pi?" -> "Tell the user that Pi asks for project trust" [label="yes"];
    "Host Pi and the overlay under .pi?" -> "All checks pass?" [label="no"];
    "Tell the user that Pi asks for project trust" -> "All checks pass?";
    "All checks pass?" -> "Report and confirm delivery" [label="yes"];
    "All checks pass?" -> "Report setup incomplete" [label="no"];
}
```

### Step 1: Confirm scope

Confirm the current working directory is the project root that should receive the extension. If unclear, ask the user before doing anything else.

Identify the active host. Use the Claude Code path when running in Claude Code, the Codex path when running in Codex, and the Pi path when running in Pi. If the host cannot be determined, ask the user.

### Step 2: Check the host prerequisites

For Claude Code, confirm that the `commit-message-writer` plugin is installed at version 3.0.0 or newer: run `claude plugin list` and read the version and status listed for `commit-message-writer`. If it is missing, older or disabled, tell the user to install, update or enable it from the `commit-message-agent-tools` marketplace, because older versions do not read the overlay path this skill writes, and report the setup as incomplete until it is updated.

For Codex, use `AGENTS.override.md` in the project root. This file must be committed with the project so Codex can discover the extension from the project root and its subdirectories.

For Pi, run `pi --version`. If it prints a version older than 1.2.0, tell the user to update Pi, because older releases never deliver the overlay to a `/skill:writing-commit-messages` run, and report the setup as incomplete until Pi is updated. Run `pi list` and check that it lists `@it-bens-ai/commit-message-agent-tools`, the `it-bens-ai/commit-message-agent-tools` repository, or a local path whose `package.json` has that name. If it does not, tell the user to install the package with `pi install npm:@it-bens-ai/commit-message-agent-tools`, and report the setup as incomplete until `pi list` shows it. If the package is listed only under project packages, tell the user that Pi loads it only after the project is trusted.

### Step 3: Find existing overlays and the former setup

Record, relative to the project root:

- Overlay files: each of `.agents/extensions/commit-message-writer/writing-commit-messages.md`, `.pi/extensions/commit-message-writer/writing-commit-messages.md` and `.claude/extensions/commit-message-writer/writing-commit-messages.md` that exists.
- The former overlay file `.claude/hook-contexts/writing-commit-messages.md`, if it exists.
- Former Claude Code settings entries: every entry in `.hooks.PostToolUse[].hooks` or `.hooks.UserPromptSubmit[].hooks` of `.claude/settings.json` and `.claude/settings.local.json` whose `command` contains `hook-contexts/writing-commit-messages.md`. Check both files on every host, because the project may also be used from Claude Code.

### Step 4: Settle the overlay path

- **None exists.** Use `.agents/extensions/commit-message-writer/writing-commit-messages.md`.
- **One exists.** Use it. Do not move it to another root.
- **Several exist.** List each path with its content. Recommend keeping the first in the order `.agents`, `.pi`, `.claude`. Ask the user to keep exactly one, move any content they want from the others into it, and remove the others by hand. Change no file. Stop, and run this skill again once only one exists.

When the former overlay file exists, its content is the starting point for Step 5 if no overlay file exists, and is shown to the user beside the existing overlay otherwise.

### Step 5: Gather overlay content

The overlay extends `commit-message-writer:writing-commit-messages` through exactly two mechanisms exposed by the parent skill:

1. **Named-value assignments**: overrides for the configuration names documented in the parent plugin's README under "Recognized Named Values". Each name has a default and a documented effect.
2. **Workflow position extensions**: `## Pre-Step-N` or `## Post-Step-N` sections of imperative instructions, where `N` is one of the step numbers or labels in the parent skill's SKILL.md.

When the user invokes this skill without naming specific options, locate the installed parent plugin's files through the active host. If you cannot find them, ask the user. Read the README's Recognized Named Values table and the SKILL.md's step list, present both to the user, and ask which named values to assign and which workflow positions to extend.

When the user describes intent in free form, translate it to the supported mechanisms before writing. The parent skill matches the formal options more precisely than equivalent free text:

- A request that overrides a documented behavior maps to the named-value assignment whose effect matches.
- A request scoped to a specific step's behavior maps to the `Pre-Step-N` or `Post-Step-N` at that step.

If a request cannot be mapped to either mechanism, surface that to the user and ask whether to drop or rephrase it. Do not write content that lies outside the two mechanisms.

### Step 6: Define the delivery entries

Claude Code and Pi require no delivery entries.

For Codex, add this section to the root `AGENTS.override.md`, with `<overlay path>` replaced by the path chosen in Step 4:

```markdown
## Commit Message Writer Extension

Whenever the `commit-message-writer:writing-commit-messages` skill is used, first read `<overlay path>` and apply its project-specific instructions.
```

If a root `AGENTS.md` exists, `AGENTS.override.md` replaces it. Codex does not stack AGENTS files and resolves no `@path` references inside them. Ensure the override begins with an explicit instruction to read `AGENTS.md` (canonical line: "Read AGENTS.md before acting on anything else in this file. This override replaces it; all of its guidance still applies.") so the project's normal guidance remains active.

### Step 7: Confirm the plan

Present the user with:

- The overlay path and the overlay content to be written.
- The Codex delivery entries that will be merged (none for Claude Code and Pi).
- The former overlay file and the former settings entries from Step 3 that Step 9 will remove.

Wait for explicit approval before any write. If the user amends the content, return to Step 5. If the user rejects the plan, stop without writing.

### Step 8: Write the overlay content file

Write the overlay to the path chosen in Step 4. Create its parent directories if they do not exist. Use this template, omitting any section with no entries:

````
## Named-value assignments

- `<name>` = `<value>`

## Pre-Step-<N>

<imperative instructions>

## Post-Step-<N>

<imperative instructions>
````

One bullet per assigned name under the single `## Named-value assignments` heading. One section per workflow position extension, ordered by step number. The body of each `Pre-Step-N` / `Post-Step-N` section is the imperative instruction text confirmed in Step 7.

Verify after writing: every section in the file is one of the three template sections above and appears in the order shown.

### Step 9: Remove the former setup

Skip this step when Step 3 found no former overlay file and no former settings entries.

1. Delete `.claude/hook-contexts/writing-commit-messages.md`. Leave other files in `.claude/hook-contexts/` untouched. Delete the directory only when it is empty afterwards.
2. In each settings file recorded in Step 3, remove the recorded entries. Remove matcher elements left with an empty `hooks` array, and remove `.hooks.PostToolUse`, `.hooks.UserPromptSubmit` or `.hooks` when they are left empty. Do not modify any unrelated key, matcher, or entry. Write the result atomically (temp file in the same directory, then rename).

### Step 10: Merge the delivery entries

For Codex, read the root `AGENTS.override.md`; if absent, start with an empty file. Preserve all unrelated content. If root `AGENTS.md` exists, ensure the Step 6 read-`AGENTS.md` instruction appears once before the extension section. Add the Step 6 extension section only when it is absent; if the heading already exists, update that section to the canonical form without duplicating it (including an earlier form that names `.claude/hook-contexts/writing-commit-messages.md` or uses `@path` references, which Codex reads as literal strings).

For Claude Code and Pi, merge nothing.

Ensure the overlay file, and for Codex `AGENTS.override.md`, are not ignored by version control. They are project configuration and must be committed. Do not create a commit without the user's explicit approval, but report untracked or uncommitted state as incomplete setup.

### Step 11: Verify and report

Confirm in this order:

1. The overlay file exists at the path chosen in Step 4 and matches the Step 8 template.
2. `.claude/hook-contexts/writing-commit-messages.md` does not exist, every settings file edited in Step 9 is valid JSON, and no `command` in it contains `hook-contexts/writing-commit-messages.md`.
3. Claude Code: `claude plugin list` shows `commit-message-writer` at 3.0.0 or newer and enabled, and the overlay file is tracked and committed.
4. Codex: root `AGENTS.override.md` contains the canonical extension section naming the overlay path, retains root `AGENTS.md` through the explicit read instruction when applicable, contains no `@path` references (Codex reads them as literal strings), and both project files are tracked and committed.
5. Pi: `pi --version` prints 1.2.0 or newer, `pi list` shows the package, and the overlay file is tracked and committed.

On Pi, if the overlay is under `.pi`, tell the user that Pi asks in interactive mode whether they trust the project, unless a trust decision already applies.

If a check fails, report the setup as incomplete and name the failed check. Otherwise report the overlay path and the files written and removed. For Claude Code, invoke `commit-message-writer:writing-commit-messages` to confirm delivery. For Codex, start a new session from the project root or a subdirectory and invoke the writing skill to confirm the override is active. For Pi, start a new session in the project root and run `/skill:writing-commit-messages` to confirm the overlay arrives.