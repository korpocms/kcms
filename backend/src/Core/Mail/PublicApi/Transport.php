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
}
