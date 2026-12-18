#!/usr/bin/env bash

set -euo pipefail

if [[ "$#" -ne 1 ]]; then
    printf '%s\n' 'cleanup.sh: expected exactly one tmpfile path' >&2
    exit 2
fi

TMPFILE="$1"
PREFIX=/tmp/commit-msg.

case "${TMPFILE}" in
    "${PREFIX}"*) ;;
    *)
        printf 'cleanup.sh: refusing path outside %s*: %s\n' "${PREFIX}" "${TMPFILE}" >&2
        exit 2
        ;;
esac

SUFFIX="${TMPFILE#"${PREFIX}"}"
if [[ -z "${SUFFIX}" || "${SUFFIX}" == */* ]]; then
    printf 'cleanup.sh: refusing invalid tmpfile path: %s\n' "${TMPFILE}" >&2
    exit 2
fi

if [[ ! -e "${TMPFILE}" && ! -L "${TMPFILE}" ]]; then
    exit 0
fi

if [[ -L "${TMPFILE}" || ! -f "${TMPFILE}" || ! -O "${TMPFILE}" ]]; then
    printf 'cleanup.sh: refusing non-regular, symlinked, or unowned tmpfile: %s\n' "${TMPFILE}" >&2
    exit 2
fi

rm -f -- "${TMPFILE}"
