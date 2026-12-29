<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * An entry of the navigation, which leads to a page or to an external
 * address. Exactly one of the two is set once it is stored.
 */
final readonly class NavigationEntry
{
    public function __construct(
        public string $label,
        public ?string $pageId,
        public ?string $url,
    ) {}
}
