<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * A page of technical log entries, newest first.
 */
final readonly class LogPage
{
    /**
     * @param list<LogEntryView> $entries          at most 50
     * @param null|int           $next             the before of the next page, or null if there are no older entries
     * @param bool               $namesUnavailable whether the names of the users could not be read, so no actor carries one
     */
    public function __construct(
        public array $entries,
        public ?int $next,
        public bool $namesUnavailable,
    ) {}
}
