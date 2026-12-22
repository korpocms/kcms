<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal\Assembly;

use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Features\Circulars\DataAccess\Mail\MailCircularPostman;
use Kcms\Features\Circulars\Domain\Extensions\CircularAudience;
use Kcms\Features\Circulars\Domain\Extensions\CircularSender;
use Kcms\Features\Circulars\Domain\Internal\CircularMailing;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Circulars feature (ADR 026).
 */
final class CircularsAssembly
{
    private ?CircularMailing $mailing = null;

    public function __construct(
        private readonly ?Mailer $mailer,
        private readonly CircularAudience $audience,
        private readonly CircularSender $sender,
        private readonly LoggerInterface $logger,
    ) {}

    public function mailing(): CircularMailing
    {
        return $this->mailing ??= new CircularMailing(new MailCircularPostman($this->mailer, $this->logger), $this->audience, $this->sender, $this->logger);
    }
}
