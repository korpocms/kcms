<?php

declare(strict_types=1);

/*
 * Builds the repository index entry for a package archive (ADR 015).
 *
 * Usage: php make-entry.php --archive <zip> [--location <relative path>]
 * Reads the manifest from the archive itself, so entry and manifest always
 * match, and adds the archive's location, size, and SHA-256 digest.
 * The location defaults to packages/<id>/<archive file name>.
 */

require_once __DIR__.'/../src/SemVer.php';

require_once __DIR__.'/../src/PackageManifest.php';

require_once __DIR__.'/../src/PackageEntry.php';

use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\PackageManifest;

$options = getopt('', ['archive:', 'location:']);
$archive = $options['archive'] ?? null;
$location = $options['location'] ?? null;

if (!is_string($archive) || (null !== $location && !is_string($location))) {
    fwrite(STDERR, "usage: php make-entry.php --archive <zip> [--location <relative path>]\n");

    exit(2);
}

try {
    $manifest = PackageManifest::fromArchive($archive);
    $size = filesize($archive);
    $sha256 = hash_file('sha256', $archive);

    if (false === $size || false === $sha256) {
        throw new InvalidArgumentException("cannot read archive: {$archive}");
    }

    $location ??= 'packages/'.$manifest->id.'/'.basename($archive);
    $entry = PackageEntry::fromManifest($manifest, $location, $size, $sha256);

    $data = $entry->toArray();
    $data['requires'] = (object) $data['requires'];

    echo json_encode(
        $data,
        JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
    )."\n";
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}
