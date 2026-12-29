<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * An entry of the navigation in the header.
 */
final readonly class NavigationItem
{
    /**
     * @param bool $isCurrent whether it leads to the page that shows it
     */
    public function __construct(
        public string $label,
        public string $href,
        public bool $isCurrent,
    ) {}
}
