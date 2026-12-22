<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Activity\Domain\Internal\Assembly\ActivityAssembly;
use Kcms\Features\Activity\Domain\Internal\ListChannelsFailure;
use Kcms\Features\Activity\Domain\Internal\ReadPageFailure;
use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\EntryFilter;
use Kcms\Features\Activity\Domain\Model\Level;
use Psr\Log\LoggerInterface;

/**
 * The log of ADR 035 for administrators: the technical view, which lists
 * the stored entries for troubleshooting. Entries are read through the
 * reader of core Logging that App/Composition passes in.
 */
final class ActivityFacade
{
    private ?ActivityAssembly $assembly = null;

    public function __construct(
        private readonly LogReader $reader,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
    ) {}

    /**
     * A page of the technical log, newest first, at most 50 entries. The
     * next page starts before next of this one.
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
        $page = $this->assembly()->log()->readPage(new EntryFilter(
            self::level($filter->minLevel),
            $filter->channel,
            $filter->from,
            $filter->to,
            $filter->correlation,
        ), $before);
        if ($page instanceof ReadPageFailure) {
            return match ($page) {
                ReadPageFailure::LogUnreadable => LogUnavailable::LogUnreadable,
            };
        }

        return new LogPage(array_map(self::view(...), $page->entries), $page->next);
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

    private static function view(Entry $entry): LogEntryView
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
            $entry->actor,
            $entry->correlation,
            $entry->expiresAt,
        );
    }

    private function assembly(): ActivityAssembly
    {
        return $this->assembly ??= new ActivityAssembly($this->reader, $this->logger);
    }
}
