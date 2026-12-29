<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * An entry of the navigation that visitors see, with the current address
 * of its page.
 */
final readonly class VisibleEntry
{
    /**
     * @param null|string $slug       the slug of the page, null for an external address
     * @param bool        $isHomepage whether the page is at "/" instead of its slug
     * @param null|string $url        the external address, null for a page
     */
    public function __construct(
        public string $label,
        public ?string $slug,
        public bool $isHomepage,
        public ?string $url,
    ) {}
}
