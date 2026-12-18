#!/usr/bin/env bats

load ../../.bats/bats-support/load
load ../../.bats/bats-assert/load
load test_helper

setup() {
    setup_test_repo
    OWN_TMPFILES=()
}

teardown() {
    cleanup_gather_tmpfile
    local tmpfile
    for tmpfile in ${OWN_TMPFILES[@]+"${OWN_TMPFILES[@]}"}; do
        "$CLEANUP_SH" "$tmpfile"
    done
}

@test "gather.sh: rejects invocation outside a git repository" {
    cd "$BATS_TEST_TMPDIR"
    run "$GATHER_SH"
    [ "$status" -eq 2 ]
    [[ "$output" == *"not inside a git repository"* ]]
}

@test "gather.sh: reports no changes when the working tree is clean" {
    cd "$TEST_REPO"
    run "$GATHER_SH"
    [ "$status" -eq 1 ]
    [[ "$output" == *"no changes to summarize"* ]]
}

@test "gather.sh: rejects invalid git range expressions" {
    cd "$TEST_REPO"
    run "$GATHER_SH" "not-a-valid-range^^^"
    [ "$status" -eq 2 ]
    [[ "$output" == *"invalid git range"* ]]
}

@test "gather.sh: produces a TOC with every expected section for a staged change" {
    cd "$TEST_REPO"
    echo "hello" > a.txt
    git add a.txt

    run "$GATHER_SH" --cached

    [ "$status" -eq 0 ]
    [[ "$output" == *"TMPFILE=/tmp/commit-msg."* ]]
    [[ "$output" == *"SECTION plugins"* ]]
    [[ "$output" == *"SECTION status"* ]]
    [[ "$output" == *"SECTION shortstat"* ]]
    [[ "$output" == *"SECTION numstat"* ]]
    [[ "$output" == *"SECTION diff"* ]]
    [[ "$output" == *"DIFF_FILE a.txt"* ]]
}

@test "gather.sh: omits the log section for a staged change" {
    cd "$TEST_REPO"
    echo "hello" > a.txt
    git add a.txt

    run "$GATHER_SH" --cached

    [ "$status" -eq 0 ]
    [[ "$output" != *"SECTION log"* ]]
}

@test "gather.sh: falls back to the working-tree diff when no range argument is given" {
    cd "$TEST_REPO"
    echo "hello" > a.txt && git add a.txt && git commit -q -m "add a"
    echo "world" >> a.txt

    run "$GATHER_SH"

    [ "$status" -eq 0 ]
    [[ "$output" == *"TMPFILE=/tmp/commit-msg."* ]]
    [[ "$output" == *"DIFF_FILE a.txt"* ]]
}

@test "gather.sh: omits the log section for a working-tree change" {
    cd "$TEST_REPO"
    echo "hello" > a.txt && git add a.txt && git commit -q -m "add a"
    echo "world" >> a.txt

    run "$GATHER_SH"

    [ "$status" -eq 0 ]
    [[ "$output" != *"SECTION log"* ]]
}

@test "gather.sh: logs only the commits inside a range expression" {
    cd "$TEST_REPO"
    echo "a" > a.txt && git add a.txt && git commit -q -m "add a"
    echo "b" > b.txt && git add b.txt && git commit -q -m "add b"

    run "$GATHER_SH" HEAD~1..HEAD

    [ "$status" -eq 0 ]
    local log
    log="$(toc_lines SECTION log)"
    [[ "$log" == *"add b"* ]]
    [[ "$log" != *"add a"* ]]
    [[ "$log" != *"initial"* ]]
}

@test "gather.sh: points each DIFF_FILE range at the diff of that file" {
    cd "$TEST_REPO"
    echo "a" > a.txt && echo "b" > b.txt && git add a.txt b.txt && git commit -q -m "add a and b"
    git mv a.txt renamed.txt
    echo "more" >> b.txt
    git add b.txt

    run "$GATHER_SH" --cached

    [ "$status" -eq 0 ]
    local first_line
    first_line="$(toc_lines DIFF_FILE renamed.txt | head -n 1)"
    [ "$first_line" = "diff --git a/a.txt b/renamed.txt" ]
    first_line="$(toc_lines DIFF_FILE b.txt | head -n 1)"
    [ "$first_line" = "diff --git a/b.txt b/b.txt" ]
}

@test "gather.sh: handles a rewrite-mode range against a root commit" {
    local repo="${BATS_TEST_TMPDIR}/root-repo"
    git init -q "$repo"
    git -C "$repo" config user.email "test@example.com"
    git -C "$repo" config user.name "Test"
    cd "$repo"
    echo "hello" > a.txt
    git add a.txt
    git commit -q -m "root content"
    local root_sha
    root_sha="$(git rev-parse HEAD)"

    run "$GATHER_SH" "${root_sha}^..${root_sha}"

    [ "$status" -eq 0 ]
    [[ "$output" == *"TMPFILE=/tmp/commit-msg."* ]]
    [[ "$output" == *"DIFF_FILE a.txt"* ]]
    [[ "$output" == *"SECTION log"* ]]
}

# Regression guard: a rewrite range "<sha>^..<sha>" whose <sha> does not resolve
# in this repo (e.g. invoked from the wrong working directory) must not be
# mistaken for a root commit and silently diffed against the empty-tree object.
@test "gather.sh: rejects a rewrite range whose commit does not resolve in this repo" {
    cd "$TEST_REPO"
    local missing="deadbeefdeadbeefdeadbeefdeadbeefdeadbeef"

    run "$GATHER_SH" "${missing}^..${missing}"

    [ "$status" -eq 2 ]
    [[ "$output" == *"invalid git range"* ]]
    [[ "$output" != *"4b825dc6"* ]]
}

# Regression guard: cleanup.sh deletes only files named /tmp/commit-msg.*, so the
# tmpfile gather.sh creates must keep that prefix.
@test "gather.sh: writes its tmpfile with the commit-msg.XXXXXX prefix" {
    cd "$TEST_REPO"
    echo "hello" > a.txt && git add a.txt

    run "$GATHER_SH" --cached

    [ "$status" -eq 0 ]
    [[ "$output" =~ TMPFILE=/tmp/commit-msg\.[A-Za-z0-9]+ ]]
    [ -f "$(gather_tmpfile)" ]
}

@test "gather.sh: deletes the user's commit-message tmpfiles older than six hours" {
    local stale fresh
    stale="$(mktemp /tmp/commit-msg.XXXXXX)"
    fresh="$(mktemp /tmp/commit-msg.XXXXXX)"
    OWN_TMPFILES+=("$stale" "$fresh")
    touch -t 202001010000 "$stale"
    cd "$TEST_REPO"
    echo "hello" > a.txt && git add a.txt

    run "$GATHER_SH" --cached

    [ "$status" -eq 0 ]
    [ ! -e "$stale" ]
    [ -f "$fresh" ]
}

@test "gather.sh: pairs DIFF_FILE ranges with files after a type change" {
    cd "$TEST_REPO"
    echo "x" > entry && echo "y" > m.sh && git add entry m.sh && git commit -q -m "add files"
    rm entry && ln -s m.sh entry
    echo "z" >> m.sh
    git add -A

    run "$GATHER_SH" --cached

    [ "$status" -eq 0 ]
    local first_line
    first_line="$(toc_lines DIFF_FILE m.sh | head -n 1)"
    [ "$first_line" = "diff --git a/m.sh b/m.sh" ]
}
