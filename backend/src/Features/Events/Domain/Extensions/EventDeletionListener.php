<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

/**
 * Told when an event was deleted, so another feature deletes what it
 * keeps about the event, such as its photos. App implements it with that
 * feature's facade. A failure does not bring the event back: the facade
 * logs it, and what is left belongs to an event nobody sees.
 */
interface EventDeletionListener
{
    #[\NoDiscard]
    public function eventDeleted(string $eventRef): ?EventDeletedFailure;
}
