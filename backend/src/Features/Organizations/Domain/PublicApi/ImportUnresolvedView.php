<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * A key that an entry names as its mother or the organization it merged
 * into, which no organization has.
 */
final readonly class ImportUnresolvedView
{
    /**
     * @param 'mergedInto'|'mother' $field
     */
    public function __construct(
        public string $key,
        public string $field,
        public string $missing,
    ) {}
}
