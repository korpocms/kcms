<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Features\Files\Domain\Model\ActivityCursor;
use Kcms\Features\Files\Domain\Model\ActivityEntry;

/**
 * A page of the activity log, newest first.
 */
final readonly class ActivityPage
{
    /**
     * @param list<ActivityEntry> $entries
     * @param null|ActivityCursor $next    null on the last page
     */
    public function __construct(
        public array $entries,
        public ?ActivityCursor $next,
    ) {}
}
