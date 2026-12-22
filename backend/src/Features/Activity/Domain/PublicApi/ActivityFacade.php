<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Activity\Domain\Extensions\UserNames;
use Kcms\Features\Activity\Domain\Internal\Assembly\ActivityAssembly;
use Kcms\Features\Activity\Domain\Internal\ListChannelsFailure;
use Kcms\Features\Activity\Domain\Internal\ReadNewestFailure;
use Kcms\Features\Activity\Domain\Internal\ReadPageFailure;
use Kcms\Features\Activity\Domain\Internal\ResolveNamesFailure;
use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\EntryFilter;
use Kcms\Features\Activity\Domain\Model\Level;
use Psr\Log\LoggerInterface;

/**
 * The log of ADR 035 for administrators: the technical view, which lists
 * the stored entries for troubleshooting, and its export as a file.
 * Entries are read through the reader of core Logging that
 * App/Composition passes in, and the names of the users who caused them
 * through UserNames when they are shown.
 */
final class ActivityFacade
{
    private ?ActivityAssembly $assembly = null;

    /**
     * @param UserNames $userNames the names of the users who caused entries, from the feature that owns accounts
     */
    public function __construct(
        private readonly LogReader $reader,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly UserNames $userNames,
        private readonly Clock $clock,
    ) {}

    /**
     * A page of the technical log, newest first, at most 50 entries. The
     * next page starts before next of this one. Each actor carries the
     * name of the user; if the names cannot be read, the page comes
     * without them and says so, because the log must stay readable.
     *
     * @param null|int $before the id the page starts before, or null for the newest entries
     */
    #[\NoDiscard]
    public function log(LogFilter $filter, ?int $before): LogFailure|LogPage
    {
        $denied = $this->security->require(ActivityPermission::ReadLog);
        if (null !== $denied) {
            return new LogDenied($denied->principalIsAnonymous);
        }
        $page = $this->assembly()->log()->readPage(self::entryFilter($filter), $before);
        if ($page instanceof ReadPageFailure) {
            return match ($page) {
                ReadPageFailure::LogUnreadable => LogUnavailable::LogUnreadable,
            };
        }

        $names = $this->actorNames($page->entries);

        return new LogPage(array_map(static fn (Entry $entry): LogEntryView => self::view($entry, $names ?? []), $page->entries), $page->next, null === $names);
    }

    /**
     * The entries the filter matches as a JSON Lines file, newest first:
     * at most 10,000 entries and 20 MiB. Users appear by their ID only,
     * never by name. If a limit leaves out older entries, cutOffAt names
     * the time of the oldest entry in the file.
     */
    #[\NoDiscard]
    public function export(LogFilter $filter): ExportFailure|LogExport
    {
        $denied = $this->security->require(ActivityPermission::ReadLog);
        if (null !== $denied) {
            return new ExportDenied($denied->principalIsAnonymous);
        }
        $writer = $this->assembly()->jsonLines();
        $entries = $this->assembly()->log()->readNewest(self::entryFilter($filter), $writer->readLimit());
        if ($entries instanceof ReadNewestFailure) {
            return match ($entries) {
                ReadNewestFailure::LogUnreadable => ExportUnavailable::LogUnreadable,
            };
        }
        $body = $writer->write($entries);

        return new LogExport(
            $this->exportFileName($filter, $body->oldest),
            $body->lines,
            $body->cut ? $body->oldest : null,
        );
    }

    /**
     * The channels of the stored entries, each once, sorted: the choices
     * of the channel filter.
     *
     * @return ChannelsFailure|list<string>
     */
    #[\NoDiscard]
    public function channels(): array|ChannelsFailure
    {
        $denied = $this->security->require(ActivityPermission::ReadLog);
        if (null !== $denied) {
            return new ChannelsDenied($denied->principalIsAnonymous);
        }
        $channels = $this->assembly()->log()->listChannels();
        if ($channels instanceof ListChannelsFailure) {
            return match ($channels) {
                ListChannelsFailure::LogUnreadable => ChannelsUnavailable::LogUnreadable,
            };
        }

        return $channels;
    }

    private static function entryFilter(LogFilter $filter): EntryFilter
    {
        return new EntryFilter(self::level($filter->minLevel), $filter->channel, $filter->from, $filter->to, $filter->correlation);
    }

    /**
     * The name of an export file, kcms-log-<from>-<to>.jsonl, with the
     * days of the instance's time zone as YYYYMMDD: from is the start of
     * the filter or else the day of the oldest entry in the file, to the
     * last day the filter includes or else today.
     */
    private function exportFileName(LogFilter $filter, ?\DateTimeImmutable $oldest): string
    {
        $zone = InstanceTimeZone::zone();
        // The filter's to is the first time no longer included, the start
        // of the day after the last one.
        $to = null === $filter->to ? $this->clock->now() : $filter->to->setTimezone($zone)->modify('-1 day');
        $from = $filter->from ?? $oldest ?? $to;

        return sprintf('kcms-log-%s-%s.jsonl', $from->setTimezone($zone)->format('Ymd'), $to->setTimezone($zone)->format('Ymd'));
    }

    private static function level(LogLevel $level): Level
    {
        return match ($level) {
            LogLevel::Emergency => Level::Emergency,
            LogLevel::Alert => Level::Alert,
            LogLevel::Critical => Level::Critical,
            LogLevel::Error => Level::Error,
            LogLevel::Warning => Level::Warning,
            LogLevel::Notice => Level::Notice,
            LogLevel::Info => Level::Info,
            LogLevel::Debug => Level::Debug,
        };
    }

    /**
     * The names of the actors of the entries, by user ID, or null if they
     * cannot be read; that failure is also logged.
     *
     * @param list<Entry> $entries
     *
     * @return null|array<string, string>
     */
    private function actorNames(array $entries): ?array
    {
        $actors = array_values(array_filter(array_map(static fn (Entry $entry): ?string => $entry->actor, $entries), static fn (?string $actor): bool => null !== $actor));
        $names = $this->assembly()->actorNames()->resolve($actors);
        if ($names instanceof ResolveNamesFailure) {
            $this->logger->warning('Actor names not resolved', ['failure' => $names]);

            return null;
        }

        return $names;
    }

    /**
     * @param array<string, string> $names the names of the actors, by user ID
     */
    private static function view(Entry $entry, array $names): LogEntryView
    {
        return new LogEntryView(
            $entry->id,
            $entry->time,
            match ($entry->level) {
                Level::Emergency => LogLevel::Emergency,
                Level::Alert => LogLevel::Alert,
                Level::Critical => LogLevel::Critical,
                Level::Error => LogLevel::Error,
                Level::Warning => LogLevel::Warning,
                Level::Notice => LogLevel::Notice,
                Level::Info => LogLevel::Info,
                Level::Debug => LogLevel::Debug,
            },
            $entry->channel,
            $entry->message,
            $entry->context,
            $entry->event,
            $entry->params,
            null === $entry->actor ? null : new Actor($entry->actor, $names[$entry->actor] ?? null),
            $entry->correlation,
            $entry->expiresAt,
        );
    }

    private function assembly(): ActivityAssembly
    {
        return $this->assembly ??= new ActivityAssembly($this->reader, $this->logger, $this->userNames);
    }
}
