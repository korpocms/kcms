<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A page of the activity log, newest first.
 */
final readonly class ActivityPageView
{
    /**
     * @param list<ActivityEntryView> $entries
     * @param null|string             $nextCursor null on the last page
     */
    public function __construct(
        public array $entries,
        public ?string $nextCursor,
    ) {}
}
