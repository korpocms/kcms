<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The mail server could not be reached or refused the mail. The
 * transport logs the server's own explanation; it never contains the
 * SMTP password.
 */
final readonly class DeliverMailFailure implements Failure
{
    /**
     * @param null|int $smtpCode the reply code of the server, such as 535, if it sent one
     */
    public function __construct(
        public DeliveryStep $step,
        public ?int $smtpCode,
    ) {}
}
