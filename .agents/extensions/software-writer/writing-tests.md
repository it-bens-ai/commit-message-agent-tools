## Named-value assignments

- `project.stacks` = `typescript`, `bash`
- `tests.frameworks` =
  - `node:test` with `node:assert/strict` for `plugin-tests/commit-message-writer/pi/*.test.ts`; `npm test` runs `node --test`, and Node strips the TypeScript types at run time, with no build step.
  - BATS core 1.14.0 with bats-support 0.3.0 and bats-assert 2.2.4 for `plugin-tests/**/*.bats`; `.github/scripts/setup-bats.sh` pins these versions and installs them into `.bats/`, and `.bats/bats-core/bin/bats -r plugin-tests/` runs them.
- `tests.skip_subjects` =
  - `plugins/*/skills/**/*.md`
- `tests.fixture_sources` =
  - `makeTemporaryDirectory(t)` in `plugin-tests/commit-message-writer/pi/temporary-directory.ts`: a temporary directory removed after the test.
  - `registerOnFakePi(extension)` in `plugin-tests/commit-message-writer/pi/fake-pi.ts`: records the extension's event handlers.
  - `createReadTool(cwd)` from `@earendil-works/pi-coding-agent`: real read results for `tool_result` events.
  - `plugin-tests/commit-message-writer/test_helper.bash`: `setup_test_repo` (a repository in `BATS_TEST_TMPDIR`, isolated from the developer's git configuration), `gather_tmpfile` and `toc_lines` (read the tmpfile and the TOC entries of the last `gather.sh` run), `cleanup_gather_tmpfile` (deletes only that run's tmpfile through `cleanup.sh`), `GATHER_SH`, `CLEANUP_SH`.
  - `plugin-tests/commit-message-writer/fixtures/pi/driver.ts`: the scripted offline model for `plugin-tests/commit-message-writer/pi_e2e.bats`.
- `tests.parallelism` = `node --test` runs each test file in its own process and runs several files concurrently. `setup_file` in `plugin-tests/commit-message-writer/pi_e2e.bats` runs its four pi scenarios as concurrent background jobs, each with its own run directory and `PI_CODING_AGENT_DIR`.

## Post-Step-6

Load `../../.bats/bats-support/load` and `../../.bats/bats-assert/load` in a new `.bats` file, and `test_helper` when it runs `gather.sh` or `cleanup.sh`. Then read `docs/development.md` §Testing and run the commands that cover the edited files: `npm run typecheck`, `npm run lint`, and `npm test` for `.ts` files; ShellCheck and BATS for `.bats` and `.bash` files.
