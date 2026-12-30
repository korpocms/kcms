<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An entry of a file to import that changes an organization imported
 * earlier, with the fields whose value changes, such as phone or colours.
 */
final readonly class ImportChangeView
{
    /**
     * @param list<string> $fields
     */
    public function __construct(
        public ImportItemView $item,
        public array $fields,
    ) {}
}
