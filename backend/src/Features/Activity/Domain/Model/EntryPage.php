<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Model;

/**
 * A page of log entries, newest first.
 */
final readonly class EntryPage
{
    /**
     * @param list<Entry> $entries
     * @param null|int    $next    the id to read the next page before, or null if there are no older entries
     */
    public function __construct(
        public array $entries,
        public ?int $next,
    ) {}
}
