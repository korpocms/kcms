<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * A link to follow, shown as a button.
 */
final readonly class LinkState
{
    public function __construct(
        public string $href,
        public string $label,
    ) {}
}
