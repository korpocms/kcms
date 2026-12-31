<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\OwnDatesFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\OwnDateView;
use Kcms\Features\Events\Domain\Extensions\FurtherEntries;
use Kcms\Features\Events\Domain\Extensions\FurtherEntriesFailure;
use Kcms\Features\Events\Domain\Extensions\FurtherEntry;

/**
 * The Chargiertermine the principal takes part in, for its personal feed
 * and the calendar on its devices (PRD 016). Nothing is lent: only who
 * holds chargieren.view has any.
 */
final readonly class ChargierenFeedEntries implements FurtherEntries
{
    /** Keeps the IDs apart from those of events, which are bare UUIDs. */
    private const string ID_PREFIX = 'chargieren-';

    public function __construct(private ChargierenFacade $chargieren) {}

    #[\NoDiscard]
    public function entries(): array|FurtherEntriesFailure
    {
        $dates = $this->chargieren->ownDates();
        if ($dates instanceof OwnDatesFailure) {
            return FurtherEntriesFailure::Failed;
        }

        return array_map(static fn (OwnDateView $date): FurtherEntry => new FurtherEntry(
            self::ID_PREFIX.$date->id,
            // The host follows the name wherever a date is listed (PRD 016).
            $date->name.(null === $date->host ? '' : ' · '.$date->host->name),
            $date->startsAt,
            $date->endsAt,
            $date->isAllDay,
            $date->location,
            $date->dressCode,
            $date->isCancelled,
            $date->sequence,
            $date->createdAt,
            $date->updatedAt,
        ), $dates);
    }
}
