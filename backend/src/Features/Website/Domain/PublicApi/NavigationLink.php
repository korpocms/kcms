<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * An entry of the navigation as visitors see it.
 */
final readonly class NavigationLink
{
    /**
     * @param string $href the path of a page of this site, or an external address
     */
    public function __construct(
        public string $label,
        public string $href,
    ) {}
}
