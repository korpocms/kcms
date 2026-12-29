<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * Pages show the image in their published or latest revision.
 */
final readonly class DeleteMediaInUse implements DeleteMediaFailure
{
    /**
     * @param non-empty-list<MediaPageView> $pages
     */
    public function __construct(public array $pages) {}
}
