<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

/**
 * The colours of an entry of a file to import, by their names as the file
 * writes them: two to four stripes from top to bottom, and the Grund and
 * the Perkussion at the top and the bottom, each null without one. A
 * Perkussion is at both ends or at neither.
 */
final readonly class ImportColours
{
    /**
     * @param list<string> $stripes
     */
    public function __construct(
        public array $stripes,
        public ?string $ground,
        public ?string $percussionTop,
        public ?string $percussionBottom,
    ) {}

    /**
     * Every name the colours use, the repeated ones too.
     *
     * @return list<string>
     */
    public function names(): array
    {
        return array_values(array_filter([...$this->stripes, $this->ground, $this->percussionTop, $this->percussionBottom], is_string(...)));
    }
}
