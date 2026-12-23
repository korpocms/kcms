<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * The global search needs a session (ADR 043); the principal is
 * anonymous when it is true.
 */
final readonly class QueryDenied implements QueryFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
