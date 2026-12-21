#!/bin/bash
# Builds the release files of a tag for the official pipeline
# (.github/workflows/release.yml, job build).
#
# Usage: tools/release/ci/build.sh <tag> [<out dir>]
#
# The tag is "v" followed by a SemVer version, and the tagged commit must
# be part of origin/main. The script exports the tagged commit with
# git archive, so the build never sees local changes, and writes to the
# output directory (default: out/, must be empty):
#   kcms-core-<version>.zip      the core package (package.sh)
#   entry.json                   its index entry (make-entry.php)
#   kcms-install-<version>.zip   the interim install zip (install-archive.sh)
#   SHA256SUMS                   digests of both zips
# KCMS_REPOSITORY_URL sets the repository URL in the install zip.
set -euo pipefail

if [ $# -lt 1 ] || [ $# -gt 2 ]; then
    echo "usage: $0 <tag> [<out dir>]" >&2
    exit 2
fi
tag="$1"
out="${2:-out}"
url="${KCMS_REPOSITORY_URL:-https://korpocms.github.io/kcms/}"
repository='kcms-official'

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"

version="${tag#v}"
# shellcheck disable=SC2016 # PHP code, expanded by PHP
if [ "$tag" = "$version" ] || ! php -r 'require $argv[1]; exit(Kcms\Tools\Release\SemVer::isValid($argv[2]) ? 0 : 1);' \
    "$root/tools/release/src/SemVer.php" "$version"; then
    echo "error: tag $tag is not \"v\" followed by a SemVer version" >&2
    exit 1
fi

commit="$(git -C "$root" rev-parse --verify --quiet "refs/tags/$tag^{commit}")" || {
    echo "error: tag $tag does not exist" >&2
    exit 1
}
# Only reviewed code is released: the tagged commit must be on main.
if ! git -C "$root" merge-base --is-ancestor "$commit" origin/main; then
    echo "error: tag $tag ($commit) is not part of origin/main" >&2
    exit 1
fi
source_date="$(git -C "$root" log -1 --format=%ct "$commit")"

mkdir -p "$out"
out="$(cd "$out" && pwd)"
if [ -n "$(ls -A "$out")" ]; then
    echo "error: output directory $out is not empty" >&2
    exit 1
fi

source="$(mktemp -d)"
trap 'rm -rf "$source"' EXIT

echo "==> Exporting $tag ($commit)"
git -C "$root" archive "$commit" | tar -x -C "$source"

# The tools of the tagged commit build its release.
tools="$source/tools/release"
"$tools/package.sh" --version "$version" --source-date "$source_date" --out "$out"

core="$out/kcms-core-$version.zip"
php "$tools/bin/make-entry.php" --archive "$core" \
    --location "packages/kcms-core/kcms-core-$version.zip" > "$out/entry.json"

"$tools/install-archive.sh" --core "$core" --url "$url" --repository "$repository" \
    --root-key "$source/release/keys/root_key.pub" --source-date "$source_date" --out "$out"

(cd "$out" && sha256sum -- *.zip > SHA256SUMS)

echo "==> Release files of $tag"
cat "$out/SHA256SUMS"
