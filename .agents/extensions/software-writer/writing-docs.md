## Named-value assignments

- `docs.surfaces` =
  | Surface | Owns | Shape | Single-owner |
  |---|---|---|---|
  | `README.md` | Pitch, component list, requirements, install commands per host, documentation index | Root README | enforced |
  | `docs/development.md` | Host manifests and `package.json` `files`/`pi` fields, repository layout, test commands, CI, local validation | Reference guide, one `##` section per topic | enforced |
  | `docs/releasing.md` | Version bumps, pre-release checklist, npm publishing | Reference guide, one `##` section per topic | enforced |
  | `plugins/commit-message-writer/README.md`, `plugins/commit-message-writer-extension-setup/README.md` | One plugin's purpose, skills and their behavior, extension contract, recognized named values, pi delivery and supported versions | Module README | enforced |
  | `AGENTS.md` | Routing table into the surfaces above, and the repository working rules under §Rules | LLM pointer file | enforced |
  | `plugins/commit-message-writer/AGENTS.md`, `plugins/commit-message-writer-extension-setup/AGENTS.md` | Plugin file structure and navigation tables; pointers into the plugin README | LLM pointer file | enforced |
  | `plugins/commit-message-writer/CHANGELOG.md`, `plugins/commit-message-writer-extension-setup/CHANGELOG.md` | Released changes per plugin | Keep a Changelog | exempt: each release entry restates the change it ships |
- `docs.pointer_file` = `AGENTS.md`
- `docs.jargon_home` = `plugins/commit-message-writer/README.md`
- `docs.changelog` = `plugins/commit-message-writer/CHANGELOG.md`, `plugins/commit-message-writer-extension-setup/CHANGELOG.md`

## Post-Step-3

Write no em dash in a documentation surface; use a colon, a comma, or a new sentence.

## Post-Step-5

For every heading renamed in this edit, search Markdown anchor links to it (`#<slug>`, such as `README.md#requirements`) in `README.md`, `docs/`, and `plugins/`, and update each link in the same edit.
