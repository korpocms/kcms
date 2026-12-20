<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * One package version listed in a verified repository index (ADR 015).
 */
final readonly class IndexEntry
{
    /**
     * @param array<string, string> $requires          constraints such as ['php' => '>=8.5', 'contract' => '^1.2']
     * @param list<string>          $providedContracts core only: the contract versions it implements
     * @param string                $location          path relative to the index, never absolute or with ".."
     * @param string                $sha256            lowercase hexadecimal digest of the archive
     */
    public function __construct(
        public string $id,
        public PackageType $type,
        public string $version,
        public array $requires,
        public array $providedContracts,
        public string $location,
        public int $size,
        public string $sha256,
    ) {}
}
