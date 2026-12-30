<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Dav\Internal\CollectionType;

/**
 * What a collection holds. Every kind has a home of its own that lists
 * its collections.
 */
enum DavCollectionKind
{
    /** vCards in version 3.0 (CardDAV, RFC 6352). */
    case AddressBook;

    /** iCalendar objects with one event each (CalDAV, RFC 4791). */
    case Calendar;

    /**
     * How the protocol serves the kind, for DavServer only.
     */
    public function type(): CollectionType
    {
        return match ($this) {
            self::AddressBook => CollectionType::addressBook(),
            self::Calendar => CollectionType::calendar(),
        };
    }
}
