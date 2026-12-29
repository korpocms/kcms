<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * An entry of the navigation in its editor. It leads to a page or to an
 * external address; the other one is null.
 */
final readonly class NavigationEntryView
{
    public function __construct(
        public string $label,
        public ?string $pageId,
        public ?string $url,
    ) {}
}
