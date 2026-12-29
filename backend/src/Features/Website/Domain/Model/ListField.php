<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * Entries that repeat the same fields in an order of the author's choice,
 * such as the images of a gallery. The value is a list with the values of
 * each entry by the name of their field.
 */
final readonly class ListField implements Field
{
    public bool $isRequired;

    /**
     * @param string      $entryLabel names one entry in the editor, such as "Bild"
     * @param list<Field> $fields     the fields of each entry; none is a list
     */
    public function __construct(
        public string $name,
        public string $label,
        public string $entryLabel,
        public array $fields,
        public int $minEntries,
        public int $maxEntries,
    ) {
        $this->isRequired = $minEntries > 0;
    }
}
