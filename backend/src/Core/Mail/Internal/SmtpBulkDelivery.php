<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * How many batches of a message to many recipients PhpMailerTransport
 * delivered, and why the next one failed.
 */
final readonly class SmtpBulkDelivery
{
    public function __construct(
        public int $batchesDelivered,
        public ?SendSmtpFailure $failure,
    ) {}
}
