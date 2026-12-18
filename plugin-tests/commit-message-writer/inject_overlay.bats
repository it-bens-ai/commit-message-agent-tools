#!/usr/bin/env bats

load ../../.bats/bats-support/load
load ../../.bats/bats-assert/load

INJECT_SH="${BATS_TEST_DIRNAME}/../../plugins/commit-message-writer/hooks/scripts/inject-overlay.sh"
HOOKS_JSON="${BATS_TEST_DIRNAME}/../../plugins/commit-message-writer/hooks/hooks.json"
OVERLAY_SUBPATH="extensions/commit-message-writer/writing-commit-messages.md"
SKILL_INPUT='{"tool_name":"Skill","tool_input":{"skill":"commit-message-writer:writing-commit-messages"}}'
PROMPT_INPUT='{"prompt":"/commit-message-writer:writing-commit-messages squash"}'

setup() {
    PROJECT="${BATS_TEST_TMPDIR}/project"
    mkdir -p "${PROJECT}"
    export CLAUDE_PROJECT_DIR="${PROJECT}"
}

# Writes $2 as the overlay under the root $1 of the project and prints its path.
write_overlay() {
    local file="${PROJECT}/$1/${OVERLAY_SUBPATH}"
    mkdir -p "$(dirname "${file}")"
    printf '%s' "$2" >"${file}"
    printf '%s' "${file}"
}

# Runs the script in mode $1 with $2 on stdin.
run_inject() {
    run "${INJECT_SH}" "$1" <<<"$2"
}

@test "inject-overlay.sh: hooks.json runs the script on PostToolUse for Skill and on UserPromptSubmit" {
    run jq -r '[.hooks.PostToolUse[0].matcher, .hooks.PostToolUse[0].hooks[0].command, .hooks.UserPromptSubmit[0].hooks[0].command] | join("\n")' "${HOOKS_JSON}"

    assert_success
    local command="\"\${CLAUDE_PLUGIN_ROOT}\"/hooks/scripts/inject-overlay.sh"
    assert_output "$(printf '%s\n' 'Skill' "${command} post-tool-use" "${command} user-prompt")"
}

@test "inject-overlay.sh: delivers the overlay verbatim after the Skill tool loads the writer" {
    write_overlay .agents $'## Post-Step-10\n\nName the ticket.\n' >/dev/null

    run_inject post-tool-use "${SKILL_INPUT}"

    assert_success
    assert_equal "$(jq -c . <<<"${output}")" "$(jq -nc '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: "## Post-Step-10\n\nName the ticket.\n"}}')"
}

@test "inject-overlay.sh: delivers the overlay with the slash command alone and with arguments" {
    write_overlay .agents 'overlay' >/dev/null

    for prompt in '/commit-message-writer:writing-commit-messages' '/commit-message-writer:writing-commit-messages squash' $'/commit-message-writer:writing-commit-messages\nmore'; do
        run_inject user-prompt "$(jq -nc --arg p "${prompt}" '{prompt: $p}')"
        assert_success
        assert_equal "$(jq -c . <<<"${output}")" '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"overlay"}}'
    done
}

@test "inject-overlay.sh: stays silent for other skills and prompts" {
    write_overlay .agents 'overlay' >/dev/null

    run_inject post-tool-use '{"tool_name":"Skill","tool_input":{"skill":"commit-message-writer-extension-setup:setting-up-commit-message-writer-extension"}}'
    assert_success
    assert_output ''

    for prompt in 'write a commit message' '/commit-message-writer:writing-commit-messagesx' 'see /commit-message-writer:writing-commit-messages'; do
        run_inject user-prompt "$(jq -nc --arg p "${prompt}" '{prompt: $p}')"
        assert_success
        assert_output ''
    done
}

@test "inject-overlay.sh: an overlay under each root alone is delivered without a warning" {
    for root in .agents .pi .claude; do
        rm -rf "${PROJECT:?}"/.agents "${PROJECT:?}"/.pi "${PROJECT:?}"/.claude
        write_overlay "${root}" "from ${root}" >/dev/null

        run_inject post-tool-use "${SKILL_INPUT}"

        assert_success
        assert_equal "$(jq -c . <<<"${output}")" "$(jq -nc --arg c "from ${root}" '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: $c}}')"
    done
}

@test "inject-overlay.sh: a root that is a symlink to a directory delivers the overlay in it" {
    mkdir -p "${PROJECT}/shared/${OVERLAY_SUBPATH%/*}"
    printf '%s' "from shared" >"${PROJECT}/shared/${OVERLAY_SUBPATH}"
    ln -s shared "${PROJECT}/.pi"

    run_inject post-tool-use "${SKILL_INPUT}"

    assert_success
    assert_equal "$(jq -c . <<<"${output}")" "$(jq -nc '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: "from shared"}}')"
}

@test "inject-overlay.sh: overlays under several roots deliver .agents before .pi before .claude and warn with every path" {
    local agents pi claude
    pi=$(write_overlay .pi 'from .pi')
    claude=$(write_overlay .claude 'from .claude')

    run_inject post-tool-use "${SKILL_INPUT}"
    assert_success
    assert_equal "$(jq -r .hookSpecificOutput.additionalContext <<<"${output}")" 'from .pi'
    assert_equal "$(jq -r .systemMessage <<<"${output}")" "commit-message-writer: project overlays found at ${pi}, ${claude}; using ${pi}. Remove the others."

    agents=$(write_overlay .agents 'from .agents')

    run_inject post-tool-use "${SKILL_INPUT}"
    assert_success
    assert_equal "$(jq -r .hookSpecificOutput.additionalContext <<<"${output}")" 'from .agents'
    assert_equal "$(jq -r .systemMessage <<<"${output}")" "commit-message-writer: project overlays found at ${agents}, ${pi}, ${claude}; using ${agents}. Remove the others."
}

@test "inject-overlay.sh: no overlay or an overlay of only whitespace gives no output" {
    run_inject post-tool-use "${SKILL_INPUT}"
    assert_success
    assert_output ''

    write_overlay .agents $' \n\n' >/dev/null
    run_inject post-tool-use "${SKILL_INPUT}"
    assert_success
    assert_output ''
}

@test "inject-overlay.sh: an overlay at the former .claude/hook-contexts path is not read" {
    mkdir -p "${PROJECT}/.claude/hook-contexts"
    printf 'overlay' >"${PROJECT}/.claude/hook-contexts/writing-commit-messages.md"

    run_inject post-tool-use "${SKILL_INPUT}"

    assert_success
    assert_output ''
}

@test "inject-overlay.sh: an unusable overlay sends the model and the user the path and the reason" {
    local file="${PROJECT}/.agents/${OVERLAY_SUBPATH}"
    mkdir -p "${file}"

    run_inject user-prompt "${PROMPT_INPUT}"
    assert_success
    local text="commit-message-writer: the project overlay ${file} could not be read: it is not a regular file"
    assert_equal "$(jq -c . <<<"${output}")" "$(jq -nc --arg t "${text}" '{systemMessage: $t, hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: $t}}')"

    rmdir "${file}"
    ln -s "${PROJECT}/missing.md" "${file}"
    run_inject post-tool-use "${SKILL_INPUT}"
    assert_success
    assert_equal "$(jq -r .hookSpecificOutput.additionalContext <<<"${output}")" "commit-message-writer: the project overlay ${file} could not be read: it is a symbolic link whose target does not exist"
}

@test "inject-overlay.sh: an overlay without read permission sends the model the path and the reason" {
    [[ "${EUID}" -ne 0 ]] || skip "root reads files without read permission"
    local file
    file=$(write_overlay .agents "overlay")
    chmod 000 "${file}"

    run_inject post-tool-use "${SKILL_INPUT}"

    assert_success
    assert_equal "$(jq -r .hookSpecificOutput.additionalContext <<<"${output}")" "commit-message-writer: the project overlay ${file} could not be read: permission denied"
}

@test "inject-overlay.sh: an unusable overlay under .agents is reported even when .claude holds a readable one" {
    local agents="${PROJECT}/.agents/${OVERLAY_SUBPATH}" claude
    mkdir -p "${agents}"
    claude=$(write_overlay .claude 'overlay')

    run_inject post-tool-use "${SKILL_INPUT}"

    assert_success
    local text="commit-message-writer: the project overlay ${agents} could not be read: it is not a regular file"
    assert_equal "$(jq -r .hookSpecificOutput.additionalContext <<<"${output}")" "${text}"
    assert_equal "$(jq -r .systemMessage <<<"${output}")" "$(printf '%s\n%s' "commit-message-writer: project overlays found at ${agents}, ${claude}; using ${agents}. Remove the others." "${text}")"
}

@test "inject-overlay.sh: gives no output when CLAUDE_PROJECT_DIR is not set" {
    write_overlay .agents 'overlay' >/dev/null
    unset CLAUDE_PROJECT_DIR

    run_inject post-tool-use "${SKILL_INPUT}"

    assert_success
    assert_output ''
}

@test "inject-overlay.sh: fails on a missing mode or input that is not JSON" {
    run_inject '' "${SKILL_INPUT}"
    assert_failure
    assert_output --partial "unknown or missing mode argument"

    run_inject post-tool-use 'not json'
    assert_failure
    assert_output --partial "stdin is not valid JSON"
}
