<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The mail server could not be reached or refused the test mail. The
 * log has the server's explanation.
 */
final readonly class TestMailNotDelivered implements SendTestMailFailure
{
    /**
     * @param null|int $smtpCode the reply code of the server, such as 535, if it sent one
     */
    public function __construct(
        public MailDeliveryStep $step,
        public ?int $smtpCode,
    ) {}
}
