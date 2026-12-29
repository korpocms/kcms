<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\UpcomingEventsFailure;
use Kcms\Features\Website\Domain\PublicApi\UpcomingEventView;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Html\Views\EventsBlockEntry;
use Kcms\Features\Website\Presentation\Html\Views\EventsBlockState;

/**
 * Maps the values of a core/events/v1 block and the next dates of events
 * to its view.
 */
final readonly class EventsBlock
{
    public const string TYPE = 'core/events/v1';

    public const string TEMPLATE = 'events-block.latte';

    /** For a stored block without a number, which the editor never saves. */
    private const int FALLBACK_COUNT = 5;

    public function __construct(
        private WebsiteFacade $website,
        private MarkdownRenderer $markdown,
    ) {}

    #[\NoDiscard]
    public function state(BlockValues $values): EventsBlockState|EventsStateFailure
    {
        $events = $this->website->upcomingEvents($values->number('count') ?? self::FALLBACK_COUNT);
        if ($events instanceof UpcomingEventsFailure) {
            return EventsStateFailure::EventsUnavailable;
        }
        $title = $values->text('title');
        $text = $values->text('text');

        return new EventsBlockState(
            '' === $title ? null : $title,
            '' === $text ? null : $this->markdown->render($text),
            array_map(self::entry(...), $events),
        );
    }

    private static function entry(UpcomingEventView $event): EventsBlockEntry
    {
        $place = implode(', ', array_filter([$event->locationName, $event->address], static fn (string $part): bool => '' !== $part));

        return new EventsBlockEntry($event->title, EventTime::when($event), EventTime::machineReadable($event), '' === $place ? null : $place, $event->isCancelled);
    }
}
