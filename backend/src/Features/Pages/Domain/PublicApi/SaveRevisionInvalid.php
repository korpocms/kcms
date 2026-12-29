<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\PublicApi;

/**
 * The title or values of blocks break their rules; nothing was saved.
 */
final readonly class SaveRevisionInvalid implements SaveRevisionFailure
{
    /**
     * @param list<RevisionProblem> $problems
     */
    public function __construct(public array $problems) {}
}
