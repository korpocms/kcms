<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Extensions;

/**
 * A colour of an organization: its name, the stem of the
 * adjective it forms, whether that adjective takes no ending, and its
 * drawing colour in the form #RRGGBB, null while none is set.
 */
final readonly class DirectoryColour
{
    public function __construct(
        public string $id,
        public string $name,
        public string $adjective,
        public bool $invariable,
        public ?string $drawing,
    ) {}
}
