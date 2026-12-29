<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\PublicApi;

/**
 * A published page as visitors see it.
 */
final readonly class PublishedPage
{
    /**
     * @param bool            $isHomepage whether it is shown at "/" instead of its slug
     * @param list<PageBlock> $blocks
     */
    public function __construct(
        public string $slug,
        public bool $isHomepage,
        public string $title,
        public array $blocks,
    ) {}
}
