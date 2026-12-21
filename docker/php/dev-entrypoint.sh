#!/bin/sh
# Development entrypoint of the PHP container. The front controllers find
# the code and the data directory through public/kcms-paths.php (ADR 019),
# which the installer writes in production. The development checkout runs
# from the bind mount, so this writes a paths file for it if there is none:
# code in /var/www/html, data in the installation-storage volume, and the
# release "development", which the updater never replaces.
set -eu

paths_file=/var/www/html/public/kcms-paths.php

if [ ! -e "$paths_file" ]; then
    # The bootstrap require keeps the file safe to run on its own: the
    # ARCH-12 check runs every PHP file in public/ and expects the URL
    # stream wrappers to be removed afterwards.
    if cat > "$paths_file" 2>/dev/null <<'PHP'
<?php

declare(strict_types=1);

// Development paths, written by docker/php/dev-entrypoint.sh. Not committed.

require __DIR__.'/../backend/bootstrap.php';

return [
    'code' => '/var/www/html',
    'data' => '/var/www/html/storage',
    'release' => 'development',
];
PHP
    then
        echo "kcms: wrote $paths_file for the development release" >&2
    else
        echo "kcms: cannot write $paths_file; requests answer 503 until it exists" >&2
    fi
fi

# A fresh checkout has no backend/vendor, and every request would fail
# without it. The frontend container installs its packages the same way.
if [ ! -e /var/www/html/backend/vendor/autoload.php ]; then
    echo "kcms: installing the PHP dependencies of the checkout" >&2
    COMPOSER_ALLOW_SUPERUSER=1 composer install --no-interaction --working-dir=/var/www/html/backend
fi

exec docker-php-entrypoint "$@"
