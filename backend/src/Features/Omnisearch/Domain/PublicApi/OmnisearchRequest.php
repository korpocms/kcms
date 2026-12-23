<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * A global search (PRD 011): the kinds to search, each with its criteria
 * (ADR 042). Several criteria of one kind are OR groups.
 */
final readonly class OmnisearchRequest
{
    /**
     * @param list<KindQuery> $kinds
     */
    public function __construct(public array $kinds) {}
}
