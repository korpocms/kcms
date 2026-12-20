<?php

declare(strict_types=1);

/*
 * Refuses staged package contents that must not be released (ARCH-14).
 *
 * Usage: php check-contents.php <staged package directory>
 * Exits with 1 and lists the problems if the contents are refused.
 */

require_once __DIR__.'/../src/PackageContents.php';

use Kcms\Tools\Release\PackageContents;

$directory = $argv[1] ?? null;
if (!is_string($directory) || isset($argv[2])) {
    fwrite(STDERR, "usage: php check-contents.php <staged package directory>\n");

    exit(2);
}

try {
    $problems = PackageContents::problems($directory);
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}

foreach ($problems as $problem) {
    fwrite(STDERR, "error: {$problem}\n");
}

exit([] === $problems ? 0 : 1);
