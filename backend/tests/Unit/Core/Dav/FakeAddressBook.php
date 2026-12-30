<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\DavCollection;
use Kcms\Core\Dav\PublicApi\DavCollectionKind;
use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Dav\PublicApi\DavItem;

/**
 * The address book "members" with fixed cards, or one that cannot be read.
 */
final readonly class FakeAddressBook implements DavCollection
{
    /**
     * @param DavCollectionUnavailable|list<DavItem> $items
     */
    public function __construct(private array|DavCollectionUnavailable $items, private string $displayName = 'Mitglieder') {}

    public function kind(): DavCollectionKind
    {
        return DavCollectionKind::AddressBook;
    }

    public function name(): string
    {
        return 'members';
    }

    public function displayName(): string
    {
        return $this->displayName;
    }

    #[\NoDiscard]
    public function items(): array|DavCollectionUnavailable
    {
        return $this->items;
    }
}
