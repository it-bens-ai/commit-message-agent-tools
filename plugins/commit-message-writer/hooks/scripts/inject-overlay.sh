#!/bin/bash
set -euo pipefail

# Delivers the project overlay to commit-message-writer:writing-commit-messages
# on Claude Code. Usage: inject-overlay.sh post-tool-use|user-prompt, with the
# hook input JSON on stdin.

SKILL="commit-message-writer:writing-commit-messages"
# Overlay roots in precedence order. Each holds the overlay at OVERLAY_SUBPATH.
OVERLAY_ROOTS=(.agents .pi .claude)
OVERLAY_SUBPATH="extensions/commit-message-writer/writing-commit-messages.md"

fail() {
    printf 'inject-overlay: %s\n' "$1" >&2
    exit 1
}

MODE="${1:-}"
case "${MODE}" in
    post-tool-use) EVENT="PostToolUse" ;;
    user-prompt) EVENT="UserPromptSubmit" ;;
    *) fail "unknown or missing mode argument '${MODE}', expected post-tool-use or user-prompt" ;;
esac

# Only Claude Code sets CLAUDE_PROJECT_DIR. Another host that runs this plugin's
# hooks gets no output.
[[ -n "${CLAUDE_PROJECT_DIR:-}" ]] || exit 0

INPUT=$(cat)
if [[ "${MODE}" == "post-tool-use" ]]; then
    MATCHED=$(jq -r --arg skill "${SKILL}" '.tool_input.skill == $skill' <<<"${INPUT}" 2>/dev/null) ||
        fail "stdin is not valid JSON"
else
    # The prompt is the command alone or the command followed by whitespace and arguments.
    MATCHED=$(jq -r --arg skill "${SKILL}" '(.prompt // "") | test("^/" + $skill + "(\\s|$)")' <<<"${INPUT}" 2>/dev/null) ||
        fail "stdin is not valid JSON"
fi
[[ "${MATCHED}" == "true" ]] || exit 0

FOUND=()
for root in "${OVERLAY_ROOTS[@]}"; do
    candidate="${CLAUDE_PROJECT_DIR}/${root}/${OVERLAY_SUBPATH}"
    if [[ -e "${candidate}" || -L "${candidate}" ]]; then
        FOUND+=("${candidate}")
    fi
done
[[ ${#FOUND[@]} -gt 0 ]] || exit 0

FILE="${FOUND[0]}"
WARNING=""
if [[ ${#FOUND[@]} -gt 1 ]]; then
    joined="${FOUND[0]}"
    for other in "${FOUND[@]:1}"; do
        joined="${joined}, ${other}"
    done
    WARNING="commit-message-writer: project overlays found at ${joined}; using ${FILE}. Remove the others."
fi

ERROR=""
if [[ -L "${FILE}" && ! -e "${FILE}" ]]; then
    ERROR="it is a symbolic link whose target does not exist"
elif [[ ! -f "${FILE}" ]]; then
    ERROR="it is not a regular file"
elif [[ ! -r "${FILE}" ]]; then
    ERROR="permission denied"
fi

# The overlay goes to the model verbatim, as on the other hosts. An unusable
# overlay sends the model the failure instead, so it does not run on defaults
# unnoticed, and shows the same text to the user.
if [[ -n "${ERROR}" ]]; then
    failure="commit-message-writer: the project overlay ${FILE} could not be read: ${ERROR}"
    jq -n --arg event "${EVENT}" --arg ctx "${failure}" --arg warning "${WARNING}" \
        '{systemMessage: ([$warning, $ctx] | map(select(. != "")) | join("\n")),
          hookSpecificOutput: {hookEventName: $event, additionalContext: $ctx}}'
    exit 0
fi

jq -n --arg event "${EVENT}" --rawfile ctx "${FILE}" --arg warning "${WARNING}" '
    (if ($ctx | test("^\\s*$")) then {} else {hookSpecificOutput: {hookEventName: $event, additionalContext: $ctx}} end)
    + (if $warning == "" then {} else {systemMessage: $warning} end)
    | if . == {} then empty else . end'
