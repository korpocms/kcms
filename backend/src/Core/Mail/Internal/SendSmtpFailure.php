<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * PhpMailerTransport could not deliver a mail to the server. It logs the
 * server's explanation, without the password.
 */
final readonly class SendSmtpFailure implements Failure
{
    /**
     * @param null|int $smtpCode the reply code of the server, if it sent one
     */
    public function __construct(
        public SmtpStep $step,
        public ?int $smtpCode,
    ) {}
}
