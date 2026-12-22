<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * The mail server could not be reached or refused the mail. The log has
 * the server's explanation.
 */
final readonly class MailNotDelivered implements SendMailFailure
{
    /**
     * @param null|int $smtpCode the reply code of the server, such as 535, if it sent one
     */
    public function __construct(
        public DeliveryStep $step,
        public ?int $smtpCode,
    ) {}
}
