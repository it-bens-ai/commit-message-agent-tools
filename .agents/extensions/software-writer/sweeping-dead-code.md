## Named-value assignments

- `project.stacks` = `typescript`, `bash`
- `sweep.exclude` =
  - `vendor/`, `node_modules/`, `.venv/`, `venv/`, `dist/`, `build/`, `target/`
  - `.bats/`
  - files whose header marks them as generated
- `sweep.entry_points` =
  - the default export of `plugins/commit-message-writer/pi/index.ts`: pi loads it through `pi.extensions` in `package.json`
  - `plugins/commit-message-writer/skills/writing-commit-messages/scripts/gather.sh` and `cleanup.sh`: the skill's `SKILL.md` runs them by path
  - `plugins/commit-message-writer/hooks/scripts/inject-overlay.sh`: `plugins/commit-message-writer/hooks/hooks.json` runs it through `${CLAUDE_PLUGIN_ROOT}`
  - the default export of `plugin-tests/commit-message-writer/fixtures/pi/driver.ts`: `pi_e2e.bats` loads it with `pi -e`
  - the default export of `eslint.config.mjs`: ESLint loads it
  - `.github/scripts/check-versions.sh`: `.github/workflows/ci.yml` and `.github/workflows/npm-publish.yml` run it
  - `.github/scripts/setup-bats.sh`: developers run it from `docs/development.md` §Testing; CI installs BATS with `bats-core/bats-action` instead
