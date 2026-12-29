<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A published page that search engines may list.
 */
final readonly class ListedPage
{
    /**
     * @param \DateTimeImmutable $savedAt when the published revision was saved
     */
    public function __construct(
        public string $slug,
        public bool $isHomepage,
        public \DateTimeImmutable $savedAt,
    ) {}
}
