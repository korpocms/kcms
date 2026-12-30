<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\DavCollection;
use Kcms\Core\Dav\PublicApi\DavCollectionKind;
use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Dav\PublicApi\DavItem;

/**
 * The calendar "events" with fixed events, or one that cannot be read.
 */
final readonly class FakeCalendar implements DavCollection
{
    /**
     * @param DavCollectionUnavailable|list<DavItem> $items
     */
    public function __construct(private array|DavCollectionUnavailable $items) {}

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
        return 'Veranstaltungen';
    }

    #[\NoDiscard]
    public function items(): array|DavCollectionUnavailable
    {
        return $this->items;
    }
}
