<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesDenied;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesFailure;
use Kcms\Features\Events\Domain\PublicApi\OccurrenceView;
use Kcms\Features\Website\Domain\Extensions\UpcomingEvent;
use Kcms\Features\Website\Domain\Extensions\UpcomingEvents;
use Kcms\Features\Website\Domain\Extensions\UpcomingEventsFailure;
use Psr\Log\LoggerInterface;

/**
 * The next dates of the Events feature for the public pages: exactly those
 * the principal of the request sees, by the visibility rule of events
 * (ADR 023, ADR 038).
 */
final readonly class WebsiteUpcomingEvents implements UpcomingEvents
{
    /** An event of several days that began this long ago may still go on. */
    private const string FROM = '-30 days';

    /** Together with FROM within the 400 days the Events facade answers at once. */
    private const string TO = '+365 days';

    public function __construct(
        private EventsFacade $events,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function next(int $count): array|UpcomingEventsFailure
    {
        $now = $this->clock->now();
        $today = $now->setTimezone(InstanceTimeZone::zone())->setTime(0, 0);
        $selection = $this->events->occurrences($today->modify(self::FROM)->format('Y-m-d'), $today->modify(self::TO)->format('Y-m-d'));
        if ($selection instanceof OccurrencesFailure) {
            if ($selection instanceof OccurrencesDenied) {
                // A principal without events.view sees no event.
                return [];
            }
            $this->logger->error('Events for the public pages not read', ['failure' => $selection]);

            return UpcomingEventsFailure::Failed;
        }
        // An all-day event ends with its last day, whose midnight is its end.
        $upcoming = array_filter($selection->occurrences, static fn (OccurrenceView $date): bool => $date->allDay ? $date->endsAt >= $today : $date->endsAt > $now);

        return array_map(static fn (OccurrenceView $date): UpcomingEvent => new UpcomingEvent(
            $date->title,
            $date->startsAt,
            $date->endsAt,
            $date->allDay,
            $date->locationName,
            $date->address,
            $date->cancelled,
        ), array_slice($upcoming, 0, $count));
    }
}
