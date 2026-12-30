<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * A colour of the palette (PRD 015): its name, the other spellings that
 * mean it, the stem of the adjective it forms, whether that adjective
 * takes no ending, its drawing colour in the form #RRGGBB, null while
 * none is set, and how many organizations use it as a stripe, Grund, or
 * Perkussion.
 */
final readonly class PaletteColour
{
    /**
     * @param list<string> $aliases by spelling
     */
    public function __construct(
        public string $id,
        public string $name,
        public array $aliases,
        public string $adjective,
        public bool $invariable,
        public ?string $drawing,
        public int $usage,
    ) {}
}
