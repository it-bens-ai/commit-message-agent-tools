# Development

The root README's [Components](../README.md#components) section lists the two plugins and what each ships. The repository root is also the npm package `@it-bens-ai/commit-message-agent-tools`, which Pi installs.

Each plugin's own documentation starts at its README. Releases are covered in [Releasing](releasing.md).

## Hosts

Claude Code reads `.claude-plugin/marketplace.json` and each plugin's `.claude-plugin/plugin.json`. Codex reads `.agents/plugins/marketplace.json` and each plugin's `.codex-plugin/plugin.json`. The skills, references, and scripts are shared.

Pi reads the `pi` field of the root `package.json`. `pi.skills` names both plugins' `skills/` directories, and `pi.extensions` names `plugins/commit-message-writer/pi/index.ts`. The writer's README section [Pi](../plugins/commit-message-writer/README.md#pi) covers what the extension does.

The package `files` list limits what npm publishes to both plugins' `skills/` directories, the writer's `pi/` directory, and both plugins' READMEs and CHANGELOGs. npm adds the root `README.md`, `package.json`, and `LICENSE` on its own. A change to `files` or `pi` changes what npm publishes and what Pi loads, so update this section in the same change.

Every host reads the [overlay](../plugins/commit-message-writer/README.md#authoring-overlays) from `<root>/extensions/commit-message-writer/writing-commit-messages.md`, with `<root>` in the order `.agents`, `.pi`, `.claude`. The setup README section [Setting Up the Extension](../plugins/commit-message-writer-extension-setup/README.md#setting-up-the-extension) covers how each host receives it. The writer README section [Claude Code](../plugins/commit-message-writer/README.md#claude-code) covers the writer's own hooks. A change to the path, the root order, or the lookup reviews every file this command lists, and updates each one the change makes untrue:

```sh
git grep -lE 'extensions.{1,6}commit-message-writer|\.agents.{1,8}\.pi.{1,8}\.claude' -- ':!*CHANGELOG.md'
```

`plugins/commit-message-writer/pi/index.ts` and `plugins/commit-message-writer/hooks/scripts/inject-overlay.sh` each define `OVERLAY_ROOTS` and `OVERLAY_SUBPATH`, so a change updates both files.

Codex also finds `hooks/hooks.json` in the writer's plugin root, lists its hooks for review, and runs them only after the user trusts them. The script exits without output when `CLAUDE_PROJECT_DIR` is unset.

## Repository layout

```
README.md                                   # Pitch, requirements, install commands
AGENTS.md                                   # Agent pointer file into the documentation
LICENSE                                     # MIT license
.agents/plugins/marketplace.json            # Codex registry → both plugins
.agents/extensions/software-writer/         # Project conventions for the software-writer skills
.claude-plugin/marketplace.json             # Claude Code registry → both plugins
package.json                                # Pi package manifest (npm), scripts, dev dependencies
package-lock.json                           # Locked npm dependency tree
tsconfig.json                               # TypeScript type-check settings for the Pi sources and tests
eslint.config.mjs                           # ESLint rules for the TypeScript sources
docs/                                       # Development and release guides
plugins/commit-message-writer/              # Writer: skill, references, scripts, host manifests
plugins/commit-message-writer/hooks/        # Claude Code hooks that deliver the project overlay
plugins/commit-message-writer/pi/           # Pi extension (TypeScript)
plugins/commit-message-writer-extension-setup/  # Setup skill and host manifests
plugin-tests/commit-message-writer/         # BATS suites for the scripts, the hook script, and the Pi end-to-end suite
plugin-tests/commit-message-writer/pi/      # Node tests for the Pi extension
plugin-tests/commit-message-writer/fixtures/pi/  # Scripted model for the Pi end-to-end suite
.github/scripts/setup-bats.sh               # Installs BATS into .bats/
.github/scripts/check-versions.sh           # Checks that package.json, every manifest, and both skills share a version
.github/scripts/shellcheck.sh               # Runs ShellCheck on the repository's shell scripts and BATS files
.github/workflows/ci.yml                    # Path-filtered Node and Bash tests, lint, and version check
.github/workflows/npm-publish.yml           # Stages the Pi package on npm on v* tags
.github/ISSUE_TEMPLATE/                     # Issue forms
.github/assets/social-preview.png           # README header image and Pi gallery preview (pi.image)
.gitignore                                  # Ignored local files, node_modules/, and .bats/
.shellcheckrc                               # ShellCheck rules
renovate.json                               # Dependency update rules
```

Both marketplace files point at the same plugin roots. Claude Code sources use `{"name": "<name>", "source": "./plugins/<name>"}`. Codex sources use `{"source": {"source": "local", "path": "./plugins/<name>"}}`. Paths are relative to the marketplace root, which is the repository root.

## Testing

```bash
npm ci                                      # installs TypeScript, ESLint, and Pi into node_modules/
npm run typecheck
npm run lint
npm test                                    # Node tests matching plugin-tests/commit-message-writer/pi/*.test.ts
./.github/scripts/setup-bats.sh             # one-time: installs bats-core/support/assert to .bats/
.bats/bats-core/bin/bats -r plugin-tests/
./.github/scripts/shellcheck.sh
./.github/scripts/check-versions.sh
```

CI runs the same `.github/scripts/shellcheck.sh`, so a local run checks the same files. It needs `shellcheck` on the `PATH`.

`gather.bats` and `cleanup.bats` run the writer's scripts against temporary Git repositories. `inject_overlay.bats` runs the Claude Code hook script with hook input on stdin against a temporary project directory. The Node tests load the extension against a fake Pi (`plugin-tests/commit-message-writer/pi/fake-pi.ts`) that records its event handlers, and build each `read` result with Pi's own read tool.

`pi_e2e.bats` runs the real Pi from `node_modules/.bin/pi`, offline, with the scripted model in `fixtures/pi/driver.ts`. It installs the package as `pi install git:…` would (a clone of the working tree) and as `pi install npm:…` would (the packed tarball). For each install it checks that Pi lists both skills and that the overlay reaches a model-triggered read of `SKILL.md` and a `/skill:writing-commit-messages` run. When `node_modules/.bin/pi` is missing, the suite skips, but it fails instead when the `CI` environment variable is set. It needs GNU `timeout` or `gtimeout`. Run it alone with `.bats/bats-core/bin/bats plugin-tests/commit-message-writer/pi_e2e.bats`.

## CI

CI in `.github/workflows/ci.yml` runs on pushes to `main` and on pull requests when `plugins/**`, `plugin-tests/**`, `.shellcheckrc`, `.gitignore`, `.github/workflows/ci.yml`, `.github/workflows/npm-publish.yml`, `.github/scripts/**`, `package.json`, `package-lock.json`, `tsconfig.json`, or `eslint.config.mjs` change. Documentation-only changes outside those paths do not trigger CI.

Its `bash` job checks out the repository on Ubuntu, sets up Node.js 26, and runs `npm ci`. The job's matrix has an `oldest` leg and a `latest` leg. The `oldest` leg installs Pi 1.2.0 with its `pi-ai` package over the locked versions after `npm ci`, then checks that both were installed. The `latest` leg keeps the version pinned in `package.json`.

To raise the oldest supported Pi version, edit these places:

- `pi-version` in `ci.yml`
- the Requirements section of the root [README](../README.md#requirements)
- the reason given in the writer's README section [Supported versions](../plugins/commit-message-writer/README.md#supported-versions)
- the Pi version check in `plugins/commit-message-writer-extension-setup/skills/setting-up-commit-message-writer-extension/SKILL.md`, in its digraph, Step 2, and Step 11
- the `pi --version` sentence in the setup README's [Quick Start](../plugins/commit-message-writer-extension-setup/README.md#quick-start)

The job then installs jq and runs the version check, type-check, lint, and Node tests. Next it installs ShellCheck 0.12.0 and runs `.github/scripts/shellcheck.sh`. Finally it installs BATS core 1.14.0 and assert 2.2.4 (with support), then runs every BATS suite. The Pi end-to-end suite is one of them, so each leg tests its own Pi release.

The `node-floor` job runs `npm ci`, the type-check, and the Node tests on Node.js 22.19.0, the lowest release `engines.node` in `package.json` allows. It fails when `engines.node` is not `>=` that release. A rule in `renovate.json` keeps Renovate from raising it. To raise the floor, edit the job's `node` value, `engines.node`, that rule's `matchCurrentValue`, and the Requirements section of the root [README](../README.md#requirements).

## Local validation

```bash
claude plugin validate .
codex plugin marketplace add /path/to/commit-message-agent-tools
codex plugin list --available --json
codex plugin add commit-message-writer@commit-message-agent-tools
codex plugin add commit-message-writer-extension-setup@commit-message-agent-tools
pi install /path/to/commit-message-agent-tools
pi list
```

The Codex and Pi commands alter your Codex and Pi configuration, so run them only when you mean to install the plugins locally. Pi loads a local path in place, without copying it, and `pi remove /path/to/commit-message-agent-tools` removes it again.

## Contributing

Agents working in this repository run `git add` or commit only when asked. Commit messages use the Conventional Commits format. Run every check in [Testing](#testing) before asking for review.
