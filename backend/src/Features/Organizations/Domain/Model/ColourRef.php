<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * A colour of the palette as an organization's colours use it: its name,
 * such as "Grün", the stem of the adjective it forms, such as "golden"
 * for "Gold", whether that adjective takes no ending, as "rosa" does, and
 * its drawing colour in the form #RRGGBB, null while none is set.
 */
final readonly class ColourRef
{
    public function __construct(
        public string $id,
        public string $name,
        public string $adjective,
        public bool $invariable,
        public ?string $drawing,
    ) {}
}
