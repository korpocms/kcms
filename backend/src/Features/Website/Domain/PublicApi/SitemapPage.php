<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * A page of the sitemap.
 */
final readonly class SitemapPage
{
    /**
     * @param string             $path    such as "/haus"
     * @param \DateTimeImmutable $savedAt when the published revision was saved
     */
    public function __construct(
        public string $path,
        public \DateTimeImmutable $savedAt,
    ) {}
}
