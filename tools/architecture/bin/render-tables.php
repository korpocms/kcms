<?php

declare(strict_types=1);

/*
 * Regenerates the dependency tables of ADR 026 from dependencies.json. It
 * rewrites only the block between the generated:dependency-tables markers.
 *
 * Usage, from the repository root (the php service mounts docs/ read-only,
 * so the repository is mounted again at /repo):
 *   docker compose run --rm --no-deps -v "$PWD:/repo" -w /repo php php tools/architecture/bin/render-tables.php
 * Requires the dev dependencies in backend/vendor (composer install).
 */

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\TableRenderer;

$root = dirname(__DIR__, 3);

require $root.'/backend/vendor/autoload.php';

if (isset($argv[1])) {
    fwrite(STDERR, "usage: php tools/architecture/bin/render-tables.php\nfrom the repository root: ".TableRenderer::COMMAND."\n");

    exit(2);
}

$adrPath = $root.'/'.TableRenderer::ADR;

try {
    $tables = TableRenderer::render(AllowList::fromFile($root.'/'.TableRenderer::ALLOW_LIST));
    $markdown = file_get_contents($adrPath);
    if (false === $markdown) {
        throw new InvalidArgumentException(sprintf('Cannot read %s.', TableRenderer::ADR));
    }
    $updated = TableRenderer::block()->replace($markdown, $tables);
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}

if ($updated === $markdown) {
    echo TableRenderer::ADR." is current\n";

    exit(0);
}
if (false === file_put_contents($adrPath, $updated)) {
    fwrite(STDERR, sprintf("error: cannot write %s\n", TableRenderer::ADR));

    exit(1);
}
echo 'Updated '.TableRenderer::ADR."\n";
