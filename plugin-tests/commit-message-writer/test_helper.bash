#!/usr/bin/env bash

# Keeps the developer's git configuration, such as commit signing, out of the test repositories.
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1

setup_test_repo() {
    TEST_REPO="${BATS_TEST_TMPDIR}/repo"
    git init -q "$TEST_REPO"
    git -C "$TEST_REPO" config user.email "test@example.com"
    git -C "$TEST_REPO" config user.name "Test"
    git -C "$TEST_REPO" commit -q --allow-empty -m "initial"
}

# Prints the tmpfile path that the last `run "$GATHER_SH"` announced, or nothing.
gather_tmpfile() {
    sed -n 's/^TMPFILE=//p' <<<"${output-}"
}

# Deletes only the tmpfile that the last `run "$GATHER_SH"` created.
cleanup_gather_tmpfile() {
    local tmpfile
    tmpfile="$(gather_tmpfile)"
    if [[ -n "$tmpfile" ]]; then
        "$CLEANUP_SH" "$tmpfile"
    fi
}

# Prints the tmpfile lines that the TOC entry "<kind> <name> <start>-<end>" in $output points at.
# Args: $1=SECTION or DIFF_FILE, $2=section name or file path
toc_lines() {
    local range
    range="$(awk -v kind="$1" -v name="$2" '$1 == kind && $2 == name { print $3 }' <<<"$output")"
    if [[ -z "$range" ]]; then
        printf 'no TOC entry %s %s\n' "$1" "$2" >&2
        return 1
    fi
    sed -n "${range%-*},${range#*-}p" "$(gather_tmpfile)"
}

# These paths are consumed by the BATS files that load this helper.
# shellcheck disable=SC2034
GATHER_SH="${BATS_TEST_DIRNAME}/../../plugins/commit-message-writer/skills/writing-commit-messages/scripts/gather.sh"
# shellcheck disable=SC2034
CLEANUP_SH="${BATS_TEST_DIRNAME}/../../plugins/commit-message-writer/skills/writing-commit-messages/scripts/cleanup.sh"
