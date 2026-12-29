<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Extensions;

/**
 * The next dates of the association's events, which another feature owns
 * (ADR 023). App implements it with that feature's facade.
 */
interface UpcomingEvents
{
    /**
     * The dates that are not over yet, by start, at most the count. Only
     * those the principal of the request may see are among them.
     *
     * @return list<UpcomingEvent>|UpcomingEventsFailure
     */
    #[\NoDiscard]
    public function next(int $count): array|UpcomingEventsFailure;
}
