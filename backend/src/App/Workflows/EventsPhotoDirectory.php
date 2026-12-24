<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\EventSummariesDenied;
use Kcms\Features\Events\Domain\PublicApi\EventSummariesFailure;
use Kcms\Features\Photos\Domain\Extensions\DirectoryEvent;
use Kcms\Features\Photos\Domain\Extensions\EventDirectory;
use Kcms\Features\Photos\Domain\Extensions\EventDirectoryFailure;

/**
 * The events of the Events feature for the Photos feature: exactly those
 * the caller sees, by the visibility rule of events (ADR 038, ADR 048).
 */
final readonly class EventsPhotoDirectory implements EventDirectory
{
    public function __construct(private EventsFacade $events) {}

    #[\NoDiscard]
    public function visibleEvents(): array|EventDirectoryFailure
    {
        $summaries = $this->events->eventSummaries();
        if ($summaries instanceof EventSummariesFailure) {
            // A principal without events.view sees no event, and so no album.
            return $summaries instanceof EventSummariesDenied ? [] : EventDirectoryFailure::Failed;
        }
        $events = [];
        foreach ($summaries as $summary) {
            $events[$summary->id] = new DirectoryEvent($summary->id, $summary->title, $summary->firstDay);
        }

        return $events;
    }
}
