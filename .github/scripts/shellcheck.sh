#!/usr/bin/env bash
# Runs ShellCheck on every shell script, BATS suite and BATS helper in the repository.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
find plugins plugin-tests .github/scripts -type f \
    \( -name '*.sh' -o -name '*.bats' -o -name '*.bash' \) \
    -exec shellcheck --shell=bash --format=gcc {} +
