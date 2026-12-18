#!/usr/bin/env bats
# bats file_tags=commit-message-writer,pi-e2e
# Drives the real pi binary against the installed package with a scripted model
# (fixtures/pi/driver.ts), offline. setup_file installs each package variant,
# runs pi once per scenario in a project that holds an overlay file, and keeps
# the outputs; every test asserts over those outputs.
bats_require_minimum_version 1.11.0

load ../../.bats/bats-support/load
load ../../.bats/bats-assert/load

REPO_ROOT="$(cd "${BATS_TEST_DIRNAME}/../.." && pwd)"
PI_BIN="${REPO_ROOT}/node_modules/.bin/pi"
FIXTURES_DIR="${BATS_TEST_DIRNAME}/fixtures/pi"
OVERLAY_MARKER="pi-e2e overlay: name the ticket in the body."

# Resolves the GNU `timeout` binary this suite bounds each pi run with.
# Stock macOS ships neither name under PATH's `timeout`; Homebrew's coreutils
# provides it as `gtimeout`.
resolve_timeout_bin() {
    if command -v timeout >/dev/null 2>&1; then
        command -v timeout
    elif command -v gtimeout >/dev/null 2>&1; then
        command -v gtimeout
    else
        printf 'pi_e2e.bats: no "timeout" or "gtimeout" on PATH. Install GNU coreutils (e.g. "brew install coreutils").\n' >&2
        return 1
    fi
}

# Reproduces offline what `pi install git:…` runs: a clone, then npm install in
# it. The clone is a one-commit snapshot of the working tree (tracked and
# non-ignored untracked files that exist on disk, modes and symlinks kept), so
# the layout ships uncommitted changes exactly as the next commit would.
install_git_layout() {
    local source="${BATS_FILE_TMPDIR}/git-source" layout="${BATS_FILE_TMPDIR}/git-layout"
    local listed="${BATS_FILE_TMPDIR}/git-source-listed" present="${BATS_FILE_TMPDIR}/git-source-present"
    local path
    git -C "${REPO_ROOT}" ls-files -z --cached --others --exclude-standard >"${listed}"
    while IFS= read -r -d '' path; do
        if [[ -e "${REPO_ROOT}/${path}" || -L "${REPO_ROOT}/${path}" ]]; then
            printf '%s\0' "${path}"
        fi
    done <"${listed}" >"${present}"
    mkdir -p "${source}"
    tar -C "${REPO_ROOT}" --null -T "${present}" -cf "${BATS_FILE_TMPDIR}/git-source.tar"
    tar -C "${source}" -xf "${BATS_FILE_TMPDIR}/git-source.tar"
    git -C "${source}" init --quiet
    git -C "${source}" add --all --force
    git -C "${source}" -c user.name=pi-e2e -c user.email=pi-e2e@localhost -c commit.gpgsign=false \
        commit --quiet --no-verify -m "working tree snapshot"
    git clone --quiet "${source}" "${layout}"
    (cd "${layout}" && npm install --omit=dev --legacy-peer-deps --offline --no-audit --no-fund)
    git -C "${layout}" status --porcelain >"${BATS_FILE_TMPDIR}/git-layout-status"
}

# Reproduces offline what `pi install npm:…` runs: npm install of the tarball
# under a prefix. `npm pack --json` prints an array of packed packages before
# npm 12 and an object keyed by package name from npm 12 on; `.[]` reads both.
install_npm_layout() {
    local pack_dir="${BATS_FILE_TMPDIR}/npm-pack" prefix="${BATS_FILE_TMPDIR}/npm-prefix" tarball
    mkdir -p "${pack_dir}" "${prefix}"
    tarball=$(cd "${REPO_ROOT}" && npm pack --json --pack-destination "${pack_dir}" |
        jq -er '[.[]] | if length == 1 then .[0].filename else error("expected one packed package, got \(length)") end')
    npm install "${pack_dir}/${tarball}" --prefix "${prefix}" --legacy-peer-deps --offline --no-audit --no-fund
}

# Runs pi once for a scenario against a package variant, in a project whose
# overlay file holds OVERLAY_MARKER; outputs land in
# ${BATS_FILE_TMPDIR}/<variant>-<scenario>/.
# Args: $1=variant (git|npm), $2=scenario (a driver.ts SCENARIO), $3=prompt
run_pi_scenario() {
    local variant="$1" scenario="$2" prompt="$3"
    local run_dir="${BATS_FILE_TMPDIR}/${variant}-${scenario}" package_dir
    case "${variant}" in
        git) package_dir="${BATS_FILE_TMPDIR}/git-layout" ;;
        npm) package_dir="${BATS_FILE_TMPDIR}/npm-prefix/node_modules/@it-bens-ai/commit-message-agent-tools" ;;
    esac

    mkdir -p "${run_dir}/project/.agents/extensions/commit-message-writer" "${run_dir}/agent"
    printf '## Post-Step-10\n\n%s\n' "${OVERLAY_MARKER}" >"${run_dir}/project/.agents/extensions/commit-message-writer/writing-commit-messages.md"
    : >"${run_dir}/trace.jsonl"

    PI_CODING_AGENT_DIR="${run_dir}/agent" "${PI_BIN}" install "${package_dir}" </dev/null

    local status=0
    (
        cd "${run_dir}/project"
        env PI_CODING_AGENT_DIR="${run_dir}/agent" \
            SCENARIO="${scenario}" \
            TRACE="${run_dir}/trace.jsonl" \
            "${TIMEOUT_BIN}" 60 "${PI_BIN}" --offline --no-session -e "${FIXTURES_DIR}/driver.ts" \
            --model faux/faux-1 --mode json -p "${prompt}" \
            </dev/null >"${run_dir}/stdout.jsonl" 2>"${run_dir}/stderr.log"
    ) || status=$?
    printf '%s\n' "${status}" >"${run_dir}/exit-code"
}

setup_file() {
    if [[ ! -x "${PI_BIN}" ]]; then
        # In CI a missing pi means `npm ci` broke, which must fail the run, not skip it.
        if [[ -n "${CI:-}" ]]; then
            printf 'pi_e2e.bats: %s not found\n' "${PI_BIN}" >&2
            return 1
        fi
        skip "pi_e2e.bats: ${PI_BIN} not found; run \"npm ci\" in ${REPO_ROOT} first."
    fi
    TIMEOUT_BIN=$(resolve_timeout_bin) || return 1
    # Fixture git runs isolated from the developer's configuration.
    export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
    export GIT_AUTHOR_NAME=pi-e2e GIT_AUTHOR_EMAIL=pi-e2e@localhost
    export GIT_COMMITTER_NAME=pi-e2e GIT_COMMITTER_EMAIL=pi-e2e@localhost

    install_git_layout
    install_npm_layout
    # The scenarios only read the layouts, so they run concurrently. Each failure is collected so
    # setup_file still fails with every job's streamed output.
    local -a scenario_pids=()
    local variant
    for variant in git npm; do
        run_pi_scenario "${variant}" read "write a commit message for the staged changes" &
        scenario_pids+=("$!")
        run_pi_scenario "${variant}" skill "/skill:writing-commit-messages" &
        scenario_pids+=("$!")
    done
    local pid failed=0
    for pid in "${scenario_pids[@]}"; do
        if ! wait "${pid}"; then
            failed=1
        fi
    done
    return "${failed}"
}

# Prints {"isError": …, "text": …} for one finished tool call, text being the
# text parts of its result joined by newlines.
# Args: $1=run (<variant>-<scenario>), $2=toolCallId
tool_result() {
    jq -c --arg id "$2" '
        select(.type == "tool_execution_end" and .toolCallId == $id)
        | {isError, text: ([.result.content[] | select(.type == "text") | .text] | join("\n"))}
    ' "${BATS_FILE_TMPDIR}/$1/stdout.jsonl"
}

# Prints the text of every user message in the first model request, one JSON
# string per message.
# Args: $1=run
first_request_user_texts() {
    jq -nc 'first(inputs) | .[] | select(.role == "user")
        | if (.content | type) == "string" then .content else ([.content[] | select(.type == "text") | .text] | join("\n")) end' \
        "${BATS_FILE_TMPDIR}/$1/trace.jsonl"
}

# Fails unless the first model request's system message lists both skills.
# Args: $1=run
assert_first_request_lists_both_skills() {
    local system
    system=$(jq -nc 'first(inputs) | .[0]' "${BATS_FILE_TMPDIR}/$1/trace.jsonl")
    run jq -r '.role' <<<"${system}"
    assert_output "system"
    run grep -c -F '<name>writing-commit-messages</name>' <<<"${system}"
    assert_output "1"
    run grep -c -F '<name>setting-up-commit-message-writer-extension</name>' <<<"${system}"
    assert_output "1"
}

# Fails unless the model-triggered read of SKILL.md returned the skill with the
# overlay appended, and the continuation read returned no second copy.
# Args: $1=run
assert_read_load_carries_overlay() {
    local result
    result=$(tool_result "$1" read-skill)
    run jq -r '.isError' <<<"${result}"
    assert_output "false"
    run jq -r '.text' <<<"${result}"
    assert_output --partial "# Writing Commit Messages"
    run jq -r --arg marker "${OVERLAY_MARKER}" '.text | indices($marker) | length' <<<"${result}"
    assert_output "1"
    result=$(tool_result "$1" read-skill-continuation)
    run jq -r '.isError' <<<"${result}"
    assert_output "false"
    run jq -r '.text' <<<"${result}"
    refute_output --partial "${OVERLAY_MARKER}"
}

# Fails unless the first request holds the expanded skill block and, as a
# separate user message, the overlay.
# Args: $1=run
assert_skill_command_carries_overlay() {
    local texts
    texts=$(first_request_user_texts "$1")
    run jq -r 'select(startswith("<skill name=\"writing-commit-messages\" ")) | "skill block"' <<<"${texts}"
    assert_output "skill block"
    run jq -r --arg marker "${OVERLAY_MARKER}" 'select(startswith("<skill ") | not) | select(contains($marker)) | "overlay"' <<<"${texts}"
    assert_output "overlay"
}

# Fails unless pi exited 0 and printed no overlay warning to stderr.
# Args: $1=run
assert_pi_exits_cleanly() {
    run cat "${BATS_FILE_TMPDIR}/$1/exit-code"
    assert_output "0"
    run grep -F 'commit-message-writer:' "${BATS_FILE_TMPDIR}/$1/stderr.log"
    assert_failure 1
}

@test "git layout: npm install in the clone leaves the working tree clean" {
    run cat "${BATS_FILE_TMPDIR}/git-layout-status"
    assert_output ""
}

@test "git layout: pi lists both skills in the system prompt" {
    # Fails when pi does not read the package's skills manifest key.
    assert_first_request_lists_both_skills git-read
}

@test "git layout: a model-triggered read of SKILL.md carries the overlay once" {
    # Fails when the tool_result handler misses the read, or appends to a continuation read.
    assert_read_load_carries_overlay git-read
}

@test "git layout: /skill:writing-commit-messages carries the overlay" {
    # Fails when the before_agent_start handler misses the expanded skill block.
    assert_skill_command_carries_overlay git-skill
}

@test "git layout: pi exits 0 in both scenarios" {
    assert_pi_exits_cleanly git-read
    assert_pi_exits_cleanly git-skill
}

@test "npm layout: pi lists both skills in the system prompt" {
    # Fails when the package's files list leaves a skill out of the tarball.
    assert_first_request_lists_both_skills npm-read
}

@test "npm layout: a model-triggered read of SKILL.md carries the overlay once" {
    assert_read_load_carries_overlay npm-read
}

@test "npm layout: /skill:writing-commit-messages carries the overlay" {
    assert_skill_command_carries_overlay npm-skill
}

@test "npm layout: pi exits 0 in both scenarios" {
    assert_pi_exits_cleanly npm-read
    assert_pi_exits_cleanly npm-skill
}
