#!/usr/bin/env bash
# Gather all git data for writing-commit-messages into one /tmp file and
# print a TOC describing what lives where. The skill uses the TOC to issue
# targeted Read and Grep operations against the file instead of streaming
# large diffs through the conversation.

set -euo pipefail

RANGE="${1-}"
RANGE_ARGS=()
LOG_RANGE_ARGS=()
if [[ -n "$RANGE" ]]; then
    RANGE_ARGS+=("$RANGE")
fi
# Only a commit range has commits to log; `--cached` and the working tree have none.
if [[ "$RANGE" == *..* ]]; then
    LOG_RANGE_ARGS+=("$RANGE")
fi

TMP_DIR=/tmp
TMP_NAME_PREFIX=commit-msg.

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
    echo "gather.sh: not inside a git repository" >&2
    exit 2
fi

# Rewrite range "<sha>^..<sha>" on a root commit: <sha> resolves but its parent
# does not. Diff against git's empty-tree object and log just <sha>. Require
# <sha> itself to resolve so an unknown ref (e.g. wrong working directory or
# repository) falls through to the normal "invalid range" path instead of being
# mistaken for a root commit.
if [[ -n "$RANGE" && "$RANGE" =~ ^([^.]+)\^\.\.([^.]+)$ ]]; then
    LEFT_REF="${BASH_REMATCH[1]}"
    RIGHT_REF="${BASH_REMATCH[2]}"
    if [[ "$LEFT_REF" == "$RIGHT_REF" ]] \
        && git -C "$REPO_ROOT" rev-parse --verify "${RIGHT_REF}^{commit}" >/dev/null 2>&1 \
        && ! git -C "$REPO_ROOT" rev-parse --verify "${LEFT_REF}^" >/dev/null 2>&1; then
        EMPTY_TREE='4b825dc642cb6eb9a060e54bf8d69288fbee4904'
        RANGE="${EMPTY_TREE}..${RIGHT_REF}"
        RANGE_ARGS=("$RANGE")
        LOG_RANGE_ARGS=("-1" "$RIGHT_REF")
    fi
fi

set +e
git -C "$REPO_ROOT" --no-pager diff ${RANGE_ARGS[@]+"${RANGE_ARGS[@]}"} --no-color --quiet 2>/dev/null
DIFF_RC=$?
set -e

case $DIFF_RC in
    0)
        echo "gather.sh: no changes to summarize for range: ${RANGE:-<working tree>}" >&2
        exit 1
        ;;
    1) ;;
    *)
        echo "gather.sh: invalid git range: ${RANGE:-<working tree>}" >&2
        exit 2
        ;;
esac

# The trailing slash makes find descend into /tmp where it is a symlink, as on macOS. A failed sweep
# of stale tmpfiles must not stop the gathering, so its errors are discarded.
find "${TMP_DIR}/" -maxdepth 1 -name "${TMP_NAME_PREFIX}*" -type f -user "$(id -u)" -mmin +360 -delete 2>/dev/null || true

TMPFILE="$(mktemp "${TMP_DIR}/${TMP_NAME_PREFIX}XXXXXX")"

fail() {
    printf 'gather.sh: %s\n' "$1" >&2
    rm -f -- "$TMPFILE"
    exit 2
}

add_marker() { printf '=== SECTION: %s ===\n' "$1" >>"$TMPFILE"; }

add_marker plugins
(cd "$REPO_ROOT" && ls plugins/ 2>/dev/null) >>"$TMPFILE" || true

add_marker status
git -C "$REPO_ROOT" --no-pager diff ${RANGE_ARGS[@]+"${RANGE_ARGS[@]}"} --no-color --find-renames --name-status >>"$TMPFILE" || true

add_marker shortstat
git -C "$REPO_ROOT" --no-pager diff ${RANGE_ARGS[@]+"${RANGE_ARGS[@]}"} --no-color --shortstat >>"$TMPFILE" || true

add_marker numstat
git -C "$REPO_ROOT" --no-pager diff ${RANGE_ARGS[@]+"${RANGE_ARGS[@]}"} --no-color --find-renames --numstat >>"$TMPFILE" || true

LOG_OUTPUT=""
if (( ${#LOG_RANGE_ARGS[@]} > 0 )); then
    LOG_OUTPUT="$(git -C "$REPO_ROOT" --no-pager log "${LOG_RANGE_ARGS[@]}" --no-color --format='%H%n%s%n%b%n---')" \
        || fail "git log failed for range: ${RANGE}"
fi
if [[ -n "$LOG_OUTPUT" ]]; then
    add_marker log
    printf '%s\n' "$LOG_OUTPUT" >>"$TMPFILE"
fi

add_marker diff
git -C "$REPO_ROOT" --no-pager diff ${RANGE_ARGS[@]+"${RANGE_ARGS[@]}"} --no-color --find-renames >>"$TMPFILE" || true

printf '=== END ===\n' >>"$TMPFILE"

DIFF_START="$(awk '/^=== SECTION: diff ===/ { print NR; exit }' "$TMPFILE")"
DIFF_END="$(awk -v s="$DIFF_START" 'NR > s && /^=== / { print NR - 1; exit }' "$TMPFILE")"

# Built before anything is printed, so a failure leaves no table of contents on stdout.
DIFF_FILE_LINES=()
if [[ -n "$DIFF_START" && -n "$DIFF_END" && "$DIFF_END" -ge "$DIFF_START" ]]; then
    FILES=()
    while IFS=$'\t' read -r file_status path new_path; do
        if [[ "$file_status" == R* || "$file_status" == C* ]]; then
            path="$new_path"
        fi
        FILES+=("$path")
        # git writes a type change, such as a file replaced by a symlink, as two diff sections.
        if [[ "$file_status" == T ]]; then
            FILES+=("$path")
        fi
    done < <(git -C "$REPO_ROOT" --no-pager diff ${RANGE_ARGS[@]+"${RANGE_ARGS[@]}"} --no-color --find-renames --name-status)
    mapfile -t MARKS < <(awk -v s="$DIFF_START" -v e="$DIFF_END" '
        NR > s && NR <= e && /^diff --git / { print NR }
    ' "$TMPFILE")

    n=${#MARKS[@]}
    if (( ${#FILES[@]} != n )); then
        fail "git listed ${#FILES[@]} changed files but the diff has ${n} file sections"
    fi
    for (( i = 0; i < n; i++ )); do
        mark_start="${MARKS[i]}"
        if (( i + 1 < n )); then
            mark_end=$(( ${MARKS[i + 1]} - 1 ))
        else
            mark_end="$DIFF_END"
        fi
        DIFF_FILE_LINES+=("$(printf 'DIFF_FILE %-60s %d-%d' "${FILES[i]}" "$mark_start" "$mark_end")")
    done
fi

printf 'TMPFILE=%s\n\n' "$TMPFILE"

awk '
/^=== SECTION: / {
    if (prev != "") printf "SECTION %-12s %d-%d\n", prev, start, NR - 1
    prev = $3
    start = NR + 1
    next
}
/^=== END ===/ {
    if (prev != "") printf "SECTION %-12s %d-%d\n", prev, start, NR - 1
    exit
}
' "$TMPFILE"

if (( ${#DIFF_FILE_LINES[@]} > 0 )); then
    printf '\n'
    printf '%s\n' "${DIFF_FILE_LINES[@]}"
fi
