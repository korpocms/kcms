<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Model\IndexEntry;

/**
 * The manifest of a package is not a source of trust: its identity, type,
 * version, requirements, and provided contracts must match the signed
 * index entry exactly, or the package is rejected (ADR 014). Fields
 * beyond these belong to the package type and are checked by it.
 */
final class ManifestMatch
{
    public const int FORMAT = 1;

    private function __construct() {}

    /**
     * @param array<mixed> $manifest
     *
     * @return null|CheckManifestFailure null if the manifest matches
     */
    #[\NoDiscard]
    public static function check(array $manifest, IndexEntry $entry): ?CheckManifestFailure
    {
        if (self::FORMAT !== ($manifest['format'] ?? null)) {
            return ManifestMismatch::UnsupportedFormat;
        }
        foreach (['id' => $entry->id, 'type' => $entry->type->value, 'version' => $entry->version] as $field => $expected) {
            if (($manifest[$field] ?? null) !== $expected) {
                return new ManifestFieldMismatch($field);
            }
        }

        $requires = $manifest['requires'] ?? null;
        if (!is_array($requires) || !self::sameMap($requires, $entry->requires)) {
            return ManifestMismatch::RequirementsDiffer;
        }

        $provides = $manifest['provides'] ?? null;
        $contracts = is_array($provides) ? ($provides['contracts'] ?? null) : [];
        if (null !== $provides && (!is_array($provides) || ['contracts'] !== array_keys($provides))) {
            return ManifestMismatch::InvalidProvides;
        }
        if (!is_array($contracts) || array_values($contracts) !== $contracts || $contracts !== $entry->providedContracts) {
            return ManifestMismatch::ContractsDiffer;
        }

        return null;
    }

    /**
     * @param array<mixed>          $actual
     * @param array<string, string> $expected
     */
    private static function sameMap(array $actual, array $expected): bool
    {
        ksort($actual, SORT_STRING);
        ksort($expected, SORT_STRING);

        return $actual === $expected;
    }
}
