<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An entry of a file to import that takes over an organization without a
 * source, with the fields that hold a value the file clears.
 */
final readonly class ImportTakeoverView
{
    /**
     * @param list<string> $cleared
     */
    public function __construct(
        public ImportItemView $item,
        public array $cleared,
    ) {}
}
