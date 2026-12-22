<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Internal;

use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\EntryFilter;
use Kcms\Features\Activity\Domain\Model\EntryPage;
use Kcms\Features\Activity\Domain\Ports\LogEntries;
use Kcms\Features\Activity\Domain\Ports\ReadChannelsFailure;
use Kcms\Features\Activity\Domain\Ports\ReadEntriesFailure;

/**
 * Pages through the technical log, newest first, reads its newest
 * entries for an export, and lists its channels (ADR 035). Pages go back in time by keyset: the next page starts before
 * the last entry of this one, so entries written meanwhile never shift it.
 */
final readonly class LogService
{
    public const int PAGE_SIZE = 50;

    public function __construct(private LogEntries $entries) {}

    /**
     * @param null|int $before the id the page starts before, or null for the newest entries
     */
    #[\NoDiscard]
    public function readPage(EntryFilter $filter, ?int $before): EntryPage|ReadPageFailure
    {
        // One entry more than a page tells whether an older page exists.
        $entries = $this->entries->read($filter, $before, self::PAGE_SIZE + 1);
        if ($entries instanceof ReadEntriesFailure) {
            return ReadPageFailure::LogUnreadable;
        }
        if (count($entries) <= self::PAGE_SIZE) {
            return new EntryPage($entries, null);
        }
        $page = array_slice($entries, 0, self::PAGE_SIZE);

        return new EntryPage($page, $page[self::PAGE_SIZE - 1]->id);
    }

    /**
     * The newest entries the filter matches, newest first, at most limit
     * of them, such as for an export.
     *
     * @return list<Entry>|ReadNewestFailure
     */
    #[\NoDiscard]
    public function readNewest(EntryFilter $filter, int $limit): array|ReadNewestFailure
    {
        $entries = $this->entries->read($filter, null, $limit);
        if ($entries instanceof ReadEntriesFailure) {
            return ReadNewestFailure::LogUnreadable;
        }

        return $entries;
    }

    /**
     * The channels of the stored entries, from which the channel filter
     * is chosen.
     *
     * @return list<string>|ListChannelsFailure
     */
    #[\NoDiscard]
    public function listChannels(): array|ListChannelsFailure
    {
        $channels = $this->entries->channels();
        if ($channels instanceof ReadChannelsFailure) {
            return ListChannelsFailure::LogUnreadable;
        }

        return $channels;
    }
}
