#!/bin/bash
# Makes the demo instance install a release now instead of at its next
# update check (.github/workflows/release.yml, job demo). The instance
# updates itself (ADR 018); this only signs in and runs its update jobs
# until it reports the released version.
#
# Usage: tools/release/ci/update-demo.sh <instance URL> <version>
#
# KCMS_DEMO_EMAIL and KCMS_DEMO_PASSWORD name an account that holds
# system.jobs.run and system.info.read. The script retries for up to
# KCMS_DEMO_TIMEOUT seconds (default 900): an update has several steps
# and pauses the instance briefly while it switches.
set -euo pipefail

if [ $# -ne 2 ]; then
    echo "usage: $0 <instance URL> <version>" >&2
    exit 2
fi
: "${KCMS_DEMO_EMAIL:?KCMS_DEMO_EMAIL is required}"
: "${KCMS_DEMO_PASSWORD:?KCMS_DEMO_PASSWORD is required}"
origin="${1%/}"
version="${2#v}"
timeout="${KCMS_DEMO_TIMEOUT:-900}"
interval="${KCMS_DEMO_INTERVAL:-10}"

jar="$(mktemp)"
trap 'rm -f "$jar"' EXIT

# Every API call is a POST with the instance's own Origin (ADR 030).
call() {
    curl --silent --show-error --cookie "$jar" --cookie-jar "$jar" \
        --header 'Content-Type: application/json' --header "Origin: $origin" \
        --write-out '\n%{http_code}' --data "$2" "$origin/api/$1"
}

login() {
    local body
    body="$(jq -n --arg email "$KCMS_DEMO_EMAIL" --arg password "$KCMS_DEMO_PASSWORD" '{email: $email, password: $password}')"
    [ "$(call v1/access.login "$body" | tail -n 1)" = 200 ]
}

installed() {
    local answer
    answer="$(call v1/system.info.get '{}')" || return 1
    [ "$(tail -n 1 <<<"$answer")" = 200 ] || return 1
    sed '$d' <<<"$answer" | jq -r '.kcms.version // empty'
}

deadline=$(($(date +%s) + timeout))
signed_in=false
while true; do
    # An update may end the session, so a refused call signs in again.
    if ! $signed_in; then
        login && signed_in=true || echo "Sign-in failed; retrying." >&2
    fi
    if $signed_in; then
        current="$(installed || true)"
        if [ "$current" = "$version" ]; then
            echo "The demo instance runs $version."
            exit 0
        fi
        answer="$(call v1/system.jobs.run '{"jobs":["packages.update-check","packages.update-run"]}' || true)"
        status="$(tail -n 1 <<<"$answer")"
        case "$status" in
            200) echo "Installed: ${current:-unknown}; jobs: $(sed '$d' <<<"$answer" | jq -c '[.status, (.jobs[] | "\(.id)=\(.outcome)")]' 2>/dev/null)" ;;
            401) signed_in=false ;;
            *) echo "The update jobs answered $status; retrying." >&2 ;;
        esac
    fi
    if [ "$(date +%s)" -ge "$deadline" ]; then
        echo "The demo instance did not reach $version within ${timeout}s." >&2
        exit 1
    fi
    sleep "$interval"
done
