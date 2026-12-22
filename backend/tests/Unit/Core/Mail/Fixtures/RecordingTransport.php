<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail\Fixtures;

use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\OutgoingMail;
use Kcms\Core\Mail\PublicApi\Transport;

/**
 * A transport that keeps the mails instead of sending them, or refuses
 * them with a failure.
 */
final class RecordingTransport implements Transport
{
    /** @var list<array{MailSettings, OutgoingMail}> */
    public array $sent = [];

    public function __construct(private readonly ?DeliverMailFailure $failure = null) {}

    public function deliver(MailSettings $settings, OutgoingMail $mail): ?DeliverMailFailure
    {
        if (null !== $this->failure) {
            return $this->failure;
        }
        $this->sent[] = [$settings, $mail];

        return null;
    }
}
