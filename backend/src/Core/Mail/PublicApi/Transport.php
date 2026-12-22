<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * Delivers a rendered mail to the SMTP server of the settings. The mail
 * module's own transport is SmtpTransport; tests pass a fake, so they
 * never send real mail.
 */
interface Transport
{
    /**
     * Null when the server accepted the mail.
     */
    #[\NoDiscard]
    public function deliver(MailSettings $settings, OutgoingMail $mail): ?DeliverMailFailure;

    /**
     * Delivers a message to many recipients in batches of at most
     * batchSize BCC recipients over one connection, in the order of the
     * recipients. It stops at the first batch that fails.
     *
     * @param int<1, max> $batchSize
     */
    #[\NoDiscard]
    public function deliverBulk(MailSettings $settings, OutgoingBulkMail $mail, int $batchSize): BulkDelivery;
}
