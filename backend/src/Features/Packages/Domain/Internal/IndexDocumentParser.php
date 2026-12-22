<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Model\IndexEntry;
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
     * @return array{repository: string, sequence: int, expires: ?\DateTimeImmutable, packages: list<IndexEntry>}|ParseIndexFailure
     */
    #[\NoDiscard]
    public function parse(string $bytes): array|ParseIndexFailure
    {
        try {
            $index = json_decode($bytes, false, self::MAX_DEPTH, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return IndexMalformed::NotJson;
        }
        if (!$index instanceof \stdClass) {
            return IndexMalformed::NotObject;
        }

        $fields = get_object_vars($index);
        if (self::FORMAT !== ($fields['format'] ?? null)) {
            return IndexMalformed::UnsupportedFormat;
        }
        $wrongFields = self::checkFields($fields, self::INDEX_FIELDS, self::INDEX_OPTIONAL_FIELDS, null);
        if (null !== $wrongFields) {
            return $wrongFields;
        }

        $repository = $fields['repository'];
        if (!is_string($repository) || '' === trim($repository)) {
            return IndexMalformed::InvalidRepository;
        }
        $sequence = $fields['sequence'];
        if (!is_int($sequence) || $sequence <= 0) {
            return IndexMalformed::InvalidSequence;
        }
        $packages = $fields['packages'];
        if (!is_array($packages) || !array_is_list($packages)) {
            return IndexMalformed::PackagesNotList;
        }

        $entries = [];
        foreach ($packages as $position => $package) {
            $entry = $this->entry($package, $position);
            if ($entry instanceof ParseIndexFailure) {
                return $entry;
            }
            foreach ($entry as $installable) {
                $entries[$position] = $installable;
            }
        }
        $duplicate = self::findDuplicate($entries);
        if (null !== $duplicate) {
            return $duplicate;
        }

        $expires = null;
        if (array_key_exists('expires', $fields)) {
            $expires = self::utcTime($fields['expires']);
            if (null === $expires) {
                return IndexMalformed::InvalidExpiry;
            }
        }

        return [
            'repository' => $repository,
            'sequence' => $sequence,
            'expires' => $expires,
            'packages' => array_values($entries),
        ];
    }

    /**
     * @return list<IndexEntry>|ParseIndexFailure the entry, or none for a type this application does not install
     */
    #[\NoDiscard]
    private function entry(mixed $package, int $position): array|ParseIndexFailure
    {
        if (!$package instanceof \stdClass) {
            return new IndexPackageMalformed(IndexPackageDefect::NotObject, $position);
        }
        $fields = get_object_vars($package);
        $wrongFields = self::checkFields($fields, self::ENTRY_FIELDS, self::ENTRY_OPTIONAL_FIELDS, $position);
        if (null !== $wrongFields) {
            return $wrongFields;
        }

        $id = $fields['id'];
        if (!is_string($id) || 1 !== preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D', $id)) {
            return new IndexPackageMalformed(IndexPackageDefect::InvalidId, $position);
        }
        $type = is_string($fields['type']) ? PackageType::tryFrom($fields['type']) : null;
        $skipped = in_array($fields['type'], self::SKIPPED_TYPES, true);
        if (null === $type && !$skipped) {
            return new IndexPackageMalformed(IndexPackageDefect::UnknownType, $position, $id);
        }
        $version = $fields['version'];
        if (!is_string($version) || !SemanticVersion::isValid($version)) {
            return new IndexPackageMalformed(IndexPackageDefect::InvalidVersion, $position, $id);
        }
        $location = $fields['location'];
        if (!is_string($location) || !self::isSafeLocation($location)) {
            return new IndexPackageMalformed(IndexPackageDefect::UnsafeLocation, $position, $id, $version);
        }
        $size = $fields['size'];
        if (!is_int($size) || $size <= 0) {
            return new IndexPackageMalformed(IndexPackageDefect::InvalidSize, $position, $id, $version);
        }
        $sha256 = $fields['sha256'];
        if (!is_string($sha256) || 1 !== preg_match('/^[0-9a-f]{64}$/D', $sha256)) {
            return new IndexPackageMalformed(IndexPackageDefect::InvalidDigest, $position, $id, $version);
        }

        $providedContracts = array_key_exists('provides', $fields) ? self::providedContracts($fields['provides']) : [];
        if ($providedContracts instanceof IndexPackageDefect) {
            return new IndexPackageMalformed($providedContracts, $position, $id, $version);
        }
        if ([] !== $providedContracts && null === $type) {
            return new IndexPackageMalformed(IndexPackageDefect::ContractsNotFromCore, $position, $id, $version);
        }
        $requires = self::requires($fields['requires']);
        if ($requires instanceof IndexPackageDefect) {
            return new IndexPackageMalformed($requires, $position, $id, $version);
        }

        return null === $type ? [] : [new IndexEntry($id, $type, $version, $requires, $providedContracts, $location, $size, $sha256)];
    }

    /**
     * @return array<string, string>|IndexPackageDefect
     */
    private static function requires(mixed $requires): array|IndexPackageDefect
    {
        if (!$requires instanceof \stdClass) {
            return IndexPackageDefect::RequiresNotObject;
        }

        $result = [];
        foreach (get_object_vars($requires) as $name => $constraint) {
            if (!is_string($name) || '' === $name || !is_string($constraint) || '' === $constraint) {
                return IndexPackageDefect::InvalidRequirement;
            }
            $result[$name] = $constraint;
        }

        return $result;
    }

    /**
     * @return IndexPackageDefect|list<string>
     */
    private static function providedContracts(mixed $provides): array|IndexPackageDefect
    {
        $fields = $provides instanceof \stdClass ? get_object_vars($provides) : null;
        $contracts = $fields['contracts'] ?? null;
        if (null === $fields || ['contracts'] !== array_keys($fields) || !is_array($contracts) || !array_is_list($contracts)) {
            return IndexPackageDefect::InvalidProvides;
        }

        $result = [];
        foreach ($contracts as $contract) {
            if (!is_string($contract) || !SemanticVersion::isValid($contract)) {
                return IndexPackageDefect::InvalidProvidedContract;
            }
            $result[] = $contract;
        }
        if (count(array_unique($result)) !== count($result)) {
            return IndexPackageDefect::DuplicateProvidedContract;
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

    private static function utcTime(mixed $value): ?\DateTimeImmutable
    {
        $time = is_string($value)
            ? \DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s\Z', $value, new \DateTimeZone('UTC'))
            : false;
        if (false === $time || $time->format('Y-m-d\TH:i:s\Z') !== $value) {
            return null;
        }

        return $time;
    }

    /**
     * Versions of one package must differ in precedence, or nobody could
     * tell which is newer.
     *
     * @param array<int, IndexEntry> $entries by position in the index
     */
    #[\NoDiscard]
    private static function findDuplicate(array $entries): ?IndexPackageMalformed
    {
        $versionsById = [];
        foreach ($entries as $position => $entry) {
            $version = SemanticVersion::ofChecked($entry->version);
            foreach ($versionsById[$entry->id] ?? [] as $seen) {
                if (0 === $seen->compareTo($version)) {
                    return new IndexPackageMalformed(IndexPackageDefect::DuplicateVersion, $position, $entry->id, $entry->version);
                }
            }
            $versionsById[$entry->id][] = $version;
        }

        return null;
    }

    /**
     * @param array<array-key, mixed> $fields
     * @param list<string>            $required
     * @param list<string>            $optional
     * @param null|int                $package  the position of the package, null for the index itself
     */
    #[\NoDiscard]
    private static function checkFields(array $fields, array $required, array $optional, ?int $package): ?IndexFieldsMalformed
    {
        $names = array_map(strval(...), array_keys($fields));
        $missing = array_values(array_diff($required, $names));
        $unknown = array_values(array_diff($names, $required, $optional));
        if ([] !== $missing || [] !== $unknown) {
            return new IndexFieldsMalformed($package, $missing, $unknown);
        }

        return null;
    }
}
