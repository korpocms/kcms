<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The index is older than one already accepted for the source.
 */
final readonly class IndexSequenceRollback implements VerifyIndexFailure
{
    public function __construct(
        public int $sequence,
        public int $acceptedSequence,
    ) {}
}
