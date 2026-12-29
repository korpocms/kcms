<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * What visitors see of a published page.
 */
final readonly class PublishedRevision
{
    public function __construct(
        public Slug $slug,
        public bool $isHomepage,
        public Revision $revision,
    ) {}
}
