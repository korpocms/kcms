<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail\Fixtures;

use Kcms\Core\Mail\PublicApi\BulkDelivery;
use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\OutgoingBulkMail;
use Kcms\Core\Mail\PublicApi\OutgoingMail;
use Kcms\Core\Mail\PublicApi\Recipient;
use Kcms\Core\Mail\PublicApi\Transport;

/**
 * A transport that keeps the mails instead of sending them, or refuses
 * them with a failure. A message to many recipients is kept as its
 * batches; with a failing batch, that batch is refused and the later
 * ones are not tried.
 */
final class RecordingTransport implements Transport
{
    /** @var list<array{MailSettings, OutgoingMail}> */
    public array $sent = [];

    /** @var list<OutgoingBulkMail> */
    public array $bulkMails = [];

    /** @var list<list<Recipient>> the recipients of every delivered batch */
    public array $batches = [];

    /**
     * @param null|int $failingBatch the index of the batch to refuse with the failure; null refuses every mail
     */
    public function __construct(
        private readonly ?DeliverMailFailure $failure = null,
        private readonly ?int $failingBatch = null,
    ) {}

    public function deliver(MailSettings $settings, OutgoingMail $mail): ?DeliverMailFailure
    {
        if (null !== $this->failure) {
            return $this->failure;
        }
        $this->sent[] = [$settings, $mail];

        return null;
    }

    /**
     * @param int<1, max> $batchSize
     */
    public function deliverBulk(MailSettings $settings, OutgoingBulkMail $mail, int $batchSize): BulkDelivery
    {
        $this->bulkMails[] = $mail;
        foreach (array_chunk($mail->recipients, $batchSize) as $index => $batch) {
            if (null !== $this->failure && (null === $this->failingBatch || $index === $this->failingBatch)) {
                return new BulkDelivery($index, $this->failure);
            }
            $this->batches[] = $batch;
        }

        return new BulkDelivery(count($this->batches), null);
    }
}
