Read `README.md` in this directory first.

## Directory & File Structure

```
plugins/commit-message-writer/
├── .codex-plugin/plugin.json
├── .claude-plugin/plugin.json
├── AGENTS.md
├── CHANGELOG.md
├── README.md
├── pi/
│   └── index.ts
└── skills/
    └── writing-commit-messages/
        ├── SKILL.md
        ├── scripts/
        │   ├── cleanup.sh
        │   └── gather.sh
        └── references/
            ├── anti-slop-check.md
            ├── type-detection.md
            └── validation-rules.md
```

## Component Overview

This plugin provides:
- **Skill** (`skills/writing-commit-messages/`): the workflow for generating and validating Conventional Commits with a generic `Pre-Step-N` / `Post-Step-N` extension contract and a small catalog of named configuration values.
- **Pi extension** (`pi/index.ts`): appends the project overlay to a model-triggered read of `SKILL.md` and adds it to a `/skill:writing-commit-messages` run. TypeScript that Node runs directly; it imports Pi packages only as types.

**No commands, agents, hooks, or MCP servers.**

## Key Navigation Points

| Task | Primary File | Key Concepts |
|------|--------------|--------------|
| Modify the workflow shape, mode detection, or step bodies | `skills/writing-commit-messages/SKILL.md` | Steps 1-14 + Step V, extension contract, named configuration values |
| Modify the universal type-detection decision tree | `skills/writing-commit-messages/references/type-detection.md` | Priority-ordered type rules, breaking-change detection |
| Modify the anti-slop ruleset | `skills/writing-commit-messages/references/anti-slop-check.md` | Em-dash ban, banned vocabulary, sentence patterns. Step 11 runs it in a fresh subagent when one is available, inline otherwise. |
| Modify validation-mode checks | `skills/writing-commit-messages/references/validation-rules.md` | Format / consistency / body-quality categories |
| Modify diff-gather or cleanup scripts | `skills/writing-commit-messages/scripts/` | TOC sections, exit codes, tmpfile creation and constrained deletion |
| Modify Pi overlay delivery | `pi/index.ts` | `tool_result` on the read of this skill's `SKILL.md`, `before_agent_start` on the expanded skill block, overlay path, error results and warnings (README §Pi) |

## Testing

BATS tests for the scripts and the Pi end-to-end suite live in `plugin-tests/commit-message-writer/`; Node tests for the extension live in `plugin-tests/commit-message-writer/pi/`. `docs/development.md` §Testing at the repository root lists the commands.
