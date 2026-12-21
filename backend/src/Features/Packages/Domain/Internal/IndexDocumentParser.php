<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\IndexRejected;
use Kcms\Features\Packages\Domain\Model\IndexRejection;
use Kcms\Features\Packages\Domain\Model\PackageType;

/**
 * Parses the bytes of a repository index (ADR 015) strictly: unknown fields,
 * wrong types, and unsafe archive locations are rejected. Only
 * SignedIndexVerifier calls it, after the signature has been verified.
 *
 * The index format follows tools/release: format, repository, sequence,
 * optional expires in RFC 3339 UTC (YYYY-MM-DDTHH:MM:SSZ), and packages.
 * Entries of the types the format knows but this application does not
 * install, such as the deferred plugins, are checked like any other and
 * then left out.
 */
final class IndexDocumentParser
{
    public const int FORMAT = 1;

    /** Root, packages, entry, provides, contracts, and their values. */
    private const int MAX_DEPTH = 6;

    private const array INDEX_FIELDS = ['format', 'repository', 'sequence', 'packages'];

    private const array INDEX_OPTIONAL_FIELDS = ['expires'];

    private const array ENTRY_FIELDS = ['id', 'type', 'version', 'requires', 'location', 'size', 'sha256'];

    private const array ENTRY_OPTIONAL_FIELDS = ['provides'];

    /** Types of the index format that this application does not install. */
    private const array SKIPPED_TYPES = ['plugin'];

    /**
     * @return array{repository: string, sequence: int, expires: ?\DateTimeImmutable, packages: list<IndexEntry>}
     *
     * @throws IndexRejected
     */
    public function parse(string $bytes): array
    {
        try {
            $index = json_decode($bytes, false, self::MAX_DEPTH, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw self::malformed('The index is not valid JSON: %s', $e->getMessage());
        }
        if (!$index instanceof \stdClass) {
            throw self::malformed('The index must be a JSON object.');
        }

        $fields = get_object_vars($index);
        if (self::FORMAT !== ($fields['format'] ?? null)) {
            throw new IndexRejected(IndexRejection::UnsupportedIndexFormat, sprintf('The index format must be %d.', self::FORMAT));
        }
        self::requireFields($fields, self::INDEX_FIELDS, self::INDEX_OPTIONAL_FIELDS, 'index');

        $repository = $fields['repository'];
        if (!is_string($repository) || '' === trim($repository)) {
            throw self::malformed('The repository must be a non-empty string.');
        }
        $sequence = $fields['sequence'];
        if (!is_int($sequence) || $sequence <= 0) {
            throw self::malformed('The sequence must be a positive integer.');
        }
        $packages = $fields['packages'];
        if (!is_array($packages) || !array_is_list($packages)) {
            throw self::malformed('The packages must be a list.');
        }

        $entries = [];
        foreach ($packages as $position => $package) {
            $entry = $this->entry($package, $position);
            if (null !== $entry) {
                $entries[] = $entry;
            }
        }
        self::rejectDuplicates($entries);

        return [
            'repository' => $repository,
            'sequence' => $sequence,
            'expires' => array_key_exists('expires', $fields) ? self::utcTime($fields['expires']) : null,
            'packages' => $entries,
        ];
    }

    /**
     * @return null|IndexEntry null for a type this application does not install
     *
     * @throws IndexRejected
     */
    private function entry(mixed $package, int $position): ?IndexEntry
    {
        if (!$package instanceof \stdClass) {
            throw self::malformed('Package %d must be a JSON object.', $position);
        }
        $fields = get_object_vars($package);
        self::requireFields($fields, self::ENTRY_FIELDS, self::ENTRY_OPTIONAL_FIELDS, 'package '.$position);

        $id = $fields['id'];
        if (!is_string($id) || 1 !== preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D', $id)) {
            throw self::malformed('Package %d has an invalid id.', $position);
        }
        $type = is_string($fields['type']) ? PackageType::tryFrom($fields['type']) : null;
        $skipped = in_array($fields['type'], self::SKIPPED_TYPES, true);
        if (null === $type && !$skipped) {
            throw self::malformed('Package %s has an unknown type.', $id);
        }
        $version = $fields['version'];
        if (!is_string($version) || !SemanticVersion::isValid($version)) {
            throw self::malformed('Package %s has a version that is not SemVer 2.0.', $id);
        }
        $location = $fields['location'];
        if (!is_string($location) || !self::isSafeLocation($location)) {
            throw self::malformed('Package %s %s must have a relative location without ".." segments.', $id, $version);
        }
        $size = $fields['size'];
        if (!is_int($size) || $size <= 0) {
            throw self::malformed('Package %s %s must have a positive integer size.', $id, $version);
        }
        $sha256 = $fields['sha256'];
        if (!is_string($sha256) || 1 !== preg_match('/^[0-9a-f]{64}$/D', $sha256)) {
            throw self::malformed('Package %s %s must have a lowercase hexadecimal SHA-256 digest.', $id, $version);
        }

        $providedContracts = array_key_exists('provides', $fields) ? self::providedContracts($fields['provides'], $id) : [];
        if ([] !== $providedContracts && null === $type) {
            throw self::malformed('Package %s is not core and cannot provide contracts.', $id);
        }
        $requires = self::requires($fields['requires'], $id);

        return null === $type ? null : new IndexEntry($id, $type, $version, $requires, $providedContracts, $location, $size, $sha256);
    }

    /**
     * @return array<string, string>
     *
     * @throws IndexRejected
     */
    private static function requires(mixed $requires, string $id): array
    {
        if (!$requires instanceof \stdClass) {
            throw self::malformed('Package %s must have a "requires" object.', $id);
        }

        $result = [];
        foreach (get_object_vars($requires) as $name => $constraint) {
            if (!is_string($name) || '' === $name || !is_string($constraint) || '' === $constraint) {
                throw self::malformed('Package %s must map requirement names to constraint strings.', $id);
            }
            $result[$name] = $constraint;
        }

        return $result;
    }

    /**
     * @return list<string>
     *
     * @throws IndexRejected
     */
    private static function providedContracts(mixed $provides, string $id): array
    {
        $fields = $provides instanceof \stdClass ? get_object_vars($provides) : null;
        $contracts = $fields['contracts'] ?? null;
        if (null === $fields || ['contracts'] !== array_keys($fields) || !is_array($contracts) || !array_is_list($contracts)) {
            throw self::malformed('Package %s must have a "provides" object with only a "contracts" list.', $id);
        }

        $result = [];
        foreach ($contracts as $contract) {
            if (!is_string($contract) || !SemanticVersion::isValid($contract)) {
                throw self::malformed('Package %s lists a provided contract that is not SemVer 2.0.', $id);
            }
            $result[] = $contract;
        }
        if (count(array_unique($result)) !== count($result)) {
            throw self::malformed('Package %s lists a provided contract twice.', $id);
        }

        return $result;
    }

    private static function isSafeLocation(string $location): bool
    {
        return '' !== $location
            && !str_starts_with($location, '/')
            && !str_contains($location, '\\')
            && !in_array('..', explode('/', $location), true)
            && 1 !== preg_match('/^[a-zA-Z][a-zA-Z0-9+.-]*:/', $location)
            && 1 !== preg_match('/[\x00-\x1F\x7F]/', $location);
    }

    /**
     * @throws IndexRejected
     */
    private static function utcTime(mixed $value): \DateTimeImmutable
    {
        $time = is_string($value)
            ? \DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s\Z', $value, new \DateTimeZone('UTC'))
            : false;
        if (false === $time || $time->format('Y-m-d\TH:i:s\Z') !== $value) {
            throw self::malformed('The expiry must be an RFC 3339 UTC time such as 2027-01-04T00:00:00Z.');
        }

        return $time;
    }

    /**
     * Versions of one package must differ in precedence, or nobody could
     * tell which is newer.
     *
     * @param list<IndexEntry> $entries
     *
     * @throws IndexRejected
     */
    private static function rejectDuplicates(array $entries): void
    {
        $versionsById = [];
        foreach ($entries as $entry) {
            $version = SemanticVersion::parse($entry->version);
            foreach ($versionsById[$entry->id] ?? [] as $seen) {
                if (0 === $seen->compareTo($version)) {
                    throw self::malformed('Package %s %s is listed twice.', $entry->id, $entry->version);
                }
            }
            $versionsById[$entry->id][] = $version;
        }
    }

    /**
     * @param array<array-key, mixed> $fields
     * @param list<string>            $required
     * @param list<string>            $optional
     *
     * @throws IndexRejected
     */
    private static function requireFields(array $fields, array $required, array $optional, string $label): void
    {
        $names = array_map(strval(...), array_keys($fields));
        $missing = array_diff($required, $names);
        if ([] !== $missing) {
            throw self::malformed('The %s is missing: %s.', $label, implode(', ', $missing));
        }
        $unknown = array_diff($names, $required, $optional);
        if ([] !== $unknown) {
            throw self::malformed('The %s has unknown fields: %s.', $label, implode(', ', $unknown));
        }
    }

    private static function malformed(string $format, int|string ...$values): IndexRejected
    {
        return new IndexRejected(IndexRejection::MalformedIndex, sprintf($format, ...$values));
    }
}
