<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

/**
 * An item of a collection, such as the vCard of a member.
 */
final readonly class DavItem
{
    /** The entity tag with its quotes; it changes exactly when the data does. */
    public string $etag;

    /**
     * @param string $id   unique within the collection; the file name of the item without its extension
     * @param string $data the content in the format of the collection's kind
     */
    public function __construct(public string $id, public string $data)
    {
        $this->etag = '"'.hash('sha256', $data).'"';
    }
}
