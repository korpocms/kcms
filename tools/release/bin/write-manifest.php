<?php

declare(strict_types=1);

/*
 * Writes the kcms-package.json manifest for a package (ADR 014).
 *
 * Usage: php write-manifest.php --id <id> --type <core|plugin> --version <version> --composer <composer.json>
 * Prints the manifest JSON; requires.php comes from composer.json's require.php.
 */

require_once __DIR__.'/../src/SemVer.php';

require_once __DIR__.'/../src/PackageManifest.php';

use Kcms\Tools\Release\PackageManifest;

$options = getopt('', ['id:', 'type:', 'version:', 'composer:']);
$id = $options['id'] ?? null;
$type = $options['type'] ?? null;
$version = $options['version'] ?? null;
$composer = $options['composer'] ?? null;

if (!is_string($id) || !is_string($type) || !is_string($version) || !is_string($composer)) {
    fwrite(STDERR, "usage: php write-manifest.php --id <id> --type <core|plugin> --version <version> --composer <composer.json>\n");

    exit(2);
}

try {
    echo PackageManifest::fromComposerJson($composer, $id, $type, $version)->toJson();
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}
