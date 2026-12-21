<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The index belongs to another repository than the source expects.
 */
final readonly class IndexRepositoryMismatch implements VerifyIndexFailure
{
    public function __construct(
        public string $repository,
        public string $expectedRepository,
    ) {}
}
