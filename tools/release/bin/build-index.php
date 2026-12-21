<?php

declare(strict_types=1);

/*
 * Builds a repository index from the publisher's release records (ADR 015, ADR 016).
 *
 * Usage: php build-index.php --records <dir> --sequence <int> --repository <name>
 *        [--add <entry.json>] [--expires <time>] [--keep-recent <n>]
 * Records: <dir>/<package id>/<version>.json holds one entry per published version,
 * <dir>/sequence the last published sequence (missing means 0). A missing records
 * directory counts as empty. --add adds a new entry; without it the index lists
 * the records only, as when re-signing. --expires sets the time after which
 * installations reject the index, in RFC 3339 UTC such as 2027-01-04T00:00:00Z.
 * --keep-recent lists per package only the newest <n> versions plus the newest
 * release of every major.minor line; without it every version is listed. Prints
 * the index JSON; never writes the records.
 */

require_once __DIR__.'/../src/SemVer.php';

require_once __DIR__.'/../src/PackageManifest.php';

require_once __DIR__.'/../src/PackageEntry.php';

require_once __DIR__.'/../src/Retention.php';

require_once __DIR__.'/../src/RepositoryIndex.php';

use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\RepositoryIndex;

$options = getopt('', ['records:', 'add:', 'sequence:', 'repository:', 'expires:', 'keep-recent:']);
$recordsDir = $options['records'] ?? null;
$addPath = $options['add'] ?? null;
$sequence = $options['sequence'] ?? null;
$repository = $options['repository'] ?? null;
$expires = $options['expires'] ?? null;
$keepRecent = $options['keep-recent'] ?? null;

if (!is_string($recordsDir) || !is_string($sequence) || !is_string($repository)
    || (null !== $addPath && !is_string($addPath))
    || (null !== $expires && !is_string($expires))
    || (null !== $keepRecent && !is_string($keepRecent))) {
    fwrite(STDERR, "usage: php build-index.php --records <dir> --sequence <int> --repository <name> [--add <entry.json>] [--expires <time>] [--keep-recent <n>]\n");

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

function parseKeepRecent(string $value): int
{
    if (1 !== preg_match('/^[1-9][0-9]{0,8}$/D', $value)) {
        throw new InvalidArgumentException("--keep-recent must be a positive integer, got \"{$value}\"");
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

    $new = null === $addPath ? null : PackageEntry::fromArray(readJsonObject($addPath));
    $index = RepositoryIndex::build($repository, $records, $new, parseSequence($sequence, '--sequence'), $previousSequence, $expires, null === $keepRecent ? null : parseKeepRecent($keepRecent));

    echo $index->toJson();
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}
