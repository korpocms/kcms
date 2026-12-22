<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * Who a message to many recipients reached (ADR 031). Sending stops at
 * the first batch that fails: then failure says why, and notReached
 * holds the recipients of that batch and of all later ones, so the
 * caller can send the same message to exactly them. Batches already
 * sent cannot be taken back.
 */
final readonly class BulkMailReport
{
    /**
     * @param list<Recipient>       $reached    the recipients of the batches the server accepted
     * @param list<Recipient>       $notReached the recipients of the failed batch and the ones after it
     * @param null|MailNotDelivered $failure    why the batch failed; null when every batch was sent
     */
    public function __construct(
        public array $reached,
        public array $notReached,
        public ?MailNotDelivered $failure,
    ) {}
}
