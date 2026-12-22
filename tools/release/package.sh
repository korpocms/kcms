#!/bin/bash
# Builds the core package archive (ADR 014) from a clean source tree.
#
# Usage: tools/release/package.sh --version <version> --source-date <unix epoch> --out <dir>
#
# The build installs dependencies into the source tree (node_modules,
# backend/vendor without dev packages), so run it on a fresh export such as
# `git archive`, never on a working copy.
set -euo pipefail

usage() {
    echo "usage: $0 --version <version> --source-date <unix epoch> --out <dir>" >&2
    exit 2
}

version=''
source_date=''
out=''
while [ $# -gt 0 ]; do
    case "$1" in
        --version) version="${2:-}"; shift 2 || usage ;;
        --source-date) source_date="${2:-}"; shift 2 || usage ;;
        --out) out="${2:-}"; shift 2 || usage ;;
        *) usage ;;
    esac
done
if [ -z "$version" ] || [ -z "$out" ] || ! [[ "$source_date" =~ ^[0-9]+$ ]]; then
    usage
fi

# Resolve the output directory before leaving the caller's directory.
mkdir -p "$out"
out="$(cd "$out" && pwd)"
if [ -n "$(ls -A "$out")" ]; then
    echo "error: output directory $out is not empty" >&2
    exit 1
fi

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$root"

# Installing without dev packages would strip a developer's vendor/ and the
# build would pick up local leftovers, so only accept a clean tree.
for leftover in backend/vendor node_modules frontend/node_modules public/app; do
    if [ -e "$leftover" ]; then
        echo "error: $leftover exists; run this on a clean export of the sources" >&2
        exit 1
    fi
done

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

echo "==> Building the frontend"
npm ci --no-audit --no-fund
(cd frontend && npm run build)

echo "==> Installing PHP dependencies"
# The plugin contract (packages/plugin-api-php) is a path package. Mirroring
# copies it into backend/vendor instead of linking it, so the package ships
# it inside the backend role directory (ADR 011, ADR 014).
(cd backend && COMPOSER_MIRROR_PATH_REPOS=1 composer install --no-dev --optimize-autoloader --no-interaction --no-progress)

echo "==> Staging package contents"
# Only runtime files: tests, tool configs, the lock file, and docs stay out.
mkdir -p "$stage/backend"
cp backend/composer.json "$stage/backend/"
cp backend/bootstrap.php "$stage/backend/"
cp -R backend/bin "$stage/backend/"
cp -R backend/vendor "$stage/backend/"
# KCMS never runs the command-line scripts of its dependencies. Some of
# them do not compile next to each other, such as two scripts declaring
# the same function, and the update check compiles every PHP file of a
# package (ADR 017), so an installation would reject the update.
rm -rf "$stage/backend/vendor/bin"
find "$stage/backend/vendor" -mindepth 3 -maxdepth 3 -type d -name bin -prune -exec rm -rf {} +
removed="\\\$vendorDir \\. '/([^/']+/[^/']+/)?bin/"
if grep -Eq "$removed" "$stage"/backend/vendor/composer/autoload_*.php; then
    echo "error: the autoloader loads files from a removed bin directory:" >&2
    grep -En "$removed" "$stage"/backend/vendor/composer/autoload_*.php >&2
    exit 1
fi
if [ -d backend/src ]; then
    cp -R backend/src "$stage/backend/"
    # The API specs and permission catalogs next to the code are
    # development sources of generated code (ADR 029).
    find "$stage/backend/src" \( -name openapi.yaml -o -name permissions.yaml \) -delete
fi
cp -R backend/migrations "$stage/backend/"
cp -R public "$stage/"
# The paths file belongs to an installation (ADR 019), never to a package.
rm -f "$stage/public/kcms-paths.php"

# ADR 014 rejects archives with symbolic links, so never produce one.
links="$(find "$stage" -type l)"
if [ -n "$links" ]; then
    echo "error: symbolic links cannot be packaged:" >&2
    echo "$links" >&2
    exit 1
fi

# Publisher tooling never ships (ARCH-14).
php tools/release/bin/check-contents.php "$stage"

php tools/release/bin/write-manifest.php --id kcms-core --type core \
    --version "$version" --composer backend/composer.json > "$stage/kcms-package.json"

echo "==> Writing the archive"
# Same sources, version, and source date give a byte-identical archive:
# fixed permissions and timestamps, sorted entries, no extra attributes.
archive="$out/kcms-core-$version.zip"
chmod -R u=rwX,go=rX "$stage"
find "$stage" -exec touch -h -d "@$source_date" {} +
(cd "$stage" && find . -type f | sed 's|^\./||' | LC_ALL=C sort \
    | TZ=UTC zip -X -D -q -@ "$archive")

echo "$archive"
sha256sum "$archive"
