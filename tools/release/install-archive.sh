#!/bin/bash
# Builds the interim install zip (ADR 025, alpha only, until the PHAR
# installer exists) from a core package archive (ADR 014).
#
# Usage: tools/release/install-archive.sh --core <kcms-core-<version>.zip>
#            --url <repository URL> --repository <name> --root-key <root_key.pub>
#            --source-date <unix epoch> --out <dir>
#
# The zip holds the layout of ADR 025, ready to upload into an empty
# document root: the release's public/ at the top, the paths file, and
# kcms/ with the release and a data directory whose config/repositories.php
# names the given repository. The setup flow does the rest.
set -euo pipefail

usage() {
    echo "usage: $0 --core <kcms-core-<version>.zip> --url <repository URL> --repository <name> --root-key <root_key.pub> --source-date <unix epoch> --out <dir>" >&2
    exit 2
}

core=''
url=''
repository=''
root_key=''
source_date=''
out=''
while [ $# -gt 0 ]; do
    case "$1" in
        --core) core="${2:-}"; shift 2 || usage ;;
        --url) url="${2:-}"; shift 2 || usage ;;
        --repository) repository="${2:-}"; shift 2 || usage ;;
        --root-key) root_key="${2:-}"; shift 2 || usage ;;
        --source-date) source_date="${2:-}"; shift 2 || usage ;;
        --out) out="${2:-}"; shift 2 || usage ;;
        *) usage ;;
    esac
done
if [ -z "$core" ] || [ -z "$url" ] || [ -z "$repository" ] || [ -z "$root_key" ] || [ -z "$out" ] \
    || ! [[ "$source_date" =~ ^[0-9]+$ ]]; then
    usage
fi
if [ ! -f "$core" ]; then
    echo "error: core package not found: $core" >&2
    exit 1
fi

tools="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$(cd "$(dirname "$core")" && pwd)/$(basename "$core")"
mkdir -p "$out"
out="$(cd "$out" && pwd)"

# The version names the release directory and the paths file entry, so
# only accept the characters of a release ID (InstallationPaths).
version="$(unzip -p "$core" kcms-package.json \
    | php -r '$m = json_decode(stream_get_contents(STDIN), true); echo is_array($m) && is_string($m["version"] ?? null) ? $m["version"] : "";')" || true
if ! [[ "$version" =~ ^[A-Za-z0-9][A-Za-z0-9.+_-]*$ ]]; then
    echo "error: $core has no kcms-package.json with a valid version" >&2
    exit 1
fi

archive="$out/kcms-install-$version.zip"
if [ -e "$archive" ]; then
    echo "error: $archive exists already" >&2
    exit 1
fi

# ADR 014 rejects absolute paths, traversal, and links in archives.
# grep reads a variable, not a pipe: with pipefail, grep -q could end the
# pipe early and hide a match.
entries="$(unzip -Z1 "$core")"
if grep -Eq '(^/|\\|(^|/)\.\.(/|$))' <<< "$entries"; then
    echo "error: $core has entries with absolute paths or \"..\" segments" >&2
    exit 1
fi

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

release="$stage/kcms/releases/$version"
mkdir -p "$release"
unzip -q "$core" -d "$release"

links="$(find "$stage" -type l)"
if [ -n "$links" ]; then
    echo "error: symbolic links cannot be installed:" >&2
    echo "$links" >&2
    exit 1
fi
if [ ! -d "$release/backend" ] || [ ! -f "$release/public/index.php" ]; then
    echo "error: $core is not a core package" >&2
    exit 1
fi

# Front controllers, .htaccess, and the React app sit at the top of the
# document root, as the updater places them (PathsFileInstallation).
cp -R "$release/public/." "$stage/"
rm -f "$stage/kcms-paths.php"

# Relative to the paths file, so the zip works in any document root. The
# first update writes absolute paths.
cat > "$stage/kcms-paths.php" <<PHP
<?php

// Written by the KCMS install zip. Requested over HTTP, this file outputs nothing.

return ['code' => __DIR__.'/kcms/releases/$version', 'data' => __DIR__.'/kcms/data', 'release' => '$version'];
PHP

printf 'Require all denied\n' > "$stage/kcms/.htaccess"

mkdir -p "$stage/kcms/data/config"
php "$tools/bin/write-source-config.php" --url "$url" --repository "$repository" --root-key "$root_key" \
    > "$stage/kcms/data/config/repositories.php"

# No directory below kcms/ is listed where the deny rule is ignored.
find "$stage/kcms" -type d | while IFS= read -r directory; do
    if [ ! -e "$directory/index.php" ]; then
        : > "$directory/index.php"
    fi
done

# Same core package and inputs give a byte-identical archive: fixed
# permissions and timestamps, sorted entries, no extra attributes.
chmod -R u=rwX,go=rX "$stage"
find "$stage" -exec touch -h -d "@$source_date" {} +
(cd "$stage" && find . -type f | sed 's|^\./||' | LC_ALL=C sort \
    | TZ=UTC zip -X -D -q -@ "$archive")

echo "$archive"
sha256sum "$archive"
