<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * A colour of the palette as a caller saves it: its name, the other
 * spellings that mean it, the stem of its adjective, whether that
 * adjective takes no ending, and its drawing colour as #RRGGBB, null or
 * empty while none is set.
 */
final readonly class ColourInput
{
    /**
     * @param list<string> $aliases
     */
    public function __construct(
        public string $name,
        public array $aliases,
        public string $adjective,
        public bool $invariable,
        public ?string $drawing,
    ) {}
}
