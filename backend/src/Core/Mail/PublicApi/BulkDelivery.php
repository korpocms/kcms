<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * How far the transport got with a message to many recipients: the
 * number of batches the server accepted, in order, and why the next one
 * failed. Later batches are not tried.
 */
final readonly class BulkDelivery
{
    /**
     * @param null|DeliverMailFailure $failure why batch number batchesDelivered failed; null when every batch was delivered
     */
    public function __construct(
        public int $batchesDelivered,
        public ?DeliverMailFailure $failure,
    ) {}
}
