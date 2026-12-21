<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;

/**
 * The manifest of a package is not a source of trust: its identity, type,
 * version, requirements, and provided contracts must match the signed
 * index entry exactly, or the package is rejected (ADR 014). Fields
 * beyond these belong to the package type and are checked by it.
 */
final class ManifestMatch
{
    private const int FORMAT = 1;

    private function __construct() {}

    /**
     * @param array<mixed> $manifest
     *
     * @throws UpdateRejected
     */
    public static function check(array $manifest, IndexEntry $entry): void
    {
        if (self::FORMAT !== ($manifest['format'] ?? null)) {
            throw new UpdateRejected(sprintf('The manifest format must be %d.', self::FORMAT));
        }
        foreach (['id' => $entry->id, 'type' => $entry->type->value, 'version' => $entry->version] as $field => $expected) {
            if (($manifest[$field] ?? null) !== $expected) {
                throw new UpdateRejected(sprintf('The manifest field "%s" does not match the index entry.', $field));
            }
        }

        $requires = $manifest['requires'] ?? null;
        if (!is_array($requires) || !self::sameMap($requires, $entry->requires)) {
            throw new UpdateRejected('The manifest requirements do not match the index entry.');
        }

        $provides = $manifest['provides'] ?? null;
        $contracts = is_array($provides) ? ($provides['contracts'] ?? null) : [];
        if (null !== $provides && (PackageType::Core !== $entry->type || !is_array($provides) || ['contracts'] !== array_keys($provides))) {
            throw new UpdateRejected('Only a core manifest may provide contracts, and only as "provides.contracts".');
        }
        if (!is_array($contracts) || array_values($contracts) !== $contracts || $contracts !== $entry->providedContracts) {
            throw new UpdateRejected('The provided contracts of the manifest do not match the index entry.');
        }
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
