<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Fakes;

use Kcms\Features\Website\Domain\Extensions\UpcomingEvent;
use Kcms\Features\Website\Domain\Extensions\UpcomingEvents;
use Kcms\Features\Website\Domain\Extensions\UpcomingEventsFailure;

/**
 * Always the same dates, or a failure.
 */
final readonly class FixedUpcomingEvents implements UpcomingEvents
{
    /**
     * @param list<UpcomingEvent>|UpcomingEventsFailure $events
     */
    public function __construct(private array|UpcomingEventsFailure $events = []) {}

    #[\NoDiscard]
    public function next(int $count): array|UpcomingEventsFailure
    {
        return is_array($this->events) ? array_slice($this->events, 0, $count) : $this->events;
    }
}
