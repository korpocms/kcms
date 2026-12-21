#!/bin/bash
# Checks that the published repository serves the signed index that the
# pipeline built (.github/workflows/release.yml, job deploy).
#
# Usage: tools/release/ci/check-published.sh <repository URL> <root_key.pub> <expected dir>
#
# <expected dir> holds the built index.json and index.json.sig. The Pages
# CDN may serve the previous files for a while, so the script retries for
# up to KCMS_CHECK_TIMEOUT seconds (default 600) until both files match,
# then verifies the published ones with the root key.
set -euo pipefail

if [ $# -ne 3 ]; then
    echo "usage: $0 <repository URL> <root_key.pub> <expected dir>" >&2
    exit 2
fi
url="${1%/}/"
root_key="$2"
expected="$3"
timeout="${KCMS_CHECK_TIMEOUT:-600}"
interval="${KCMS_CHECK_INTERVAL:-15}"
tools="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

published="$(mktemp -d)"
trap 'rm -rf "$published"' EXIT

deadline=$(($(date +%s) + timeout))
while true; do
    matches=true
    for file in index.json index.json.sig; do
        # The query bypasses cached copies where the CDN honours it.
        if ! curl --fail --silent --show-error --location --max-time 30 \
            --header 'Cache-Control: no-cache' \
            --output "$published/$file" "$url$file?check=$(date +%s%N)" \
            || ! cmp -s "$published/$file" "$expected/$file"; then
            matches=false
            break
        fi
    done
    if [ "$matches" = true ]; then
        break
    fi
    if [ "$(date +%s)" -ge "$deadline" ]; then
        echo "error: $url does not serve the built index after ${timeout}s" >&2
        exit 1
    fi
    echo "Waiting for $url to serve the new index"
    sleep "$interval"
done

php "$tools/bin/verify-index.php" --root-key "$root_key" "$published/index.json" "$published/index.json.sig"
echo "$url serves the built index"
