#!/bin/bash
# Builds the unsigned site of the official repository from the release
# records (.github/workflows/release.yml, job publish).
#
# Usage: tools/release/ci/assemble-site.sh <records dir> <site dir>
#
# Writes <site dir>/index.json with build-index.php: a new sequence (the
# time in milliseconds, above the last published one), an expiry in 14
# days, and retention --keep-recent 10. Stores the new sequence in
# <records dir>/sequence. Copies every archive the index lists from its
# GitHub Release to <site dir>/<location> and checks its size and digest.
# Needs gh with GH_TOKEN and GH_REPO.
set -euo pipefail

if [ $# -ne 2 ]; then
    echo "usage: $0 <records dir> <site dir>" >&2
    exit 2
fi
records="$1"
site="$2"
repository='kcms-official'
tools="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

mkdir -p "$records" "$site"
if [ -n "$(ls -A "$site")" ]; then
    echo "error: site directory $site is not empty" >&2
    exit 1
fi

previous=0
if [ -f "$records/sequence" ]; then
    previous="$(tr -d '[:space:]' < "$records/sequence")"
    if ! [[ "$previous" =~ ^[0-9]{1,18}$ ]]; then
        echo "error: $records/sequence is not a sequence number" >&2
        exit 1
    fi
fi
sequence="$(date -u +%s%3N)"
if [ "$sequence" -le "$previous" ]; then
    sequence=$((previous + 1))
fi
expires="$(date -u -d '+14 days' +%Y-%m-%dT%H:%M:%SZ)"

php "$tools/bin/build-index.php" --records "$records" --sequence "$sequence" \
    --repository "$repository" --expires "$expires" --keep-recent 10 > "$site/index.json"
printf '%s\n' "$sequence" > "$records/sequence"
echo "Index sequence $sequence, expires $expires"

# Prints "<id> <version> <location> <size> <sha256>" per listed package.
# shellcheck disable=SC2016 # PHP code, expanded by PHP
packages="$(php -r '$index = json_decode((string) file_get_contents($argv[1]), true, 512, JSON_THROW_ON_ERROR);
foreach ($index["packages"] as $p) { echo $p["id"], " ", $p["version"], " ", $p["location"], " ", $p["size"], " ", $p["sha256"], "\n"; }' \
    "$site/index.json")"

download="$(mktemp -d)"
trap 'rm -rf "$download"' EXIT

while read -r id version location size sha256; do
    if [ -z "$id" ]; then
        continue
    fi
    # Every package type names its release tag; only the core exists yet.
    case "$id" in
        kcms-core) tag="v$version" ;;
        *)
            echo "error: no release tag is known for package $id" >&2
            exit 1
            ;;
    esac
    name="$(basename "$location")"
    echo "==> $id $version from release $tag"
    rm -f "$download/$name"
    gh release download "$tag" --pattern "$name" --dir "$download"
    actual_size="$(stat -c %s "$download/$name")"
    actual_sha256="$(sha256sum "$download/$name" | cut -d ' ' -f 1)"
    if [ "$actual_size" != "$size" ] || [ "$actual_sha256" != "$sha256" ]; then
        echo "error: $name of release $tag does not match its index entry" >&2
        exit 1
    fi
    mkdir -p "$site/$(dirname "$location")"
    mv "$download/$name" "$site/$location"
done <<< "$packages"
