<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\ContactMessageProblem;

final readonly class SubmitInvalid implements SubmitFailure
{
    /**
     * @param non-empty-list<ContactMessageProblem> $problems
     */
    public function __construct(public array $problems) {}
}
