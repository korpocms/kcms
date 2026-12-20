<?php

declare(strict_types=1);

/*
 * Builds a repository index from the publisher's release records (ADR 015, ADR 016).
 *
 * Usage: php build-index.php --records <dir> --add <entry.json> --sequence <int> --repository <name> [--expires <time>]
 * Records: <dir>/<package id>/<version>.json holds one entry per published version,
 * <dir>/sequence the last published sequence (missing means 0). A missing records
 * directory counts as empty. --expires sets the time after which installations
 * reject the index, in RFC 3339 UTC such as 2027-01-04T00:00:00Z. Prints the
 * index JSON; never writes the records.
 */

require_once __DIR__.'/../src/SemVer.php';

require_once __DIR__.'/../src/PackageManifest.php';

require_once __DIR__.'/../src/PackageEntry.php';

require_once __DIR__.'/../src/RepositoryIndex.php';

use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\RepositoryIndex;

$options = getopt('', ['records:', 'add:', 'sequence:', 'repository:', 'expires:']);
$recordsDir = $options['records'] ?? null;
$addPath = $options['add'] ?? null;
$sequence = $options['sequence'] ?? null;
$repository = $options['repository'] ?? null;
$expires = $options['expires'] ?? null;

if (!is_string($recordsDir) || !is_string($addPath) || !is_string($sequence) || !is_string($repository) || (null !== $expires && !is_string($expires))) {
    fwrite(STDERR, "usage: php build-index.php --records <dir> --add <entry.json> --sequence <int> --repository <name> [--expires <time>]\n");

    exit(2);
}

/**
 * @return array<mixed>
 */
function readJsonObject(string $path): array
{
    $json = is_file($path) ? file_get_contents($path) : false;

    if (false === $json) {
        throw new InvalidArgumentException("cannot read {$path}");
    }

    try {
        $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        throw new InvalidArgumentException("{$path} is not valid JSON: {$exception->getMessage()}", 0, $exception);
    }

    if (!is_array($data)) {
        throw new InvalidArgumentException("{$path} must contain a JSON object");
    }

    return $data;
}

function parseSequence(string $value, string $source): int
{
    $value = trim($value);

    if (1 !== preg_match('/^[0-9]{1,18}$/D', $value)) {
        throw new InvalidArgumentException("{$source} must be a non-negative integer, got \"{$value}\"");
    }

    return (int) $value;
}

try {
    $records = [];

    foreach (glob($recordsDir.'/*/*.json') ?: [] as $recordPath) {
        $record = PackageEntry::fromArray(readJsonObject($recordPath));
        $expected = $record->id.'/'.$record->version.'.json';

        if (!str_ends_with($recordPath, '/'.$expected)) {
            throw new InvalidArgumentException("{$recordPath} holds {$record->id} {$record->version} and must be named {$expected}");
        }

        $records[] = $record;
    }

    $sequenceFile = $recordsDir.'/sequence';
    $previousSequence = 0;

    if (is_file($sequenceFile)) {
        $contents = file_get_contents($sequenceFile);

        if (false === $contents) {
            throw new InvalidArgumentException("cannot read {$sequenceFile}");
        }

        $previousSequence = parseSequence($contents, $sequenceFile);
    }

    $new = PackageEntry::fromArray(readJsonObject($addPath));
    $index = RepositoryIndex::build($repository, $records, $new, parseSequence($sequence, '--sequence'), $previousSequence, $expires);

    echo $index->toJson();
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}
