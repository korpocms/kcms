<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * A colour of the palette as its management shows it: its name, the
 * other spellings that mean it, the stem of the adjective it forms,
 * whether that adjective takes no ending, its drawing colour in the form
 * #RRGGBB, null while none is set, and how many organizations use it as
 * a stripe, Grund, or Perkussion.
 */
final readonly class PaletteColourView
{
    /**
     * @param list<string> $aliases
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
