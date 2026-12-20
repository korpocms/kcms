<?php

declare(strict_types=1);

/*
 * Writes the kcms-package.json manifest for a package (ADR 014).
 *
 * Usage: php write-manifest.php --id <id> --type <core|plugin> --version <version> --composer <composer.json>
 *        [--requires-contract <constraint>] [--provides-contract <version>]...
 * Prints the manifest JSON; requires.php comes from composer.json's require.php.
 * Plugins state the contract they need with --requires-contract, such as ^1.2;
 * core packages list each contract version they implement with --provides-contract.
 */

require_once __DIR__.'/../src/SemVer.php';

require_once __DIR__.'/../src/PackageManifest.php';

use Kcms\Tools\Release\PackageManifest;

$options = getopt('', ['id:', 'type:', 'version:', 'composer:', 'requires-contract:', 'provides-contract:']);
$id = $options['id'] ?? null;
$type = $options['type'] ?? null;
$version = $options['version'] ?? null;
$composer = $options['composer'] ?? null;
$requiresContract = $options['requires-contract'] ?? null;
$providesContract = $options['provides-contract'] ?? [];
$providedContracts = is_string($providesContract) ? [$providesContract] : $providesContract;

if (!is_string($id) || !is_string($type) || !is_string($version) || !is_string($composer)
    || (null !== $requiresContract && !is_string($requiresContract)) || !is_array($providedContracts)) {
    fwrite(STDERR, "usage: php write-manifest.php --id <id> --type <core|plugin> --version <version> --composer <composer.json> [--requires-contract <constraint>] [--provides-contract <version>]...\n");

    exit(2);
}

$providedContracts = array_values(array_filter($providedContracts, is_string(...)));
$extraRequires = null === $requiresContract ? [] : ['contract' => $requiresContract];

try {
    echo PackageManifest::fromComposerJson($composer, $id, $type, $version, $extraRequires, $providedContracts)->toJson();
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}
