<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * The value of a link field, as stored: it leads to a page, which may be
 * deleted, or to another address, or nowhere while it is empty.
 */
final readonly class LinkValue
{
    public function __construct(
        public string $label,
        public ?string $pageId,
        public ?string $url,
    ) {}
}
