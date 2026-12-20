<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A repository index whose signature, key version, sequence, repository,
 * and expiry were checked. $trust is the source state to store once the
 * index is used.
 */
final readonly class VerifiedIndex
{
    /**
     * @param list<IndexEntry> $packages
     */
    public function __construct(
        public string $repository,
        public int $sequence,
        public int $keyVersion,
        public ?\DateTimeImmutable $expires,
        public array $packages,
        public SourceTrust $trust,
    ) {}
}
