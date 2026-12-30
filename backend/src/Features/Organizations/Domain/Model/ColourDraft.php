<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * A colour of the palette as it is saved: its name, the other spellings
 * that mean it, the stem of its adjective, whether that adjective takes
 * no ending, and its drawing colour, null while none is set.
 */
final readonly class ColourDraft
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
