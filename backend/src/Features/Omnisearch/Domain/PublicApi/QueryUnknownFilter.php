<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * A filter or date field that the kind does not understand, which the
 * query language would have refused (ADR 043).
 */
final readonly class QueryUnknownFilter implements QueryFailure
{
    public function __construct(
        public ResultKind $kind,
        public string $name,
    ) {}
}
