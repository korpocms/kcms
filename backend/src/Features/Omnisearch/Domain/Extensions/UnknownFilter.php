<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * The source does not understand a filter or date field for the kind,
 * which the query language would have refused; name is its canonical
 * name.
 */
final readonly class UnknownFilter implements SearchSourceFailure
{
    public function __construct(public string $name) {}
}
