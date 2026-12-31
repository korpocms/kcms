<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Dav;

use Kcms\Core\Dav\PublicApi\DavCollection;
use Kcms\Core\Dav\PublicApi\DavCollectionKind;
use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Dav\PublicApi\DavItem;
use Kcms\Core\Dav\PublicApi\DavSpan;
use Kcms\Features\Events\Domain\PublicApi\CalendarEntryView;
use Kcms\Features\Events\Domain\PublicApi\CalendarFailure;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;

/**
 * The calendar of the events the principal sees and the dates other
 * features have for it, for calendar apps (ADR 046).
 */
final readonly class CalendarCollection implements DavCollection
{
    /**
     * @param ?string $associationName the name calendar apps show for the calendar, null while none is set
     */
    public function __construct(private EventsFacade $events, private ?string $associationName) {}

    public function kind(): DavCollectionKind
    {
        return DavCollectionKind::Calendar;
    }

    public function name(): string
    {
        return 'events';
    }

    public function displayName(): string
    {
        // Apps show this name among the user's other calendars, where a
        // plain "Veranstaltungen" says nothing about whose events.
        return $this->associationName ?? 'Veranstaltungen';
    }

    #[\NoDiscard]
    public function items(): array|DavCollectionUnavailable
    {
        $entries = $this->events->calendar();
        if ($entries instanceof CalendarFailure) {
            return match ($entries) {
                CalendarFailure::DatabaseFailed,
                CalendarFailure::FurtherEntriesFailed => DavCollectionUnavailable::ReadFailed,
            };
        }

        return array_map(
            static fn (CalendarEntryView $entry): DavItem => new DavItem($entry->id, $entry->ics, new DavSpan($entry->startsAt, $entry->endsAt)),
            $entries,
        );
    }
}
