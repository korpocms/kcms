<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\DataAccess;

use Kcms\Core\Logging\PublicApi\CreateLogQueryFailure;
use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Logging\PublicApi\ReadLogChannelsFailure;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\EntryFilter;
use Kcms\Features\Activity\Domain\Model\Level;
use Kcms\Features\Activity\Domain\Ports\LogEntries;
use Kcms\Features\Activity\Domain\Ports\ReadChannelsFailure;
use Kcms\Features\Activity\Domain\Ports\ReadEntriesFailure;
use Psr\Log\LoggerInterface;

/**
 * The log entries through the reader of core Logging, which
 * App/Composition passes to the feature (ADR 035).
 */
final readonly class CoreLogEntries implements LogEntries
{
    public function __construct(
        private LogReader $reader,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function read(EntryFilter $filter, ?int $before, int $limit): array|ReadEntriesFailure
    {
        $query = LogQuery::create($filter->minLevel->value, $filter->channel, $filter->from, $filter->to, $filter->correlation, $before, $limit);
        if ($query instanceof CreateLogQueryFailure) {
            throw new Unrecoverable("the levels of the feature are PSR-3 levels and the page size is positive, but the query was refused as {$query->name}");
        }
        $stored = $this->reader->read($query);
        if ($stored instanceof ReadLogFailure) {
            $this->logger->error('Log unreadable', ['failure' => $stored]);

            return ReadEntriesFailure::LogUnreadable;
        }
        $entries = [];
        foreach ($stored as $entry) {
            $level = Level::tryFrom($entry->level);
            if (null === $level) {
                $this->logger->error('Log entry has an unknown level', ['id' => $entry->id]);

                return ReadEntriesFailure::LogUnreadable;
            }
            $entries[] = self::entry($entry, $level);
        }

        return $entries;
    }

    #[\NoDiscard]
    public function channels(): array|ReadChannelsFailure
    {
        $channels = $this->reader->channels();
        if ($channels instanceof ReadLogChannelsFailure) {
            $this->logger->error('Log channels unreadable', ['failure' => $channels]);

            return ReadChannelsFailure::LogUnreadable;
        }

        return $channels;
    }

    private static function entry(StoredLogEntry $entry, Level $level): Entry
    {
        return new Entry($entry->id, $entry->time, $level, $entry->channel, $entry->message, $entry->context, $entry->event, $entry->params, $entry->actor, $entry->correlation, $entry->expiresAt);
    }
}
