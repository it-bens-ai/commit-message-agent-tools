## Named-value assignments

- `project.stacks` = `typescript`, `bash`
- `code.primitives` =
  | Call shape | Raw primitive | Helper | Invariant carried |
  |---|---|---|---|
  | Delete the commit-message tmpfile | `rm "$TMPFILE"` | `plugins/commit-message-writer/skills/writing-commit-messages/scripts/cleanup.sh "$TMPFILE"` | Deletes only one regular file directly under `/tmp/commit-msg.*`; refuses symlinks, directories, nested paths, and extra arguments |
  | Show a warning from the pi extension | `ctx.ui.notify(message, "warning")` | `warn(ctx, message)` in `plugins/commit-message-writer/pi/index.ts` | Writes to stderr when pi runs without a UI (print and JSON modes) |
  | Resolve a `read` tool input path | `path.resolve(cwd, input)` | `resolveReadPath(input, cwd)` in `plugins/commit-message-writer/pi/index.ts` | Matches pi's read tool: Unicode spaces, leading `@`, `~`, `file://` URLs |
- `code.di_pattern` = The default export `commitMessageWriter(pi: ExtensionAPI)` in `plugins/commit-message-writer/pi/index.ts` is the composition root: it registers the event handlers, and each handler receives pi's `ExtensionContext` (`cwd`, `hasUI`, `ui`) per event. Bash scripts take their input from arguments and the working directory.
- `code.export_conventions` = `plugins/commit-message-writer/pi/index.ts` exports only its default extension factory, which pi loads through `pi.extensions` in `package.json`; every other symbol stays module-local. The pi extension imports `@earendil-works/*` packages only as types, because `package.json` declares no `dependencies`; `@earendil-works/pi-coding-agent` is a peer dependency that pi provides.
- `code.footgun_additions` =
  | Trap | Do instead |
  |---|---|
  | pi discards a `tool_result` or `before_agent_start` handler's result when the handler throws | Catch every failure inside the handler, warn the user, and return the error text as the result |
  | A `tool_result` handler result that sets `content` alone makes pi drop the read tool's `structuredContent` | Return `structuredContent: event.structuredContent` next to the replaced `content` |
- `comments.preserve_patterns` =
  - `// eslint-disable-next-line <rule> -- <reason>`
  - `# shellcheck disable=<codes>`
  - `// @ts-check`
  - `# bats file_tags=<tags>`
  - `# <version>` after a SHA-pinned `uses:` line in `.github/workflows/*.yml` (Renovate reads it)
- `domain.terms` = overlay, project overlay, extension contract, named value, `Pre-Step-N`, `Post-Step-N`, staged mode, squash mode, rewrite mode, validation mode, skill block
- `docs.surfaces` =
  | Surface | Owns | Shape | Single-owner |
  |---|---|---|---|
  | `README.md` | Pitch, component list, requirements, install commands per host, documentation index | Root README | enforced |
  | `docs/development.md` | Host manifests and `package.json` `files`/`pi` fields, repository layout, test commands, CI, local validation | Reference guide, one `##` section per topic | enforced |
  | `docs/releasing.md` | Version bumps, pre-release checklist, npm publishing | Reference guide, one `##` section per topic | enforced |
  | `plugins/commit-message-writer/README.md`, `plugins/commit-message-writer-extension-setup/README.md` | One plugin's purpose, skills and their behavior, extension contract, recognized named values, pi delivery and supported versions | Module README | enforced |
  | `AGENTS.md`, `plugins/commit-message-writer/AGENTS.md`, `plugins/commit-message-writer-extension-setup/AGENTS.md` | Pointers into the surfaces above; no facts of their own | LLM pointer file | enforced |
  | `plugins/commit-message-writer/CHANGELOG.md`, `plugins/commit-message-writer-extension-setup/CHANGELOG.md` | Released changes per plugin | Keep a Changelog | exempt: each release entry restates the change it ships |

## Post-Step-4

When the edit changes the overlay path `.claude/hook-contexts/writing-commit-messages.md` or its lookup, search the repository for the path and update, in the same change, every hit the edit makes untrue: `plugins/commit-message-writer-extension-setup/skills/setting-up-commit-message-writer-extension/SKILL.md` and the hook commands it writes, `plugins/commit-message-writer/pi/index.ts`, `plugin-tests/commit-message-writer/pi/index.test.ts`, `plugin-tests/commit-message-writer/pi_e2e.bats`, and the documentation surfaces that name it. When the edit changes `package.json` `files` or `pi`, update `docs/development.md` §Hosts in the same change. When the edit changes the tmpfile prefix `/tmp/commit-msg.`, change it in `gather.sh`, `cleanup.sh`, `gather.bats`, and `cleanup.bats` in the same edit.
