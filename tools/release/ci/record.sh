#!/bin/bash
# Adds an index entry to the release records
# (.github/workflows/release.yml, job publish).
#
# Usage: tools/release/ci/record.sh <entry.json> <records dir>
#
# Writes <records dir>/<package id>/<version>.json. An entry that is
# already recorded with the same digest is skipped, so a failed run can be
# started again; one with a different digest fails, because a published
# version never changes.
set -euo pipefail

if [ $# -ne 2 ]; then
    echo "usage: $0 <entry.json> <records dir>" >&2
    exit 2
fi
entry="$1"
records="$2"

# Prints "<id> <version> <sha256>" of an entry file.
# shellcheck disable=SC2016 # PHP code, expanded by PHP
read_entry='$e = json_decode((string) file_get_contents($argv[1]), true);
if (!is_array($e)) { exit(1); }
foreach (["id", "version", "sha256"] as $k) { if (!is_string($e[$k] ?? null)) { exit(1); } }
echo $e["id"], " ", $e["version"], " ", $e["sha256"], "\n";'

if ! fields="$(php -r "$read_entry" "$entry")"; then
    echo "error: $entry is not an index entry" >&2
    exit 1
fi
read -r id version sha256 <<< "$fields"
if ! [[ "$id" =~ ^[a-z0-9][a-z0-9-]*$ ]] || ! [[ "$version" =~ ^[0-9A-Za-z.+-]+$ ]]; then
    echo "error: $entry has an invalid id or version" >&2
    exit 1
fi

record="$records/$id/$version.json"
if [ -e "$record" ]; then
    if ! recorded="$(php -r "$read_entry" "$record")"; then
        echo "error: $record is not an index entry" >&2
        exit 1
    fi
    read -r _ _ recorded_sha256 <<< "$recorded"
    if [ "$recorded_sha256" != "$sha256" ]; then
        echo "error: $id $version is already recorded with a different digest" >&2
        exit 1
    fi
    echo "$id $version is already recorded"
    exit 0
fi

mkdir -p "$records/$id"
cp "$entry" "$record"
echo "Recorded $id $version"
