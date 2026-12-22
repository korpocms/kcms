<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Ports;

use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\EntryFilter;

/**
 * The stored log entries, which the data access layer reads through the
 * core log reader.
 */
interface LogEntries
{
    /**
     * The entries the filter matches, newest first, at most limit of them.
     *
     * @param null|int $before only entries with a smaller id
     *
     * @return list<Entry>|ReadEntriesFailure
     */
    #[\NoDiscard]
    public function read(EntryFilter $filter, ?int $before, int $limit): array|ReadEntriesFailure;

    /**
     * The channels of the stored entries, each once, sorted.
     *
     * @return list<string>|ReadChannelsFailure
     */
    #[\NoDiscard]
    public function channels(): array|ReadChannelsFailure;
}
