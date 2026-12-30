<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

/**
 * A read-only collection a device syncs, such as an address book or
 * a calendar. A
 * feature implements it for the principal of the device.
 */
interface DavCollection
{
    public function kind(): DavCollectionKind;

    /**
     * The path segment of the collection, unique within its kind, such as
     * "members".
     */
    public function name(): string;

    /**
     * The name apps show for the collection.
     */
    public function displayName(): string;

    /**
     * Everything the principal may sync. Apps delete their copies of what
     * is missing here, and an empty list clears the device. So whoever
     * lost the permission gets an empty list, but whatever cannot be read
     * is a failure, never an empty or partial list.
     *
     * @return DavCollectionUnavailable|list<DavItem>
     */
    #[\NoDiscard]
    public function items(): array|DavCollectionUnavailable;
}
