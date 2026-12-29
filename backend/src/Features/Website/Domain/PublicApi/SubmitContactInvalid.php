<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * Values of the form break their rules; nothing was sent.
 */
final readonly class SubmitContactInvalid implements SubmitContactFailure
{
    /**
     * @param list<ContactProblem> $problems
     */
    public function __construct(public array $problems) {}
}
