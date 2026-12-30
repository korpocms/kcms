<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

/**
 * A key of another organization that an entry names as its mother or the
 * organization it merged into, which neither the file nor the
 * organizations imported earlier from its source have.
 */
final readonly class ImportUnresolved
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
