<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

/**
 * An item of a collection, such as the vCard of a member or an event.
 */
final readonly class DavItem
{
    /** The entity tag with its quotes; it changes exactly when the data does. */
    public string $etag;

    /**
     * @param string   $id   unique within the collection; the file name of the item without its extension
     * @param string   $data the content in the format of the collection's kind
     * @param ?DavSpan $span the time of an item of a calendar, by which apps select items
     */
    public function __construct(public string $id, public string $data, public ?DavSpan $span = null)
    {
        $this->etag = '"'.hash('sha256', $data).'"';
    }
}
