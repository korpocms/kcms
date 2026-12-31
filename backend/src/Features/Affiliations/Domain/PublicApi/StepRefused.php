<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * One of the steps to save breaks the rules.
 */
final readonly class StepRefused implements SaveFailure
{
    /**
     * @param int $index the position of the step among those given, from 0
     */
    public function __construct(
        public int $index,
        public StepRejection $reason,
    ) {}
}
