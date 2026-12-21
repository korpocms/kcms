#!/bin/bash
# Creates the GitHub Release of a built version and attaches its files
# (.github/workflows/release.yml, job publish).
#
# Usage: tools/release/ci/release.sh <out dir>
#
# <out dir> holds the files of ci/build.sh. The release is tagged
# v<version>, marked as a pre-release if the version has one, and gets
# every zip and SHA256SUMS. A rerun completes a release that an earlier run
# left unfinished and skips one that is complete. It fails if the release
# holds a file that differs from the built one or that was not built.
# Needs gh with GH_TOKEN and GH_REPO.
set -euo pipefail

if [ $# -ne 1 ]; then
    echo "usage: $0 <out dir>" >&2
    exit 2
fi
out="$1"

# shellcheck disable=SC2016 # PHP code, expanded by PHP
version="$(php -r '$e = json_decode((string) file_get_contents($argv[1]), true); echo is_array($e) && is_string($e["version"] ?? null) ? $e["version"] : "";' \
    "$out/entry.json")"
if ! [[ "$version" =~ ^[0-9A-Za-z.+-]+$ ]]; then
    echo "error: $out/entry.json has no valid version" >&2
    exit 1
fi
tag="v$version"

assets=()
for file in "$out"/*.zip "$out/SHA256SUMS"; do
    if [ ! -f "$file" ]; then
        echo "error: $file is missing" >&2
        exit 1
    fi
    assets+=("$file")
done

prerelease=()
core_version="${version%%+*}"
if [[ "$core_version" == *-* ]]; then
    prerelease=(--prerelease)
fi

if ! view="$(gh release view "$tag" --json isDraft,assets --jq '[.isDraft, ([.assets[].name] | join("\n"))] | .[]' 2>&1)"; then
    if [[ "$view" != *"release not found"* ]]; then
        echo "error: cannot read release $tag: $view" >&2
        exit 1
    fi
    echo "==> Creating release $tag"
    gh release create "$tag" --verify-tag --title "KCMS $version" \
        --notes "KCMS $version. The install zip is for a first installation; check it against SHA256SUMS." \
        "${prerelease[@]}" "${assets[@]}"
    exit 0
fi

is_draft="$(head -n 1 <<< "$view")"
remote_names="$(tail -n +2 <<< "$view")"

compare="$(mktemp -d)"
trap 'rm -rf "$compare"' EXIT

while IFS= read -r name; do
    if [ -z "$name" ]; then
        continue
    fi
    if [ ! -f "$out/$name" ]; then
        echo "error: release $tag holds $name, which this build did not produce" >&2
        exit 1
    fi
done <<< "$remote_names"

for file in "${assets[@]}"; do
    name="$(basename "$file")"
    if grep -Fxq -- "$name" <<< "$remote_names"; then
        gh release download "$tag" --pattern "$name" --dir "$compare"
        if ! cmp -s "$file" "$compare/$name"; then
            echo "error: release $tag holds a different $name" >&2
            exit 1
        fi
        echo "$name is already attached"
    else
        echo "==> Attaching $name"
        gh release upload "$tag" "$file"
    fi
done

if [ "$is_draft" = 'true' ]; then
    echo "==> Publishing the draft release $tag"
    gh release edit "$tag" --draft=false
fi
echo "Release $tag is complete"
